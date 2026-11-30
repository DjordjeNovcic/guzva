// 🎯 Zaustavi u okviru
// Kvadratić leti levo-desno, a tapom ga zaustavljaš — cilj je da stane u zeleni okvir,
// što bliže sredini. Svaka runda je brža, okvir je uži, a u poslednjim rundama se i okvir pomera.
// Poeni: u okviru 5–10 (sredina = 10), van okvira 0.
import { esc } from '../ui.js';
import { L } from '../i18n.js';
import { P, intro, introPhone } from './common.js';

export const meta = {
  id: 'stopper',
  get name() { return L('Zaustavi u okviru', 'Stop in the Box'); },
  emoji: '🎯',
  blitz: true,
  get rules() {
    return L('Kvadratić leti — <b>tapni da stane u okvir</b>, što bliže sredini. Sredina okvira <b>+2</b>, ostatak okvira <b>+1</b>, promašaj <b>0</b>.',
      'A little square zips back and forth — <b>tap to stop it in the box</b>, as close to the middle as you can. Centre of the box <b>+2</b>, rest of the box <b>+1</b>, miss <b>0</b>.');
  },
};

const ROUNDS = [
  { period: 1800, width: 0.2, moving: false },
  { period: 1400, width: 0.16, moving: false },
  { period: 1100, width: 0.13, moving: false },
  { period: 1000, width: 0.13, moving: true },
  { period: 800, width: 0.11, moving: true },
];
const RUN_MS = 9000;

// Položaj kvadratića (0–1) i sredine okvira u trenutku t (ms od početka runde).
export function markerAt(r, t) {
  const f = (t / r.period) % 2;
  return f < 1 ? f : 2 - f;
}
export function windowAt(r, t) {
  const c = r.center + (r.moving ? 0.22 * Math.sin(t / 650) : 0);
  return Math.max(r.width / 2, Math.min(1 - r.width / 2, c));
}
export function scoreFor(r, t) {
  const d = Math.abs(markerAt(r, t) - windowAt(r, t));
  if (d > r.width / 2) return 0;
  return d <= r.width / 6 ? 2 : 1; // srednja trećina okvira = 2, ostatak okvira = 1
}

export function start(ctx) {
  ctx.state.game = { id: 'stopper', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: ROUNDS.length, step: 'intro' };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  const base = ROUNDS[g.round - 1];
  g.ids = ctx.activePlayers().map((p) => p.id);
  Object.assign(g, { step: 'run', cfg: { ...base, center: 0.2 + Math.random() * 0.6 }, stops: {}, result: null });
  hostStart = performance.now();
  ctx.sound('go');
  ctx.broadcast();
  startHostLoop(ctx);
  ctx.after(RUN_MS, () => endRound(ctx, g.round));
}

let hostStart = 0;

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'stop' || !g || g.step !== 'run' || payload.nonce !== g.nonce || payload.round !== g.round || !g.ids.includes(from) || from in g.stops) return;
  const t = Math.max(0, Math.min(RUN_MS * 2, Number(payload.t) || 0));
  g.stops[from] = { t, x: markerAt(g.cfg, t), c: windowAt(g.cfg, t), pts: scoreFor(g.cfg, t) };
  ctx.sound(g.stops[from].pts ? 'cash' : 'out');
  if (g.ids.every((id) => id in g.stops || !ctx.player(id)?.connected)) endRound(ctx, g.round);
  else ctx.broadcast();
}

