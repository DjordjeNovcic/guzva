// ⚽ Penali
// Jedan na jedan: jedan šutira, drugi brani — svako tajno bira levo, sredinu ili desno.
// Ostali pogađaju kuda će šut. Redom svako šutira i svako brani.
// Gol: strelac +2. Odbrana: golman +2. Ko od ostalih pogodi stranu šuta: +1.
// Pre otkrivanja: zalet i pištaljka (~1 s napetosti). TV pamti kuda je ko šutirao i skakao,
// pa se strelac i golman mogu „čitati“.
import { esc, shuffle } from '../ui.js';
import { L } from '../i18n.js';
import { P, intro, introPhone, startTimer, stopTimer, timerHost, timerPhone } from './common.js';

export const meta = {
  id: 'penalty',
  get name() { return L('Penali', 'Penalties'); },
  emoji: '⚽',
  get rules() {
    return L(
      'Jedan šutira, drugi brani — svako tajno bira <b>levo, sredinu ili desno</b>. Gol: strelac <b>+2</b>. Odbrana: golman <b>+2</b>. Ostali pogađaju kuda ide šut: pogodak <b>+1</b>.',
      'One shoots, one saves — both secretly pick <b>left, middle or right</b>. Goal: shooter <b>+2</b>. Save: keeper <b>+2</b>. Everyone else guesses where the shot goes: right guess <b>+1</b>.',
    );
  },
};

const PICK_MS = 10000;
const RUNUP_MS = 1200; // zalet + pištaljka pre otkrivanja
const SIDES = ['left', 'mid', 'right'];
const sideLabel = (side) => ({ left: L('Levo', 'Left'), mid: L('Sredina', 'Middle'), right: L('Desno', 'Right') })[side];
const ARROW = { left: '⬅️', mid: '⬆️', right: '➡️' };
const randomSide = () => SIDES[Math.floor(Math.random() * SIDES.length)];

export function start(ctx) {
  const order = shuffle(ctx.activePlayers().map((p) => p.id));
  const n = order.length;
  const each = n === 2 ? 3 : n <= 4 ? 2 : 1; // koliko puta svako šutira
  const kicks = [];
  // Svaki krug golman je drugi igrač (sa dvoje — uvek onaj drugi).
  for (let k = 0; k < each; k++) {
    for (let i = 0; i < n; i++) {
      let j = (i + 1 + k) % n;
      if (j === i) j = (i + 1) % n;
      kicks.push([order[i], order[j]]);
    }
  }
  // shots/dives: istorija (kuda je ko šutirao / skakao), da se strelac i golman mogu čitati.
  ctx.state.game = { id: 'penalty', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: kicks.length, kicks, step: 'intro', goals: {}, shots: {}, dives: {} };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  let [shooter, keeper] = g.kicks[g.round - 1];
  const active = ctx.activePlayers().map((p) => p.id);
  // Ako je neko otišao — uskoči neko drugi.
  if (!active.includes(shooter)) shooter = active.find((id) => id !== keeper) ?? shooter;
  if (!active.includes(keeper) || keeper === shooter) keeper = active.find((id) => id !== shooter) ?? keeper;
  // _picks: izbori su tajna glavnog ekrana do otkrivanja.
  Object.assign(g, { step: 'pick', shooter, keeper, ids: active, picked: {}, _picks: {}, result: null });
  startTimer(ctx, g, PICK_MS);
  ctx.sound('go');
  ctx.broadcast();
  ctx.after(PICK_MS, () => runUp(ctx, g.round));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'kick' || !g || g.step !== 'pick' || payload.nonce !== g.nonce || payload.round !== g.round) return;
  if (!g.ids.includes(from) || g.picked[from] || !SIDES.includes(payload.side)) return;
  g._picks[from] = payload.side;
  g.picked[from] = true;
  ctx.sound('pass');
  if (g.ids.every((id) => g.picked[id] || !ctx.player(id)?.connected)) runUp(ctx, g.round);
  else ctx.broadcast();
}

