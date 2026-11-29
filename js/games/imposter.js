// 🕵️ Uljez
// Svi dobiju istu tajnu reč (npr. „More“), osim jednog — uljez dobije sličnu („Bazen“) i NE ZNA
// da je uljez. Redom svako naglas kaže jednu asocijaciju (dva kruga), pa svi glasaju ko je uljez.
// Ako ga uhvate, uljez ima poslednju šansu da pogodi reč ostalih.
// Poeni: glasao/la za uljeza +2 · uljez koji se izvuče +4 · uhvaćen uljez koji pogodi reč +2.
import { esc, shuffle } from '../ui.js';
import { P, intro, introPhone, normalize, startTimer, stopTimer, takeDraft, textForm, timerHost, timerPhone } from './common.js';
import { L, byLang, getLang } from '../i18n.js';

export const meta = {
  id: 'imposter',
  get name() { return L('Uljez', 'Imposter'); },
  emoji: '🕵️‍♂️',
  min: 3,
  get rules() { return L('Svi imaju istu tajnu reč — osim <b>uljeza</b>, koji ima sličnu (i ne zna to!). Redom recite <b>naglas po jednu asocijaciju</b>, pa glasajte ko je uljez.', 'Everyone has the same secret word — except the <b>imposter</b>, who has a similar one (and doesn\'t know it!). Take turns saying <b>one association out loud</b>, then vote for the imposter.'); },
};

const ROUNDS = 2;
const CIRCLES = 2;
const TURN_MS = 15000;
const VOTE_MS = 25000;
const GUESS_MS = 25000;
const PAIRS_SR = [
  ['More', 'Bazen'], ['Mačka', 'Pas'], ['Pica', 'Burek'], ['Kafa', 'Čaj'], ['Fudbal', 'Košarka'],
  ['Zima', 'Jesen'], ['Avion', 'Helikopter'], ['Gitara', 'Violina'], ['Bioskop', 'Pozorište'], ['Planina', 'Brdo'],
  ['Škola', 'Fakultet'], ['Svadba', 'Rođendan'], ['Doktor', 'Zubar'], ['Sneg', 'Led'], ['Hleb', 'Kifla'],
  ['Telefon', 'Računar'], ['Reka', 'Jezero'], ['Policajac', 'Vojnik'], ['Torta', 'Palačinke'], ['Bicikl', 'Motor'],
  ['Kiša', 'Magla'], ['Jabuka', 'Kruška'], ['Plaža', 'Pustinja'], ['Voz', 'Autobus'], ['Ples', 'Pevanje'],
];
const PAIRS_EN = [
  ['Sea', 'Pool'], ['Cat', 'Dog'], ['Pizza', 'Burger'], ['Coffee', 'Tea'], ['Football', 'Basketball'],
  ['Winter', 'Autumn'], ['Plane', 'Helicopter'], ['Guitar', 'Violin'], ['Cinema', 'Theatre'], ['Mountain', 'Hill'],
  ['School', 'University'], ['Wedding', 'Birthday'], ['Doctor', 'Dentist'], ['Snow', 'Ice'], ['Bread', 'Croissant'],
  ['Phone', 'Laptop'], ['River', 'Lake'], ['Police officer', 'Soldier'], ['Cake', 'Pancakes'], ['Bicycle', 'Motorbike'],
  ['Rain', 'Fog'], ['Apple', 'Pear'], ['Beach', 'Desert'], ['Train', 'Bus'], ['Dancing', 'Singing'],
  ['Lion', 'Tiger'], ['Shower', 'Bath'], ['Pen', 'Pencil'], ['Wine', 'Beer'], ['Breakfast', 'Lunch'],
];
// Na engleskom: bez srpske transliteracije, samo bez razlike u velikim slovima i razmacima.
const sameWord = (a, b) => (getLang() === 'en'
  ? String(a ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '') === String(b ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '')
  : normalize(a) === normalize(b));

let secret = { imposter: null, word: '', fake: '' };

