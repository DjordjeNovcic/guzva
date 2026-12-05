// 🧠 Memorija
// TV pali simbole JEDAN PO JEDAN (kao Simon), svaki sa svojim tonom. Na telefonu ponovi tačan redosled.
// Raznolikost: svaka runda ima drugu temu simbola (životinje, hrana, strelice, satovi, mesec…),
// nasumičnu dužinu niza, brzinu paljenja i veličinu table — i poneki preokret (munjevito, dva puta),
// da se igra ne može naučiti napamet.
// Poeni: ceo niz tačno +2, skoro tačno (najviše 2 simbola van reda — kod kratkih nizova 1) +1.
import { esc, shuffle } from '../ui.js';
import { L } from '../i18n.js';
import { P, intro, introPhone, pickFresh, pickTwists, randPick, randStep, reactBar, resultsAttrs, revealSound, since, startTimer, stopTimer, timerHost, timerPhone, twistBadge } from './common.js';
import { comicBurst } from '../art/c2-fx.js';

export const meta = {
  id: 'memory',
  get name() { return L('Memorija', 'Memory'); },
  emoji: '🧠',
  blitz: true,
  get rules() {
    return L(
      'Na tabli se na par sekundi pokaže <b>niz simbola</b>. Zapamti ga i ponovi na telefonu. Ceo niz tačno <b>+2</b>, skoro tačno (najviše 2 simbola van reda) <b>+1</b>.',
      'A <b>row of symbols</b> shows on the board for a few seconds. Memorise it and repeat it on your phone. Whole sequence right <b>+2</b>, nearly right (at most 2 symbols out of order) <b>+1</b>.',
    );
  },
};

const ROUNDS = 5;
const ANSWER_MS = 25000;
// Teme simbola (svaka runda druga). Nijedan simbol ne sme da „sadrži“ drugi (npr. bez boja kože i ZWJ nizova).
const THEMES = {
  animals: ['🐶', '🐱', '🐭', '🐰', '🦊', '🐻', '🐼', '🐸', '🐵', '🐷', '🐮', '🦁'],
  food: ['🍎', '🍌', '🍇', '🍕', '🍔', '🍩', '🧀', '🥕', '🍉', '🍪', '🌽', '🍓'],
  faces: ['😀', '😂', '😍', '😎', '😡', '😱', '😴', '🤢', '🤔', '😜', '🥶', '🤠'],
  arrows: ['⬆️', '⬇️', '⬅️', '➡️', '↗️', '↘️', '↙️', '↖️'],
  colours: ['🔴', '🟠', '🟡', '🟢', '🔵', '🟣', '🟤', '⚫', '⚪'],
  numbers: ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣'],
  sports: ['⚽', '🏀', '🏈', '⚾', '🎾', '🏐', '🏓', '🎱', '🥊', '⛳'],
  vehicles: ['🚗', '🚕', '🚌', '🚑', '🚒', '🚓', '🚜', '🚲', '🚀', '🚂'],
  weather: ['☀️', '🌧️', '⛄', '🌈', '⚡', '🌪️', '❄️', '🌙', '⭐', '☁️'],
  objects: ['🔑', '🎈', '📱', '⏰', '🎁', '💡', '🔔', '🎸', '📚', '🧲'],
  hands: ['👍', '👎', '👌', '✌️', '🤞', '🤘', '👋', '✊', '🤙'],
  squares: ['🟥', '🟧', '🟨', '🟩', '🟦', '🟪', '🟫', '⬛', '⬜'],
};

// 🌀 Preokreti (prvi je klasika). Tekst preko gettera — L() ne sme na vrhu modula.
export const TWISTS = [
  { id: 'classic', weight: 3, emoji: '🧠', get name() { return L('Klasika', 'Classic'); }, get hint() { return ''; } },
  { id: 'fast', emoji: '⚡', get name() { return L('Brzo gledanje', 'Quick look'); }, get hint() { return L('Niz se vidi kraće nego inače', 'The row shows for less time than usual'); } },
]
const twistOf = (g) => TWISTS.find((t) => t.id === g.twist) ?? TWISTS[0];

// Online: niz se pokazuje i na samom telefonu (krupnije) — tabla tek za objavu rezultata.
export const boardSteps = /^reveal$/;

