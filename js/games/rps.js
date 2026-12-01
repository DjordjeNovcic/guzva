// ✊ Kamen, papir, makaze — svi protiv svih
// Svi biraju istovremeno (ili 🎲 nasumično); kad svi izaberu, TV izviče „Kamen… papir… makaze… SAD!“
// i otkrije sve odjednom. Svako igra protiv svakog. Poeni po rundi:
//   +1 ako si pobedio/la više duela nego što si izgubio/la,
//   +1 (veština) ako tvoja ruka pobeđuje NAJPOPULARNIJU ruku runde (čitaš društvo).
// Raznolikost: broj rundi (4–6) i vreme za izbor su nasumični, a runde imaju preokrete:
// 🦎 Gušter-Spok (5 ruku), 🔄 obrnuto (gubitnik pobeđuje), 🕳️ bunar (4 ruke), ⭐ tajni favorit,
// ✖️2 dupli poeni, 🐑 manjina pobeđuje, ⚡ brzi prsti. Ko ne izabere — bira mu sreća.
// Ko je otišao (bez izbora) ne igra.
import { esc } from '../ui.js';
import { L } from '../i18n.js';
import { P, intro, introPhone, pickTwists, randPick, randStep, reactBar, since, startTimer, stopTimer, timerHost, timerPhone, twistBadge } from './common.js';
import { crownArt, handArt } from '../art/rps.js';
import { comicBurst, sparks } from '../art/c2-fx.js';

export const meta = {
  id: 'rps',
  get name() { return L('Kamen, papir, makaze', 'Rock, Paper, Scissors'); },
  emoji: '✊',
  blitz: true,
  get rules() {
    return L(
      'Svi biraju u isto vreme — <b>svako igra protiv svakog</b>. Više pobeda nego poraza <b>+1</b>, a ruka koja pobeđuje <b>najpopularniju ruku</b> još <b>+1</b>. Pazi na preokrete runde!',
      'Everyone picks at the same time — <b>it\'s everyone against everyone</b>. More wins than losses <b>+1</b>, and the hand that beats <b>the most popular hand</b> another <b>+1</b>. Watch out for round twists!',
    );
  },
};

const BEAT_MS = 550;   // „Kamen… papir… makaze… SAD!“ — jedan takt
const REVEAL_MS = 5000;
// Ruke su crteži (js/art/rps.js): HANDS.rock je gotov SVG, pa radi svuda gde je ranije stajao emotikon.
const HANDS = Object.fromEntries(['rock', 'paper', 'scissors', 'lizard', 'spock', 'well'].map((k) => [k, handArt(k)]));
const DICE = handArt('random');
// Reč uz udarac kad jedna ruka pobedi drugu (po pobedniku).
const HIT = () => ({ rock: L('TRAS!', 'SMASH!'), paper: L('ŠLJAP!', 'SLAP!'), scissors: L('CVAK!', 'SNIP!'), lizard: L('GRIC!', 'CHOMP!'), spock: L('ZAP!', 'ZAP!'), well: L('PLJUS!', 'SPLASH!') });
// Najčešći duel runde (pobednička ruka × gubitnička): njega TV odigra kao kratak sudar.
export function mainClash(counts, rules) {
  let best = null;
  for (const [a, beats] of Object.entries(rules)) {
    for (const b of beats) {
      const n = (counts[a] ?? 0) * (counts[b] ?? 0);
      if (n > (best?.n ?? 0)) best = { win: a, lose: b, n };
    }
  }
  return best;
}
const handName = (k) => ({ rock: L('Kamen', 'Rock'), paper: L('Papir', 'Paper'), scissors: L('Makaze', 'Scissors'), lizard: L('Gušter', 'Lizard'), spock: L('Spok', 'Spock'), well: L('Bunar', 'Well') })[k];
// Pravila: ko koga pobeđuje (za svaki skup ruku).
const CLASSIC = { rock: ['scissors'], paper: ['rock'], scissors: ['paper'] };
const RULES = {
  classic: CLASSIC,
  lizard: { rock: ['scissors', 'lizard'], paper: ['rock', 'spock'], scissors: ['paper', 'lizard'], lizard: ['spock', 'paper'], spock: ['scissors', 'rock'] },
  well: { rock: ['scissors'], paper: ['rock', 'well'], scissors: ['paper'], well: ['rock', 'scissors'] },
  // Obrnuto: pobeđuje ruka koja bi inače izgubila.
  reverse: { rock: ['paper'], paper: ['scissors'], scissors: ['rock'] },
};
export const rulesFor = (twist) => RULES[twist] ?? CLASSIC;

