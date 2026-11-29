// ⚽ Penali
// Jedan na jedan: jedan šutira, drugi brani — svako tajno bira levo, sredinu ili desno.
// Ostali pogađaju kuda će šut. Redom svako šutira i svako brani.
// Gol: strelac +2. Odbrana: golman +2. Ko od ostalih pogodi stranu šuta: +1.
import { esc, shuffle } from '../ui.js';
import { P, intro, introPhone, startTimer, stopTimer, timerHost, timerPhone } from './common.js';

export const meta = {
  id: 'penalty',
  name: 'Penali',
  emoji: '⚽',
  rules: 'Jedan šutira, drugi brani — svako tajno bira <b>levo, sredinu ili desno</b>. Gol: strelac <b>+2</b>. Odbrana: golman <b>+2</b>. Ostali pogađaju kuda ide šut: pogodak <b>+1</b>.',
};

const PICK_MS = 10000;
const SIDES = ['left', 'mid', 'right'];
const LABEL = { left: 'Levo', mid: 'Sredina', right: 'Desno' };
const ARROW = { left: '⬅️', mid: '⬆️', right: '➡️' };
const randomSide = () => SIDES[Math.floor(Math.random() * SIDES.length)];

// Izbori su tajna glavnog ekrana do otkrivanja.
let secret = {};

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
  ctx.state.game = { id: 'penalty', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: kicks.length, kicks, step: 'intro', goals: {} };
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
  Object.assign(g, { step: 'pick', shooter, keeper, ids: active, picked: {}, result: null });
  secret = {};
  startTimer(ctx, g, PICK_MS);
  ctx.sound('go');
  ctx.broadcast();
  ctx.after(PICK_MS, () => reveal(ctx, g.round));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'kick' || !g || g.step !== 'pick' || payload.nonce !== g.nonce || payload.round !== g.round) return;
  if (!g.ids.includes(from) || g.picked[from] || !SIDES.includes(payload.side)) return;
  secret[from] = payload.side;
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
  g.result = { shot, dive, goal, gained, guessers, picks: { ...secret }, lateShot: !secret[g.shooter], lateDive: !secret[g.keeper] };
  g.step = 'reveal';
  ctx.sound(goal ? 'cash' : 'out');
  ctx.broadcast();
  ctx.after(6500, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

// --- glavni ekran -----------------------------------------------------------

function goalHtml(r) {
  return `
    <div class="pen-goal ${r ? (r.goal ? 'scored' : 'saved') : ''}" data-key="${r ? `${r.shot}-${r.dive}` : 'idle'}">
      <div class="pen-net"></div>
      <span class="pen-keeper ${r ? `dive-${r.dive}` : ''}">🧤</span>
      <span class="pen-ball ${r ? `shot-${r.shot}` : ''}">⚽</span>
    </div>`;
}

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, `${g.rounds} penala · svako šutira i svako brani · ostali pogađaju`);
  const shooter = P(players, g.shooter);
  const keeper = P(players, g.keeper);
  const label = `<div class="round-label">Penal ${g.round}/${g.rounds}</div>`;
  const duel = `
    <div class="pen-duel">
      <span>⚽ ${shooter?.avatar ?? ''} <b>${esc(shooter?.name ?? '?')}</b></span>
      <span class="muted">protiv</span>
      <span>🧤 ${keeper?.avatar ?? ''} <b>${esc(keeper?.name ?? '?')}</b></span>
    </div>`;
  if (g.step === 'pick') {
    const voters = g.ids.filter((id) => id !== g.shooter && id !== g.keeper);
    return `
      <section class="talk-live pen-live">${label}
        ${duel}
        ${goalHtml(null)}
        ${timerHost(g)}
        <p class="muted">Biraju na telefonu… ${g.picked[g.shooter] ? '⚽✅' : '⚽🤔'} ${g.picked[g.keeper] ? '🧤✅' : '🧤🤔'}${voters.length ? ` · navijači ${voters.filter((id) => g.picked[id]).length}/${voters.length}` : ''}</p>
      </section>`;
  }
  const r = g.result;
  const who = r.goal ? shooter : keeper;
  return `
    <section class="talk-live pen-live">${label}
      ${duel}
      ${goalHtml(r)}
      <h1 class="pen-verdict ${r.goal ? 'goal' : 'save'}">${r.goal ? 'GOOOL! ⚽' : 'ODBRANA! 🧤'}</h1>
      <p class="rules">Šut: <b>${ARROW[r.shot]} ${LABEL[r.shot]}</b>${r.lateShot ? ' (🎲)' : ''} · golman: <b>${ARROW[r.dive]} ${LABEL[r.dive]}</b>${r.lateDive ? ' (stajao)' : ''} · ${who?.avatar ?? ''} ${esc(who?.name ?? '')} <span class="pts plus">+2</span></p>
      ${r.guessers.length ? `<p class="muted">Pogodili šut: ${r.guessers.map((id) => `${P(players, id)?.avatar ?? ''} ${esc(P(players, id)?.name ?? '')}`).join(', ')} <span class="pts plus">+1</span></p>` : ''}
    </section>`;
}