export function start(ctx) {
  const twists = pickTwists('memory', TWISTS, ROUNDS).map((t) => t.id);
  ctx.state.game = { id: 'memory', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: ROUNDS, step: 'intro', _twists: twists };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

// Parametri runde: tema, simboli na tabli i dužina niza (3–4 u prvoj rundi, do 6 u poslednjoj).
function roundPlan(round) {
  const [theme] = pickFresh('memory:themes', Object.keys(THEMES), 1);
  const len = Math.max(3, Math.min(6, Math.round(randStep(2.6 + round * 0.55, 3.4 + round * 0.55, 0.1))));
  const poolSize = Math.min(THEMES[theme].length, 6);
  return { theme, pool: shuffle(THEMES[theme]).slice(0, poolSize), len };
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  const twist = g._twists[g.round - 1] ?? 'classic';
  const plan = roundPlan(g.round);
  const secret = Array.from({ length: plan.len }, () => randPick(plan.pool));
  // Ceo niz stoji na tabli par sekundi (g.show), pa se sakrije; _want i _answers su tajni.
  Object.assign(g, {
    twist, theme: plan.theme, pool: shuffle(plan.pool), _want: secret, _answers: {}, sent: [],
    length: secret.length, need: secret.length, show: secret, want: null, result: null, step: 'show',
  });
  g.ids = ctx.activePlayers().map((p) => p.id);
  stopTimer(g);
  ctx.sound('go');
  ctx.broadcast();
  const lead = twist === 'classic' ? 0 : 1500; // preokret: malo vremena da se pročita natpis
  const look = secret.length * (twist === 'fast' ? 550 : 950) + 1000;
  const round = g.round;
  ctx.after(lead + look, () => askRound(ctx, round));
}

function askRound(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round) return;
  g.show = null; // niz se više ne vidi — sad se pamti
  g.step = 'answer';
  startTimer(ctx, g, ANSWER_MS);
  ctx.sound('count'); // neutralan znak (ne zujalica za grešku)
  ctx.broadcast();
  ctx.after(ANSWER_MS, () => reveal(ctx, round));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'seq' || g.step !== 'answer' || payload?.nonce !== g.nonce || payload.round !== g.round || !g.ids.includes(from) || Object.hasOwn(g._answers, from)) return;
  // Samo simboli sa table ove runde (bilo šta drugo bi se iscrtalo na tabli i telefonima).
  const seq = Array.isArray(payload.seq) ? payload.seq.slice(0, g._want.length).map(String).filter((s) => g.pool.includes(s)) : [];
  g._answers[from] = seq;
  g.sent = Object.keys(g._answers);
  ctx.sound('pass');
  if (g.ids.every((id) => Object.hasOwn(g._answers, id) || !ctx.player(id)?.connected)) reveal(ctx, g.round);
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

// Skoro tačno: najviše 2 simbola van reda (kod nizova od 4 i kraćih — najviše 1).
export const slack = (n) => (n <= 4 ? 1 : 2);
export const pointsFor = (secret, seq) => {
  const { hits } = matchSeq(secret, seq);
  const perfect = seq.length === secret.length && seq.every((s, i) => s === secret[i]);
  return { hits, perfect, pts: perfect ? 2 : seq.length && hits >= secret.length - slack(secret.length) ? 1 : 0 };
};