export function start(ctx) {
  ctx.state.game = { id: 'imposter', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: ROUNDS, step: 'intro', pairs: shuffle(byLang({ sr: PAIRS_SR, en: PAIRS_EN })) };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

function sendWords(ctx) {
  const g = ctx.state.game;
  for (const id of g.ids) ctx.sendTo(id, 'word', { nonce: g.nonce, round: g.round, word: id === secret.imposter ? secret.fake : secret.word });
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  g.ids = shuffle(ctx.activePlayers().map((p) => p.id));
  const [word, fake] = Math.random() < 0.5 ? g.pairs[g.round - 1] : [...g.pairs[g.round - 1]].reverse();
  secret = { imposter: g.ids[Math.floor(Math.random() * g.ids.length)], word, fake };
  Object.assign(g, { step: 'talk', turn: 0, votes: {}, result: null, guess: null });
  g.turns = g.ids.length * CIRCLES;
  stopTimer(g);
  startTurn(ctx);
  sendWords(ctx);
}

function startTurn(ctx) {
  const g = ctx.state.game;
  startTimer(ctx, g, TURN_MS);
  ctx.sound('pass');
  ctx.broadcast();
  sendWords(ctx);
  const turn = g.turn;
  ctx.after(TURN_MS, () => nextTurn(ctx, g.round, turn));
}

function nextTurn(ctx, round, turn) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'talk' || g.turn !== turn) return;
  ctx.clearTimers();
  g.turn += 1;
  if (g.turn >= g.turns) return startVote(ctx);
  return startTurn(ctx);
}

function startVote(ctx) {
  const g = ctx.state.game;
  g.step = 'vote';
  startTimer(ctx, g, VOTE_MS);
  ctx.sound('fake');
  ctx.broadcast();
  const round = g.round;
  ctx.after(VOTE_MS, () => tally(ctx, round));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (!g || payload.nonce !== g.nonce || payload.round !== g.round || !g.ids?.includes(from)) return;
  if (type === 'said' && g.step === 'talk' && g.ids[g.turn % g.ids.length] === from) nextTurn(ctx, g.round, g.turn);
  if (type === 'vote' && g.step === 'vote' && !(from in g.votes) && g.ids.includes(payload.on) && payload.on !== from) {
    g.votes[from] = payload.on;
    if (g.ids.every((id) => id in g.votes || !ctx.player(id)?.connected)) tally(ctx, g.round);
    else ctx.broadcast();
  }
  if (type === 'guess' && g.step === 'guess' && from === secret.imposter) {
    g.guess = String(payload.text ?? '').trim().slice(0, 30);
    finish(ctx, g.round, sameWord(g.guess, secret.word));
  }
}

function tally(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'vote') return;
  ctx.clearTimers();
  const counts = {};
  for (const on of Object.values(g.votes)) counts[on] = (counts[on] ?? 0) + 1;
  const top = Math.max(0, ...Object.values(counts));
  const caught = top > 0 && counts[secret.imposter] === top && Object.values(counts).filter((c) => c === top).length === 1;
  g.counts = counts;
  if (!caught) return finish(ctx, round, false, false);
  // Uhvaćen — poslednja šansa: pogodi reč ostalih.
  g.step = 'guess';
  g.imposter = secret.imposter;
  startTimer(ctx, g, GUESS_MS);
  ctx.sound('out');
  ctx.broadcast();
  ctx.sendTo(secret.imposter, 'caught', { nonce: g.nonce, round: g.round });
  return ctx.after(GUESS_MS, () => finish(ctx, round, false));
}

