// ✊ Kamen, papir, makaze — svi protiv svih
// Svi biraju istovremeno (ili 🎲 nasumično), a TV otkrije sve odjednom. Svako igra protiv
// svakog: za svaku pobedu +1. Poslednja runda nosi duple poene. Ko ne izabere — bira mu sreća.
import { esc } from '../ui.js';
import { L } from '../i18n.js';
import { P, intro, introPhone, startTimer, stopTimer, timerHost, timerPhone } from './common.js';

export const meta = {
  id: 'rps',
  get name() { return L('Kamen, papir, makaze', 'Rock, Paper, Scissors'); },
  emoji: '✊',
  blitz: true,
  get rules() {
    return L(
      'Svi biraju u isto vreme — <b>svako igra protiv svakog</b>. Za svaku pobedu <b>+1</b>, a poslednja runda nosi <b>duplo</b>.',
      'Everyone picks at the same time — <b>it\'s everyone against everyone</b>. <b>+1</b> for every win, and the last round counts <b>double</b>.',
    );
  },
};

const ROUNDS = 5;
const PICK_MS = 12000;
const HANDS = { rock: '✊', paper: '✋', scissors: '✌️' };
const handName = (k) => ({ rock: L('Kamen', 'Rock'), paper: L('Papir', 'Paper'), scissors: L('Makaze', 'Scissors') })[k];
const BEATS = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
const KEYS = Object.keys(HANDS);
const randomHand = () => KEYS[Math.floor(Math.random() * KEYS.length)];

export function start(ctx) {
  ctx.state.game = { id: 'rps', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: ROUNDS, step: 'intro' };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  g.ids = ctx.activePlayers().map((p) => p.id);
  Object.assign(g, { step: 'pick', picked: {}, hands: null, result: null, double: g.round === g.rounds });
  secret = {};
  startTimer(ctx, g, PICK_MS);
  ctx.sound('go');
  ctx.broadcast();
  ctx.after(PICK_MS, () => reveal(ctx, g.round));
}

// Izbori se ne šalju telefonima dok se ne otkriju (vidi se samo ko je izabrao).
let secret = {};

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'hand' || !g || g.step !== 'pick' || payload.nonce !== g.nonce || payload.round !== g.round || !g.ids.includes(from) || g.picked[from]) return;
  const hand = payload.hand === 'random' ? randomHand() : payload.hand;
  if (!HANDS[hand]) return;
  secret[from] = { hand, random: payload.hand === 'random' };
  g.picked[from] = true;
  ctx.sound('pass');
  if (g.ids.every((id) => g.picked[id] || !ctx.player(id)?.connected)) reveal(ctx, g.round);
  else ctx.broadcast();
}

