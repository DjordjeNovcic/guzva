// ✊ Kamen, papir, makaze — svi protiv svih
// Svi biraju istovremeno (ili 🎲 nasumično); kad svi izaberu, TV izviče „Kamen… papir… makaze… SAD!“
// i otkrije sve odjednom. Svako igra protiv svakog. Poeni po rundi:
//   +1 ako si pobedio/la više duela nego što si izgubio/la,
//   +1 (veština) ako tvoja ruka pobeđuje NAJPOPULARNIJU ruku runde (čitaš društvo).
// Poslednja runda nosi duple poene. Ko ne izabere — bira mu sreća. Ko je otišao (bez izbora) ne igra.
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
      'Svi biraju u isto vreme — <b>svako igra protiv svakog</b>. Više pobeda nego poraza <b>+1</b>, a ruka koja pobeđuje <b>najpopularniju ruku</b> još <b>+1</b>. Poslednja runda nosi <b>duplo</b>.',
      'Everyone picks at the same time — <b>it\'s everyone against everyone</b>. More wins than losses <b>+1</b>, and the hand that beats <b>the most popular hand</b> another <b>+1</b>. The last round counts <b>double</b>.',
    );
  },
};

const ROUNDS = 5;
const PICK_MS = 8000;
const BEAT_MS = 550;   // „Kamen… papir… makaze… SAD!“ — jedan takt
const REVEAL_MS = 5000;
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
  // _hands: izbori su tajni dok se ne otkriju (telefoni vide samo ko je izabrao).
  Object.assign(g, { step: 'pick', picked: {}, _hands: {}, hands: null, result: null, beat: 0, double: g.round === g.rounds });
  startTimer(ctx, g, PICK_MS);
  ctx.sound('go');
  ctx.broadcast();
  ctx.after(PICK_MS, () => chant(ctx, g.round));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'hand' || !g || g.step !== 'pick' || payload.nonce !== g.nonce || payload.round !== g.round || !g.ids.includes(from) || g.picked[from]) return;
  const hand = payload.hand === 'random' ? randomHand() : payload.hand;
  if (!HANDS[hand]) return;
  g._hands[from] = { hand, random: payload.hand === 'random' };
  g.picked[from] = true;
  ctx.sound('pass');
  if (g.ids.every((id) => g.picked[id] || !ctx.player(id)?.connected)) chant(ctx, g.round);
  else ctx.broadcast();
}

// „Kamen… papir… makaze… SAD!“ na TV-u (i telefonima), pa otkrivanje.
function chant(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'pick') return;
  ctx.clearTimers();
  stopTimer(g);
  g.step = 'chant';
  g.beat = 0;
  ctx.sound('count');
  ctx.broadcast();
  for (let b = 1; b <= 3; b++) {
    ctx.after(b * BEAT_MS, () => {
      if (g.round !== round || g.step !== 'chant') return;
      g.beat = b;
      ctx.sound(b === 3 ? 'bang' : 'count');
      if (b === 3) reveal(ctx, round);
      else ctx.broadcast();
    });
  }
}

// Ruke koje su „najpopularnije“ (najviše igrača) — osim kad su sve tri podjednako zastupljene ili su svi isti.
export function popularHands(hands) {
  const counts = Object.fromEntries(KEYS.map((k) => [k, hands.filter((h) => h === k).length]));
  const max = Math.max(...Object.values(counts));
  const top = KEYS.filter((k) => counts[k] === max);
  const used = KEYS.filter((k) => counts[k] > 0);
  return { counts, top: used.length < 2 || top.length === 3 ? [] : top };
}

export function scoreRound(handOf, ids, mult = 1) {
  const { counts, top } = popularHands(ids.map((id) => handOf[id]));
  const gained = {}; const bonus = {}; const record = {};
  for (const a of ids) {
    const h = handOf[a];
    const wins = counts[BEATS[h]];
    const losses = KEYS.filter((k) => BEATS[k] === h).reduce((n, k) => n + counts[k], 0);
    bonus[a] = top.includes(BEATS[h]);
    record[a] = { wins, losses };
    gained[a] = ((wins > losses ? 1 : 0) + (bonus[a] ? 1 : 0)) * mult;
  }
  return { gained, bonus, record, counts, top };
}

