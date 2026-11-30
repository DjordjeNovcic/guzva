// 🕵️ Uljez
// Svi dobiju istu tajnu reč (npr. „More“), osim jednog — uljez dobije sličnu („Bazen“) i NE ZNA
// da je uljez. Redom svako naglas kaže jednu asocijaciju (u online sobi glas ostaje uključen),
// pa svi glasaju ko je uljez. Ako ga uhvate, uljez ima poslednju šansu da pogodi reč ostalih.
// Poeni po rundi: glasao/la za uljeza +2 · uljez +1 za svaki glas koji je otišao na nekog drugog (do +3),
// +2 ako se izvuče, a uhvaćen uljez koji pogodi reč +2.
import { esc, shuffle } from '../ui.js';
import { P, intro, introPhone, normalize, pickFresh, reactBar, resultsAttrs, revealSound, sameAnswer, startTimer, stopTimer, takeDraft, textForm, timerPhone } from './common.js';
import { L, byLang, getLang } from '../i18n.js';

export const meta = {
  id: 'imposter',
  get name() { return L('Uljez', 'Imposter'); },
  emoji: '🕵️‍♂️',
  min: 3,
  voice: true, // igra se pričanjem: u online sobi glas ostaje uključen
  get rules() { return L('Svi imaju istu tajnu reč — osim <b>uljeza</b>, koji ima sličnu (i ne zna to!). Redom recite <b>naglas po jednu asocijaciju</b>, pa glasajte ko je uljez.', 'Everyone has the same secret word — except the <b>imposter</b>, who has a similar one (and doesn\'t know it!). Take turns saying <b>one association out loud</b>, then vote for the imposter.'); },
};

const ROUNDS = 3;
const TURN_MS = 15000;
const VOTE_MS = 25000;
const GUESS_MS = 25000;
const CATCH = 2; // glas za uljeza
const ESCAPE = 2; // uljez se izvukao
const GUESSED = 2; // uhvaćen, ali pogodio reč
const DODGE_CAP = 3; // najviše poena za izbegnute glasove
const PAIRS_SR = [
  ['More', 'Bazen'], ['Pica', 'Burek'], ['Kafa', 'Čaj'], ['Fudbal', 'Košarka'], ['Zima', 'Jesen'],
  ['Avion', 'Helikopter'], ['Gitara', 'Violina'], ['Bioskop', 'Pozorište'], ['Planina', 'Brdo'], ['Škola', 'Fakultet'],
  ['Svadba', 'Rođendan'], ['Doktor', 'Zubar'], ['Sneg', 'Led'], ['Hleb', 'Kifla'], ['Reka', 'Jezero'],
  ['Policajac', 'Vojnik'], ['Torta', 'Palačinke'], ['Bicikl', 'Motor'], ['Kiša', 'Oluja'], ['Jabuka', 'Kruška'],
  ['Plaža', 'Pustinja'], ['Voz', 'Autobus'], ['Lav', 'Tigar'], ['Pas', 'Vuk'], ['Telefon', 'Tablet'],
  ['Tuš', 'Kada'], ['Olovka', 'Hemijska'], ['Vino', 'Pivo'], ['Doručak', 'Večera'], ['Čarape', 'Rukavice'],
  ['Kečap', 'Majonez'], ['Med', 'Džem'], ['Krevet', 'Kauč'], ['Viljuška', 'Kašika'], ['Vampir', 'Zombi'],
  ['Pčela', 'Osa'], ['Ajkula', 'Delfin'], ['Sunce', 'Mesec'], ['Sat', 'Budilnik'], ['Limun', 'Pomorandža'],
  ['Lubenica', 'Dinja'], ['Kokice', 'Čips'], ['Pljeskavica', 'Ćevapi'], ['Bolnica', 'Apoteka'], ['Hotel', 'Kamp'],
  ['Frizer', 'Berber'], ['Brod', 'Podmornica'], ['Koncert', 'Žurka'],
];
const PAIRS_EN = [
  ['Sea', 'Pool'], ['Pizza', 'Burger'], ['Coffee', 'Tea'], ['Football', 'Basketball'], ['Winter', 'Autumn'],
  ['Plane', 'Helicopter'], ['Guitar', 'Violin'], ['Cinema', 'Theatre'], ['Mountain', 'Hill'], ['School', 'University'],
  ['Wedding', 'Birthday'], ['Doctor', 'Dentist'], ['Snow', 'Ice'], ['Bread', 'Croissant'], ['River', 'Lake'],
  ['Police officer', 'Soldier'], ['Cake', 'Pancakes'], ['Bicycle', 'Motorbike'], ['Rain', 'Storm'], ['Apple', 'Pear'],
  ['Beach', 'Desert'], ['Train', 'Bus'], ['Lion', 'Tiger'], ['Dog', 'Wolf'], ['Phone', 'Tablet'],
  ['Shower', 'Bath'], ['Pen', 'Pencil'], ['Wine', 'Beer'], ['Breakfast', 'Dinner'], ['Socks', 'Gloves'],
  ['Ketchup', 'Mayonnaise'], ['Honey', 'Jam'], ['Bed', 'Sofa'], ['Fork', 'Spoon'], ['Vampire', 'Zombie'],
  ['Bee', 'Wasp'], ['Shark', 'Dolphin'], ['Sun', 'Moon'], ['Watch', 'Alarm clock'], ['Lemon', 'Orange'],
  ['Watermelon', 'Melon'], ['Popcorn', 'Crisps'], ['Hospital', 'Pharmacy'], ['Hotel', 'Campsite'], ['Ship', 'Submarine'],
  ['Concert', 'Party'],
];
// Pogodak: ista reč bez kvačica/velikih slova (ćirilica = latinica), ili jedna greška u kucanju.
const sameWord = (a, b) => normalize(a) === normalize(b) || sameAnswer(a, b);

