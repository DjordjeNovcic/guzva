// 🤥 Lažov
// Na TV-u je neobično pitanje. Svako na telefonu smisli uverljiv LAŽAN odgovor.
// Lažovi se mešaju sa tačnim odgovorom, pa svi glasaju šta misle da je istina.
// Poeni: pogodiš istinu +3 · za svakog ko poveruje u tvoju laž +2.
import { esc, shuffle } from '../ui.js';
import { P, choiceButtons, intro, introPhone, normalize, startTimer, stopTimer, takeDraft, textForm, timerHost, timerPhone } from './common.js';

export const meta = {
  id: 'liar',
  name: 'Lažov',
  emoji: '🤥',
  min: 3,
  rules: 'Smisli <b>uverljiv lažni odgovor</b> na čudno pitanje. Onda svi biraju šta je istina. Pogodiš istinu <b>+3</b>, a za svakog koga prevariš <b>+2</b>.',
};

const ROUNDS = 4;
const WRITE_MS = 50000;
const VOTE_MS = 25000;
const TRUTH = 3;
const FOOLED = 2;

// Samo proverene činjenice.
const QUESTIONS = [
  ['Koliko srca ima hobotnica?', 'Tri'],
  ['Od čega su pravljene prve loptice za golf?', 'Od drveta'],
  ['Koje boje je krv hobotnice?', 'Plave'],
  ['Koliko nogu ima jastog?', 'Deset'],
  ['Na kojoj planeti dan traje duže od godine?', 'Na Veneri'],
  ['Kako se zove strah od dugačkih reči?', 'Hipopotomonstroseskvipedaliofobija'],
  ['Koja ptica može da leti unazad?', 'Kolibri'],
  ['Kog je oblika izmet vombata?', 'Kocke'],
  ['Koja životinja spava i do 22 sata dnevno?', 'Koala'],
  ['Koji organ u ljudskom telu može sam da se obnovi?', 'Jetra'],
  ['Koji je jedini metal koji je tečan na sobnoj temperaturi?', 'Živa'],
  ['Kako se na engleskom zove jato sova?', 'Parlament'],
  ['Koje ptice je Nikola Tesla voleo da hrani i neguje?', 'Golubove'],
  ['Koliko očiju ima pčela?', 'Pet'],
  ['Koja je najmanja država na svetu?', 'Vatikan'],
  ['Od čega je napravljen rog nosoroga?', 'Od keratina, kao nokti'],
  ['Šta mnogi Japanci tradicionalno jedu za Božić?', 'Piletinu iz KFC-a'],
  ['Koliko je trajao najkraći rat u istoriji?', 'Oko 40 minuta'],
  ['Koja kopnena životinja ima najveće oči?', 'Noj'],
  ['Koje boje je bio Kip slobode kad je postavljen?', 'Bakarne, smeđe-crvene'],
];

let used = [];

export function start(ctx) {
  used = shuffle(QUESTIONS);
  ctx.state.game = {
    id: 'liar', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: ROUNDS, step: 'intro',
    ids: [], question: '', truth: '', lies: {}, options: [], votes: {}, result: null,
  };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  const [question, truth] = used[(g.round - 1) % used.length];
  Object.assign(g, { question, truth: '', lies: {}, options: [], votes: {}, result: null, step: 'write' });
  g.ids = ctx.activePlayers().map((p) => p.id);
  roundTruth = truth;
  startTimer(ctx, g, WRITE_MS);
  ctx.sound('go');
  ctx.broadcast();
  ctx.after(WRITE_MS, () => startVote(ctx, g.round));
}