function finish(ctx, round, guessed, caught = true) {
  const g = ctx.state.game;
  if (g.round !== round || (g.step !== 'guess' && g.step !== 'vote')) return;
  ctx.clearTimers();
  stopTimer(g);
  const gained = {};
  for (const [voter, on] of Object.entries(g.votes)) if (on === secret.imposter) gained[voter] = 2;
  if (!caught) gained[secret.imposter] = (gained[secret.imposter] ?? 0) + 4;
  else if (guessed) gained[secret.imposter] = (gained[secret.imposter] ?? 0) + 2;
  for (const [id, pts] of Object.entries(gained)) {
    const p = ctx.player(id);
    if (p) p.score += pts;
  }
  g.result = { imposter: secret.imposter, word: secret.word, fake: secret.fake, caught, guessed, gained };
  g.step = 'reveal';
  ctx.sound(caught && !guessed ? 'end' : 'boom');
  ctx.broadcast();
  ctx.after(9000, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, L(`${g.rounds} runde · ${CIRCLES} kruga asocijacija · igra se NAGLAS (ili u pozivu) 🗣️`, `${g.rounds} rounds · ${CIRCLES} circles of associations · played OUT LOUD (or on a call) 🗣️`));
  const label = `<div class="round-label">${L('Runda', 'Round')} ${g.round}/${g.rounds}</div>`;
  if (g.step === 'talk') {
    const speaker = g.ids[g.turn % g.ids.length];
    return `
      <section class="talk-live">${label}
        <p class="muted">${L('Krug', 'Circle')} ${Math.floor(g.turn / g.ids.length) + 1}/${CIRCLES} · ${L('pogledaj svoju reč na telefonu', 'check your word on your phone')}</p>
        <h1 class="big-question">🗣️ ${P(players, speaker)?.avatar ?? ''} ${esc(P(players, speaker)?.name ?? '')} — ${L('reci jednu asocijaciju!', 'say one association!')}</h1>
        ${timerHost(g)}
        <ul class="player-row">${g.ids.map((id, i) => `<li class="player-chip ${id === speaker ? 'has-bomb' : i < g.turn % g.ids.length ? 'cashed' : ''}"><span class="avatar">${P(players, id)?.avatar ?? ''}</span><span class="name">${esc(P(players, id)?.name ?? '')}</span></li>`).join('')}</ul>
      </section>`;
  }
  if (g.step === 'vote') {
    return `
      <section class="talk-live">${label}
        <div class="huge">🗳️</div><h1>${L('Ko je uljez?', 'Who is the imposter?')}</h1>
        <p class="rules">${L('Glasajte na telefonu', 'Vote on your phone')} · ${Object.keys(g.votes).length}/${g.ids.length}</p>
        ${timerHost(g)}
      </section>`;
  }
  if (g.step === 'guess') {
    const imp = P(players, g.imposter);
    return `
      <section class="talk-live">${label}
        <div class="sab-unmask"><span class="avatar">${imp?.avatar ?? ''}</span> ${esc(imp?.name ?? '')} 🕵️</div>
        <h1>${L('UHVAĆEN/A! Poslednja šansa: pogodi reč ostalih…', 'CAUGHT! Last chance: guess everyone else\'s word…')}</h1>
        ${timerHost(g)}
      </section>`;
  }
  const r = g.result;
  const imp = P(players, r.imposter);
  return `
    <section class="talk-live">${label}
      <p class="muted">${L('Uljez je bio/la…', 'The imposter was…')}</p>
      <div class="sab-unmask"><span class="avatar">${imp?.avatar ?? ''}</span> ${esc(imp?.name ?? '')} 🕵️</div>
      <h2>${L('Reč', 'Word')}: <b class="accent">${esc(r.word)}</b> · ${L('uljez je imao/la', 'the imposter had')}: <b class="hot">${esc(r.fake)}</b></h2>
      <h1 class="${r.caught && !r.guessed ? 'caught' : 'escaped'}">${!r.caught ? L('Izvukao/la se! 😎 (+4)', 'Got away with it! 😎 (+4)') : r.guessed ? L(`Uhvaćen/a, ali pogodio/la reč! (+2)`, 'Caught, but guessed the word! (+2)') : L('Uhvaćen/a! 🚨', 'Caught! 🚨')}</h1>
      <div class="scoreboard">${g.ids.map((id) => `<span class="score-chip">${P(players, id)?.avatar ?? ''} ${esc(P(players, id)?.name ?? '')} <b>+${r.gained[id] ?? 0}</b></span>`).join('')}</div>
    </section>`;
}