export function start(ctx) {
  const lang = getLang() === 'en' ? 'en' : 'sr';
  ctx.state.game = {
    id: 'imposter', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: ROUNDS, step: 'intro',
    // Tajne (samo glavni ekran): parovi reči i ko je uljez.
    _pairs: pickFresh(`imposter-${lang}`, byLang({ sr: PAIRS_SR, en: PAIRS_EN }), ROUNDS, (p) => p.join('/')),
    _imp: null, _word: '', _fake: '',
  };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

function sendWords(ctx) {
  const g = ctx.state.game;
  for (const id of g.ids) ctx.sendTo(id, 'word', { nonce: g.nonce, round: g.round, word: id === g._imp ? g._fake : g._word });
}

const here = (ctx, id) => !!ctx.player(id)?.connected;

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  g.ids = shuffle(ctx.activePlayers().map((p) => p.id));
  const pair = g._pairs[(g.round - 1) % g._pairs.length];
  const [word, fake] = Math.random() < 0.5 ? pair : [...pair].reverse();
  Object.assign(g, { _imp: g.ids[Math.floor(Math.random() * g.ids.length)], _word: word, _fake: fake });
  Object.assign(g, { step: 'talk', turn: 0, votes: {}, voted: {}, _votes: {}, result: null, guess: null, imposter: null });
  g.turns = g.ids.length; // jedan krug: svako po jednu asocijaciju
  stopTimer(g);
  startTurn(ctx);
}

function startTurn(ctx) {
  const g = ctx.state.game;
  // Ko je izašao, preskače se (bez 15 s tišine).
  while (g.turn < g.turns && !here(ctx, g.ids[g.turn])) g.turn += 1;
  if (g.turn >= g.turns) return startVote(ctx);
  startTimer(ctx, g, TURN_MS);
  ctx.sound('pass');
  ctx.broadcast();
  sendWords(ctx);
  const { turn, round } = g;
  ctx.after(TURN_MS, () => nextTurn(ctx, round, turn));
  const watch = () => {
    if (g.round !== round || g.step !== 'talk' || g.turn !== turn) return;
    if (!here(ctx, g.ids[turn])) return nextTurn(ctx, round, turn);
    ctx.after(1000, watch);
  };
  ctx.after(1000, watch);
}

function nextTurn(ctx, round, turn) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'talk' || g.turn !== turn) return;
  ctx.clearTimers();
  g.turn += 1;
  return startTurn(ctx);
}

