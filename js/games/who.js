// 👀 Ko bi pre?
// Pitanje o društvu („Ko bi prvi preživeo zombi apokalipsu?“). Svi anonimno glasaju za
// nekoga iz sobe (može i za sebe). Poene dobijaju oni koji su glasali kao većina (+2),
// a otkrivanje ide uz animaciju.
import { esc, shuffle } from '../ui.js';
import { L, byLang } from '../i18n.js';
import { P, intro, introPhone, startTimer, stopTimer, timerHost, timerPhone } from './common.js';

export const meta = {
  id: 'who',
  get name() { return L('Ko bi pre?', 'Most Likely To'); },
  emoji: '👀',
  min: 3,
  get rules() { return L('Pitanje o vama — svi <b>anonimno glasaju</b> za nekog iz sobe. Ko glasa <b>kao većina</b> dobija <b>+2</b>.', 'A question about you lot — everyone <b>votes anonymously</b> for someone in the room. Vote <b>with the majority</b> to get <b>+2</b>.'); },
};

const ROUNDS = 5;
const VOTE_MS = 20000;
const MAJORITY = 2;
const PROMPTS_SR = [
  'Ko bi preživeo zombi apokalipsu?',
  'Ko bi potrošio milion evra za mesec dana?',
  'Ko bi zaspao na sopstvenoj žurci?',
  'Ko bi se izgubio sa GPS-om u ruci?',
  'Ko bi postao slavan na internetu?',
  'Ko bi zaboravio sopstveni rođendan?',
  'Ko bi pojeo nešto sa poda posle pet sekundi?',
  'Ko bi pobedio u kvizu znanja?',
  'Ko bi prvi rekao „ja sam ti rekao“?',
  'Ko bi otišao na more bez kupaćeg?',
  'Ko bi se rasplakao na crtanom filmu?',
  'Ko bi napravio najbolji roštilj?',
  'Ko bi ostao poslednji na žurci?',
  'Ko bi se najduže cenkao na pijaci?',
  'Ko bi postao predsednik?',
  'Ko bi zakasnio na sopstveno venčanje?',
  'Ko bi pobegao od pauka?',
  'Ko najviše priča na telefonu?',
];
const PROMPTS_EN = [
  'Who would survive a zombie apocalypse?',
  'Who would blow a million pounds in a month?',
  'Who would fall asleep at their own party?',
  'Who would get lost even with Google Maps open?',
  'Who would go viral on the internet?',
  'Who would forget their own birthday?',
  'Who would eat something off the floor after the five-second rule?',
  'Who would win a pub quiz single-handed?',
  'Who would be the first to say “I told you so”?',
  'Who would go on a beach holiday and forget their swimsuit?',
  'Who would cry at a cartoon?',
  'Who would make the best barbecue?',
  'Who would be the last one standing at a party?',
  'Who would haggle the longest at a car boot sale?',
  'Who would become president or prime minister?',
  'Who would be late to their own wedding?',
  'Who would run screaming from a spider?',
  'Who spends the most time on the phone?',
  'Who would reply-all to the whole company by mistake?',
  'Who would get a tattoo on a dare?',
  'Who would talk their way out of a parking ticket?',
  'Who would binge an entire series in one weekend?',
  'Who would start a fight at a family dinner?',
  'Who would quit their job to travel the world?',
];

export function start(ctx) {
  ctx.state.game = { id: 'who', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: ROUNDS, step: 'intro', prompts: shuffle(byLang({ sr: PROMPTS_SR, en: PROMPTS_EN })) };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  Object.assign(g, { prompt: g.prompts[g.round - 1], votes: {}, result: null, step: 'vote' });
  g.ids = ctx.activePlayers().map((p) => p.id);
  startTimer(ctx, g, VOTE_MS);
  ctx.sound('go');
  ctx.broadcast();
  ctx.after(VOTE_MS, () => reveal(ctx, g.round));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'vote' || g.step !== 'vote' || payload.nonce !== g.nonce || payload.round !== g.round) return;
  if (!g.ids.includes(from) || !g.ids.includes(payload.on) || from in g.votes) return;
  g.votes[from] = payload.on;
  ctx.sound('pass');
  if (g.ids.every((id) => id in g.votes || !ctx.player(id)?.connected)) reveal(ctx, g.round);
  else ctx.broadcast();
}