function endRound(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'run') return;
  ctx.clearTimers();
  for (const id of g.ids) {
    const p = ctx.player(id);
    if (p) p.score += g.stops[id]?.pts ?? 0;
  }
  g.step = 'result';
  ctx.sound('end');
  ctx.broadcast();
  ctx.after(5500, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

// Glavni ekran animira traku za gledaoce (vreme glavnog ekrana).
function startHostLoop(ctx) {
  const frame = () => {
    const g = ctx.state.game;
    if (!g || g.id !== 'stopper' || g.step !== 'run' || ctx.state.phase !== 'game') return;
    paintTrack(document, g.cfg, performance.now() - hostStart);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function paintTrack(doc, cfg, t) {
  const marker = doc.getElementById('stop-marker');
  const win = doc.getElementById('stop-window');
  if (marker) marker.style.left = `${markerAt(cfg, t) * 100}%`;
  if (win) win.style.left = `${(windowAt(cfg, t) - cfg.width / 2) * 100}%`;
}

function track(cfg, t, stops = []) {
  return `
    <div class="stop-track">
      <div class="stop-window" id="stop-window" style="left:${(windowAt(cfg, t) - cfg.width / 2) * 100}%; width:${cfg.width * 100}%"></div>
      <div class="stop-marker" id="stop-marker" style="left:${markerAt(cfg, t) * 100}%"></div>
      ${stops.map((s) => `<div class="stop-pin ${s.pts ? 'hit' : ''}" style="left:${s.x * 100}%"><span>${s.label}</span></div>`).join('')}
    </div>`;
}

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, L(`${g.rounds} runde · sve brže · u poslednjim rundama i okvir beži 😈`, `${g.rounds} rounds · faster and faster · in the last rounds the box runs away too 😈`));
  const label = `<div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}${g.cfg.moving ? L(' · okvir se pomera!', ' · the box moves!') : ''}</div>`;
  if (g.step === 'run') {
    return `
      <section class="talk-live">${label}
        <h1>${L('Tapni da stane u okvir! 🎯', 'Tap to stop it in the box! 🎯')}</h1>
        ${track(g.cfg, performance.now() - hostStart)}
        <ul class="player-row">${g.ids.map((id) => `<li class="player-chip ${id in g.stops ? 'cashed' : ''}"><span class="avatar">${P(players, id)?.avatar ?? ''}</span><span class="name">${esc(P(players, id)?.name ?? '')}</span><span>${id in g.stops ? '✋' : '⏳'}</span></li>`).join('')}</ul>
      </section>`;
  }
  // Rezultat: svako vidi gde je njegov kvadratić stao u odnosu na okvir (prikazujemo okvir u sredini).
  const rows = g.ids.map((id) => ({ id, ...(g.stops[id] ?? { pts: 0 }) })).sort((a, b) => b.pts - a.pts);
  return `
    <section class="talk-live">${label}
      <ol class="results">${rows.map((r, i) => `
        <li class="result-row ${r.pts ? '' : 'is-out'}" style="--i:${i}">
          <span class="place">${i + 1}</span><span class="avatar">${P(players, r.id)?.avatar ?? ''}</span>
          <span class="name">${esc(P(players, r.id)?.name ?? '')}</span>
          <span class="ms">${r.x == null ? L('💤 nije tapnuo/la', '💤 didn’t tap') : r.pts === 2 ? L('🎯 savršeno!', '🎯 perfect!') : r.pts ? L('u okviru', 'in the box') : L('❌ promašaj', '❌ miss')}</span>
          <span class="pts ${r.pts ? 'plus' : ''}">+${r.pts}</span>
        </li>`).join('')}</ol>
    </section>`;
}

// ---------------------------------------------------------------------------
// Telefon
// ---------------------------------------------------------------------------

function startPhoneLoop(pc) {
  if (pc.local.loop) return;
  pc.local.loop = true;
  const frame = () => {
    const g = pc.state?.game;
    if (!g || g.id !== 'stopper' || g.step !== 'run' || pc.local.stopped != null) { pc.local.loop = false; return; }
    paintTrack(document, g.cfg, performance.now() - pc.local.startAt);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  if (g.step === 'intro') return introPhone(meta, L('Ceo ekran je dugme — imaš jedan tap po rundi!', 'The whole screen is the button — one tap per round!'));
  const key = `${g.nonce}:${g.round}`;
  if (local.key !== key) { local.key = key; local.stopped = null; local.startAt = performance.now(); requestAnimationFrame(() => { local.startAt = performance.now(); }); }

  if (g.step === 'result') {
    const s = g.stops?.[id];
    return `
      <section class="tap-zone result">
        <div class="huge">${!s ? '💤' : s.pts === 2 ? '🎯' : s.pts ? '👍' : '❌'}</div>
        <h2>${!s ? L('Nisi tapnuo/la', 'You didn’t tap') : s.pts ? (s.pts === 2 ? L('U sredinu! 🎯', 'Dead centre! 🎯') : L('U okviru', 'In the box')) : L('Promašaj', 'Miss')}</h2>
        <p class="pts-big">+${s?.pts ?? 0}</p>
      </section>`;
  }
  if (!g.ids.includes(id)) return `<section class="tap-zone intro"><div class="huge">🍿</div><h2>${L('Igraš od sledeće runde', 'You play from next round')}</h2></section>`;
  if (local.stopped != null || g.stops?.[id]) {
    const t = local.stopped ?? g.stops[id].t;
    return `
      <section class="tap-zone stopper-phone stopped">
        <div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>
        ${track(g.cfg, t)}
        <h2>${scoreFor(g.cfg, t) ? L(`✅ ${scoreFor(g.cfg, t)} od 10`, `✅ ${scoreFor(g.cfg, t)} out of 10`) : L('❌ Promašaj', '❌ Miss')}</h2>
        <p class="muted">${L('Čekamo ostale…', 'Waiting for the others…')}</p>
      </section>`;
  }
  startPhoneLoop(pc);
  return `
    <section class="tap-zone stopper-phone" data-stopper="run">
      <div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}${g.cfg.moving ? L(' · okvir beži!', ' · the box is running!') : ''}</div>
      ${track(g.cfg, performance.now() - local.startAt)}
      <h2>${L('TAPNI! ✋', 'TAP! ✋')}</h2>
    </section>`;
}

export function playerTap(pc) {
  const g = pc.state.game;
  const { local } = pc;
  if (!g || g.step !== 'run' || !g.ids.includes(pc.id) || local.stopped != null) return;
  local.stopped = Math.round(performance.now() - local.startAt);
  navigator.vibrate?.(30);
  pc.send('stop', { nonce: g.nonce, round: g.round, t: local.stopped });
  pc.render();
}