const allVoted = (ctx) => {
  const g = ctx.state.game;
  return g.ids.every((id) => id in g._votes || !here(ctx, id));
};

function startVote(ctx) {
  const g = ctx.state.game;
  g.step = 'vote';
  startTimer(ctx, g, VOTE_MS);
  ctx.sound('fake');
  ctx.broadcast();
  const round = g.round;
  ctx.after(VOTE_MS, () => tally(ctx, round));
  // Neko izašao usred glasanja — ne čekamo njegov glas do kraja tajmera.
  const check = () => {
    if (g.round !== round || g.step !== 'vote') return;
    if (allVoted(ctx)) return tally(ctx, round);
    ctx.after(1000, check);
  };
  ctx.after(1000, check);
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (!g || payload.nonce !== g.nonce || payload.round !== g.round || !g.ids?.includes(from)) return;
  if (type === 'need-word' && g.step !== 'intro') return ctx.sendTo(from, 'word', { nonce: g.nonce, round: g.round, word: from === g._imp ? g._fake : g._word });
  if (type === 'said' && g.step === 'talk' && g.ids[g.turn] === from) nextTurn(ctx, g.round, g.turn);
  if (type === 'vote' && g.step === 'vote' && !(from in g._votes) && g.ids.includes(payload.on) && payload.on !== from) {
    // Za koga je ko glasao — tajna do otkrivanja (javno je samo da je glasao).
    g._votes[from] = payload.on;
    g.voted[from] = true;
    if (allVoted(ctx)) tally(ctx, g.round);
    else ctx.broadcast();
  }
  if (type === 'guess' && g.step === 'guess' && from === g._imp) {
    g.guess = String(payload.text ?? '').trim().slice(0, 30);
    finish(ctx, g.round, sameWord(g.guess, g._word));
  }
}

function tally(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'vote') return;
  ctx.clearTimers();
  const counts = {};
  g.votes = { ...g._votes };
  for (const on of Object.values(g.votes)) counts[on] = (counts[on] ?? 0) + 1;
  const top = Math.max(0, ...Object.values(counts));
  const caught = top > 0 && counts[g._imp] === top && Object.values(counts).filter((c) => c === top).length === 1;
  g.counts = counts;
  if (!caught || !here(ctx, g._imp)) return finish(ctx, round, false, caught);
  // Uhvaćen — poslednja šansa: pogodi reč ostalih.
  g.step = 'guess';
  g.imposter = g._imp;
  startTimer(ctx, g, GUESS_MS);
  ctx.sound('out');
  ctx.broadcast();
  ctx.sendTo(g._imp, 'caught', { nonce: g.nonce, round: g.round });
  ctx.after(GUESS_MS, () => finish(ctx, round, false));
  const watch = () => {
    if (g.round !== round || g.step !== 'guess') return;
    if (!here(ctx, g._imp)) return finish(ctx, round, false);
    ctx.after(1000, watch);
  };
  return ctx.after(1000, watch);
}