function reveal(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round) return;
  // Ko je otišao bez izbora ne igra (inače bi drugi „pobeđivali“ duh).
  g.ids = g.ids.filter((id) => g._hands[id] || ctx.player(id)?.connected);
  for (const id of g.ids) g._hands[id] ??= { hand: randomHand(), random: true, late: true };
  const handOf = Object.fromEntries(g.ids.map((id) => [id, g._hands[id].hand]));
  const res = scoreRound(handOf, g.ids, g.double ? 2 : 1);
  for (const [id, pts] of Object.entries(res.gained)) {
    const p = ctx.player(id);
    if (p) p.score += pts;
  }
  g.hands = { ...g._hands };
  g.result = res;
  g.step = 'reveal';
  ctx.after(250, () => ctx.sound(Object.values(res.gained).some(Boolean) ? 'end' : 'fake'));
  ctx.broadcast();
  ctx.after(REVEAL_MS, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

const CHANT = () => [L('Kamen…', 'Rock…'), L('papir…', 'paper…'), L('makaze…', 'scissors…'), L('SAD!', 'SHOOT!')];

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
  if (g.step === 'chant') {
    return `
      <section class="talk-live rps-chant">${label}
        <h1 class="rps-beat" data-key="b${g.beat}">${CHANT()[g.beat]}</h1>
        <div class="rps-fists">${g.ids.map((id) => `<span>${P(players, id)?.avatar ?? ''}<b>✊</b></span>`).join('')}</div>
      </section>`;
  }
  const res = g.result;
  const count = `<div class="rps-count">${KEYS.map((k) => `<span class="${res.top.includes(k) ? 'top' : ''}">${HANDS[k]} <b>${res.counts[k]}</b>${res.top.includes(k) ? `<small>${L('najpopularnija', 'most popular')}</small>` : ''}</span>`).join('')}</div>`;
  const rows = [...g.ids].sort((a, b) => res.gained[b] - res.gained[a]);
  return `
    <section class="talk-live rps-reveal">${label}
      ${count}
      <div class="rps-grid">${rows.map((id, i) => `
        <div class="rps-card ${res.gained[id] ? 'win' : ''}" style="--i:${i}">
          <span class="rps-hand">${HANDS[g.hands[id].hand]}</span>
          <span class="avatar">${P(players, id)?.avatar ?? ''}</span>
          <span class="name">${esc(P(players, id)?.name ?? '')}${g.hands[id].random ? ' 🎲' : ''}</span>
          <small class="muted">${res.record[id].wins}–${res.record[id].losses}${res.bonus[id] ? ' · 🧠' : ''}</small>
          <b class="pts ${res.gained[id] ? 'plus' : ''}">+${res.gained[id]}</b>
        </div>`).join('')}</div>
      ${res.top.length ? `<p class="muted">🧠 ${L(`+1 za ruku koja pobeđuje najpopularniju (${res.top.map((k) => HANDS[k]).join(' ')})`, `+1 for the hand that beats the most popular (${res.top.map((k) => HANDS[k]).join(' ')})`)}</p>` : ''}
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
  if (g.step === 'chant') {
    const mineHand = local.pickedKey === key ? HANDS[local.hand] ?? '🎲' : '✊';
    return `<section class="tap-zone intro rps-chant-phone"><div class="huge">${mineHand}</div><h2 class="rps-beat" data-key="b${g.beat}">${CHANT()[g.beat]}</h2></section>`;
  }
  const mine = g.hands?.[id];
  const pts = g.result?.gained?.[id] ?? 0;
  const rec = g.result?.record?.[id];
  return `
    <section class="tap-zone result">
      <div class="huge">${mine ? HANDS[mine.hand] : '🍿'}</div>
      <h2>${mine ? `${handName(mine.hand)}${mine.random ? ' (🎲)' : ''} — ${L(`${rec.wins} pobeda, ${rec.losses} poraza`, `${rec.wins} wins, ${rec.losses} losses`)}` : L('Gledao/la si', 'You watched')}</h2>
      ${mine && g.result.bonus[id] ? `<p>🧠 ${L('Pobedio/la si najpopularniju ruku! +1', 'You beat the most popular hand! +1')}</p>` : ''}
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