// Istina se ne šalje telefonima dok se ne otkrije (samo se pomeša među ponuđene odgovore).
let roundTruth = '';

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (!g || payload.nonce !== g.nonce || payload.round !== g.round || !g.ids.includes(from)) return;

  if (type === 'lie' && g.step === 'write') {
    const text = String(payload.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (text.length < 1) return;
    if (normalize(text) === normalize(roundTruth)) {
      ctx.sendTo(from, 'liar-truth', { nonce: g.nonce, round: g.round });
      return;
    }
    g.lies[from] = text;
    ctx.sound('pass');
    if (g.ids.every((id) => id in g.lies || !ctx.player(id)?.connected)) startVote(ctx, g.round);
    else ctx.broadcast();
    return;
  }

  if (type === 'vote' && g.step === 'vote' && !(from in g.votes)) {
    const option = g.options.find((o) => o.key === payload.key);
    if (!option || option.authors.includes(from)) return;
    g.votes[from] = option.key;
    if (g.ids.every((id) => id in g.votes || !ctx.player(id)?.connected)) reveal(ctx, g.round);
    else ctx.broadcast();
  }
}

function startVote(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'write') return;
  ctx.clearTimers();
  // Iste laži se spajaju u jedan odgovor (sa više autora).
  const byText = new Map();
  for (const [id, text] of Object.entries(g.lies)) {
    const k = normalize(text);
    if (!byText.has(k)) byText.set(k, { text, authors: [] });
    byText.get(k).authors.push(id);
  }
  const options = [...byText.values()].map((o, i) => ({ key: `l${i}`, text: o.text, authors: o.authors }));
  options.push({ key: 't', text: roundTruth, authors: [] });
  g.options = shuffle(options);
  g.step = 'vote';
  startTimer(ctx, g, VOTE_MS);
  ctx.sound('fake');
  ctx.broadcast();
  ctx.after(VOTE_MS, () => reveal(ctx, round));
}

function reveal(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'vote') return;
  ctx.clearTimers();
  stopTimer(g);
  const gained = {};
  const add = (id, n) => { gained[id] = (gained[id] ?? 0) + n; };
  for (const [voter, key] of Object.entries(g.votes)) {
    if (key === 't') add(voter, TRUTH);
    else for (const author of g.options.find((o) => o.key === key)?.authors ?? []) add(author, FOOLED);
  }
  for (const [id, pts] of Object.entries(gained)) {
    const p = ctx.player(id);
    if (p) p.score += pts;
  }
  g.truth = roundTruth;
  g.result = { gained };
  g.step = 'reveal';
  ctx.sound('end');
  ctx.broadcast();
  ctx.after(9000, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, `${g.rounds} pitanja · ne govori naglas šta si napisao/la 🤫`);
  const label = `<div class="round-label">Runda ${g.round}/${g.rounds}</div>`;
  const q = `<h1 class="big-question">${esc(g.question)}</h1>`;

  if (g.step === 'write') {
    const done = Object.keys(g.lies).length;
    return `
      <section class="talk-live">${label}${q}
        <p class="rules">Na telefonu napiši <b>uverljivu laž</b> · napisalo: <b>${done}/${g.ids.length}</b></p>
        ${timerHost(g)}
        <ul class="player-row">${g.ids.map((id) => `<li class="player-chip ${id in g.lies ? 'cashed' : ''}"><span class="avatar">${P(players, id)?.avatar}</span><span class="name">${esc(P(players, id)?.name ?? '')}</span><span>${id in g.lies ? '✍️' : '🤔'}</span></li>`).join('')}</ul>
      </section>`;
  }

  if (g.step === 'vote') {
    return `
      <section class="talk-live">${label}${q}
        <ol class="answer-list">${g.options.map((o) => `<li>${esc(o.text)}</li>`).join('')}</ol>
        ${timerHost(g)}
        <p class="muted">Glasajte na telefonu: šta je istina? · glasalo ${Object.keys(g.votes).length}/${g.ids.length}</p>
      </section>`;
  }

  // reveal
  const voters = (key) => Object.entries(g.votes).filter(([, k]) => k === key).map(([id]) => P(players, id)?.avatar ?? '').join(' ');
  return `
    <section class="talk-live">${label}${q}
      <ol class="answer-list reveal">${g.options.map((o) => `
        <li class="${o.key === 't' ? 'truth' : 'lie'}">
          <span class="answer-text">${o.key === 't' ? '✅' : '🤥'} ${esc(o.text)}</span>
          <span class="answer-meta">${o.key === 't' ? '<b>ISTINA</b>' : `laž: ${o.authors.map((a) => `${P(players, a)?.avatar ?? ''} ${esc(P(players, a)?.name ?? '')}`).join(', ')}`}
          ${voters(o.key) ? ` · poverovali: ${voters(o.key)}` : ''}</span>
        </li>`).join('')}</ol>
      <div class="scoreboard">${g.ids.map((id) => `<span class="score-chip">${P(players, id)?.avatar} ${esc(P(players, id)?.name ?? '')} <b>+${g.result.gained[id] ?? 0}</b></span>`).join('')}</div>
    </section>`;
}

