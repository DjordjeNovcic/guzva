// 🧠 Memorija
// TV pali simbole JEDAN PO JEDAN (kao Simon), svaki sa svojim tonom. Na telefonu ponovi tačan redosled.
// Svaka runda je duža, a u poslednjoj su simboli namerno slični (zamke 😈).
// Poeni: ceo niz tačno +2, skoro tačno (najviše 2 simbola van reda — fali, višak ili zamena) +1.
import { esc, shuffle } from '../ui.js';
import { L } from '../i18n.js';
import { P, intro, introPhone, resultsAttrs, revealSound, startTimer, stopTimer, timerHost, timerPhone } from './common.js';

export const meta = {
  id: 'memory',
  get name() { return L('Memorija', 'Memory'); },
  emoji: '🧠',
  blitz: true,
  get rules() {
    return L(
      'Simboli se pale na tabli <b>jedan po jedan</b>, svaki sa svojim tonom. Zapamti redosled i ponovi ga na telefonu. Ceo niz tačno <b>+2</b>, skoro tačno (najviše 2 simbola van reda) <b>+1</b>.',
      'Symbols light up on the board <b>one by one</b>, each with its own tone. Memorise the order and repeat it on your phone. Whole sequence right <b>+2</b>, nearly right (at most 2 symbols out of order) <b>+1</b>.',
    );
  },
};

const LENGTHS = [4, 5, 6, 7, 7];
const FLASH_ON = 650;  // koliko simbol svetli (ms)
const FLASH_OFF = 220; // pauza između dva simbola (da se vidi i kad se isti simbol ponovi)
const ANSWER_MS = 25000;
const NORMAL = ['🍎', '🚗', '⭐', '🐶', '🎈', '🌙', '🔑', '🍕'];
const TRAPS = ['🍎', '🍏', '🍅', '🍒', '🔴', '🟠', '🧡', '❤️']; // poslednja runda: sve „crveno-okruglo“
const TONES = [523, 587, 659, 784, 880, 988, 1047, 1175]; // svaki simbol ima svoj ton (kao Simon)

export function start(ctx) {
  ctx.state.game = { id: 'memory', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: LENGTHS.length, step: 'intro' };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  const trap = g.round === g.rounds;
  const pool = trap ? TRAPS : NORMAL;
  const secret = Array.from({ length: LENGTHS[g.round - 1] }, () => pool[Math.floor(Math.random() * pool.length)]);
  // _secret i _answers su tajni (ne idu telefonima); tabla pali jedan po jedan simbol (g.flash).
  Object.assign(g, { trap, pool: shuffle(pool), _secret: secret, _answers: {}, sent: [], length: secret.length, flash: null, show: null, result: null, step: 'show' });
  g.ids = ctx.activePlayers().map((p) => p.id);
  stopTimer(g);
  ctx.broadcast();
  const round = g.round;
  secret.forEach((sym, i) => {
    const at = 700 + i * (FLASH_ON + FLASH_OFF);
    ctx.after(at, () => {
      if (g.round !== round || g.step !== 'show') return;
      g.flash = { i, sym };
      ctx.sound('blip', { freq: TONES[pool.indexOf(sym)] ?? 660 });
      ctx.broadcast();
    });
    ctx.after(at + FLASH_ON, () => {
      if (g.round !== round || g.step !== 'show') return;
      g.flash = { i: -1, done: i + 1 };
      ctx.broadcast();
    });
  });
  ctx.after(700 + secret.length * (FLASH_ON + FLASH_OFF) + 300, () => askRound(ctx, round));
}

function askRound(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round) return;
  g.flash = null;
  g.step = 'answer';
  startTimer(ctx, g, ANSWER_MS);
  ctx.sound('count'); // neutralan znak (ne zujalica za grešku)
  ctx.broadcast();
  ctx.after(ANSWER_MS, () => reveal(ctx, round));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'seq' || g.step !== 'answer' || payload.nonce !== g.nonce || payload.round !== g.round || !g.ids.includes(from) || from in g._answers) return;
  const seq = Array.isArray(payload.seq) ? payload.seq.slice(0, g._secret.length).map(String) : [];
  g._answers[from] = seq;
  g.sent = Object.keys(g._answers);
  ctx.sound('pass');
  if (g.ids.every((id) => id in g._answers || !ctx.player(id)?.connected)) reveal(ctx, g.round);
  else ctx.broadcast();
}

// Najduži zajednički podniz (redosled isti, ne mora uzastopno): jedan izostavljen ili ubačen
// simbol ne kvari ceo ostatak niza. Vraća dužinu i koja mesta u odgovoru „pogađaju“.
export function matchSeq(secret, seq) {
  const n = secret.length; const m = seq.length;
  const t = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) t[i][j] = secret[i] === seq[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  }
  const ok = Array(m).fill(false);
  for (let i = 0, j = 0; i < n && j < m;) {
    if (secret[i] === seq[j]) { ok[j] = true; i += 1; j += 1; } else if (t[i + 1][j] >= t[i][j + 1]) i += 1; else j += 1;
  }
  return { hits: t[0][0], ok };
}

