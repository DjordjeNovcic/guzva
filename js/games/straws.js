// 🔥 Šibice
// Svako dobije šibicu tajne dužine (sve su različite) i vidi samo svoju. Onda svako odluči:
// zadrži, ili zameni NASLEPO sa nekim. Zamene se izvršavaju redom kojim su poslate.
// Na kraju: najduža +3, najkraća −1, ostali +1. Blef i psihologija — da li Mika menja jer ima kratku? 😏
import { esc, shuffle } from '../ui.js';
import { P, intro, introPhone, startTimer, stopTimer, timerHost, timerPhone } from './common.js';

export const meta = {
  id: 'straws',
  name: 'Šibice',
  emoji: '🔥',
  min: 3,
  rules: 'Svako vidi samo <b>svoju šibicu</b>. Zadrži je ili je <b>zameni naslepo</b> sa nekim. Najduža <b>+3</b>, najkraća <b>−1</b>, ostali <b>+1</b>.',
};

const ROUNDS = 3;
const CHOOSE_MS = 25000;

let secret = { sticks: {}, swaps: [] };

export function start(ctx) {
  ctx.state.game = { id: 'straws', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: ROUNDS, step: 'intro' };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

// Dužina šibice za prikaz (1 = najkraća … n = najduža) → 30–100 %.
export const stickPct = (len, n) => Math.round(30 + ((len - 1) / Math.max(1, n - 1)) * 70);

function sendSticks(ctx) {
  const g = ctx.state.game;
  for (const id of g.ids) ctx.sendTo(id, 'stick', { nonce: g.nonce, round: g.round, len: secret.sticks[id], n: g.ids.length });
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  g.ids = ctx.activePlayers().map((p) => p.id);
  const lens = shuffle(g.ids.map((_, i) => i + 1));
  secret = { sticks: Object.fromEntries(g.ids.map((id, i) => [id, lens[i]])), swaps: [] };
  Object.assign(g, { step: 'choose', decided: {}, result: null });
  startTimer(ctx, g, CHOOSE_MS);
  ctx.sound('go');
  ctx.broadcast();
  sendSticks(ctx);
  ctx.after(CHOOSE_MS, () => reveal(ctx, g.round));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'decide' || !g || g.step !== 'choose' || payload.nonce !== g.nonce || payload.round !== g.round || !g.ids.includes(from) || g.decided[from]) return;
  const to = payload.with;
  if (to && (!g.ids.includes(to) || to === from)) return;
  g.decided[from] = true;
  if (to) secret.swaps.push([from, to]);
  ctx.sound('pass');
  if (g.ids.every((id) => g.decided[id] || !ctx.player(id)?.connected)) reveal(ctx, g.round);
  else ctx.broadcast();
}

function reveal(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'choose') return;
  ctx.clearTimers();
  stopTimer(g);
  const start = { ...secret.sticks };
  const sticks = { ...secret.sticks };
  for (const [a, b] of secret.swaps) [sticks[a], sticks[b]] = [sticks[b], sticks[a]];
  const n = g.ids.length;
  const gained = {};
  for (const id of g.ids) gained[id] = sticks[id] === n ? 3 : sticks[id] === 1 ? -1 : 1;
  for (const [id, pts] of Object.entries(gained)) {
    const p = ctx.player(id);
    if (p) p.score += pts;
  }
  g.result = { start, sticks, swaps: secret.swaps, gained, n };
  g.step = 'reveal';
  ctx.sound('end');
  ctx.broadcast();
  ctx.after(8000, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

const stick = (pct, cls = '') => `<div class="stick ${cls}"><div class="stick-head"></div><div class="stick-body" style="height:${pct}%"></div></div>`;

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, `${g.rounds} runde · zamene idu redom kojim su poslate — i one mogu da se ukrste 😈`);
  const label = `<div class="round-label">Runda ${g.round}/${g.rounds}</div>`;
  if (g.step === 'choose') {
    return `
      <section class="talk-live">${label}
        <h1>🔥 Zadržati ili zameniti?</h1>
        <p class="rules">Gledaj svoju šibicu na telefonu — i lica ostalih 😏 · odlučilo ${Object.keys(g.decided).length}/${g.ids.length}</p>
        ${timerHost(g)}
        <div class="sticks-row">${g.ids.map((id) => `<div class="stick-col">${stick(60, 'hidden')}<span>${P(players, id)?.avatar ?? ''} ${esc(P(players, id)?.name ?? '')} ${g.decided[id] ? '✅' : '🤔'}</span></div>`).join('')}</div>
      </section>`;
  }
  const r = g.result;
  return `
    <section class="talk-live">${label}
      <div class="sticks-row">${g.ids.map((id, i) => `
        <div class="stick-col ${r.sticks[id] === r.n ? 'long' : r.sticks[id] === 1 ? 'short' : ''}" style="--i:${i}">
          ${stick(stickPct(r.sticks[id], r.n))}
          <span>${P(players, id)?.avatar ?? ''} ${esc(P(players, id)?.name ?? '')}</span>
          <b class="pts ${r.gained[id] > 0 ? 'plus' : 'minus'}">${r.gained[id] > 0 ? '+' : ''}${r.gained[id]}</b>
        </div>`).join('')}</div>
      <p class="muted swap-log">${r.swaps.length ? r.swaps.map(([a, b]) => `${P(players, a)?.avatar ?? ''} ${esc(P(players, a)?.name ?? '')} ⇄ ${P(players, b)?.avatar ?? ''} ${esc(P(players, b)?.name ?? '')}`).join(' · ') : 'Niko nije menjao 🤝'}</p>
    </section>`;
}