export function onPrivate(pc, type, payload) {
  if (type === 'liar-truth') {
    pc.local.truthWarning = `${payload.nonce}:${payload.round}`;
    pc.local.sentLie = null; // odbijeno — vrati polje za novu laž
    pc.render();
  }
}

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  if (g.step === 'intro') return introPhone(meta, 'Pazi da tvoja laž zvuči kao istina 😏');
  const key = `${g.nonce}:${g.round}`;
  if (local.key !== key) { local.key = key; local.draft = {}; local.sentLie = null; }

  if (g.step === 'write') {
    if (g.lies?.[id] || local.sentLie) {
      return `<section class="tap-zone intro"><div class="huge">✍️</div><h2>Tvoja laž:</h2><p class="penalty-text">${esc(g.lies?.[id] ?? local.sentLie)}</p><p class="muted">Čekamo ostale…</p>${timerPhone(g, local)}</section>`;
    }
    const warn = local.truthWarning === key ? '<p class="error">To je tačan odgovor! 😅 Smisli laž.</p>' : '';
    return `
      <section class="tap-zone talk-phone">
        <p class="muted">Pitanje:</p>
        <h2>${esc(g.question)}</h2>
        ${timerPhone(g, local)}
        ${warn}
        ${textForm(local, { name: 'g-lie', placeholder: 'Tvoja uverljiva laž…', button: 'Pošalji 🤥', max: 60 })}
      </section>`;
  }

  if (g.step === 'vote') {
    if (g.votes?.[id] || local.voted === key) {
      return `<section class="tap-zone intro"><div class="huge">🗳️</div><h2>Glasao/la si</h2><p class="muted">Čekamo ostale…</p>${timerPhone(g, local)}</section>`;
    }
    const options = g.options.filter((o) => !o.authors.includes(id));
    return `
      <section class="tap-zone talk-phone">
        <h2>Šta je istina?</h2>
        <p class="muted">${esc(g.question)}</p>
        ${timerPhone(g, local)}
        ${choiceButtons(options.map((o) => ({ value: o.key, label: esc(o.text) })), 'vote')}
      </section>`;
  }

  const pts = g.result?.gained?.[id] ?? 0;
  const mine = g.votes?.[id];
  return `
    <section class="tap-zone result">
      <div class="huge">${mine === 't' ? '🎯' : pts ? '😈' : '🙈'}</div>
      <h2>Istina: ${esc(g.truth)}</h2>
      <p class="pts-big">+${pts}</p>
    </section>`;
}

export function playerSubmit(pc, form) {
  const g = pc.state.game;
  if (form.dataset.form !== 'g-lie' || g.step !== 'write') return;
  const text = takeDraft(pc.local, 'g-lie').trim();
  if (!text) return;
  pc.local.sentLie = text;
  pc.send('lie', { nonce: g.nonce, round: g.round, text });
  pc.render();
}

export function playerTap(pc, event) {
  const btn = event?.target?.closest?.('[data-g="vote"]');
  const g = pc.state.game;
  if (!btn || g.step !== 'vote') return;
  pc.local.voted = `${g.nonce}:${g.round}`;
  pc.send('vote', { nonce: g.nonce, round: g.round, key: btn.dataset.v });
  pc.render();
}
