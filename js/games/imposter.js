// 🕵️ Uljez
// Svi dobiju istu tajnu reč (npr. „More“), osim jednog — uljez dobije sličnu („Bazen“) i NE ZNA
// da je uljez. Redom svako naglas kaže jednu asocijaciju (dva kruga), pa svi glasaju ko je uljez.
// Ako ga uhvate, uljez ima poslednju šansu da pogodi reč ostalih.
// Poeni: glasao/la za uljeza +2 · uljez koji se izvuče +4 · uhvaćen uljez koji pogodi reč +2.
import { esc, shuffle } from '../ui.js';
import { P, intro, introPhone, normalize, startTimer, stopTimer, takeDraft, textForm, timerHost, timerPhone } from './common.js';

export const meta = {
  id: 'imposter',
  name: 'Uljez',
  emoji: '🕵️‍♂️',
  min: 3,
  rules: 'Svi imaju istu tajnu reč — osim <b>uljeza</b>, koji ima sličnu (i ne zna to!). Redom recite <b>naglas po jednu asocijaciju</b>, pa glasajte ko je uljez.',
};

const ROUNDS = 2;
const CIRCLES = 2;
const TURN_MS = 15000;
const VOTE_MS = 25000;
const GUESS_MS = 25000;
const PAIRS = [
  ['More', 'Bazen'], ['Mačka', 'Pas'], ['Pica', 'Burek'], ['Kafa', 'Čaj'], ['Fudbal', 'Košarka'],
  ['Zima', 'Jesen'], ['Avion', 'Helikopter'], ['Gitara', 'Violina'], ['Bioskop', 'Pozorište'], ['Planina', 'Brdo'],
  ['Škola', 'Fakultet'], ['Svadba', 'Rođendan'], ['Doktor', 'Zubar'], ['Sneg', 'Led'], ['Hleb', 'Kifla'],
  ['Telefon', 'Računar'], ['Reka', 'Jezero'], ['Policajac', 'Vojnik'], ['Torta', 'Palačinke'], ['Bicikl', 'Motor'],
  ['Kiša', 'Magla'], ['Jabuka', 'Kruška'], ['Plaža', 'Pustinja'], ['Voz', 'Autobus'], ['Ples', 'Pevanje'],
];

let secret = { imposter: null, word: '', fake: '' };

