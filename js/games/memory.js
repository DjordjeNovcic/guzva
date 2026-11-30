// 🧠 Memorija
// TV pokaže niz simbola na par sekundi, pa ih sakrije. Na telefonu ponovi tačan redosled.
// Svaka runda je duža, a u poslednjoj su simboli namerno slični (zamke 😈).
// Poeni: po jedan za svaki simbol na pravom mestu, ceo niz tačno još +2.
import { esc, shuffle } from '../ui.js';
import { L } from '../i18n.js';
import { P, intro, introPhone, startTimer, stopTimer, timerHost, timerPhone } from './common.js';

export const meta = {
  id: 'memory',
  get name() { return L('Memorija', 'Memory'); },
  emoji: '🧠',
  blitz: true,
  get rules() {
    return L(
      'Zapamti <b>niz simbola</b> sa table, pa ga ponovi na telefonu. Ceo niz tačno <b>+2</b>, bar pola simbola na pravom mestu <b>+1</b>.',
      'Memorise the <b>sequence of symbols</b> on the board, then repeat it on your phone. Whole sequence right <b>+2</b>, at least half in the right spot <b>+1</b>.',
    );
  },
};

const LENGTHS = [4, 5, 6, 7, 7];
const SHOW_PER_SYMBOL = 900;
const ANSWER_MS = 25000;
const NORMAL = ['🍎', '🚗', '⭐', '🐶', '🎈', '🌙', '🔑', '🍕'];
const TRAPS = ['🍎', '🍏', '🍅', '🍒', '🔴', '🟠', '🧡', '❤️']; // poslednja runda: sve „crveno-okruglo“

export function start(ctx) {
  ctx.state.game = { id: 'memory', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: LENGTHS.length, step: 'intro' };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

let secret = [];

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  const trap = g.round === g.rounds;
  const pool = trap ? TRAPS : NORMAL;
  secret = Array.from({ length: LENGTHS[g.round - 1] }, () => pool[Math.floor(Math.random() * pool.length)]);
  Object.assign(g, { trap, pool: shuffle(pool), show: secret, answers: {}, result: null, step: 'show' });
  g.ids = ctx.activePlayers().map((p) => p.id);
  stopTimer(g);
  ctx.sound('go');
  ctx.broadcast();
  ctx.after(secret.length * SHOW_PER_SYMBOL + 800, () => askRound(ctx, g.round));
}

function askRound(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round) return;
  g.show = null; // niz se više ne šalje — sad se pamti
  g.length = secret.length;
  g.step = 'answer';
  startTimer(ctx, g, ANSWER_MS);
  ctx.sound('fake');
  ctx.broadcast();
  ctx.after(ANSWER_MS, () => reveal(ctx, round));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'seq' || g.step !== 'answer' || payload.nonce !== g.nonce || payload.round !== g.round || !g.ids.includes(from) || from in g.answers) return;
  const seq = Array.isArray(payload.seq) ? payload.seq.slice(0, secret.length).map(String) : [];
  g.answers[from] = seq;
  ctx.sound('pass');
  if (g.ids.every((id) => id in g.answers || !ctx.player(id)?.connected)) reveal(ctx, g.round);
  else ctx.broadcast();
}