export const pointsFor = (secret, seq) => {
  const { hits } = matchSeq(secret, seq);
  const perfect = seq.length === secret.length && seq.every((s, i) => s === secret[i]);
  return { hits, perfect, pts: perfect ? 2 : seq.length && hits >= secret.length - 2 ? 1 : 0 };
};

function reveal(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'answer') return;
  ctx.clearTimers();
  stopTimer(g);
  const secret = g._secret;
  const rows = g.ids.map((id) => {
    const seq = g._answers[id] ?? [];
    const { hits, perfect, pts } = pointsFor(secret, seq);
    return { id, seq, ok: matchSeq(secret, seq).ok, hits, perfect, pts };
  }).sort((a, b) => b.pts - a.pts || b.hits - a.hits);
  for (const r of rows) {
    const p = ctx.player(r.id);
    if (p) p.score += r.pts;
  }
  g.show = secret;
  g.result = rows;
  g.step = 'reveal';
  revealSound(ctx, rows.length);
  ctx.broadcast();
  ctx.after(Math.max(4000, 1800 + rows.length * 380), () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

const strip = (seq, cls = '') => `<div class="sym-row ${cls}">${seq.map((s) => `<span class="sym">${s}</span>`).join('')}</div>`;

// Tabla dok se niz pali: prazna mesta, upaljeno samo trenutno (prošli se gase — sve je u glavi).
function flashRow(g) {
  const f = g.flash ?? { i: -1 };
  return `<div class="sym-row big mem-flash">${Array.from({ length: g.length }, (_, k) => (k === f.i
    ? `<span class="sym on" data-key="f${g.round}-${k}" data-i="${k}">${f.sym}</span>`
    : `<span class="sym off ${k < (f.done ?? f.i) ? 'was' : ''}">${k + 1}</span>`)).join('')}</div>`;
}

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, L(`${g.rounds} runde · nizovi od ${LENGTHS[0]} do ${LENGTHS[LENGTHS.length - 1]} simbola · poslednja runda ima zamke`, `${g.rounds} rounds · sequences of ${LENGTHS[0]} to ${LENGTHS[LENGTHS.length - 1]} symbols · the last round has traps`));
  const label = `<div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}${g.trap ? L(' · 😈 zamke', ' · 😈 traps') : ''}</div>`;
  if (g.step === 'show') {
    return `<section class="talk-live">${label}<h1>${L('Zapamti!', 'Remember!')}</h1>${flashRow(g)}</section>`;
  }
  if (g.step === 'answer') {
    return `
      <section class="talk-live">${label}
        <h1>${L('Ponovi na telefonu 🧠', 'Repeat it on your phone 🧠')}</h1>
        ${strip(Array(g.length).fill('❔'), 'big')}
        ${timerHost(g)}
        <p class="muted">${L('Poslalo', 'Sent')}: ${g.sent.length}/${g.ids.length}</p>
      </section>`;
  }
  return `
    <section class="talk-live">${label}
      ${strip(g.show, 'big mem-answer')}
      <ol ${resultsAttrs(g.result.length)}>${g.result.map((r, i) => `
        <li class="result-row" style="--i:${i}">
          <span class="place">${i + 1}</span><span class="avatar">${P(players, r.id)?.avatar ?? ''}</span>
          <span class="name">${esc(P(players, r.id)?.name ?? '')} ${r.perfect ? `<span class="tag-pill lion">🧠 ${L('savršeno', 'perfect')}</span>` : ''}</span>
          <span class="ms seq-small">${r.seq.map((s, k) => `<span class="${r.ok[k] ? 'ok' : 'bad'}">${s}</span>`).join('') || '—'}</span>
          <span class="pts ${r.pts ? 'plus' : ''}">+${r.pts}</span>
        </li>`).join('')}</ol>
    </section>`;
}

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  if (g.step === 'intro') return introPhone(meta, L('Gledaj tablu dok se simboli pale!', 'Watch the board while the symbols light up!'));
  const key = `${g.nonce}:${g.round}`;
  if (local.key !== key) { local.key = key; local.seq = []; local.sent = false; }
  if (g.step === 'show') {
    const n = g.flash ? (g.flash.i >= 0 ? g.flash.i + 1 : g.flash.done ?? 0) : 0;
    return `<section class="tap-zone intro"><div class="huge">👀</div><h2>${L('Gledaj tablu i pamti!', 'Watch the board and remember!')}</h2>
      <p class="mem-count">${n}/${g.length}</p><p class="muted">${g.trap ? L('Pažljivo — simboli su slični 😈', 'Careful — the symbols look alike 😈') : ''}</p></section>`;
  }
  if (g.step === 'answer') {
    if (g.sent?.includes(id) || local.sent) {
      return `<section class="tap-zone intro"><div class="huge">🤞</div>${strip(local.seq)}<p class="muted">${L('Čekamo ostale…', 'Waiting for the others…')}</p>${timerPhone(g, local)}</section>`;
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
      <div class="huge">${r?.perfect ? '🧠' : r?.pts ? '🙂' : '🫠'}</div>
      ${strip(g.show)}
      <h2>${r ? (r.perfect ? L('Savršeno!', 'Perfect!') : L(`${r.hits}/${g.show.length} u dobrom redosledu`, `${r.hits}/${g.show.length} in the right order`)) : L('Nisi poslao/la', 'You didn\'t send one')}</h2>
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