// Zalet: pištaljka, strelac se zaleće… pa otkrivanje.
function runUp(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'pick') return;
  ctx.clearTimers();
  stopTimer(g);
  g.step = 'runup';
  ctx.sound('blip', { freq: 2700 });
  ctx.after(130, () => ctx.sound('blip', { freq: 2500 }));
  ctx.after(260, () => ctx.sound('blip', { freq: 2900 }));
  ctx.broadcast();
  ctx.after(RUNUP_MS - 150, () => ctx.sound('tick')); // udarac u loptu
  ctx.after(RUNUP_MS, () => reveal(ctx, round));
}

function reveal(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'runup') return;
  const secret = g._picks;
  // Ko ne izabere: strelac šutira nasumično, golman ostaje na sredini.
  const shot = secret[g.shooter] ?? randomSide();
  const dive = secret[g.keeper] ?? 'mid';
  const goal = shot !== dive;
  const gained = {};
  if (goal) gained[g.shooter] = 2;
  else gained[g.keeper] = 2;
  const guessers = [];
  for (const id of g.ids) {
    if (id === g.shooter || id === g.keeper || !secret[id]) continue;
    if (secret[id] === shot) { gained[id] = (gained[id] ?? 0) + 1; guessers.push(id); }
  }
  for (const [id, pts] of Object.entries(gained)) {
    const p = ctx.player(id);
    if (p) p.score += pts;
  }
  if (goal) g.goals[g.shooter] = (g.goals[g.shooter] ?? 0) + 1;
  (g.shots[g.shooter] ??= []).push(shot);
  (g.dives[g.keeper] ??= []).push(dive);
  g.result = { shot, dive, goal, gained, guessers, picks: { ...secret }, lateShot: !secret[g.shooter], lateDive: !secret[g.keeper] };
  g.step = 'reveal';
  ctx.sound(goal ? 'cash' : 'out');
  ctx.broadcast();
  ctx.after(6500, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

// --- glavni ekran -----------------------------------------------------------

function goalHtml(r, runup = false) {
  return `
    <div class="pen-goal ${r ? (r.goal ? 'scored' : 'saved') : ''} ${runup ? 'runup' : ''}" data-key="${r ? `${r.shot}-${r.dive}` : runup ? 'runup' : 'idle'}">
      <div class="pen-net"></div>
      <span class="pen-keeper ${r ? `dive-${r.dive}` : ''}">🧤</span>
      <span class="pen-ball ${r ? `shot-${r.shot}` : ''}">⚽</span>
    </div>`;
}

// Istorija: kuda je strelac dosad šutirao i kuda je golman skakao (strelice).
const trail = (list) => (list?.length ? list.map((s) => ARROW[s]).join(' ') : '—');
function historyHtml(g, players) {
  const shooter = P(players, g.shooter);
  const keeper = P(players, g.keeper);
  if (!g.shots?.[g.shooter]?.length && !g.dives?.[g.keeper]?.length) return '';
  return `
    <div class="pen-history">
      <span>⚽ ${shooter?.avatar ?? ''} ${L('šutirao/la', 'shot')}: <b>${trail(g.shots[g.shooter])}</b></span>
      <span>🧤 ${keeper?.avatar ?? ''} ${L('skakao/la', 'dived')}: <b>${trail(g.dives[g.keeper])}</b></span>
    </div>`;
}

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, L(`${g.rounds} penala · svako šutira i svako brani · ostali pogađaju`, `${g.rounds} penalties · everyone shoots, everyone saves · the rest guess`));
  const shooter = P(players, g.shooter);
  const keeper = P(players, g.keeper);
  const label = `<div class="round-label">${L(`Penal ${g.round}/${g.rounds}`, `Penalty ${g.round}/${g.rounds}`)}</div>`;
  const duel = `
    <div class="pen-duel">
      <span>⚽ ${shooter?.avatar ?? ''} <b>${esc(shooter?.name ?? '?')}</b></span>
      <span class="muted">${L('protiv', 'vs')}</span>
      <span>🧤 ${keeper?.avatar ?? ''} <b>${esc(keeper?.name ?? '?')}</b></span>
    </div>`;
  if (g.step === 'pick') {
    const voters = g.ids.filter((id) => id !== g.shooter && id !== g.keeper);
    return `
      <section class="talk-live pen-live">${label}
        ${duel}
        ${goalHtml(null)}
        ${historyHtml(g, players)}
        ${timerHost(g)}
        <p class="muted">${L('Biraju na telefonu…', 'Picking on their phones…')} ${g.picked[g.shooter] ? '⚽✅' : '⚽🤔'} ${g.picked[g.keeper] ? '🧤✅' : '🧤🤔'}${voters.length ? ` · ${L('navijači', 'fans')} ${voters.filter((id) => g.picked[id]).length}/${voters.length}` : ''}</p>
      </section>`;
  }
  if (g.step === 'runup') {
    return `
      <section class="talk-live pen-live">${label}
        ${duel}
        ${goalHtml(null, true)}
        <h1 class="pen-runup">${L('Zalet…', 'Run-up…')} <span class="pen-runner">${shooter?.avatar ?? '🏃'}</span></h1>
      </section>`;
  }
  const r = g.result;
  const who = r.goal ? shooter : keeper;
  return `
    <section class="talk-live pen-live">${label}
      ${duel}
      ${goalHtml(r)}
      <h1 class="pen-verdict ${r.goal ? 'goal' : 'save'}">${r.goal ? L('GOOOL! ⚽', 'GOAL! ⚽') : L('ODBRANA! 🧤', 'SAVED! 🧤')}</h1>
      <p class="rules">${L('Šut', 'Shot')}: <b>${ARROW[r.shot]} ${sideLabel(r.shot)}</b>${r.lateShot ? ' (🎲)' : ''} · ${L('golman', 'keeper')}: <b>${ARROW[r.dive]} ${sideLabel(r.dive)}</b>${r.lateDive ? ` (${L('stajao', 'stood still')})` : ''} · ${who?.avatar ?? ''} ${esc(who?.name ?? '')} <span class="pts plus">+2</span></p>
      ${r.guessers.length ? `<p class="muted">${L('Pogodili šut', 'Called it')}: ${r.guessers.map((id) => `${P(players, id)?.avatar ?? ''} ${esc(P(players, id)?.name ?? '')}`).join(', ')} <span class="pts plus">+1</span></p>` : ''}
    </section>`;
}