export function start(ctx) {
  ctx.state.game = { id: 'imposter', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: ROUNDS, step: 'intro', pairs: shuffle(PAIRS) };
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
    finish(ctx, g.round, normalize(g.guess) === normalize(secret.word));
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
  if (g.step === 'intro') return intro(meta, `${g.rounds} runde · ${CIRCLES} kruga asocijacija · igra se NAGLAS (ili u pozivu) 🗣️`);
  const label = `<div class="round-label">Runda ${g.round}/${g.rounds}</div>`;
  if (g.step === 'talk') {
    const speaker = g.ids[g.turn % g.ids.length];
    return `
      <section class="talk-live">${label}
        <p class="muted">Krug ${Math.floor(g.turn / g.ids.length) + 1}/${CIRCLES} · pogledaj svoju reč na telefonu</p>
        <h1 class="big-question">🗣️ ${P(players, speaker)?.avatar ?? ''} ${esc(P(players, speaker)?.name ?? '')} — reci jednu asocijaciju!</h1>
        ${timerHost(g)}
        <ul class="player-row">${g.ids.map((id, i) => `<li class="player-chip ${id === speaker ? 'has-bomb' : i < g.turn % g.ids.length ? 'cashed' : ''}"><span class="avatar">${P(players, id)?.avatar ?? ''}</span><span class="name">${esc(P(players, id)?.name ?? '')}</span></li>`).join('')}</ul>
      </section>`;
  }
  if (g.step === 'vote') {
    return `
      <section class="talk-live">${label}
        <div class="huge">🗳️</div><h1>Ko je uljez?</h1>
        <p class="rules">Glasajte na telefonu · ${Object.keys(g.votes).length}/${g.ids.length}</p>
        ${timerHost(g)}
      </section>`;
  }
  if (g.step === 'guess') {
    const imp = P(players, g.imposter);
    return `
      <section class="talk-live">${label}
        <div class="sab-unmask"><span class="avatar">${imp?.avatar ?? ''}</span> ${esc(imp?.name ?? '')} 🕵️</div>
        <h1>UHVAĆEN/A! Poslednja šansa: pogodi reč ostalih…</h1>
        ${timerHost(g)}
      </section>`;
  }
  const r = g.result;
  const imp = P(players, r.imposter);
  return `
    <section class="talk-live">${label}
      <p class="muted">Uljez je bio/la…</p>
      <div class="sab-unmask"><span class="avatar">${imp?.avatar ?? ''}</span> ${esc(imp?.name ?? '')} 🕵️</div>
      <h2>Reč: <b class="accent">${esc(r.word)}</b> · uljez je imao/la: <b class="hot">${esc(r.fake)}</b></h2>
      <h1 class="${r.caught && !r.guessed ? 'caught' : 'escaped'}">${!r.caught ? 'Izvukao/la se! 😎 (+4)' : r.guessed ? `Uhvaćen/a, ali pogodio/la reč! (+2)` : 'Uhvaćen/a! 🚨'}</h1>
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
  if (g.step === 'intro') return introPhone(meta, 'Ne pokazuj nikome svoju reč 🤫 Uljez ne zna da je uljez!');
  const key = `${g.nonce}:${g.round}`;
  const myWord = local.word?.key === key ? local.word.word : null;
  const wordBox = myWord ? `<div class="secret-word">${esc(myWord)}</div>` : '<p class="muted">Čekam reč…</p>';

  if (g.step === 'talk') {
    const speaker = g.ids[g.turn % g.ids.length];
    const mine = speaker === id;
    return `
      <section class="tap-zone talk-phone ${mine ? 'my-turn' : ''}">
        <p class="muted">Tvoja reč:</p>
        ${wordBox}
        ${timerPhone(g, local)}
        <h2>${mine ? '🗣️ Ti si na redu — reci naglas jednu asocijaciju!' : `Priča: ${P(players, speaker)?.avatar ?? ''} ${esc(P(players, speaker)?.name ?? '')}`}</h2>
        ${mine ? '<button class="btn primary big" data-g="said">Rekao/la sam ✅</button>' : ''}
      </section>`;
  }
  if (g.step === 'vote') {
    if (g.votes?.[id] || local.voted === key) return `<section class="tap-zone intro"><div class="huge">🗳️</div><h2>Glasao/la si</h2>${timerPhone(g, local)}</section>`;
    return `
      <section class="tap-zone talk-phone">
        <h2>Ko je uljez?</h2>
        <p class="muted">Tvoja reč: <b>${esc(myWord ?? '?')}</b></p>
        ${timerPhone(g, local)}
        <div class="throw-grid">${g.ids.filter((pid) => pid !== id).map((pid) => `<button class="throw-target" data-g="vote" data-v="${pid}"><span class="avatar">${P(players, pid)?.avatar ?? ''}</span><span class="name">${esc(P(players, pid)?.name ?? '')}</span></button>`).join('')}</div>
      </section>`;
  }
  if (g.step === 'guess') {
    if (local.caught === key) {
      return `
        <section class="tap-zone talk-phone evil">
          <h2>🕵️ Ti si bio/la uljez!</h2>
          <p>Tvoja reč „${esc(myWord ?? '')}“ nije ista kao kod ostalih. Pogodi njihovu reč:</p>
          ${timerPhone(g, local)}
          ${textForm(local, { name: 'g-guess', placeholder: 'Reč ostalih…', button: 'Pogađam', max: 30 })}
        </section>`;
    }
    return `<section class="tap-zone intro"><div class="huge">🚨</div><h2>Uljez pogađa vašu reč…</h2>${timerPhone(g, local)}</section>`;
  }
  const r = g.result;
  const pts = r.gained[id] ?? 0;
  return `
    <section class="tap-zone result">
      <div class="huge">${r.imposter === id ? '🕵️' : pts ? '🎯' : '🙈'}</div>
      <h2>${r.imposter === id ? 'Bio/la si uljez!' : `Uljez: ${esc(P(players, r.imposter)?.name ?? '')}`}</h2>
      <p>Reč: <b>${esc(r.word)}</b> · uljez: <b>${esc(r.fake)}</b></p>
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
