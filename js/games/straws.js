// 🔥 Šibice
// Svako dobije šibicu tajne dužine (sve su različite), ali je vidi samo OTPRILIKE: „kratka“,
// „srednja“ ili „duga“ (procena je namerno mutna — duga možda i nije najduža). Onda svako odluči:
// zadrži, ili zameni NASLEPO sa nekim. Zamene se izvršavaju redom kojim su poslate, a TV ih na
// kraju odigra jednu po jednu. Na kraju: najduža +3, najkraća −1, ostali +1.
import { esc, shuffle } from '../ui.js';
import { P, intro, introPhone, reactBar, startTimer, stopTimer, timerHost, timerPhone } from './common.js';
import { L } from '../i18n.js';

export const meta = {
  id: 'straws',
  get name() { return L('Šibice', 'Matchsticks'); },
  emoji: '🔥',
  min: 3,
  get rules() { return L('Svako vidi samo <b>svoju šibicu</b>, i to otprilike: kratka, srednja ili duga. Zadrži je ili je <b>zameni naslepo</b> sa nekim. Najduža <b>+3</b>, najkraća <b>−1</b>, ostali <b>+1</b>.', 'Everyone sees only <b>their own matchstick</b>, and only roughly: short, medium or long. Keep it or <b>swap it blind</b> with someone. Longest <b>+3</b>, shortest <b>−1</b>, everyone else <b>+1</b>.'); },
};

const ROUNDS = 3;
const CHOOSE_MS = 25000;
const SWAP_MS = 1300; // jedna zamena na TV-u
const FUZZ = 0.4;     // koliko je procena dužine mutna (deo raspona)

