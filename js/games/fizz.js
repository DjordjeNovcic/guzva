// 🍾 Šampanjac
// Svi mućkaju telefon što jače mogu. Svakom na tabli raste pritisak u boci — kome prvom
// izleti čep, pobeđuje rundu. Tri runde, svaka traži malo više mućkanja.
// Mućkanje broji sam telefon (senzor pokreta); bez senzora se tapka po ekranu.
import { esc } from '../ui.js';
import { L } from '../i18n.js';
import { P, intro, introPhone, startTimer, stopTimer, timerHost } from './common.js';
import { fakeShake, handlePerm, listenMotion, motion, onMotion, permButton, sensorNote } from './motion.js';

export const meta = {
  id: 'fizz',
  emoji: '🍾',
  blitz: true,
  get name() { return L('Šampanjac', 'Champagne'); },
  get rules() {
    return L(
      '<b>Mućkaj telefon</b> što jače možeš! Na tabli ti raste pritisak u boci — kome prvom <b>izleti čep</b>, dobija <b>+4</b>, drugi <b>+2</b>, treći <b>+1</b>. Drži telefon čvrsto! 😅',
      '<b>Shake your phone</b> as hard as you can! Your bottle builds pressure on the board — first to <b>pop the cork</b> gets <b>+4</b>, second <b>+2</b>, third <b>+1</b>. Hold on tight! 😅',
    );
  },
};

const ROUNDS = 3;
const SHAKE_MS = 14000;
const GOALS = [45, 60, 80]; // koliko mućkova treba za čep, po rundama
const POINTS = [4, 2, 1];
const MAX_PER_MSG = 14; // zaštita od „čudnih“ skokova

let flush = null;

export function start(ctx) {
  ctx.state.game = { id: 'fizz', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: ROUNDS, step: 'intro' };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  g.ids = ctx.activePlayers().map((p) => p.id);
  Object.assign(g, { step: 'shake', goal: GOALS[g.round - 1] ?? 80, n: {}, winner: null, result: null });
  startTimer(ctx, g, SHAKE_MS);
  ctx.sound('go');
  ctx.broadcast();
  ctx.after(SHAKE_MS, () => finishRound(ctx, g.round));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'fizz' || !g || g.step !== 'shake' || payload.nonce !== g.nonce || payload.round !== g.round || !g.ids.includes(from)) return;
  const prev = g.n[from] ?? 0;
  const n = Math.max(prev, Math.min(prev + MAX_PER_MSG, Number(payload.n) || 0));
  g.n[from] = n;
  if (n >= g.goal) { g.winner = from; return finishRound(ctx, g.round); }
  // Tabla se osvežava najviše ~6 puta u sekundi.
  flush ??= setTimeout(() => { flush = null; if (ctx.state.game === g && g.step === 'shake') ctx.broadcast(); }, 160);
  return undefined;
}

function finishRound(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'shake') return;
  ctx.clearTimers();
  stopTimer(g);
  const ranked = [...g.ids].sort((a, b) => (g.n[b] ?? 0) - (g.n[a] ?? 0));
  const gained = {};
  let place = 0;
  ranked.forEach((id, i) => {
    if (i > 0 && (g.n[id] ?? 0) !== (g.n[ranked[i - 1]] ?? 0)) place = i;
    const pts = (g.n[id] ?? 0) > 0 ? POINTS[place] ?? 0 : 0;
    gained[id] = pts;
    const p = ctx.player(id);
    if (p) p.score += pts;
  });
  g.result = { ranked, gained };
  g.step = 'pop';
  ctx.sound(g.winner ? 'bang' : 'end');
  ctx.broadcast();
  ctx.after(4500, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

const pct = (g, id) => Math.min(100, Math.round(((g.n?.[id] ?? 0) / g.goal) * 100));

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, L(`${g.rounds} runde · svaka traži više mućkanja · telefon čvrsto u šaku!`, `${g.rounds} rounds · each needs more shaking · grip your phone!`));
  const label = `<div class="round-label">${L('Runda', 'Round')} ${g.round}/${g.rounds}</div>`;
  const order = g.step === 'pop' ? g.result.ranked : g.ids;
  const bottles = order.map((id) => {
    const popped = g.step === 'pop' && g.winner === id;
    return `
      <div class="fizz-bottle ${popped ? 'popped' : ''}" data-key="${id}">
        <span class="fizz-cork">${popped ? '💥' : ''}</span>
        <div class="fizz-glass"><i style="height:${pct(g, id)}%"></i><span>🍾</span></div>
        <b>${P(players, id)?.avatar ?? ''} ${esc(P(players, id)?.name ?? '')}</b>
        ${g.step === 'pop' ? `<span class="pts ${g.result.gained[id] ? 'plus' : ''}">+${g.result.gained[id]}</span>` : `<small>${pct(g, id)}%</small>`}
      </div>`;
  }).join('');
  const w = P(players, g.winner);
  return `
    <section class="talk-live fizz-live ${g.step}">${label}
      <h1>${g.step === 'pop' ? (w ? `🍾 ${L('PUF!', 'POP!')} ${w.avatar} ${esc(w.name)}` : L('Vreme! Niko nije izbacio čep 😮‍💨', 'Time! Nobody popped the cork 😮‍💨')) : L('MUĆKAJ! 🍾', 'SHAKE! 🍾')}</h1>
      ${g.step === 'shake' ? timerHost(g) : ''}
      <div class="fizz-row">${bottles}</div>
    </section>`;
}