// --- telefon -----------------------------------------------------------------

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  const players = pc.state.players;
  if (g.step === 'intro') return introPhone(meta, L('Svako šutira i svako brani. Kad nisi na redu — pogađaš kuda ide šut.', 'Everyone shoots and everyone saves. When it’s not your turn — guess where the shot goes.'));
  const key = `${g.nonce}:${g.round}`;
  const shooter = P(players, g.shooter);
  const role = id === g.shooter ? 'shoot' : id === g.keeper ? 'keep' : 'guess';

  if (g.step === 'pick') {
    if (!g.ids.includes(id)) return `<section class="tap-zone intro"><div class="huge">🍿</div><h2>${L('Igraš od sledećeg penala', 'You’re in from the next penalty')}</h2></section>`;
    if (g.picked?.[id] || local.kickKey === key) {
      return `
        <section class="tap-zone intro">
          <div class="huge">${ARROW[local.side] ?? '✅'}</div>
          <h2>${role === 'shoot' ? L('Šutiraš', 'Shooting') : role === 'keep' ? L('Skačeš', 'Diving') : L('Misliš', 'Your guess')}: ${sideLabel(local.side) ?? '…'}</h2>
          <p class="muted">${L('Čekamo ostale…', 'Waiting for the others…')}</p>
          ${timerPhone(g, local)}
        </section>`;
    }
    const title = role === 'shoot' ? L('⚽ Ti šutiraš! Gde?', '⚽ You’re shooting! Where?')
      : role === 'keep' ? L(`🧤 Ti braniš! Gde skačeš?`, `🧤 You’re in goal! Which way?`)
        : L(`Gde će šutirati ${shooter?.avatar ?? ''} ${esc(shooter?.name ?? '?')}?`, `Where will ${shooter?.avatar ?? ''} ${esc(shooter?.name ?? '?')} shoot?`);
    return `
      <section class="tap-zone pen-phone role-${role}">
        <div class="round-label">${L(`Penal ${g.round}/${g.rounds}`, `Penalty ${g.round}/${g.rounds}`)}</div>
        <h2>${title}</h2>
        ${role === 'keep' ? `<p class="muted small">${L(`Šutira ${shooter?.avatar ?? ''} ${esc(shooter?.name ?? '')} · strane gledano kao na tabli`, `${shooter?.avatar ?? ''} ${esc(shooter?.name ?? '')} is shooting · sides as seen on the board`)}</p>` : role === 'guess' ? `<p class="muted small">${L('Pogodiš stranu šuta: +1', 'Guess the shot’s side: +1')}</p>` : `<p class="muted small">${L('Strane gledano kao na tabli', 'Sides as seen on the board')}</p>`}
        ${role !== 'shoot' && g.shots?.[g.shooter]?.length ? `<p class="small">${L('Dosad je šutirao/la', 'Shot so far')}: <b>${trail(g.shots[g.shooter])}</b></p>` : ''}
        ${role === 'shoot' && g.dives?.[g.keeper]?.length ? `<p class="small">${L('Golman je dosad skakao', 'The keeper dived')}: <b>${trail(g.dives[g.keeper])}</b></p>` : ''}
        ${timerPhone(g, local)}
        <div class="pen-buttons">
          ${SIDES.map((s) => `<button class="pen-btn" data-g="kick" data-v="${s}"><span>${ARROW[s]}</span>${sideLabel(s)}</button>`).join('')}
        </div>
      </section>`;
  }

  if (g.step === 'runup') {
    return `<section class="tap-zone intro"><div class="huge pen-runner">${role === 'keep' ? '🧤' : '⚽'}</div><h2>${L('Zalet… 😬', 'Run-up… 😬')}</h2><p class="muted">${L('Gledaj tablu!', 'Watch the board!')}</p></section>`;
  }
  const r = g.result;
  const pts = r?.gained?.[id] ?? 0;
  let line = '';
  if (role === 'shoot') line = r.goal ? L('GOOOL! Pogodio/la si! ⚽', 'GOAL! You scored! ⚽') : L('Odbranjeno! 😩', 'Saved! 😩');
  else if (role === 'keep') line = r.goal ? L('Primio/la si gol 😩', 'You let one in 😩') : L('ODBRANA! 🧤', 'SAVED! 🧤');
  else line = r.picks?.[id] ? (r.picks[id] === r.shot ? L('Pogodio/la si gde ide šut! 🎯', 'You called the shot! 🎯') : L('Promašio/la si stranu', 'Wrong side')) : L('Nisi izabrao/la', 'You didn’t pick');
  return `
    <section class="tap-zone result">
      <div class="huge">${r.goal ? '⚽' : '🧤'}</div>
      <h2>${line}</h2>
      <p class="muted">${L('Šut', 'Shot')} ${ARROW[r.shot]} ${sideLabel(r.shot)} · ${L('golman', 'keeper')} ${ARROW[r.dive]} ${sideLabel(r.dive)}</p>
      <p class="pts-big">+${pts}</p>
    </section>`;
}

export function playerTap(pc, event) {
  const btn = event?.target?.closest?.('[data-g="kick"]');
  const g = pc.state.game;
  if (!btn || g.step !== 'pick' || !g.ids?.includes(pc.id)) return;
  pc.local.kickKey = `${g.nonce}:${g.round}`;
  pc.local.side = btn.dataset.v;
  navigator.vibrate?.(20);
  pc.send('kick', { nonce: g.nonce, round: g.round, side: btn.dataset.v });
  pc.render();
}