function reveal(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'vote') return;
  ctx.clearTimers();
  stopTimer(g);
  const tally = {};
  for (const on of Object.values(g.votes)) tally[on] = (tally[on] ?? 0) + 1;
  const top = Math.max(0, ...Object.values(tally));
  const winners = Object.keys(tally).filter((id) => tally[id] === top);
  const gained = {};
  for (const [voter, on] of Object.entries(g.votes)) if (winners.includes(on) && top > 1) gained[voter] = MAJORITY;
  for (const [id, pts] of Object.entries(gained)) {
    const p = ctx.player(id);
    if (p) p.score += pts;
  }
  g.result = { tally, winners, gained };
  g.step = 'reveal';
  ctx.sound('end');
  ctx.broadcast();
  ctx.after(7500, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, L(`${g.rounds} pitanja · glasanje je tajno 🤫`, `${g.rounds} questions · the vote is secret 🤫`));
  const label = `<div class="round-label">${L('Runda', 'Round')} ${g.round}/${g.rounds}</div>`;
  const q = `<h1 class="big-question">${esc(g.prompt)}</h1>`;
  if (g.step === 'vote') {
    return `
      <section class="talk-live">${label}${q}
        <p class="rules">${L('Glasajte na telefonu', 'Vote on your phones')} · ${Object.keys(g.votes).length}/${g.ids.length}</p>
        ${timerHost(g)}
      </section>`;
  }
  const r = g.result;
  const max = Math.max(1, ...Object.values(r.tally));
  const rows = [...g.ids].sort((a, b) => (r.tally[b] ?? 0) - (r.tally[a] ?? 0));
  return `
    <section class="talk-live">${label}${q}
      <div class="bars">${rows.map((id, i) => `
        <div class="bar-row ${r.winners.includes(id) ? 'win' : ''}" style="--i:${i}">
          <span class="avatar">${P(players, id)?.avatar ?? ''}</span>
          <span class="name">${esc(P(players, id)?.name ?? '')}</span>
          <span class="bar"><span style="width:${((r.tally[id] ?? 0) / max) * 100}%"></span></span>
          <b>${r.tally[id] ?? 0}</b>
        </div>`).join('')}</div>
      ${r.winners.length === 1 ? `<h2 class="who-title">👑 ${P(players, r.winners[0])?.avatar ?? ''} ${esc(P(players, r.winners[0])?.name ?? '')}!</h2>` : ''}
    </section>`;
}

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  const players = pc.state.players;
  if (g.step === 'intro') return introPhone(meta, L('Niko ne vidi za koga si glasao/la 😇', 'Nobody can see who you voted for 😇'));
  const key = `${g.nonce}:${g.round}`;
  if (g.step === 'vote') {
    if (g.votes?.[id] || local.voted === key) {
      return `<section class="tap-zone intro"><div class="huge">🤫</div><h2>${L('Glasao/la si', 'You voted')}</h2><p class="muted">${L('Čekamo ostale…', 'Waiting for the others…')}</p>${timerPhone(g, local)}</section>`;
    }
    return `
      <section class="tap-zone talk-phone">
        <h2>${esc(g.prompt)}</h2>
        ${timerPhone(g, local)}
        <div class="throw-grid">${g.ids.map((pid) => `
          <button class="throw-target" data-g="vote" data-v="${pid}"><span class="avatar">${P(players, pid)?.avatar ?? ''}</span><span class="name">${esc(P(players, pid)?.name ?? '')}${pid === id ? L(' (ja)', ' (me)') : ''}</span></button>`).join('')}</div>
      </section>`;
  }
  const r = g.result;
  const pts = r.gained[id] ?? 0;
  const me = r.winners.includes(id);
  return `
    <section class="tap-zone result">
      <div class="huge">${me ? '😳' : pts ? '🎯' : '🤷'}</div>
      <h2>${me ? L('To si TI, po mišljenju većine!', 'It’s YOU, says the majority!') : pts ? L('Glasao/la si kao većina', 'You voted with the majority') : L('Drugačije si mislio/la', 'You thought differently')}</h2>
      <p class="pts-big">+${pts}</p>
    </section>`;
}

export function playerTap(pc, event) {
  const btn = event?.target?.closest?.('[data-g="vote"]');
  const g = pc.state.game;
  if (!btn || g.step !== 'vote') return;
  pc.local.voted = `${g.nonce}:${g.round}`;
  pc.send('vote', { nonce: g.nonce, round: g.round, on: btn.dataset.v });
  pc.render();
}