export function onPrivate(pc, type, payload) {
  if (type === 'word') pc.local.word = { key: `${payload.nonce}:${payload.round}`, word: payload.word };
  if (type === 'caught') pc.local.caught = `${payload.nonce}:${payload.round}`;
  if (pc.state?.game?.id === 'imposter') pc.render();
}

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  const players = pc.state.players;
  if (g.step === 'intro') return introPhone(meta, L('Ne pokazuj nikome svoju reč 🤫 Uljez ne zna da je uljez!', 'Don\'t show anyone your word 🤫 The imposter doesn\'t know they\'re the imposter!'));
  const key = `${g.nonce}:${g.round}`;
  const myWord = local.word?.key === key ? local.word.word : null;
  const wordBox = myWord ? `<div class="secret-word">${esc(myWord)}</div>` : `<p class="muted">${L('Čekam reč…', 'Waiting for the word…')}</p>`;

  if (g.step === 'talk') {
    const speaker = g.ids[g.turn % g.ids.length];
    const mine = speaker === id;
    return `
      <section class="tap-zone talk-phone ${mine ? 'my-turn' : ''}">
        <p class="muted">${L('Tvoja reč:', 'Your word:')}</p>
        ${wordBox}
        ${timerPhone(g, local)}
        <h2>${mine ? L('🗣️ Ti si na redu — reci naglas jednu asocijaciju!', '🗣️ Your turn — say one association out loud!') : `${L('Priča', 'Speaking')}: ${P(players, speaker)?.avatar ?? ''} ${esc(P(players, speaker)?.name ?? '')}`}</h2>
        ${mine ? `<button class="btn primary big" data-g="said">${L('Rekao/la sam ✅', 'Said it ✅')}</button>` : ''}
      </section>`;
  }
  if (g.step === 'vote') {
    if (g.votes?.[id] || local.voted === key) return `<section class="tap-zone intro"><div class="huge">🗳️</div><h2>${L('Glasao/la si', 'You voted')}</h2>${timerPhone(g, local)}</section>`;
    return `
      <section class="tap-zone talk-phone">
        <h2>${L('Ko je uljez?', 'Who is the imposter?')}</h2>
        <p class="muted">${L('Tvoja reč:', 'Your word:')} <b>${esc(myWord ?? '?')}</b></p>
        ${timerPhone(g, local)}
        <div class="throw-grid">${g.ids.filter((pid) => pid !== id).map((pid) => `<button class="throw-target" data-g="vote" data-v="${pid}"><span class="avatar">${P(players, pid)?.avatar ?? ''}</span><span class="name">${esc(P(players, pid)?.name ?? '')}</span></button>`).join('')}</div>
      </section>`;
  }
  if (g.step === 'guess') {
    if (local.caught === key) {
      return `
        <section class="tap-zone talk-phone evil">
          <h2>${L('🕵️ Ti si bio/la uljez!', '🕵️ You were the imposter!')}</h2>
          <p>${L(`Tvoja reč „${esc(myWord ?? '')}“ nije ista kao kod ostalih. Pogodi njihovu reč:`, `Your word “${esc(myWord ?? '')}” isn't the same as everyone else's. Guess their word:`)}</p>
          ${timerPhone(g, local)}
          ${textForm(local, { name: 'g-guess', placeholder: L('Reč ostalih…', 'Their word…'), button: L('Pogađam', 'Guess'), max: 30 })}
        </section>`;
    }
    return `<section class="tap-zone intro"><div class="huge">🚨</div><h2>${L('Uljez pogađa vašu reč…', 'The imposter is guessing your word…')}</h2>${timerPhone(g, local)}</section>`;
  }
  const r = g.result;
  const pts = r.gained[id] ?? 0;
  return `
    <section class="tap-zone result">
      <div class="huge">${r.imposter === id ? '🕵️' : pts ? '🎯' : '🙈'}</div>
      <h2>${r.imposter === id ? L('Bio/la si uljez!', 'You were the imposter!') : `${L('Uljez', 'Imposter')}: ${esc(P(players, r.imposter)?.name ?? '')}`}</h2>
      <p>${L('Reč', 'Word')}: <b>${esc(r.word)}</b> · ${L('uljez', 'imposter')}: <b>${esc(r.fake)}</b></p>
      <p class="pts-big">+${pts}</p>
    </section>`;
}

export function playerTap(pc, event) {
  const btn = event?.target?.closest?.('[data-g]');
  const g = pc.state.game;
  if (!btn) return;
  if (btn.dataset.g === 'said' && g.step === 'talk') pc.send('said', { nonce: g.nonce, round: g.round });
  if (btn.dataset.g === 'vote' && g.step === 'vote') {
    pc.local.voted = `${g.nonce}:${g.round}`;
    pc.send('vote', { nonce: g.nonce, round: g.round, on: btn.dataset.v });
    pc.render();
  }
}

export function playerSubmit(pc, form) {
  const g = pc.state.game;
  if (form.dataset.form !== 'g-guess' || g.step !== 'guess') return;
  const text = takeDraft(pc.local, 'g-guess').trim();
  if (text) pc.send('guess', { nonce: g.nonce, round: g.round, text });
}