function reveal(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'answer') return;
  ctx.clearTimers();
  stopTimer(g);
  const rows = g.ids.map((id) => {
    const seq = g.answers[id] ?? [];
    const hits = secret.filter((s, i) => seq[i] === s).length;
    const perfect = hits === secret.length;
    return { id, seq, hits, perfect, pts: perfect ? 2 : hits * 2 >= secret.length ? 1 : 0 };
  }).sort((a, b) => b.pts - a.pts);
  for (const r of rows) {
    const p = ctx.player(r.id);
    if (p) p.score += r.pts;
  }
  g.show = secret;
  g.result = rows;
  g.step = 'reveal';
  ctx.sound('end');
  ctx.broadcast();
  ctx.after(7000, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

const strip = (seq, cls = '') => `<div class="sym-row ${cls}">${seq.map((s) => `<span class="sym">${s}</span>`).join('')}</div>`;

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, L(`${g.rounds} runde · nizovi od ${LENGTHS[0]} do ${LENGTHS[LENGTHS.length - 1]} simbola · poslednja runda ima zamke`, `${g.rounds} rounds · sequences of ${LENGTHS[0]} to ${LENGTHS[LENGTHS.length - 1]} symbols · the last round has traps`));
  const label = `<div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}${g.trap ? L(' · 😈 zamke', ' · 😈 traps') : ''}</div>`;
  if (g.step === 'show') {
    return `<section class="talk-live">${label}<h1>${L('Zapamti!', 'Remember!')}</h1>${strip(g.show, 'big')}</section>`;
  }
  if (g.step === 'answer') {
    return `
      <section class="talk-live">${label}
        <h1>${L('Ponovi na telefonu 🧠', 'Repeat it on your phone 🧠')}</h1>
        ${strip(Array(g.length).fill('❔'), 'big')}
        ${timerHost(g)}
        <p class="muted">${L('Poslalo', 'Sent')}: ${Object.keys(g.answers).length}/${g.ids.length}</p>
      </section>`;
  }
  return `
    <section class="talk-live">${label}
      ${strip(g.show, 'big')}
      <ol class="results">${g.result.map((r, i) => `
        <li class="result-row" style="--i:${i}">
          <span class="place">${i + 1}</span><span class="avatar">${P(players, r.id)?.avatar ?? ''}</span>
          <span class="name">${esc(P(players, r.id)?.name ?? '')} ${r.perfect ? `<span class="tag-pill lion">🧠 ${L('savršeno', 'perfect')}</span>` : ''}</span>
          <span class="ms seq-small">${r.seq.map((s, k) => `<span class="${s === g.show[k] ? 'ok' : 'bad'}">${s}</span>`).join('') || '—'}</span>
          <span class="pts ${r.pts ? 'plus' : ''}">+${r.pts}</span>
        </li>`).join('')}</ol>
    </section>`;
}

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  if (g.step === 'intro') return introPhone(meta, L('Gledaj tablu dok se niz prikazuje!', 'Watch the board while the sequence shows!'));
  const key = `${g.nonce}:${g.round}`;
  if (local.key !== key) { local.key = key; local.seq = []; local.sent = false; }
  if (g.step === 'show') {
    return `<section class="tap-zone intro"><div class="huge">👀</div><h2>${L('Gledaj tablu i pamti!', 'Watch the board and remember!')}</h2><p class="muted">${g.trap ? L('Pažljivo — simboli su slični 😈', 'Careful — the symbols look alike 😈') : ''}</p></section>`;
  }
  if (g.step === 'answer') {
    if (g.answers?.[id] || local.sent) {
      return `<section class="tap-zone intro"><div class="huge">🤞</div>${strip(g.answers?.[id] ?? local.seq)}<p class="muted">${L('Čekamo ostale…', 'Waiting for the others…')}</p>${timerPhone(g, local)}</section>`;
    }
    return `
      <section class="tap-zone talk-phone">
        <h2>${L('Ponovi niz', 'Repeat it')} (${local.seq.length}/${g.length})</h2>
        ${timerPhone(g, local)}
        <div class="sym-row slots">${Array.from({ length: g.length }, (_, i) => `<span class="sym">${local.seq[i] ?? '·'}</span>`).join('')}</div>
        <div class="sym-pad">${g.pool.map((s) => `<button class="sym-btn" data-g="sym" data-v="${s}">${s}</button>`).join('')}</div>
        <div class="word-actions"><button class="btn" data-g="back">⌫</button><button class="btn" data-g="clear">✖</button><button class="btn primary" data-g="send" ${local.seq.length === g.length ? '' : 'disabled'}>${L('Pošalji', 'Send')}</button></div>
      </section>`;
  }
  const r = g.result.find((x) => x.id === id);
  return `
    <section class="tap-zone result">
      <div class="huge">${r?.perfect ? '🧠' : r?.hits ? '🙂' : '🫠'}</div>
      ${strip(g.show)}
      <h2>${r ? L(`${r.hits}/${g.show.length} na pravom mestu`, `${r.hits}/${g.show.length} in the right spot`) : L('Nisi poslao/la', 'You didn\'t send one')}</h2>
      <p class="pts-big">+${r?.pts ?? 0}</p>
    </section>`;
}

export function playerTap(pc, event) {
  const btn = event?.target?.closest?.('[data-g]');
  const g = pc.state.game;
  if (!btn || g.step !== 'answer') return;
  const { local } = pc;
  const what = btn.dataset.g;
  if (what === 'sym' && local.seq.length < g.length) local.seq.push(btn.dataset.v);
  if (what === 'back') local.seq.pop();
  if (what === 'clear') local.seq = [];
  if (what === 'send' && local.seq.length === g.length) {
    local.sent = true;
    pc.send('seq', { nonce: g.nonce, round: g.round, seq: local.seq });
  }
  pc.render();
}