function reveal(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'pick') return;
  ctx.clearTimers();
  stopTimer(g);
  for (const id of g.ids) secret[id] ??= { hand: randomHand(), random: true, late: true };
  const mult = g.double ? 2 : 1;
  const gained = {};
  for (const a of g.ids) {
    gained[a] = 0;
    for (const b of g.ids) if (a !== b && BEATS[secret[a].hand] === secret[b].hand) gained[a] += mult;
  }
  for (const [id, pts] of Object.entries(gained)) {
    const p = ctx.player(id);
    if (p) p.score += pts;
  }
  g.hands = { ...secret };
  g.result = { gained };
  g.step = 'reveal';
  ctx.sound('end');
  ctx.broadcast();
  ctx.after(6000, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, L(`${g.rounds} rundi · 🎲 = neka sreća bira · ko ne izabere na vreme, bira mu se nasumično`, `${g.rounds} rounds · 🎲 = let luck decide · miss the timer and you get a random pick`));
  const label = `<div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}${g.double ? L(' · ⭐ DUPLI POENI', ' · ⭐ DOUBLE POINTS') : ''}</div>`;
  if (g.step === 'pick') {
    return `
      <section class="talk-live">${label}
        <h1 class="rps-title">✊ ✋ ✌️</h1>
        <p class="rules">${L('Biraj na telefonu!', 'Pick on your phone!')} · ${Object.keys(g.picked).length}/${g.ids.length}</p>
        ${timerHost(g)}
        <ul class="player-row">${g.ids.map((id) => `<li class="player-chip ${g.picked[id] ? 'cashed' : ''}"><span class="avatar">${P(players, id)?.avatar ?? ''}</span><span class="name">${esc(P(players, id)?.name ?? '')}</span><span>${g.picked[id] ? '🤜' : '🤔'}</span></li>`).join('')}</ul>
      </section>`;
  }
  const count = KEYS.map((k) => `${HANDS[k]} ${g.ids.filter((id) => g.hands[id].hand === k).length}`).join(' · ');
  const rows = [...g.ids].sort((a, b) => g.result.gained[b] - g.result.gained[a]);
  return `
    <section class="talk-live">${label}
      <p class="muted">${count}</p>
      <div class="rps-grid">${rows.map((id, i) => `
        <div class="rps-card ${g.result.gained[id] ? 'win' : ''}" style="--i:${i}">
          <span class="rps-hand">${HANDS[g.hands[id].hand]}</span>
          <span class="avatar">${P(players, id)?.avatar ?? ''}</span>
          <span class="name">${esc(P(players, id)?.name ?? '')}${g.hands[id].random ? ' 🎲' : ''}</span>
          <b class="pts ${g.result.gained[id] ? 'plus' : ''}">+${g.result.gained[id]}</b>
        </div>`).join('')}</div>
    </section>`;
}

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  if (g.step === 'intro') return introPhone(meta, L('Biraš jedno od tri — ili 🎲 neka sreća odluči.', 'Pick one of three — or 🎲 let luck decide.'));
  const key = `${g.nonce}:${g.round}`;
  if (g.step === 'pick') {
    if (!g.ids.includes(id)) return `<section class="tap-zone intro"><div class="huge">🍿</div><h2>${L('Igraš od sledeće runde', 'You\'re in from next round')}</h2></section>`;
    if (g.picked?.[id] || local.pickedKey === key) {
      return `<section class="tap-zone intro"><div class="huge">${local.pickedKey === key ? (HANDS[local.hand] ?? '🎲') : '🤜'}</div><h2>${L('Izabrano!', 'Picked!')}</h2><p class="muted">${L('Čekamo ostale…', 'Waiting for the others…')}</p>${timerPhone(g, local)}</section>`;
    }
    return `
      <section class="tap-zone talk-phone rps-phone">
        <div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}${g.double ? L(' · ⭐ duplo', ' · ⭐ double') : ''}</div>
        <h2>${L('Šta biraš?', 'What\'s your pick?')}</h2>
        ${timerPhone(g, local)}
        <div class="rps-buttons">
          ${KEYS.map((k) => `<button class="rps-btn" data-g="hand" data-v="${k}"><span>${HANDS[k]}</span>${handName(k)}</button>`).join('')}
          <button class="rps-btn random" data-g="hand" data-v="random"><span>🎲</span>${L('Nasumično', 'Random')}</button>
        </div>
      </section>`;
  }
  const mine = g.hands?.[id];
  const pts = g.result?.gained?.[id] ?? 0;
  return `
    <section class="tap-zone result">
      <div class="huge">${mine ? HANDS[mine.hand] : '🍿'}</div>
      <h2>${mine ? `${handName(mine.hand)}${mine.random ? ' (🎲)' : ''} — ${pts ? L(`pobedio/la si ${pts / (g.double ? 2 : 1)}×`, `you won ${pts / (g.double ? 2 : 1)}×`) : L('bez pobede', 'no wins')}` : L('Gledao/la si', 'You watched')}</h2>
      <p class="pts-big">+${pts}</p>
    </section>`;
}

export function playerTap(pc, event) {
  const btn = event?.target?.closest?.('[data-g="hand"]');
  const g = pc.state.game;
  if (!btn || g.step !== 'pick') return;
  pc.local.pickedKey = `${g.nonce}:${g.round}`;
  pc.local.hand = btn.dataset.v;
  navigator.vibrate?.(20);
  pc.send('hand', { nonce: g.nonce, round: g.round, hand: btn.dataset.v });
  pc.render();
}