function reveal(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'answer') return;
  ctx.clearTimers();
  stopTimer(g);
  const want = g._want;
  const rows = g.ids.map((id) => {
    const seq = g._answers[id] ?? [];
    const { hits, perfect, pts } = pointsFor(want, seq);
    return { id, seq, ok: matchSeq(want, seq).ok, hits, perfect, pts };
  }).sort((a, b) => b.pts - a.pts || b.hits - a.hits);
  for (const r of rows) {
    const p = ctx.player(r.id);
    if (p) p.score += r.pts;
  }
  g.want = want;
  g.result = rows;
  g.step = 'reveal';
  revealSound(ctx, rows.length);
  ctx.broadcast();
  ctx.after(Math.max(4000, 1800 + rows.length * 380), () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

const strip = (seq, cls = '') => `<div class="sym-row ${cls}">${seq.map((s, k) => `<span class="sym" style="--k:${k}">${esc(s)}</span>`).join('')}</div>`;

const labelOf = (g) => `<div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>`;

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, L(`${g.rounds} runde · svaka runda druga tema i malo duži niz`, `${g.rounds} rounds · a new theme and a slightly longer row each time`));
  const tw = twistOf(g);
  const head = `${labelOf(g)}${twistBadge(tw, g.step === 'show')}`;
  if (g.step === 'show') {
    return `<section class="talk-live" data-twist="${g.twist}">${head}<h1>${L('Zapamti!', 'Remember!')}</h1>${strip(g.show ?? [], 'big mem-show')}</section>`;
  }
  if (g.step === 'answer') {
    return `
      <section class="talk-live" data-twist="${g.twist}">${head}
        <h1>${L('Ponovi na telefonu 🧠', 'Repeat it on your phone 🧠')}</h1>
        ${strip(Array(g.need).fill('❔'), `big ${g.need > 7 ? 'long' : ''}`)}
        ${timerHost(g)}
        <p class="muted">${L('Poslalo', 'Sent')}: ${g.sent.length}/${g.ids.length}</p>
        <ul class="player-row mem-sent">${g.ids.map((id) => `<li class="player-chip ${g.sent.includes(id) ? 'cashed' : ''}"><span class="avatar">${P(players, id)?.avatar ?? ''}</span><span class="name">${esc(P(players, id)?.name ?? '')}</span><span>${g.sent.includes(id) ? '✅' : '🤔'}</span></li>`).join('')}</ul>
      </section>`;
  }
  return `
    <section class="talk-live mem-reveal" data-twist="${g.twist}">${head}
      ${strip(g.want, `big mem-answer ${g.want.length > 7 ? 'long' : ''}`)}
      <ol ${resultsAttrs(g.result.length)}>${g.result.map((r, i) => `
        <li class="result-row ${r.perfect ? 'perfect' : ''}" style="--i:${i}">
          <span class="place">${i + 1}</span><span class="avatar">${P(players, r.id)?.avatar ?? ''}</span>
          <span class="name">${esc(P(players, r.id)?.name ?? '')} ${r.perfect ? `<span class="tag-pill lion">🧠 ${L('savršeno', 'perfect')}</span>` : ''}</span>
          <span class="ms seq-small">${r.seq.map((s, k) => `<span class="${r.ok[k] ? 'ok' : 'bad'}" style="--k:${k}">${esc(s)}</span>`).join('') || '—'}</span>
          <span class="pts ${r.pts ? 'plus' : ''}">+${r.pts}</span>
        </li>`).join('')}</ol>
    </section>`;
}

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  if (g.step === 'intro') return introPhone(meta, pc.state.online ? L('Niz se pokaže na par sekundi — zapamti ga!', 'The row shows for a few seconds — remember it!') : L('Gledaj tablu dok se niz pokazuje!', 'Watch the board while the row shows!'));
  const tw = twistOf(g);
  const key = `${g.nonce}:${g.round}`;
  if (local.key !== key) { local.key = key; local.seq = []; local.sent = false; local.pad = null; local.hitSym = null; }
  if (!g.ids?.includes(id)) {
    return `<section class="tap-zone intro"><div class="huge">🍿</div><h2>${L('Igraš od sledeće runde', 'You’re in from the next round')}</h2>${reactBar(L('Navijaj:', 'Cheer:'))}</section>`;
  }
  if (g.step === 'show') {
    // Online: niz krupno na telefonu. Uz TV: gledaj tablu (zato je i ima).
    return pc.state.online && g.show
      ? `<section class="tap-zone intro mem-show-phone">${twistBadge(tw, true)}<h2>${L('Zapamti!', 'Remember!')}</h2>${strip(g.show, 'big mem-show')}</section>`
      : `<section class="tap-zone intro"><div class="huge">👀</div>${twistBadge(tw, true)}<h2>${L('Gledaj tablu i pamti!', 'Watch the board and remember!')}</h2></section>`;
  }
  if (g.step === 'answer') {
    if (g.sent?.includes(id) || local.sent) {
      return `<section class="tap-zone intro"><div class="huge">🤞</div>${strip(local.seq)}<p class="muted">${L('Čekamo ostale…', 'Waiting for the others…')}</p>${timerPhone(g, local)}</section>`;
    }
    local.pad ??= [...g.pool];
    return `
      <section class="tap-zone talk-phone mem-phone">
        <h2>${L('Ponovi niz', 'Repeat it')} (${local.seq.length}/${g.need})</h2>
        ${twistBadge(tw)}
        ${timerPhone(g, local)}
        <div class="sym-row slots">${Array.from({ length: g.need }, (_, i) => `<span class="sym ${local.seq[i] != null ? 'full' : i === local.seq.length ? 'next' : ''} ${i === local.seq.length - 1 ? 'last' : ''}" ${i === local.seq.length - 1 ? `style="--since:${since(local, 'slot', `${key}:${local.seq.length}`)}"` : ''}>${local.seq[i] != null ? esc(local.seq[i]) : '·'}</span>`).join('')}</div>
        <div class="sym-pad">${local.pad.map((s) => `<button class="sym-btn ${local.hitSym?.v === s ? 'hit' : ''}" data-g="sym" data-v="${esc(s)}" ${local.hitSym?.v === s ? `style="--since:${since(local, 'key', `${key}:${local.hitSym.n}`)}"` : ''}>${esc(s)}</button>`).join('')}</div>
        <div class="word-actions"><button class="btn" data-g="back">⌫</button><button class="btn" data-g="clear">✖</button><button class="btn primary" data-g="send" ${local.seq.length === g.need ? '' : 'disabled'}>${L('Pošalji', 'Send')}</button></div>
      </section>`;
  }
  const r = g.result.find((x) => x.id === id);
  // Poređenje red po red: gore tačan niz, dole moj — sa pečatima ✔/✘.
  const mineRow = r?.seq?.length ? `<div class="sym-row mem-mine">${r.seq.map((s, k) => `<span class="sym ${r.ok[k] ? 'ok' : 'bad'}" style="--k:${k}">${esc(s)}</span>`).join('')}</div>` : '';
  return `
    <section class="tap-zone result mem-result ${r?.perfect ? 'perfect' : r?.pts ? 'near' : 'miss'}">
      <div class="huge">${r?.perfect ? `${comicBurst('', { cls: 'stay back' })}<span>🧠</span>` : r?.pts ? '🙂' : '🫠'}</div>
      ${strip(g.want, 'mem-want')}
      ${mineRow}
      <h2>${r ? (r.perfect ? L('Savršeno!', 'Perfect!') : L(`${r.hits}/${g.want.length} u dobrom redosledu`, `${r.hits}/${g.want.length} in the right order`)) : L('Nisi poslao/la', 'You didn\'t send one')}</h2>
      <p class="pts-big">+${r?.pts ?? 0}</p>
    </section>`;
}