function finish(ctx, round, guessed, caught = true) {
  const g = ctx.state.game;
  if (g.round !== round || (g.step !== 'guess' && g.step !== 'vote')) return;
  ctx.clearTimers();
  stopTimer(g);
  const imp = g._imp;
  const gained = {};
  const add = (id, pts) => { if (pts) gained[id] = (gained[id] ?? 0) + pts; };
  let dodged = 0;
  for (const [voter, on] of Object.entries(g.votes)) {
    if (voter === imp) continue;
    if (on === imp) add(voter, CATCH);
    else dodged += 1;
  }
  add(imp, Math.min(DODGE_CAP, dodged) + (!caught ? ESCAPE : guessed ? GUESSED : 0));
  for (const [id, pts] of Object.entries(gained)) {
    const p = ctx.player(id);
    if (p) p.score += pts;
  }
  g.result = { imposter: imp, word: g._word, fake: g._fake, caught, guessed, gained, dodged, counts: g.counts ?? {} };
  g.step = 'reveal';
  ctx.sound(caught && !guessed ? 'end' : 'boom');
  revealSound(ctx, g.ids.length);
  ctx.broadcast();
  ctx.after(8000 + g.ids.length * 380, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

// Tajmer na TV-u: nov element za svako odbrojavanje (data-key) i stalan stil. timerHost iz common.js
// pri svakom osvežavanju table menja animation-delay, a browser tada „računa dvaput“ (traka ide duplo brže).
const tvTimer = (g, key) => (g.until ? `<div class="word-timer" data-key="tt-${key}"><div style="animation-duration:${Math.round(g.total)}ms"></div></div>` : '');

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') {
    return intro(meta, ctx.online
      ? L(`${g.rounds} runde · svako po jednu asocijaciju · 🎙️ glas ostaje uključen tokom igre — uključi ga!`, `${g.rounds} rounds · one association each · 🎙️ voice stays on during this game — turn it on!`)
      : L(`${g.rounds} runde · svako po jednu asocijaciju · igra se NAGLAS 🗣️`, `${g.rounds} rounds · one association each · played OUT LOUD 🗣️`));
  }
  const label = `<div class="round-label">${L('Runda', 'Round')} ${g.round}/${g.rounds}</div>`;
  if (g.step === 'talk') {
    const speaker = g.ids[g.turn];
    return `
      <section class="talk-live">${label}
        <p class="muted">${L('Pogledaj svoju reč na telefonu', 'Check your word on your phone')}${ctx.online ? ` · 🎙️ ${L('pričajte preko glasa', 'talk over voice')}` : ''}</p>
        <h1 class="big-question">🗣️ ${P(players, speaker)?.avatar ?? ''} ${esc(P(players, speaker)?.name ?? '')} — ${L('reci jednu asocijaciju!', 'say one association!')}</h1>
        ${tvTimer(g, `${g.round}-${g.turn}`)}
        <ul class="player-row">${g.ids.map((id, i) => `<li class="player-chip ${id === speaker ? 'has-bomb' : i < g.turn ? 'cashed' : ''} ${P(players, id)?.connected ? '' : 'away'}"><span class="avatar">${P(players, id)?.avatar ?? ''}</span><span class="name">${esc(P(players, id)?.name ?? '')}</span></li>`).join('')}</ul>
      </section>`;
  }
  if (g.step === 'vote') {
    return `
      <section class="talk-live">${label}
        <div class="huge">🗳️</div><h1>${L('Ko je uljez?', 'Who is the imposter?')}</h1>
        <p class="rules">${L('Glasajte na telefonu', 'Vote on your phone')} · ${Object.keys(g.voted ?? {}).length}/${g.ids.length}</p>
        ${tvTimer(g, `v${g.round}`)}
      </section>`;
  }
  if (g.step === 'guess') {
    const imp = P(players, g.imposter);
    return `
      <section class="talk-live">${label}
        <div class="sab-unmask"><span class="avatar">${imp?.avatar ?? ''}</span> ${esc(imp?.name ?? '')} 🕵️</div>
        <h1>${L('UHVAĆEN/A! Poslednja šansa: pogodi reč ostalih…', 'CAUGHT! Last chance: guess everyone else\'s word…')}</h1>
        ${tvTimer(g, `g${g.round}`)}
      </section>`;
  }
  const r = g.result;
  const imp = P(players, r.imposter);
  const verdict = !r.caught
    ? L(`Izvukao/la se! 😎 (+${ESCAPE})`, `Got away with it! 😎 (+${ESCAPE})`)
    : r.guessed ? L(`Uhvaćen/a, ali pogodio/la reč! (+${GUESSED})`, `Caught, but guessed the word! (+${GUESSED})`) : L('Uhvaćen/a! 🚨', 'Caught! 🚨');
  // Ko je za koga glasao, red po red (najviše poena poslednji).
  const rows = g.ids.map((id) => ({ id, pts: r.gained[id] ?? 0, votes: r.counts[id] ?? 0 })).sort((a, b) => b.pts - a.pts || b.votes - a.votes);
  return `
    <section class="talk-live imp-reveal">${label}
      <div class="sab-unmask"><span class="avatar">${imp?.avatar ?? ''}</span> ${esc(imp?.name ?? '')} 🕵️</div>
      <h2>${L('Reč', 'Word')}: <b class="accent">${esc(r.word)}</b> · ${L('uljez je imao/la', 'the imposter had')}: <b class="hot">${esc(r.fake)}</b>${g.guess ? ` · ${L('pogađao/la', 'guessed')}: „${esc(g.guess)}“` : ''}</h2>
      <h1 class="${r.caught && !r.guessed ? 'caught' : 'escaped'}">${verdict}</h1>
      <ol ${resultsAttrs(rows.length)}>
        ${rows.map((row, i) => `
          <li class="result-row" style="--i:${i}">
            <span class="place">${row.votes}×</span>
            <span class="avatar">${P(players, row.id)?.avatar ?? ''}</span>
            <span class="name">${esc(P(players, row.id)?.name ?? '')} ${row.id === r.imposter ? '🕵️' : ''}</span>
            <span class="muted">${row.id === r.imposter ? (r.dodged ? L(`izbegao/la ${r.dodged} glas(a)`, `dodged ${r.dodged} vote(s)`) : '') : g.votes[row.id] ? `🗳️ → ${P(players, g.votes[row.id])?.avatar ?? ''}${g.votes[row.id] === r.imposter ? ' ✅' : ''}` : L('nije glasao/la', 'didn\'t vote')}</span>
            <span class="pts ${row.pts ? 'plus' : ''}">+${row.pts}</span>
          </li>`).join('')}
      </ol>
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
  // Osvežen telefon nema reč — traži je (najviše jednom u 2 s).
  if (!myWord && g.ids?.includes(id) && g.step !== 'reveal' && mayAsk(pc, key)) pc.send('need-word', { nonce: g.nonce, round: g.round });
  const wordBox = myWord ? `<div class="secret-word">${esc(myWord)}</div>` : `<p class="muted">${L('Čekam reč…', 'Waiting for the word…')}</p>`;

  if (g.step === 'talk') {
    const speaker = g.ids[g.turn];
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
    if (g.voted?.[id] || local.voted === key) return `<section class="tap-zone intro"><div class="huge">🗳️</div><h2>${L('Glasao/la si', 'You voted')}</h2>${timerPhone(g, local)}${reactBar(L('Navijaj:', 'Cheer:'))}</section>`;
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
      const sent = local.sent?.key === key ? local.sent.text : null;
      return `
        <section class="tap-zone talk-phone evil">
          <h2>${L('🕵️ Ti si bio/la uljez!', '🕵️ You were the imposter!')}</h2>
          <p>${L(`Tvoja reč „${esc(myWord ?? '')}“ nije ista kao kod ostalih. Pogodi njihovu reč:`, `Your word “${esc(myWord ?? '')}” isn't the same as everyone else's. Guess their word:`)}</p>
          ${timerPhone(g, local)}
          ${sent
            ? `<p class="imp-sent">📨 ${L('Poslato', 'Sent')}: „${esc(sent)}“ — ${L('gledaj tablu…', 'watch the board…')}</p>`
            : textForm(local, { name: 'g-guess', placeholder: L('Reč ostalih…', 'Their word…'), button: L('Pogađam', 'Guess'), max: 30 })}
        </section>`;
    }
    return `<section class="tap-zone intro"><div class="huge">🚨</div><h2>${L('Uljez pogađa vašu reč…', 'The imposter is guessing your word…')}</h2>${timerPhone(g, local)}${reactBar(L('Navijaj:', 'Cheer:'))}</section>`;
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

// Tajna nije stigla (npr. telefon se osvežio)? Pitaj glavni ekran — ali tek ako ne stigne ni posle 1,5 s
// (obično stigne odmah), i najviše jednom u 2 s.
function mayAsk(pc, key) {
  const { local } = pc;
  const now = performance.now();
  if (local.askKey !== key) { local.askKey = key; local.askFirst = now; local.askedAt = -1e9; setTimeout(() => pc.render(), 1600); return false; }
  if (now - local.askFirst < 1500 || now - local.askedAt < 2000) return false;
  local.askedAt = now;
  return true;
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
  if (!text) return;
  pc.send('guess', { nonce: g.nonce, round: g.round, text });
  pc.local.sent = { key: `${g.nonce}:${g.round}`, text };
  pc.render();
}