// --- telefon -----------------------------------------------------------------

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  const players = pc.state.players;
  if (g.step === 'intro') return introPhone(meta, 'Svako šutira i svako brani. Kad nisi na redu — pogađaš kuda ide šut.');
  const key = `${g.nonce}:${g.round}`;
  const shooter = P(players, g.shooter);
  const role = id === g.shooter ? 'shoot' : id === g.keeper ? 'keep' : 'guess';

  if (g.step === 'pick') {
    if (!g.ids.includes(id)) return '<section class="tap-zone intro"><div class="huge">🍿</div><h2>Igraš od sledećeg penala</h2></section>';
    if (g.picked?.[id] || local.kickKey === key) {
      return `
        <section class="tap-zone intro">
          <div class="huge">${ARROW[local.side] ?? '✅'}</div>
          <h2>${role === 'shoot' ? 'Šutiraš' : role === 'keep' ? 'Skačeš' : 'Misliš'}: ${LABEL[local.side] ?? '…'}</h2>
          <p class="muted">Čekamo ostale…</p>
          ${timerPhone(g, local)}
        </section>`;
    }
    const title = role === 'shoot' ? '⚽ Ti šutiraš! Gde?'
      : role === 'keep' ? `🧤 Ti braniš! Gde skačeš?`
        : `Gde će šutirati ${shooter?.avatar ?? ''} ${esc(shooter?.name ?? '?')}?`;
    return `
      <section class="tap-zone pen-phone role-${role}">
        <div class="round-label">Penal ${g.round}/${g.rounds}</div>
        <h2>${title}</h2>
        ${role === 'keep' ? `<p class="muted small">Šutira ${shooter?.avatar ?? ''} ${esc(shooter?.name ?? '')} · strane gledano kao na tabli</p>` : role === 'guess' ? '<p class="muted small">Pogodiš stranu šuta: +1</p>' : '<p class="muted small">Strane gledano kao na tabli</p>'}
        ${timerPhone(g, local)}
        <div class="pen-buttons">
          ${SIDES.map((s) => `<button class="pen-btn" data-g="kick" data-v="${s}"><span>${ARROW[s]}</span>${LABEL[s]}</button>`).join('')}
        </div>
      </section>`;
  }

  const r = g.result;
  const pts = r?.gained?.[id] ?? 0;
  let line = '';
  if (role === 'shoot') line = r.goal ? 'GOOOL! Pogodio/la si! ⚽' : 'Odbranjeno! 😩';
  else if (role === 'keep') line = r.goal ? 'Primio/la si gol 😩' : 'ODBRANA! 🧤';
  else line = r.picks?.[id] ? (r.picks[id] === r.shot ? 'Pogodio/la si gde ide šut! 🎯' : 'Promašio/la si stranu') : 'Nisi izabrao/la';
  return `
    <section class="tap-zone result">
      <div class="huge">${r.goal ? '⚽' : '🧤'}</div>
      <h2>${line}</h2>
      <p class="muted">Šut ${ARROW[r.shot]} ${LABEL[r.shot]} · golman ${ARROW[r.dive]} ${LABEL[r.dive]}</p>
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
