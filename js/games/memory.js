// 🧠 Memorija
// TV pali simbole JEDAN PO JEDAN (kao Simon), svaki sa svojim tonom. Na telefonu ponovi tačan redosled.
// Raznolikost: svaka runda ima drugu temu simbola (životinje, hrana, strelice, satovi, mesec…),
// nasumičnu dužinu niza, brzinu paljenja i veličinu table — i često preokret (unazad, svaki drugi,
// sve odjednom, blizanci, tabla se meša…), da se igra ne može naučiti napamet.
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
      'Simboli se pale na tabli <b>jedan po jedan</b>, svaki sa svojim tonom. Zapamti redosled i ponovi ga na telefonu. Ceo niz tačno <b>+2</b>, skoro tačno (najviše 2 simbola van reda) <b>+1</b>.',
      'Symbols light up on the board <b>one by one</b>, each with its own tone. Memorise the order and repeat it on your phone. Whole sequence right <b>+2</b>, nearly right (at most 2 symbols out of order) <b>+1</b>.',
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
// Teme „blizanaca“: simboli koji liče jedan na drugi (preokret 😈 Blizanci).
const TWINS = {
  red: ['🍎', '🍅', '🍒', '🍓', '🔴', '❤️', '🌹', '🎈'],
  moons: ['🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘'],
  clocks: ['🕐', '🕑', '🕒', '🕓', '🕔', '🕕', '🕖', '🕗', '🕘'],
  hearts: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍'],
  cats: ['😺', '😸', '😹', '😻', '😼', '😽', '🙀', '😿', '😾'],
};
const TONES = [523, 587, 659, 698, 784, 880, 988, 1047, 1175, 1319]; // svaki simbol table ima svoj ton (kao Simon)

// 🌀 Preokreti (prvi je klasika). Tekst preko gettera — L() ne sme na vrhu modula.
export const TWISTS = [
  { id: 'classic', weight: 3, emoji: '🧠', get name() { return L('Klasika', 'Classic'); }, get hint() { return ''; } },
  { id: 'reverse', emoji: '🔙', get name() { return L('Unazad!', 'Backwards!'); }, get hint() { return L('Ponovi niz od poslednjeg ka prvom', 'Repeat the sequence from last to first'); } },
  { id: 'odd', emoji: '✂️', get name() { return L('Svaki drugi', 'Every other one'); }, get hint() { return L('Ponovi samo 1., 3., 5.… simbol', 'Repeat only the 1st, 3rd, 5th… symbol'); } },
  { id: 'fast', emoji: '⚡', get name() { return L('Munjevito', 'Lightning'); }, get hint() { return L('Simboli trepću duplo brže', 'The symbols flash twice as fast'); } },
  { id: 'double', emoji: '🔁', get name() { return L('Dva puta', 'Twice'); }, get hint() { return L('Duži niz, ali se prikaže dvaput (drugi put brže)', 'A longer sequence, shown twice (faster the second time)'); } },
  { id: 'twins', emoji: '😈', get name() { return L('Blizanci', 'Twins'); }, get hint() { return L('Simboli su skoro isti — gledaj pažljivo', 'The symbols look almost the same — look closely'); } },
  { id: 'shuffle', emoji: '🔀', get name() { return L('Mešalica', 'Shuffler'); }, get hint() { return L('Dugmad na telefonu se mešaju posle svakog dodira', 'The buttons on your phone reshuffle after every tap'); } },
  { id: 'blind', emoji: '🙈', get name() { return L('Naslepo', 'Blindfolded'); }, get hint() { return L('Na telefonu ne vidiš šta si već ukucao/la', 'Your phone won’t show what you already typed'); } },
  { id: 'glance', emoji: '📸', get name() { return L('Jedan pogled', 'One glance'); }, get hint() { return L('Ceo niz bljesne odjednom — pa nestane', 'The whole sequence flashes at once — then it’s gone'); } },
];
const twistOf = (g) => TWISTS.find((t) => t.id === g.twist) ?? TWISTS[0];