export function start(ctx) {
  ctx.state.game = { id: 'straws', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: ROUNDS, step: 'intro' };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

// Dužina šibice za prikaz (1 = najkraća … n = najduža) → 30–100 %.
export const stickPct = (len, n) => Math.round(30 + ((len - 1) / Math.max(1, n - 1)) * 70);

// Mutna procena: pravi položaj (0–1) ± FUZZ, pa u tri korpe. Najduža je obično „duga“, ali ne uvek,
// a „duga“ može da bude i srednja — zato odluka ima smisla.
export function fuzzyCat(len, n) {
  const q = (len - 1) / Math.max(1, n - 1) + (Math.random() * 2 - 1) * FUZZ;
  return q < 0.34 ? 'short' : q > 0.66 ? 'long' : 'mid';
}
const CAT_PCT = { short: 38, mid: 64, long: 92 };
const catName = (c) => ({ short: L('kratka', 'short'), mid: L('srednja', 'medium'), long: L('duga', 'long') })[c];

function sendStick(ctx, id) {
  const g = ctx.state.game;
  if (g._cats?.[id]) ctx.sendTo(id, 'stick', { nonce: g.nonce, round: g.round, cat: g._cats[id], n: g.ids.length });
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  g.ids = ctx.activePlayers().map((p) => p.id);
  const lens = shuffle(g.ids.map((_, i) => i + 1));
  // Tajne (samo kod domaćina): prave dužine, mutne procene i zamene.
  g._sticks = Object.fromEntries(g.ids.map((id, i) => [id, lens[i]]));
  g._cats = Object.fromEntries(g.ids.map((id) => [id, fuzzyCat(g._sticks[id], g.ids.length)]));
  g._swaps = [];
  Object.assign(g, { step: 'choose', decided: {}, result: null });
  startTimer(ctx, g, CHOOSE_MS);
  ctx.sound('go');
  ctx.broadcast();
  for (const id of g.ids) sendStick(ctx, id);
  ctx.after(CHOOSE_MS, () => reveal(ctx, g.round));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (!g || payload.nonce !== g.nonce || payload.round !== g.round || !g.ids?.includes(from)) return;
  // Telefon koji se osvežio traži svoju šibicu ponovo.
  if (type === 'need-stick') { if (g.step === 'choose') sendStick(ctx, from); return; }
  if (type !== 'decide' || g.step !== 'choose' || g.decided[from]) return;
  const to = payload.with;
  if (to && (!g.ids.includes(to) || to === from)) return;
  g.decided[from] = true;
  if (to) g._swaps.push([from, to]);
  ctx.sound('pass');
  if (g.ids.every((id) => g.decided[id] || !ctx.player(id)?.connected)) reveal(ctx, g.round);
  else ctx.broadcast();
}

// Otkrivanje: prvo svi štapići kako su podeljeni, pa zamene jedna po jedna, pa poeni.
function reveal(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'choose') return;
  ctx.clearTimers();
  stopTimer(g);
  const start = { ...g._sticks };
  const sticks = { ...g._sticks };
  const steps = [{ ...sticks }];
  for (const [a, b] of g._swaps) { [sticks[a], sticks[b]] = [sticks[b], sticks[a]]; steps.push({ ...sticks }); }
  const n = g.ids.length;
  const gained = {};
  for (const id of g.ids) gained[id] = sticks[id] === n ? 3 : sticks[id] === 1 ? -1 : 1;
  g.result = { start, sticks: steps[0], final: sticks, swaps: g._swaps, gained, n, k: 0, done: false, cats: { ...g._cats } };
  g.step = 'reveal';
  ctx.sound('tick');
  ctx.broadcast();
  const r = g.result;
  g._swaps.forEach((_, i) => ctx.after(1600 + i * SWAP_MS, () => {
    if (g.round !== round) return;
    r.k = i + 1;
    r.sticks = steps[i + 1];
    ctx.sound('pass');
    ctx.broadcast();
  }));
  ctx.after(1600 + g._swaps.length * SWAP_MS + 300, () => {
    if (g.round !== round) return;
    r.done = true;
    for (const [id, pts] of Object.entries(gained)) {
      const p = ctx.player(id);
      if (p) p.score += pts;
    }
    ctx.sound('end');
    ctx.broadcast();
    ctx.after(5500, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
  });
}

const stick = (pct, cls = '') => `<div class="stick ${cls}"><div class="stick-head"></div><div class="stick-body" style="height:${pct}%"></div></div>`;
const nameOf = (players, id) => `${P(players, id)?.avatar ?? ''} ${esc(P(players, id)?.name ?? '')}`;

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, L(`${g.rounds} runde · dužinu svoje šibice znaš samo otprilike · zamene idu redom kojim su poslate — i mogu da se ukrste 😈`, `${g.rounds} rounds · you only roughly know your stick's length · swaps happen in the order they're sent — and they can cross 😈`));
  const label = `<div class="round-label">${L('Runda', 'Round')} ${g.round}/${g.rounds}</div>`;
  if (g.step === 'choose') {
    return `
      <section class="talk-live">${label}
        <h1>${L('🔥 Zadržati ili zameniti?', '🔥 Keep or swap?')}</h1>
        <p class="rules">${L('Gledaj svoju šibicu na telefonu — i lica ostalih 😏 · odlučilo', 'Check your matchstick on your phone — and everyone\'s faces 😏 · decided')} ${Object.keys(g.decided).length}/${g.ids.length}</p>
        ${timerHost(g)}
        <div class="sticks-row">${g.ids.map((id) => `<div class="stick-col">${stick(60, 'hidden')}<span>${nameOf(players, id)} ${g.decided[id] ? '✅' : '🤔'}</span></div>`).join('')}</div>
      </section>`;
  }
  const r = g.result;
  const cur = r.k > 0 && !r.done ? r.swaps[r.k - 1] : null;
  const log = r.swaps.length
    ? r.swaps.map(([a, b], i) => `<span class="swap-step ${i < r.k ? 'done' : ''} ${i === r.k - 1 && !r.done ? 'now' : ''}">${i + 1}. ${nameOf(players, a)} ⇄ ${nameOf(players, b)}</span>`).join('')
    : `<span>${L('Niko nije menjao 🤝', 'Nobody swapped 🤝')}</span>`;
  return `
    <section class="talk-live straws-reveal ${r.done ? 'done' : ''}">${label}
      <h2>${r.done ? L('🔥 Ko ima najdužu?', '🔥 Who has the longest?') : r.k ? L(`Zamena ${r.k}/${r.swaps.length}`, `Swap ${r.k}/${r.swaps.length}`) : L('Ovako su podeljene…', 'This is how they were dealt…')}</h2>
      <div class="sticks-row">${g.ids.map((id, i) => `
        <div class="stick-col ${r.done && r.sticks[id] === r.n ? 'long' : ''} ${r.done && r.sticks[id] === 1 ? 'short' : ''} ${cur?.includes(id) ? 'swapping' : ''}" style="--i:${i}" data-start="${r.start[id]}" data-len="${r.sticks[id]}">
          ${stick(stickPct(r.sticks[id], r.n))}
          <span>${nameOf(players, id)}</span>
          <small class="muted">${L('videlo se', 'looked')}: ${catName(r.cats[id])}</small>
          ${r.done ? `<b class="pts ${r.gained[id] > 0 ? 'plus' : 'minus'}">${r.gained[id] > 0 ? '+' : ''}${r.gained[id]}</b>` : ''}
        </div>`).join('')}</div>
      <p class="muted swap-log">${log}</p>
    </section>`;
}