export function playerTap(pc, event) {
  const btn = event?.target?.closest?.('[data-g]');
  const g = pc.state.game;
  if (!btn || g.step !== 'answer' || !g.ids?.includes(pc.id)) return;
  const { local } = pc;
  const what = btn.dataset.g;
  if (what === 'sym' && local.seq.length < g.need) {
    local.seq.push(btn.dataset.v);
    // Taster „odskoči“ posle dodira (ekran se crta iznova, pa :active ne bi stigao da se vidi).
    local.hitSym = { v: btn.dataset.v, n: (local.hitSym?.n ?? 0) + 1 };
  }
  if (what === 'back') local.seq.pop();
  if (what === 'clear') local.seq = [];
  if (what === 'send' && local.seq.length === g.need) {
    local.sent = true;
    pc.send('seq', { nonce: g.nonce, round: g.round, seq: local.seq });
  }
  pc.render();
}

// 🏅 Lični rekord (stats.js): najduži niz ponovljen bez greške.
export function record(g, id) {
  if (g?.step !== 'reveal') return null;
  const r = g.result?.find((x) => x.id === id);
  return r?.perfect && g.want?.length ? { id: 'memory', v: g.want.length, low: false } : null;
}

// 🤖 Robot („Probaj sam“): pamti niz, ali svaki simbol pogreši u oko 15% slučajeva.
export function bot(ctx, id, act) {
  const g = ctx.state.game;
  if (g?.step !== 'answer' || !g.ids.includes(id) || Object.hasOwn(g._answers, id)) return;
  const seq = g._want.map((s) => (Math.random() < 0.15 ? randPick(g.pool) : s));
  const round = g.round;
  act(`r${round}`, (2500 + Math.random() * 4000) * ctx.speed, () => onMessage(ctx, id, 'seq', { nonce: g.nonce, round, seq }));
}