// --- telefon ----------------------------------------------------------------
let cur = null; // igrač koji trenutno mućka (za brojanje)
let wired = false;
function wire() {
  if (wired) return;
  wired = true;
  onMotion((kind) => {
    if (kind !== 'shake' || !cur) return;
    const pc = cur;
    const g = pc.state?.game;
    if (!g || g.id !== 'fizz' || g.step !== 'shake' || !g.ids.includes(pc.id)) return;
    const { local } = pc;
    local.n = (local.n ?? 0) + 1;
    const fill = document.getElementById('fizz-fill');
    if (fill) fill.style.height = `${Math.min(100, (local.n / g.goal) * 100)}%`;
    const num = document.getElementById('fizz-n');
    if (num) num.textContent = `${Math.min(100, Math.round((local.n / g.goal) * 100))}%`;
    const now = performance.now();
    if (now - (local.sentAt ?? 0) > 220 || local.n >= g.goal) {
      local.sentAt = now;
      pc.send('fizz', { nonce: g.nonce, round: g.round, n: local.n });
    }
  });
}

export function renderPlayer(pc) {
  listenMotion();
  wire();
  cur = pc;
  const g = pc.state.game;
  const { local, id } = pc;
  if (g.step === 'intro') {
    return introPhone(meta, L('Drži telefon čvrsto i mućkaj kao šejker!', 'Grip your phone and shake it like a cocktail shaker!'))
      .replace('</section>', `${permButton()}${sensorNote()}</section>`);
  }
  if (!g.ids.includes(id)) return `<section class="tap-zone intro"><div class="huge">🍿</div><h2>${L('Igraš od sledeće runde', "You're in from the next round")}</h2></section>`;
  const key = `${g.nonce}:${g.round}`;
  if (local.key !== key) { local.key = key; local.n = 0; local.sentAt = 0; }
  if (g.step === 'pop') {
    const me = g.winner === id;
    const pts = g.result.gained[id] ?? 0;
    return `
      <section class="tap-zone done ${pts ? 'ok' : 'out'}">
        <div class="huge">${me ? '🍾💥' : pts ? '🥂' : '😮‍💨'}</div>
        <h2>${me ? L('Čep je izleteo!', 'The cork flew!') : L(`${g.result.ranked.indexOf(id) + 1}. mesto`, `Place #${g.result.ranked.indexOf(id) + 1}`)}</h2>
        <p class="pts-big">+${pts}</p>
      </section>`;
  }
  const p = Math.min(100, Math.round(((local.n ?? 0) / g.goal) * 100));
  return `
    <section class="tap-zone fizz-phone">
      <div class="round-label">${L('Runda', 'Round')} ${g.round}/${g.rounds}</div>
      <h2>${L('MUĆKAJ!', 'SHAKE!')}</h2>
      <div class="fizz-glass big"><i id="fizz-fill" style="height:${p}%"></i><span>🍾</span></div>
      <p class="pts-big" id="fizz-n">${p}%</p>
      ${motion.ok ? '' : `<p class="muted small">${L('Tapkaj po ekranu!', 'Tap the screen!')}</p>`}
    </section>`;
}

export function playerTap(pc) {
  const g = pc.state.game;
  if (g?.step === 'shake' && !motion.ok) { cur = pc; fakeShake(); }
}

export function playerRelease(pc, event) { handlePerm(pc, event); }