export const TWISTS = [
  { id: 'classic', weight: 2, emoji: '✊', get name() { return L('Klasika', 'Classic'); }, get hint() { return ''; } },
  { id: 'lizard', emoji: '🦎', get name() { return L('Gušter-Spok', 'Lizard-Spock'); }, get hint() { return L('Pet ruku: svaka pobeđuje dve i gubi od dve', 'Five hands: each beats two and loses to two'); } },
  { id: 'reverse', emoji: '🔄', get name() { return L('Obrnuto', 'Upside down'); }, get hint() { return L('Pobeđuje ruka koja bi inače izgubila', 'The hand that would normally lose wins'); } },
  { id: 'well', emoji: '🕳️', get name() { return L('Bunar', 'The Well'); }, get hint() { return L('Bunar guta kamen i makaze, a papir ga pokriva', 'The well swallows rock and scissors, paper covers it'); } },
  { id: 'fav', emoji: '⭐', get name() { return L('Tajni favorit', 'Secret favourite'); }, get hint() { return L('Jedna ruka tajno nosi +1 — otkriva se na kraju', 'One hand secretly pays +1 — revealed at the end'); } },
  { id: 'double', emoji: '✖️', get name() { return L('Dupli poeni', 'Double points'); }, get hint() { return L('Ova runda nosi duplo', 'This round counts double'); } },
  { id: 'minority', emoji: '🐑', get name() { return L('Manjina pobeđuje', 'Minority wins'); }, get hint() { return L('Bez duela: najređa ruka nosi +2', 'No duels: the rarest hand gets +2'); } },
  { id: 'fast', emoji: '⚡', get name() { return L('Brzi prsti', 'Quick fingers'); }, get hint() { return L('Imaš samo 3 sekunde!', 'You only get 3 seconds!'); } },
];
const twistOf = (g) => TWISTS.find((t) => t.id === g.twist) ?? TWISTS[0];

export function start(ctx) {
  const rounds = randStep(4, 6);
  const twists = pickTwists('rps', TWISTS, rounds).map((t) => t.id);
  ctx.state.game = { id: 'rps', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds, step: 'intro', _twists: twists };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  g.ids = ctx.activePlayers().map((p) => p.id);
  const twist = g._twists[g.round - 1] ?? 'classic';
  const keys = Object.keys(rulesFor(twist));
  // _hands: izbori su tajni dok se ne otkriju (telefoni vide samo ko je izabrao). _fav: tajni favorit.
  Object.assign(g, { step: 'pick', twist, keys, picked: {}, _hands: {}, hands: null, result: null, beat: 0, fav: null, _fav: twist === 'fav' ? randPick(keys) : null });
  const ms = twist === 'fast' ? 3500 : randStep(6000, 9000, 500);
  startTimer(ctx, g, ms);
  ctx.sound('go');
  ctx.broadcast();
  const round = g.round;
  ctx.after(ms, () => chant(ctx, round));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'hand' || !g || g.step !== 'pick' || payload.nonce !== g.nonce || payload.round !== g.round || !g.ids.includes(from) || g.picked[from]) return;
  const hand = payload.hand === 'random' ? randPick(g.keys) : payload.hand;
  if (!g.keys.includes(hand)) return;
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

// Ruke koje su „najpopularnije“ (najviše igrača) — osim kad su sve podjednako zastupljene ili su svi isti.
export function popularHands(hands, keys = Object.keys(CLASSIC)) {
  const counts = Object.fromEntries(keys.map((k) => [k, hands.filter((h) => h === k).length]));
  const max = Math.max(...Object.values(counts));
  const top = keys.filter((k) => counts[k] === max);
  const used = keys.filter((k) => counts[k] > 0);
  return { counts, top: used.length < 2 || top.length === keys.length ? [] : top };
}

