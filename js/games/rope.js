// 🪢 Konopac
// Dva tima se nadvlače. Na telefonu su dva dugmeta — LEVO i DESNO — i računa se samo
// naizmenično tapkanje (kao veslanje), pa jedan prst koji zuji ne pomaže.
// Timovi se mešaju svake runde. Pobednički tim +3 svako, najjače ruke runde +2.
import { esc, shuffle } from '../ui.js';

export const meta = {
  id: 'rope',
  name: 'Konopac',
  emoji: '🪢',
  rules: 'Dva tima, jedan konopac. Tapkaj <b>naizmenično levo-desno</b> što brže — samo tako se vuče. Pobednički tim <b>+3</b>, najjače ruke <b>+2</b>.',
};

const ROUNDS = 3;
const PULL_MS = 20000;
const STEP = 2;          // pomeraj po tapu (deli se veličinom tima)
const MAX_PER_MSG = 12;  // zaštita od „mašine“
const WIN = 3;
const MVP = 2;
const TEAMS = {
  red: { name: 'Crveni', emoji: '🔴', dir: -1 },
  blue: { name: 'Plavi', emoji: '🔵', dir: 1 },
};

let flushTimer = null;

// ---------------------------------------------------------------------------
// Glavni ekran
// ---------------------------------------------------------------------------

// Sa troje igrača timovi bi bili 2 na 1, pa umesto toga igraju dvoboji jedan na jedan,
// naizmenično (A–B, B–C, C–A), dok treći navija.
export function start(ctx) {
  const ids = shuffle(ctx.activePlayers().map((p) => p.id));
  const duels = ids.length === 3;
  ctx.state.game = {
    id: 'rope',
    nonce: Math.random().toString(36).slice(2, 7),
    round: 0,
    rounds: ROUNDS,
    duels,
    order: duels ? ids : null,
    step: 'intro',
    teams: { red: [], blue: [] },
    pos: 0,
    taps: {},
    result: null,
  };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  const ids = shuffle(ctx.activePlayers().map((p) => p.id));
  const order = g.duels ? g.order.filter((id) => ctx.player(id)?.connected) : [];
  if (order.length === 3) {
    const a = order[(g.round - 1) % 3];
    const b = order[g.round % 3];
    g.teams = { red: [a], blue: [b] };
  } else {
    const half = Math.ceil(ids.length / 2);
    g.teams = { red: ids.slice(0, half), blue: ids.slice(half) };
  }
  g.pos = 0;
  g.taps = Object.fromEntries(ids.map((id) => [id, 0]));
  g.result = null;
  g.step = 'teams';
  ctx.broadcast();
  ctx.after(4500, () => pull(ctx, g.round));
}

function pull(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round) return;
  g.step = 'pull';
  ctx.sound('go');
  ctx.broadcast();
  ctx.after(PULL_MS / ctx.speed, () => finishRound(ctx, round));
}

const teamOf = (g, id) => (g.teams.red.includes(id) ? 'red' : g.teams.blue.includes(id) ? 'blue' : null);

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'pull' || !g || g.step !== 'pull' || payload.nonce !== g.nonce || payload.round !== g.round) return;
  const team = teamOf(g, from);
  if (!team) return;
  const n = Math.max(0, Math.min(MAX_PER_MSG, Math.floor(Number(payload.n) || 0)));
  if (!n) return;
  g.taps[from] = (g.taps[from] ?? 0) + n;
  g.pos += (n * STEP * TEAMS[team].dir) / g.teams[team].length;
  if (Math.abs(g.pos) >= 100) {
    g.pos = Math.sign(g.pos) * 100;
    finishRound(ctx, g.round);
    return;
  }
  if (!flushTimer) {
    flushTimer = setTimeout(() => { flushTimer = null; ctx.broadcast(); }, 120);
  }
}