export function onPrivate(pc, type, payload) {
  if (type !== 'stick') return;
  pc.local.stick = { key: `${payload.nonce}:${payload.round}`, cat: payload.cat, n: payload.n };
  if (pc.state?.game?.id === 'straws') pc.render();
}

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  const players = pc.state.players;
  if (g.step === 'intro') return introPhone(meta, L('Krij svoju šibicu od drugih 🤫', 'Hide your matchstick from the others 🤫'));
  const key = `${g.nonce}:${g.round}`;
  const mine = local.stick?.key === key ? local.stick : null;
  const spectator = !g.ids?.includes(id);

  if (g.step === 'choose') {
    if (spectator) return `<section class="tap-zone intro"><div class="huge">🍿</div><h2>${L('Igraš od sledeće runde', 'You\'re in from the next round')}</h2>${reactBar(L('Navijaj:', 'Cheer:'))}</section>`;
    // Nema šibice (npr. telefon se osvežio) — traži je ponovo (najviše jednom u 2 s).
    if (!mine && performance.now() - (local.askedAt ?? -1e9) > 2000) {
      local.askedAt = performance.now();
      pc.send('need-stick', { nonce: g.nonce, round: g.round });
    }
    const done = g.decided?.[id] || local.decidedKey === key;
    return `
      <section class="tap-zone talk-phone straws-phone">
        <div class="round-label">${L('Runda', 'Round')} ${g.round}/${g.rounds}</div>
        <p class="muted">${L('Tvoja šibica', 'Your matchstick')}${mine ? L(` (od ${mine.n}) — otprilike`, ` (of ${mine.n}) — roughly`) : ''}:</p>
        <div class="my-stick fuzzy" data-cat="${mine?.cat ?? ''}">${mine ? `${stick(CAT_PCT[mine.cat])}<b class="stick-cat">${catName(mine.cat)}</b>` : '⏳'}</div>
        ${timerPhone(g, local)}
        ${done
          ? `<h2>${local.choice ? L(`Menjaš sa ${esc(P(players, local.choice)?.name ?? '')} ⇄`, `Swapping with ${esc(P(players, local.choice)?.name ?? '')} ⇄`) : L('Zadržavaš 🤞', 'Keeping it 🤞')}</h2><p class="muted">${L('Čekamo ostale…', 'Waiting for the others…')}</p>`
          : `<button class="btn primary big" data-g="keep">🤞 ${L('Zadrži', 'Keep')}</button>
             <p class="muted">${L('ili zameni naslepo sa:', 'or swap blind with:')}</p>
             <div class="throw-grid">${g.ids.filter((pid) => pid !== id).map((pid) => `<button class="throw-target" data-g="swap" data-v="${pid}"><span class="avatar">${P(players, pid)?.avatar ?? ''}</span><span class="name">${esc(P(players, pid)?.name ?? '')}</span></button>`).join('')}</div>`}
      </section>`;
  }

  const r = g.result;
  if (spectator || r.sticks[id] == null) return `<section class="tap-zone intro"><div class="huge">🍿</div><h2>${L('Gledaj tablu!', 'Watch the board!')}</h2>${reactBar(L('Navijaj:', 'Cheer:'))}</section>`;
  if (!r.done) {
    return `<section class="tap-zone intro"><div class="huge">⇄</div><h2>${L('Gledaj tablu — zamene idu jedna po jedna…', 'Watch the board — the swaps go one by one…')}</h2></section>`;
  }
  const pts = r.gained[id] ?? 0;
  const changed = r.start[id] !== r.sticks[id];
  return `
    <section class="tap-zone result">
      <div class="my-stick">${stick(stickPct(r.sticks[id], r.n))}</div>
      <h2>${r.sticks[id] === r.n ? L('🔥 Najduža!', '🔥 Longest!') : r.sticks[id] === 1 ? L('😬 Najkraća…', '😬 Shortest…') : L('Sredina', 'In the middle')}${changed ? L(' (posle zamene)', ' (after swapping)') : ''}</h2>
      <p class="pts-big">${pts > 0 ? '+' : ''}${pts}</p>
    </section>`;
}

export function playerTap(pc, event) {
  const btn = event?.target?.closest?.('[data-g]');
  const g = pc.state.game;
  if (!btn || g.step !== 'choose' || !g.ids.includes(pc.id)) return;
  const { local } = pc;
  local.decidedKey = `${g.nonce}:${g.round}`;
  local.choice = btn.dataset.g === 'swap' ? btn.dataset.v : null;
  pc.send('decide', { nonce: g.nonce, round: g.round, with: local.choice });
  pc.render();
}