export function start(ctx) {
  const twists = pickTwists('memory', TWISTS, ROUNDS).map((t) => t.id);
  ctx.state.game = { id: 'memory', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: ROUNDS, step: 'intro', _twists: twists };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

// Šta igrač treba da ukuca (posle preokreta).
export function wanted(secret, twist) {
  if (twist === 'reverse') return [...secret].reverse();
  if (twist === 'odd') return secret.filter((_, i) => i % 2 === 0);
  return [...secret];
}

// Parametri runde: tema, broj simbola na tabli, dužina niza i brzina paljenja — sve nasumično.
function roundPlan(round, twist) {
  const twins = twist === 'twins';
  const themes = twins ? TWINS : THEMES;
  const [theme] = pickFresh(twins ? 'memory:twins' : 'memory:themes', Object.keys(themes), 1);
  let len = Math.round(randStep(3.4 + round * 0.8, 4.6 + round * 0.8, 0.1));
  if (twist === 'reverse' || twist === 'twins') len -= 1;
  if (twist === 'double') len += 1;
  if (twist === 'odd') len = Math.max(7, len + 2);
  len = Math.max(4, Math.min(twist === 'odd' ? 11 : 9, len));
  const poolSize = Math.min(themes[theme].length, twins ? randStep(6, 8) : randStep(6, 9));
  const on = twist === 'fast' ? randStep(280, 360, 10) : randStep(460, 780, 10);
  const off = twist === 'fast' ? randStep(90, 130, 10) : randStep(140, 300, 10);
  return { theme, pool: shuffle(themes[theme]).slice(0, poolSize), len, on, off };
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  const twist = g._twists[g.round - 1] ?? 'classic';
  const plan = roundPlan(g.round, twist);
  const secret = Array.from({ length: plan.len }, () => randPick(plan.pool));
  const want = wanted(secret, twist);
  // _secret, _want i _answers su tajni (ne idu telefonima); tabla pali jedan po jedan simbol (g.flash).
  Object.assign(g, {
    twist, theme: plan.theme, pool: shuffle(plan.pool), _secret: secret, _want: want, _answers: {}, sent: [],
    length: secret.length, need: want.length, flash: null, show: null, want: null, result: null, step: 'show', pass: 1,
  });
  g.ids = ctx.activePlayers().map((p) => p.id);
  stopTimer(g);
  ctx.broadcast();
  const round = g.round;
  const tone = (sym) => TONES[plan.pool.indexOf(sym)] ?? 660;
  const lead = twist === 'classic' ? 700 : 2200; // preokret: malo vremena da se pročita natpis
  let t = lead;
  if (twist === 'glance') {
    // Sve odjednom: ceo niz svetli kratko (≈ 0,3 s po simbolu), pa nestane.
    const ms = 500 + secret.length * randStep(260, 340, 10);
    ctx.after(t, () => {
      if (g.round !== round || g.step !== 'show') return;
      g.flash = { all: true };
      ctx.sound('blip', { freq: 880 });
      ctx.broadcast();
    });
    ctx.after(t + ms, () => {
      if (g.round !== round || g.step !== 'show') return;
      g.flash = { i: -1, done: secret.length };
      ctx.broadcast();
    });
    t += ms;
  } else {
    const passes = twist === 'double' ? [[plan.on, plan.off], [Math.round(plan.on * 0.6), Math.round(plan.off * 0.7)]] : [[plan.on, plan.off]];
    passes.forEach(([on, off], p) => {
      if (p > 0) {
        t += 700;
        ctx.after(t - 500, () => { if (g.round === round && g.step === 'show') { g.pass = p + 1; g.flash = null; ctx.broadcast(); } });
      }
      secret.forEach((sym, i) => {
        const at = t + i * (on + off);
        ctx.after(at, () => {
          if (g.round !== round || g.step !== 'show') return;
          g.flash = { i, sym };
          ctx.sound('blip', { freq: tone(sym) });
          ctx.broadcast();
        });
        ctx.after(at + on, () => {
          if (g.round !== round || g.step !== 'show') return;
          g.flash = { i: -1, done: i + 1 };
          ctx.broadcast();
        });
      });
      t += secret.length * (on + off);
    });
  }
  ctx.after(t + 300, () => askRound(ctx, round));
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
  const seq = Array.isArray(payload.seq) ? payload.seq.slice(0, g._want.length).map(String) : [];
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
  g.show = g._secret;
  g.want = want;
  g.result = rows;
  g.step = 'reveal';
  revealSound(ctx, rows.length);
  ctx.broadcast();
  ctx.after(Math.max(4000, 1800 + rows.length * 380), () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

const strip = (seq, cls = '') => `<div class="sym-row ${cls}">${seq.map((s, k) => `<span class="sym" style="--k:${k}">${s}</span>`).join('')}</div>`;

// Tabla dok se niz pali: prazna mesta, upaljeno samo trenutno (prošli se gase — sve je u glavi).
// Svako mesto je ISTI element kroz celu rundu (bez data-key): menja mu se samo klasa, pa se okrene samo ta karta.
function flashRow(g) {
  const f = g.flash ?? { i: -1 };
  if (f.all) {
    return `<div class="sym-row big mem-flash all ${g.length > 7 ? 'long' : ''}">${g._secret.map((s, k) => `<span class="sym on" data-i="${k}">${s}</span>`).join('')}</div>`;
  }
  return `<div class="sym-row big mem-flash ${g.length > 7 ? 'long' : ''}">${Array.from({ length: g.length }, (_, k) => (k === f.i
    ? `<span class="sym on" data-i="${k}">${f.sym}</span>`
    : `<span class="sym off ${k < (f.done ?? f.i) ? 'was' : ''} ${g.twist === 'odd' && k % 2 === 0 ? 'odd' : ''}">${k + 1}</span>`)).join('')}</div>`;
}

const labelOf = (g) => `<div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>`;

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, L(`${g.rounds} runde · svaka runda druga tema, dužina i brzina · i poneki preokret 🌀`, `${g.rounds} rounds · a new theme, length and speed every round · plus the odd twist 🌀`));
  const tw = twistOf(g);
  const head = `${labelOf(g)}${twistBadge(tw, g.step === 'show' && !g.flash)}`;
  if (g.step === 'show') {
    return `<section class="talk-live" data-twist="${g.twist}">${head}<h1>${g.pass > 1 ? L('Još jednom — brže!', 'Once more — faster!') : L('Zapamti!', 'Remember!')}</h1>${flashRow(g)}</section>`;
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
  const changed = g.twist === 'reverse' || g.twist === 'odd';
  return `
    <section class="talk-live mem-reveal" data-twist="${g.twist}">${head}
      ${changed ? `<p class="muted mem-shown">${L('Prikazano', 'Shown')}: ${g.show.join(' ')}</p>` : ''}
      ${strip(g.want, `big mem-answer ${g.want.length > 7 ? 'long' : ''}`)}
      <ol ${resultsAttrs(g.result.length)}>${g.result.map((r, i) => `
        <li class="result-row ${r.perfect ? 'perfect' : ''}" style="--i:${i}">
          <span class="place">${i + 1}</span><span class="avatar">${P(players, r.id)?.avatar ?? ''}</span>
          <span class="name">${esc(P(players, r.id)?.name ?? '')} ${r.perfect ? `<span class="tag-pill lion">🧠 ${L('savršeno', 'perfect')}</span>` : ''}</span>
          <span class="ms seq-small">${r.seq.map((s, k) => `<span class="${r.ok[k] ? 'ok' : 'bad'}" style="--k:${k}">${s}</span>`).join('') || '—'}</span>
          <span class="pts ${r.pts ? 'plus' : ''}">+${r.pts}</span>
        </li>`).join('')}</ol>
    </section>`;
}

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  if (g.step === 'intro') return introPhone(meta, L('Gledaj tablu dok se simboli pale!', 'Watch the board while the symbols light up!'));
  const tw = twistOf(g);
  const key = `${g.nonce}:${g.round}`;
  if (local.key !== key) { local.key = key; local.seq = []; local.sent = false; local.pad = null; local.hitSym = null; }
  if (!g.ids?.includes(id)) {
    return `<section class="tap-zone intro"><div class="huge">🍿</div><h2>${L('Igraš od sledeće runde', 'You’re in from the next round')}</h2>${reactBar(L('Navijaj:', 'Cheer:'))}</section>`;
  }
  if (g.step === 'show') {
    const n = g.flash?.all ? g.length : g.flash ? (g.flash.i >= 0 ? g.flash.i + 1 : g.flash.done ?? 0) : 0;
    return `<section class="tap-zone intro"><div class="huge">👀</div>${twistBadge(tw, true)}<h2>${L('Gledaj tablu i pamti!', 'Watch the board and remember!')}</h2>
      <p class="mem-count">${n}/${g.length}</p></section>`;
  }
  if (g.step === 'answer') {
    if (g.sent?.includes(id) || local.sent) {
      return `<section class="tap-zone intro"><div class="huge">🤞</div>${strip(g.twist === 'blind' ? local.seq.map(() => '❔') : local.seq)}<p class="muted">${L('Čekamo ostale…', 'Waiting for the others…')}</p>${timerPhone(g, local)}</section>`;
    }
    local.pad ??= [...g.pool];
    const blind = g.twist === 'blind';
    return `
      <section class="tap-zone talk-phone mem-phone">
        <h2>${g.twist === 'reverse' ? L('Ponovi UNAZAD', 'Repeat it BACKWARDS') : g.twist === 'odd' ? L('Samo svaki drugi', 'Every other one only') : L('Ponovi niz', 'Repeat it')} (${local.seq.length}/${g.need})</h2>
        ${twistBadge(tw)}
        ${timerPhone(g, local)}
        <div class="sym-row slots">${Array.from({ length: g.need }, (_, i) => `<span class="sym ${local.seq[i] != null ? 'full' : i === local.seq.length ? 'next' : ''} ${i === local.seq.length - 1 ? 'last' : ''}" ${i === local.seq.length - 1 ? `style="--since:${since(local, 'slot', `${key}:${local.seq.length}`)}"` : ''}>${local.seq[i] != null ? (blind ? '❔' : local.seq[i]) : '·'}</span>`).join('')}</div>
        <div class="sym-pad">${local.pad.map((s) => `<button class="sym-btn ${local.hitSym?.v === s ? 'hit' : ''}" data-g="sym" data-v="${s}" ${local.hitSym?.v === s ? `style="--since:${since(local, 'key', `${key}:${local.hitSym.n}`)}"` : ''}>${s}</button>`).join('')}</div>
        <div class="word-actions"><button class="btn" data-g="back">⌫</button><button class="btn" data-g="clear">✖</button><button class="btn primary" data-g="send" ${local.seq.length === g.need ? '' : 'disabled'}>${L('Pošalji', 'Send')}</button></div>
      </section>`;
  }
  const r = g.result.find((x) => x.id === id);
  // Poređenje red po red: gore tačan niz, dole moj — sa pečatima ✔/✘.
  const mineRow = r?.seq?.length ? `<div class="sym-row mem-mine">${r.seq.map((s, k) => `<span class="sym ${r.ok[k] ? 'ok' : 'bad'}" style="--k:${k}">${s}</span>`).join('')}</div>` : '';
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
    local.hitSym = g.twist === 'shuffle' ? null : { v: btn.dataset.v, n: (local.hitSym?.n ?? 0) + 1 };
    if (g.twist === 'shuffle') local.pad = shuffle(g.pool);
  }
  if (what === 'back') local.seq.pop();
  if (what === 'clear') local.seq = [];
  if (what === 'send' && local.seq.length === g.need) {
    local.sent = true;
    pc.send('seq', { nonce: g.nonce, round: g.round, seq: local.seq });
  }
  pc.render();
}