function finishRound(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'pull') return;
  ctx.clearTimers();
  clearTimeout(flushTimer);
  flushTimer = null;

  const winner = g.pos < 0 ? 'red' : g.pos > 0 ? 'blue' : null;
  // U dvoboju jedan na jedan nema „najjačih ruku“ — pobednik je već najjači.
  const solo = g.teams.red.length === 1 && g.teams.blue.length === 1;
  const [mvp, mvpTaps] = solo ? [] : Object.entries(g.taps).sort((a, b) => b[1] - a[1])[0] ?? [];
  const gained = {};
  for (const id of winner ? g.teams[winner] : []) gained[id] = (gained[id] ?? 0) + WIN;
  if (mvp && mvpTaps > 0) gained[mvp] = (gained[mvp] ?? 0) + MVP;
  for (const [id, pts] of Object.entries(gained)) {
    const p = ctx.player(id);
    if (p) p.score += pts;
  }
  g.result = { winner, mvp: mvpTaps > 0 ? mvp : null, gained, knockout: Math.abs(g.pos) >= 100 };
  g.step = 'result';
  ctx.sound('end');
  ctx.broadcast();
  ctx.after(6500, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

function teamColumn(ctx, g, team) {
  const t = TEAMS[team];
  return `
    <div class="rope-team ${team} ${g.result?.winner === team ? 'won' : ''}">
      <h2>${t.emoji} ${t.name}</h2>
      <ul>
        ${g.teams[team].map((id) => {
          const p = ctx.player(id);
          const mvp = g.result?.mvp === id;
          return `<li><span class="avatar">${p?.avatar ?? '❔'}</span> ${esc(p?.name ?? '?')}
            ${g.step !== 'teams' ? `<b class="taps">${g.taps[id] ?? 0}</b>` : ''}${mvp ? ' 💪' : ''}</li>`;
        }).join('')}
      </ul>
    </div>`;
}

export function renderHost(ctx) {
  const g = ctx.state.game;

  if (g.step === 'intro') {
    return `
      <section class="game-intro">
        <div class="huge">${meta.emoji}</div>
        <h1>${meta.name}</h1>
        <p class="rules">${meta.rules}</p>
        <p class="muted">${g.duels ? `${g.rounds} runde · sa troje: jedan na jedan, naizmenično — treći navija` : `${g.rounds} runde · timovi se mešaju svake runde`} · ${PULL_MS / 1000} s po rundi</p>
      </section>`;
  }

  const label = `<div class="round-label">Runda ${g.round}/${g.rounds}</div>`;
  const knot = 50 + g.pos / 2; // 0..100 %
  let title = g.duels ? '<h1>Jedan na jedan!</h1>' : '<h1>Timovi!</h1>';
  if (g.step === 'pull') title = '<h1 class="rope-go">VUCI! 💪</h1>';
  if (g.step === 'result') {
    const r = g.result;
    title = r.winner
      ? `<h1>${TEAMS[r.winner].emoji} ${TEAMS[r.winner].name} pobeđuju${r.knockout ? ' — nokaut!' : '!'}</h1>`
      : '<h1>Nerešeno 🤝</h1>';
  }

  return `
    <section class="rope-live">
      ${label}
      ${title}
      <div class="rope-field">
        <div class="zone red"></div><div class="zone blue"></div>
        <div class="rope"></div>
        <div class="knot" style="left:${knot}%">🎀</div>
        <div class="center-mark"></div>
      </div>
      <div class="rope-teams">${teamColumn(ctx, g, 'red')}${teamColumn(ctx, g, 'blue')}</div>
      ${g.step === 'result' && g.result.mvp ? `<p class="muted">💪 Najjače ruke: ${ctx.player(g.result.mvp)?.avatar ?? ''} ${esc(ctx.player(g.result.mvp)?.name ?? '')} (+${MVP})</p>` : ''}
    </section>`;
}

// ---------------------------------------------------------------------------
// Telefon
// ---------------------------------------------------------------------------

function flush(pc) {
  const { local } = pc;
  const g = pc.state?.game;
  if (!local.pending || !g || g.step !== 'pull') return;
  const n = Math.min(MAX_PER_MSG, local.pending);
  local.pending -= n;
  pc.send('pull', { nonce: g.nonce, round: g.round, n });
}

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  const key = `${g.nonce}:${g.round}`;
  if (local.key !== key) {
    local.key = key;
    local.pending = 0;
    local.mine = 0;
    local.lastSide = null;
    clearInterval(local.sender);
    local.sender = setInterval(() => flush(pc), 150);
  }

  if (g.step === 'intro') {
    return `
      <section class="tap-zone intro">
        <div class="huge">${meta.emoji}</div>
        <h2>${meta.name}</h2>
        <p>${meta.rules}</p>
        <p class="muted">Dva palca, levo-desno-levo-desno 🚣</p>
      </section>`;
  }

  const team = teamOf(g, id);
  if (!team) {
    const P = (pid) => pc.state.players.find((p) => p.id === pid);
    const [a] = g.teams.red;
    const [b] = g.teams.blue;
    return g.duels && g.step !== 'result'
      ? `<section class="tap-zone intro"><div class="huge">📣</div><h2>Navijaj!</h2><p>Sad vuku ${P(a)?.avatar ?? ''} ${esc(P(a)?.name ?? '')} i ${P(b)?.avatar ?? ''} ${esc(P(b)?.name ?? '')}</p><p class="muted">Ti si u sledećoj rundi</p></section>`
      : '<section class="tap-zone intro"><div class="huge">📣</div><h2>Navijaj!</h2><p class="muted">Igraš od sledeće runde</p></section>';
  }
  const t = TEAMS[team];

  if (g.step === 'teams') {
    return `
      <section class="tap-zone rope-phone ${team} ready">
        <div class="round-label">Runda ${g.round}/${g.rounds}</div>
        <div class="huge">${t.emoji}</div>
        <h2>Ti si u timu ${t.name}!</h2>
        <p>Spremi oba palca 👍👍</p>
      </section>`;
  }

  if (g.step === 'result') {
    const r = g.result;
    const won = r.winner === team;
    const pts = r.gained[id] ?? 0;
    return `
      <section class="tap-zone result">
        <div class="huge">${!r.winner ? '🤝' : won ? '🏆' : '😩'}</div>
        <h2>${!r.winner ? 'Nerešeno' : won ? 'Pobeda!' : 'Izvukli su vas…'}</h2>
        <p>Tvojih tapova: <b>${g.taps[id] ?? 0}</b>${r.mvp === id ? ' — najjače ruke 💪' : ''}</p>
        <p class="pts-big">+${pts}</p>
      </section>`;
  }

  // pull
  const mine = (g.pos * t.dir); // > 0 znači da moj tim vodi
  return `
    <section class="tap-zone rope-phone ${team}">
      <div class="rope-mini"><div class="knot" style="left:${50 + g.pos / 2}%">🎀</div></div>
      <p class="rope-status">${mine > 5 ? 'Vodite! 💪' : mine < -5 ? 'Gubite — JAČE! 😤' : 'Izjednačeno!'}</p>
      <div class="oars">
        <button class="oar ${local.lastSide === 'L' ? 'used' : ''}" data-rope="L">LEVO</button>
        <button class="oar ${local.lastSide === 'R' ? 'used' : ''}" data-rope="R">DESNO</button>
      </div>
      <p class="muted"><span id="my-taps">${local.mine}</span> tapova</p>
    </section>`;
}

export function playerTap(pc, event) {
  const side = event?.target?.closest?.('[data-rope]')?.dataset.rope;
  const g = pc.state.game;
  if (!side || !g || g.step !== 'pull' || !teamOf(g, pc.id)) return;
  const { local } = pc;
  if (side === local.lastSide) {
    navigator.vibrate?.(60); // isti palac dvaput — ne računa se
    return;
  }
  local.lastSide = side;
  local.pending += 1;
  local.mine += 1;
  // Bez celog ponovnog crtanja: samo brojač i koje dugme je „potrošeno“.
  document.getElementById('my-taps')?.replaceChildren(String(local.mine));
  document.querySelectorAll('.oar').forEach((el) => el.classList.toggle('used', el.dataset.rope === side));
}