export function scoreRound(handOf, ids, mult = 1, twist = 'classic', fav = null) {
  const rules = rulesFor(twist);
  const keys = Object.keys(rules);
  const { counts, top } = popularHands(ids.map((id) => handOf[id]), keys);
  const gained = {}; const bonus = {}; const record = {};
  // 🐑 Manjina: najređa ruka (među odigranim) nosi +2 — osim kad su sve odigrane podjednako česte.
  const used = keys.filter((k) => counts[k] > 0);
  const min = Math.min(...used.map((k) => counts[k]));
  const rare = twist === 'minority' && used.length > 1 && used.some((k) => counts[k] !== min) ? used.filter((k) => counts[k] === min) : [];
  for (const a of ids) {
    const h = handOf[a];
    const wins = rules[h].reduce((n, k) => n + counts[k], 0);
    const losses = keys.filter((k) => rules[k].includes(h)).reduce((n, k) => n + counts[k], 0);
    record[a] = { wins, losses };
    if (twist === 'minority') {
      bonus[a] = false;
      gained[a] = rare.includes(h) ? 2 : 0;
      continue;
    }
    bonus[a] = rules[h].some((k) => top.includes(k));
    gained[a] = ((wins > losses ? 1 : 0) + (bonus[a] ? 1 : 0)) * mult + (fav && h === fav ? 1 : 0);
  }
  return { gained, bonus, record, counts, top: twist === 'minority' ? [] : top, rare, fav };
}

