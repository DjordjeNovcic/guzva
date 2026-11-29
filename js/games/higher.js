// 🃏 Veća ili manja
// Svi gledaju iste karte. Za svaku sledeću kartu svako pogađa: ⬆️ veća ili ⬇️ manja — ili
// 💰 uzme ono što je skupio. Svaki pogodak uvećava tvoj ulog (1, 2, 4, 7, 11, 16…), a promašaj
// znači da gubiš sve iz te runde. Ista karta = preživiš, ali bez dobitka. Ko ne izabere na vreme — uzima.
import { esc, shuffle } from '../ui.js';
import { L } from '../i18n.js';
import { P, intro, introPhone, startTimer, stopTimer, timerHost, timerPhone } from './common.js';

export const meta = {
  id: 'higher',
  get name() { return L('Veća ili manja', 'Higher or Lower'); },
  emoji: '🃏',
  blitz: true,
  get rules() {
    return L(
      'Da li je sledeća karta <b>veća ili manja</b>? Svaki pogodak uvećava ulog — <b>💰 uzmi</b> na vreme, jer promašaj nosi sve.',
      'Is the next card <b>higher or lower</b>? Every hit grows your pot — <b>💰 cash out</b> in time, because a miss loses it all.',
    );
  },
};

const ROUNDS = 3;
const MAX_CARDS = 8;
const CHOOSE_MS = 9000;
const POT = [0, 1, 2, 4, 7, 11, 16, 22, 29];
const SUITS = ['♠', '♥', '♦', '♣'];
const RANK = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
const label = (c) => `${RANK[c.v] ?? c.v}${c.s}`;
const red = (c) => c.s === '♥' || c.s === '♦';

let deck = [];

export function start(ctx) {
  ctx.state.game = { id: 'higher', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: ROUNDS, step: 'intro' };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  g.ids = ctx.activePlayers().map((p) => p.id);
  deck = shuffle(SUITS.flatMap((s) => Array.from({ length: 13 }, (_, i) => ({ v: i + 2, s }))));
  Object.assign(g, {
    cards: [deck.pop()], step: 'choose', streak: {}, status: {}, banked: {}, calls: {}, last: null, result: null,
  });
  for (const id of g.ids) { g.streak[id] = 0; g.status[id] = 'in'; }
  askRound(ctx);
}

function askRound(ctx) {
  const g = ctx.state.game;
  g.step = 'choose';
  g.calls = {};
  startTimer(ctx, g, CHOOSE_MS);
  ctx.sound('pass');
  ctx.broadcast();
  const step = g.cards.length;
  ctx.after(CHOOSE_MS, () => resolve(ctx, g.round, step));
}

const inGame = (g) => g.ids.filter((id) => g.status[id] === 'in');

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'call' || !g || g.step !== 'choose' || payload.nonce !== g.nonce || payload.round !== g.round || payload.step !== g.cards.length) return;
  if (g.status[from] !== 'in' || from in g.calls || !['up', 'down', 'take'].includes(payload.choice)) return;
  g.calls[from] = payload.choice;
  if (inGame(g).every((id) => id in g.calls || !ctx.player(id)?.connected)) resolve(ctx, g.round, g.cards.length);
  else ctx.broadcast();
}

function resolve(ctx, round, step) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'choose' || g.cards.length !== step) return;
  ctx.clearTimers();
  stopTimer(g);
  const prev = g.cards[g.cards.length - 1];
  const next = deck.pop();
  g.cards.push(next);
  const outcome = {};
  for (const id of inGame(g)) {
    const call = g.calls[id] ?? 'take'; // ko ne izabere na vreme — uzima
    if (call === 'take') {
      g.banked[id] = POT[g.streak[id]];
      g.status[id] = 'took';
      outcome[id] = 'took';
    } else if (next.v === prev.v) {
      outcome[id] = 'same';
    } else if ((call === 'up') === (next.v > prev.v)) {
      g.streak[id] += 1;
      outcome[id] = 'hit';
    } else {
      g.banked[id] = 0;
      g.status[id] = 'bust';
      outcome[id] = 'bust';
    }
  }
  g.last = { outcome, calls: { ...g.calls } };
  const anyHit = Object.values(outcome).includes('hit');
  const anyBust = Object.values(outcome).includes('bust');
  ctx.sound(anyBust ? 'out' : anyHit ? 'cash' : 'pass');
  g.step = 'flip';
  ctx.broadcast();

  const over = !inGame(g).length || g.cards.length > MAX_CARDS;
  ctx.after(2600, () => (over ? endRound(ctx, round) : askRound(ctx)));
}