export function onPrivate(pc, type, payload) {
  if (type !== 'stick') return;
  pc.local.stick = { key: `${payload.nonce}:${payload.round}`, len: payload.len, n: payload.n };
  if (pc.state?.game?.id === 'straws') pc.render();
}

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  const players = pc.state.players;
  if (g.step === 'intro') return introPhone(meta, 'Krij svoju šibicu od drugih 🤫');
  const key = `${g.nonce}:${g.round}`;
  const mine = local.stick?.key === key ? local.stick : null;

  if (g.step === 'choose') {
    if (!g.ids.includes(id)) return '<section class="tap-zone intro"><div class="huge">🍿</div><h2>Igraš od sledeće runde</h2></section>';
    const done = g.decided?.[id] || local.decidedKey === key;
    return `
      <section class="tap-zone talk-phone straws-phone">
        <div class="round-label">Runda ${g.round}/${g.rounds}</div>
        <p class="muted">Tvoja šibica${mine ? ` (od ${mine.n})` : ''}:</p>
        <div class="my-stick" data-len="${mine?.len ?? ''}">${mine ? stick(stickPct(mine.len, mine.n)) : '⏳'}</div>
        ${timerPhone(g, local)}
        ${done
          ? `<h2>${local.choice ? `Menjaš sa ${esc(P(players, local.choice)?.name ?? '')} ⇄` : 'Zadržavaš 🤞'}</h2><p class="muted">Čekamo ostale…</p>`
          : `<button class="btn primary big" data-g="keep">🤞 Zadrži</button>
             <p class="muted">ili zameni naslepo sa:</p>
             <div class="throw-grid">${g.ids.filter((pid) => pid !== id).map((pid) => `<button class="throw-target" data-g="swap" data-v="${pid}"><span class="avatar">${P(players, pid)?.avatar ?? ''}</span><span class="name">${esc(P(players, pid)?.name ?? '')}</span></button>`).join('')}</div>`}
      </section>`;
  }

  const r = g.result;
  const pts = r.gained[id] ?? 0;
  const changed = r.start[id] !== r.sticks[id];
  return `
    <section class="tap-zone result">
      <div class="my-stick">${stick(stickPct(r.sticks[id], r.n))}</div>
      <h2>${r.sticks[id] === r.n ? '🔥 Najduža!' : r.sticks[id] === 1 ? '😬 Najkraća…' : 'Sredina'}${changed ? ' (posle zamene)' : ''}</h2>
      <p class="pts-big">${pts > 0 ? '+' : ''}${pts}</p>
    </section>`;
}

export function playerTap(pc, event) {
  const btn = event?.target?.closest?.('[data-g]');
  const g = pc.state.game;
  if (!btn || g.step !== 'choose') return;
  const { local } = pc;
  local.decidedKey = `${g.nonce}:${g.round}`;
  local.choice = btn.dataset.g === 'swap' ? btn.dataset.v : null;
  pc.send('decide', { nonce: g.nonce, round: g.round, with: local.choice });
  pc.render();
}