function reveal(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round) return;
  // Ko je otišao bez izbora ne igra (inače bi drugi „pobeđivali“ duh).
  g.ids = g.ids.filter((id) => g._hands[id] || ctx.player(id)?.connected);
  for (const id of g.ids) g._hands[id] ??= { hand: randPick(g.keys), random: true, late: true };
  const handOf = Object.fromEntries(g.ids.map((id) => [id, g._hands[id].hand]));
  const res = scoreRound(handOf, g.ids, g.twist === 'double' ? 2 : 1, g.twist, g._fav);
  for (const [id, pts] of Object.entries(res.gained)) {
    const p = ctx.player(id);
    if (p) p.score += pts;
  }
  g.hands = { ...g._hands };
  g.fav = g._fav;
  g.result = res;
  g.step = 'reveal';
  ctx.after(250, () => ctx.sound(Object.values(res.gained).some(Boolean) ? 'end' : 'fake'));
  ctx.broadcast();
  ctx.after(REVEAL_MS, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

const CHANT = () => [L('Kamen…', 'Rock…'), L('papir…', 'paper…'), L('makaze…', 'scissors…'), L('SAD!', 'SHOOT!')];
// Kratak „ko koga pobeđuje“ za neobične skupove ruku.
const rulesLine = (twist) => (['lizard', 'well', 'reverse'].includes(twist)
  ? `<p class="rps-rules">${Object.entries(rulesFor(twist)).map(([k, v]) => `<span>${HANDS[k]} &gt; ${v.map((x) => HANDS[x]).join('')}</span>`).join('')}</p>` : '');

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, L(`${g.rounds} rundi · 🎲 = neka sreća bira · skoro svaka runda ima neki preokret 🌀`, `${g.rounds} rounds · 🎲 = let luck decide · almost every round has a twist 🌀`));
  const tw = twistOf(g);
  const label = `<div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>${twistBadge(tw, g.step === 'pick')}`;
  if (g.step === 'pick') {
    return `
      <section class="talk-live" data-twist="${g.twist}">${label}
        <h1 class="rps-title">${g.keys.map((k) => HANDS[k]).join(' ')}</h1>
        ${rulesLine(g.twist)}
        <p class="rules">${L('Biraj na telefonu!', 'Pick on your phone!')} · ${Object.keys(g.picked).length}/${g.ids.length}</p>
        ${timerHost(g)}
        <ul class="player-row">${g.ids.map((id) => `<li class="player-chip ${g.picked[id] ? 'cashed' : ''}"><span class="avatar">${P(players, id)?.avatar ?? ''}</span><span class="name">${esc(P(players, id)?.name ?? '')}</span><span>${g.picked[id] ? '🤜' : '🤔'}</span></li>`).join('')}</ul>
      </section>`;
  }
  if (g.step === 'chant') {
    return `
      <section class="talk-live rps-chant" data-twist="${g.twist}">${label}
        <h1 class="rps-beat" data-key="b${g.beat}">${comicBurst('', { cls: 'stay back', seed: g.beat })}<span>${CHANT()[g.beat]}</span></h1>
        <div class="rps-fists" style="--ms:${Math.round(BEAT_MS * (ctx.speed ?? 1))}ms">${g.ids.map((id, i) => `<span style="--i:${i}">${P(players, id)?.avatar ?? ''}<b>${HANDS.rock}</b></span>`).join('')}</div>
      </section>`;
  }
  const res = g.result;
  const mark = (k) => res.top.includes(k) || res.rare?.includes(k);
  const count = `<div class="rps-count">${g.keys.map((k) => `<span class="${mark(k) ? 'top' : ''} ${g.fav === k ? 'fav' : ''}">${HANDS[k]} <b>${res.counts[k]}</b>${res.top.includes(k) ? `<small>${L('najpopularnija', 'most popular')}</small>` : res.rare?.includes(k) ? `<small>${L('najređa', 'rarest')}</small>` : ''}${g.fav === k ? `<small>⭐ ${L('favorit', 'favourite')}</small>` : ''}</span>`).join('')}</div>`;
  const rows = [...g.ids].sort((a, b) => res.gained[b] - res.gained[a]);
  // Sudar: najčešći duel runde (nema ga kad su svi isti ili kad „manjina pobeđuje“).
  const clash = g.twist === 'minority' ? null : mainClash(res.counts, rulesFor(g.twist));
  const clashHtml = clash ? `
      <div class="rps-clash" aria-hidden="true">
        <span class="rc-hand rc-win">${HANDS[clash.win]}</span><span class="rc-hand rc-lose">${HANDS[clash.lose]}</span>
        <span class="rc-fx" style="--bd:430ms">${comicBurst(HIT()[clash.win])}${sparks(12)}</span>
      </div>` : '';
  return `
    <section class="talk-live rps-reveal ${clash ? 'clash' : ''}" data-twist="${g.twist}" data-fav="${g.fav ?? ''}">${label}
      ${clashHtml}
      ${count}
      <div class="rps-grid">${rows.map((id, i) => `
        <div class="rps-card ${res.gained[id] ? 'win' : ''}" style="--i:${i}">
          ${res.gained[id] ? `<span class="rps-crown">${crownArt()}</span>` : ''}
          <span class="rps-hand">${HANDS[g.hands[id].hand]}</span>
          <span class="avatar">${P(players, id)?.avatar ?? ''}</span>
          <span class="name">${esc(P(players, id)?.name ?? '')}${g.hands[id].random ? ' 🎲' : ''}</span>
          <small class="muted">${g.twist === 'minority' ? '' : `${res.record[id].wins}–${res.record[id].losses}`}${res.bonus[id] ? ' · 🧠' : ''}${g.fav && g.hands[id].hand === g.fav ? ' · ⭐' : ''}</small>
          <b class="pts ${res.gained[id] ? 'plus' : ''}">+${res.gained[id]}</b>
        </div>`).join('')}</div>
      ${res.top.length ? `<p class="muted">🧠 ${L(`+1 za ruku koja pobeđuje najpopularniju (${res.top.map((k) => HANDS[k]).join(' ')})`, `+1 for the hand that beats the most popular (${res.top.map((k) => HANDS[k]).join(' ')})`)}</p>` : ''}
      ${g.fav ? `<p class="muted">⭐ ${L(`Tajni favorit je bio ${HANDS[g.fav]} — ko ga je igrao +1`, `The secret favourite was ${HANDS[g.fav]} — whoever played it +1`)}</p>` : ''}
    </section>`;
}

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  if (g.step === 'intro') return introPhone(meta, L('Biraš ruku — ili 🎲 neka sreća odluči.', 'Pick a hand — or 🎲 let luck decide.'));
  const key = `${g.nonce}:${g.round}`;
  const tw = twistOf(g);
  if (g.step === 'pick') {
    if (!g.ids.includes(id)) return `<section class="tap-zone intro"><div class="huge">🍿</div><h2>${L('Igraš od sledeće runde', 'You\'re in from next round')}</h2>${reactBar(L('Navijaj:', 'Cheer:'))}</section>`;
    if (g.picked?.[id] || local.pickedKey === key) {
      return `<section class="tap-zone intro rps-picked"><div class="huge rps-huge">${local.pickedKey === key ? `${comicBurst('', { cls: 'stay back' })}${HANDS[local.hand] ?? DICE}` : '🤜'}</div><h2>${L('Izabrano!', 'Picked!')}</h2><p class="muted">${L('Čekamo ostale…', 'Waiting for the others…')}</p>${timerPhone(g, local)}</section>`;
    }
    return `
      <section class="tap-zone talk-phone rps-phone hands-${g.keys.length}">
        <div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>
        ${twistBadge(tw)}
        <h2>${L('Šta biraš?', 'What\'s your pick?')}</h2>
        ${rulesLine(g.twist)}
        ${timerPhone(g, local)}
        <div class="rps-buttons">
          ${g.keys.map((k) => `<button class="rps-btn" data-g="hand" data-v="${k}"><span>${HANDS[k]}</span>${handName(k)}</button>`).join('')}
          <button class="rps-btn random" data-g="hand" data-v="random"><span>${DICE}</span>${L('Nasumično', 'Random')}</button>
        </div>
      </section>`;
  }
  if (g.step === 'chant') {
    // Pesnica „pumpa“ u taktu: svaki novi takt (stanje) = jedan udarac. Ispod, malo: šta sam izabrao/la.
    const mineHand = local.pickedKey === key ? HANDS[local.hand] ?? DICE : '';
    const beatAt = since(local, 'beat', `${key}:${g.beat}`);
    return `<section class="tap-zone rps-chant-phone"><div class="huge rps-huge rps-pump" style="--since:${beatAt}">${HANDS.rock}</div><h2 class="rps-beat" style="--since:${beatAt}">${CHANT()[g.beat]}</h2>${mineHand ? `<p class="rps-mine">${L('Tvoj izbor', 'Your pick')}: ${mineHand}</p>` : ''}</section>`;
  }
  const mine = g.hands?.[id];
  const pts = g.result?.gained?.[id] ?? 0;
  const rec = g.result?.record?.[id];
  return `
    <section class="tap-zone result rps-res ${pts > 0 ? 'win' : ''}">
      <div class="huge rps-huge">${mine ? `${pts > 0 ? `${comicBurst('', { cls: 'stay back' })}<span class="rps-crown">${crownArt()}</span>` : ''}${HANDS[mine.hand]}` : '🍿'}</div>
      <h2>${mine ? `${handName(mine.hand)}${mine.random ? ' (🎲)' : ''}${g.twist === 'minority' ? '' : ` — ${L(`${rec.wins} pobeda, ${rec.losses} poraza`, `${rec.wins} wins, ${rec.losses} losses`)}`}` : L('Gledao/la si', 'You watched')}</h2>
      ${mine && g.result.bonus[id] ? `<p>🧠 ${L('Pobedio/la si najpopularniju ruku! +1', 'You beat the most popular hand! +1')}</p>` : ''}
      ${mine && g.twist === 'minority' && pts ? `<p>🐑 ${L('Tvoja ruka je bila najređa!', 'Your hand was the rarest!')}</p>` : ''}
      ${mine && g.fav && mine.hand === g.fav ? `<p>⭐ ${L('Igrao/la si tajnog favorita! +1', 'You played the secret favourite! +1')}</p>` : ''}
      <p class="pts-big">+${pts}</p>
      ${mine ? '' : reactBar(L('Navijaj:', 'Cheer:'))}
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