function endRound(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round) return;
  ctx.clearTimers();
  // Ko je izdržao do poslednje karte — automatski uzima.
  for (const id of inGame(g)) { g.banked[id] = POT[g.streak[id]]; g.status[id] = 'took'; }
  for (const id of g.ids) {
    const p = ctx.player(id);
    if (p) p.score += g.banked[id] ?? 0;
  }
  g.result = { banked: { ...g.banked } };
  g.step = 'result';
  ctx.sound('end');
  ctx.broadcast();
  ctx.after(6500, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

const card = (c, cls = '') => `<div class="playing-card ${red(c) ? 'red' : ''} ${cls}"><span>${label(c)}</span></div>`;

function statusText(g, id) {
  const st = g.status[id];
  if (st === 'took') return `💰 ${g.banked[id]}`;
  if (st === 'bust') return '❌ 0';
  return `🎯 ${POT[g.streak[id]]}`;
}

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, L(`${g.rounds} runde · ulog raste: ${POT.slice(1, 7).join(', ')}… · ista karta = ništa se ne menja · A je najjači`, `${g.rounds} rounds · the pot grows: ${POT.slice(1, 7).join(', ')}… · same card = nothing changes · A is highest`));
  const label2 = `<div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)} · ${L('karta', 'card')} ${g.cards.length}/${MAX_CARDS + 1}</div>`;
  const current = g.cards[g.cards.length - 1];
  const history = g.cards.slice(0, -1).slice(-6);
  const rows = g.ids.map((id) => {
    const o = g.step === 'flip' ? g.last?.outcome?.[id] : null;
    const call = g.step === 'flip' ? g.last?.calls?.[id] : null;
    const icon = call === 'up' ? '⬆️' : call === 'down' ? '⬇️' : '';
    return `<li class="player-chip ${g.status[id] === 'bust' ? 'away' : g.status[id] === 'took' ? 'cashed' : ''} ${o === 'bust' ? 'shake' : ''}">
      <span class="avatar">${P(players, id)?.avatar ?? ''}</span><span class="name">${esc(P(players, id)?.name ?? '')}</span>
      <span>${icon} ${statusText(g, id)}</span></li>`;
  }).join('');
  let head = `<h1>⬆️ ${L('Veća ili manja', 'Higher or lower')} ⬇️</h1><p class="muted">${L('Odlučilo', 'Decided')}: ${Object.keys(g.calls ?? {}).length}/${inGame(g).length}</p>`;
  if (g.step === 'flip') head = `<h1>${current.v > g.cards[g.cards.length - 2].v ? L('⬆️ Veća!', '⬆️ Higher!') : current.v < g.cards[g.cards.length - 2].v ? L('⬇️ Manja!', '⬇️ Lower!') : L('🟰 Ista!', '🟰 Same!')}</h1>`;
  if (g.step === 'result') head = `<h1>🃏 ${L('Kraj runde', 'End of round')}</h1>`;
  return `
    <section class="talk-live">${label2}
      ${head}
      <div class="card-row">${history.map((c) => card(c, 'small')).join('')}${card(current, g.step === 'flip' ? 'flip' : 'big')}</div>
      ${g.step === 'choose' ? timerHost(g) : ''}
      <ul class="player-row">${rows}</ul>
    </section>`;
}

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  if (g.step === 'intro') return introPhone(meta, L('Uzmi na vreme! Promašaj nosi sve iz runde 😬', 'Cash out in time! A miss loses the whole round 😬'));
  if (!g.ids.includes(id)) return `<section class="tap-zone intro"><div class="huge">🍿</div><h2>${L('Igraš od sledeće runde', 'You\'re in from next round')}</h2></section>`;
  const current = g.cards[g.cards.length - 1];
  const st = g.status[id];
  const pot = POT[g.streak[id]];
  const nextPot = POT[g.streak[id] + 1];

  if (g.step === 'result') {
    const pts = g.result.banked[id] ?? 0;
    return `<section class="tap-zone result"><div class="huge">${st === 'bust' ? '💥' : pts ? '💰' : '🤷'}</div><h2>${st === 'bust' ? L('Promašaj — sve izgubljeno', 'Miss — lost it all') : L(`Uzeo/la si ${pts}`, `You took ${pts}`)}</h2><p class="pts-big">+${pts}</p></section>`;
  }
  if (st === 'took') return `<section class="tap-zone done ok"><div class="huge">💰</div><h2>${L(`Uzeo/la si ${g.banked[id]}`, `You took ${g.banked[id]}`)}</h2><p class="muted">${L('Gledaj kako ostali rizikuju 😏', 'Watch the others push their luck 😏')}</p></section>`;
  if (st === 'bust') return `<section class="tap-zone done out"><div class="huge">💥</div><h2>${L('Promašaj!', 'Miss!')}</h2><p>${L('Ova runda: 0. Čekaj sledeću.', 'This round: 0. Wait for the next one.')}</p></section>`;

  if (g.step === 'flip') {
    const o = g.last?.outcome?.[id];
    return `<section class="tap-zone intro"><div class="card-row">${card(current, 'big flip')}</div><h2>${o === 'hit' ? L(`✅ Pogodak! Ulog: ${pot}`, `✅ Hit! Pot: ${pot}`) : o === 'same' ? L('🟰 Ista karta — ulog ostaje', '🟰 Same card — pot stays') : ''}</h2></section>`;
  }

  const key = `${g.nonce}:${g.round}:${g.cards.length}`;
  if (local.callKey === key) {
    return `<section class="tap-zone intro"><div class="card-row">${card(current, 'big')}</div><h2>${{ up: L('⬆️ Veća', '⬆️ Higher'), down: L('⬇️ Manja', '⬇️ Lower'), take: L('💰 Uzimaš', '💰 Cashing out') }[local.call]}</h2><p class="muted">${L('Čekamo ostale…', 'Waiting for the others…')}</p>${timerPhone(g, local)}</section>`;
  }
  return `
    <section class="tap-zone talk-phone higher-phone">
      <div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>
      <div class="card-row">${card(current, 'big')}</div>
      <p>${L('Ulog', 'Pot')}: <b class="accent">${pot}</b>${nextPot != null ? ` · ${L('pogodak', 'hit')} → <b>${nextPot}</b>` : ''}</p>
      ${timerPhone(g, local)}
      <div class="higher-buttons">
        <button class="btn primary big" data-g="up">⬆️ ${L('Veća', 'Higher')}</button>
        <button class="btn primary big" data-g="down">⬇️ ${L('Manja', 'Lower')}</button>
        <button class="btn big take-btn" data-g="take">💰 ${L('Uzmi', 'Take')} ${pot}</button>
      </div>
    </section>`;
}

export function playerTap(pc, event) {
  const btn = event?.target?.closest?.('[data-g]');
  const g = pc.state.game;
  if (!btn || g.step !== 'choose' || g.status[pc.id] !== 'in') return;
  pc.local.callKey = `${g.nonce}:${g.round}:${g.cards.length}`;
  pc.local.call = btn.dataset.g;
  navigator.vibrate?.(20);
  pc.send('call', { nonce: g.nonce, round: g.round, step: g.cards.length, choice: btn.dataset.g });
  pc.render();
}
