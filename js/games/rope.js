// 🪢 Konopac
// Dva tima se nadvlače. Na telefonu su dva dugmeta — LEVO i DESNO — i računa se samo
// naizmenično tapkanje (kao veslanje), pa jedan prst koji zuji ne pomaže.
// Timovi se mešaju svake runde. Pobednički tim +3 svako, najjače ruke runde +2.
// Runda traje 20 s (traka vremena + odbrojavanje poslednjih 5 s), glavni ekran ne prima
// više od ~20 tapova u sekundi po igraču.
import { esc, shuffle } from '../ui.js';
import { L } from '../i18n.js';
import { reactBar, since, timerPhone } from './common.js';

export const meta = {
  id: 'rope',
  get name() { return L('Konopac', 'Tug of War'); },
  emoji: '🪢',
  get rules() {
    return L('Dva tima, jedan konopac. Tapkaj <b>naizmenično levo-desno</b> što brže — samo tako se vuče. Pobednički tim <b>+3</b>, najjače ruke <b>+2</b>.',
      'Two teams, one rope. Tap <b>left-right, alternating</b>, as fast as you can — that’s the only way to pull. Winning team <b>+3</b>, strongest arms <b>+2</b>.');
  },
};

const ROUNDS = 3;
const PULL_MS = 20000;
const STEP = 2;          // pomeraj po tapu (deli se veličinom tima)
const MAX_PER_MSG = 12;  // zaštita od „mašine“
const MAX_RATE = 20;     // tapova u sekundi po igraču (više ne može ni najbrži palac)
const BURST = 6;         // malo rezerve za poruke koje stignu zajedno
const COUNTDOWN = 5;     // poslednjih 5 s: veliko odbrojavanje uz pištanje
const WIN = 3;
const MVP = 2;
const TEAMS = {
  red: { get name() { return L('Crveni', 'Red'); }, emoji: '🔴', dir: -1 },
  blue: { get name() { return L('Plavi', 'Blue'); }, emoji: '🔵', dir: 1 },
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
  g.count = null;
  g.until = null;
  g.left = null;
  g.step = 'teams';
  ctx.broadcast();
  ctx.after(4500, () => pull(ctx, g.round));
}

function pull(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round) return;
  g.step = 'pull';
  // Vreme vučenja je stvarno (20 s), ne skraćuje se u ubrzanom režimu.
  g.total = PULL_MS;
  g.until = performance.now() + PULL_MS;
  g._startedAt = performance.now();
  g._lead = 0;
  ctx.sound('go');
  ctx.broadcast();
  ctx.after(PULL_MS / ctx.speed, () => finishRound(ctx, round));
  // Poslednjih 5 s: 5-4-3-2-1 na TV-u i telefonima, uz pištanje.
  for (let k = COUNTDOWN; k >= 1; k--) {
    ctx.after((PULL_MS - k * 1000) / ctx.speed, () => {
      if (g.round !== round || g.step !== 'pull') return;
      g.count = k;
      ctx.sound('count');
      ctx.broadcast();
    });
  }
  heartbeat(ctx, round);
}

// Zvuk prati prednost: što je čvor bliže nečijoj liniji, to je „blip“ viši i češći.
function heartbeat(ctx, round) {
  const g = ctx.state.game;
  if (!g || g.id !== 'rope' || g.round !== round || g.step !== 'pull') return;
  const lead = Math.abs(g.pos);
  ctx.sound('blip', { freq: 260 + lead * 9 });
  // Prelazak 25/50/75: „fiju“ kao kad konopac krene.
  const level = Math.floor(lead / 25);
  if (level > g._lead) ctx.sound('pass');
  g._lead = level;
  ctx.after((700 - lead * 4.5) / ctx.speed, () => heartbeat(ctx, round));
}

const FALSE_START_MS = 1500;
const teamOf = (g, id) => (g.teams.red.includes(id) ? 'red' : g.teams.blue.includes(id) ? 'blue' : null);

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'pull' || !g || g.step !== 'pull' || payload.nonce !== g.nonce || payload.round !== g.round) return;
  const team = teamOf(g, from);
  if (!team) return;
  // Najviše ~20 tapova u sekundi po igraču (računato od početka vučenja).
  const allowed = Math.floor(((performance.now() - g._startedAt) / 1000) * MAX_RATE) + BURST - (g.taps[from] ?? 0);
  const n = Math.max(0, Math.min(MAX_PER_MSG, allowed, Math.floor(Number(payload.n) || 0)));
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
  g.count = null;
  g.until = null;
  g.left = null;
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
        <p class="muted">${g.duels ? L(`${g.rounds} runde · sa troje: jedan na jedan, naizmenično — treći navija`, `${g.rounds} rounds · with three: one on one, taking turns — the third cheers`) : L(`${g.rounds} runde · timovi se mešaju svake runde`, `${g.rounds} rounds · teams reshuffle every round`)} · ${L(`${PULL_MS / 1000} s po rundi`, `${PULL_MS / 1000} s per round`)}</p>
      </section>`;
  }

  const label = `<div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>`;
  const knot = 50 + g.pos / 2; // 0..100 %
  const lead = Math.min(3, Math.floor(Math.abs(g.pos) / 25)); // 0..3: koliko se čvor trese
  let title = g.duels ? `<h1>${L('Jedan na jedan!', 'One on one!')}</h1>` : `<h1>${L('Timovi!', 'Teams!')}</h1>`;
  if (g.step === 'pull') title = `<h1 class="rope-go">${L('VUCI! 💪', 'PULL! 💪')}</h1>`;
  if (g.step === 'result') {
    const r = g.result;
    title = r.winner
      ? `<h1>${TEAMS[r.winner].emoji} ${L(`${TEAMS[r.winner].name} pobeđuju${r.knockout ? ' — nokaut!' : '!'}`, `Team ${TEAMS[r.winner].name} wins${r.knockout ? ' — knockout!' : '!'}`)}</h1>`
      : `<h1>${L('Nerešeno 🤝', 'It’s a draw 🤝')}</h1>`;
  }

  // Traka vremena: kreće kad se pojavi (početak vučenja), ne računa se iznova pri osvežavanju.
  const timer = g.step === 'pull' ? `<div class="word-timer rope-timer" data-key="t${g.round}"><div style="animation-duration:${PULL_MS}ms"></div></div>` : '';
  const count = g.step === 'pull' && g.count ? `<div class="rope-count tv" data-key="c${g.count}">${g.count}</div>` : '';
  return `
    <section class="rope-live">
      ${label}
      ${title}
      ${timer}
      <div class="rope-field lead-${lead}">
        <div class="zone red"></div><div class="zone blue"></div>
        <div class="rope"></div>
        <div class="knot" style="left:${knot}%"><span>🎀</span></div>
        <div class="center-mark"></div>
      </div>
      ${count}
      <div class="rope-teams">${teamColumn(ctx, g, 'red')}${teamColumn(ctx, g, 'blue')}</div>
      ${g.step === 'result' && g.result.mvp ? `<p class="muted">💪 ${L('Najjače ruke', 'Strongest arms')}: ${ctx.player(g.result.mvp)?.avatar ?? ''} ${esc(ctx.player(g.result.mvp)?.name ?? '')} (+${MVP})</p>` : ''}
    </section>`;
}

// ---------------------------------------------------------------------------
// Telefon
// ---------------------------------------------------------------------------

function flush(pc, key) {
  const { local } = pc;
  const g = pc.state?.game;
  // Igra (ili runda) je gotova — ugasi slanje.
  if (pc.state?.phase !== 'game' || !g || g.id !== 'rope' || `${g.nonce}:${g.round}` !== key || g.step === 'result') {
    clearInterval(local.sender);
    local.sender = null;
    return;
  }
  if (!local.pending || g.step !== 'pull') return;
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
    local.sender = setInterval(() => flush(pc, key), 150);
  }

  if (g.step === 'intro') {
    return `
      <section class="tap-zone intro">
        <div class="huge">${meta.emoji}</div>
        <h2>${meta.name}</h2>
        <p>${meta.rules}</p>
        <p class="muted">${L('Dva palca, levo-desno-levo-desno 🚣', 'Two thumbs, left-right-left-right 🚣')}</p>
      </section>`;
  }

  const team = teamOf(g, id);
  if (!team) {
    const P = (pid) => pc.state.players.find((p) => p.id === pid);
    const [a] = g.teams.red;
    const [b] = g.teams.blue;
    return g.duels && g.step !== 'result'
      ? `<section class="tap-zone intro"><div class="huge">📣</div><h2>${L('Navijaj!', 'Cheer!')}</h2><p>${L(`Sad vuku ${P(a)?.avatar ?? ''} ${esc(P(a)?.name ?? '')} i ${P(b)?.avatar ?? ''} ${esc(P(b)?.name ?? '')}`, `Now pulling: ${P(a)?.avatar ?? ''} ${esc(P(a)?.name ?? '')} and ${P(b)?.avatar ?? ''} ${esc(P(b)?.name ?? '')}`)}</p><p class="muted">${L('Ti si u sledećoj rundi', 'You’re up next round')}</p>${reactBar()}</section>`
      : `<section class="tap-zone intro"><div class="huge">📣</div><h2>${L('Navijaj!', 'Cheer!')}</h2><p class="muted">${L('Igraš od sledeće runde', 'You play from next round')}</p>${reactBar()}</section>`;
  }
  const t = TEAMS[team];

  if (g.step === 'teams') {
    return `
      <section class="tap-zone rope-phone ${team} ready">
        <div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>
        <div class="huge">${t.emoji}</div>
        <h2>${L(`Ti si u timu ${t.name}!`, `You’re on Team ${t.name}!`)}</h2>
        <p>${local.early === g.round ? L('⛔ Prerano! Kasniš na startu.', '⛔ Too early! You start late.') : L('Spremi oba palca — čekaj VUCI! 👍👍', 'Thumbs ready — wait for PULL! 👍👍')}</p>
        <div class="oars waiting">
          <button class="oar" data-rope="L" disabled>${L('LEVO', 'LEFT')}</button>
          <button class="oar" data-rope="R" disabled>${L('DESNO', 'RIGHT')}</button>
        </div>
      </section>`;
  }

  if (g.step === 'result') {
    const r = g.result;
    const won = r.winner === team;
    const pts = r.gained[id] ?? 0;
    return `
      <section class="tap-zone result">
        <div class="huge">${!r.winner ? '🤝' : won ? '🏆' : '😩'}</div>
        <h2>${!r.winner ? L('Nerešeno', 'Draw') : won ? L('Pobeda!', 'Victory!') : L('Izvukli su vas…', 'They pulled you over…')}</h2>
        <p>${L('Tvojih tapova', 'Your taps')}: <b>${g.taps[id] ?? 0}</b>${r.mvp === id ? L(' — najjače ruke 💪', ' — strongest arms 💪') : ''}</p>
        <p class="pts-big">+${pts}</p>
      </section>`;
  }

  // pull
  // Ko je tapkao pre znaka (lažni start), prvih 1,5 s ne može da vuče.
  if (local.pullRound !== g.round) {
    local.pullRound = g.round;
    local.lockUntil = local.early === g.round ? performance.now() + FALSE_START_MS : 0;
    if (local.lockUntil) setTimeout(() => pc.render(), FALSE_START_MS + 30);
  }
  if (local.lockUntil > performance.now()) {
    return `
      <section class="tap-zone rope-phone ${team} ready">
        <div class="huge">⛔</div>
        <h2>${L('Lažni start!', 'False start!')}</h2>
        <p>${L('Sačekaj sekund…', 'Wait a second…')}</p>
      </section>`;
  }
  const mine = (g.pos * t.dir); // > 0 znači da moj tim vodi
  return `
    <section class="tap-zone rope-phone ${team}">
      ${timerPhone(g, local)}
      ${g.count ? `<div class="rope-count phone" style="--since:${since(local, 'rope-count', `${key}:${g.count}`)}">${g.count}</div>` : ''}
      <div class="rope-mini"><div class="knot" style="left:${50 + g.pos / 2}%">🎀</div></div>
      <p class="rope-status">${mine > 5 ? L('Vodite! 💪', 'You’re winning! 💪') : mine < -5 ? L('Gubite — JAČE! 😤', 'You’re losing — HARDER! 😤') : L('Izjednačeno!', 'Neck and neck!')}</p>
      <div class="oars">
        <button class="oar ${local.lastSide === 'L' ? 'used' : ''}" data-rope="L">${L('LEVO', 'LEFT')}</button>
        <button class="oar ${local.lastSide === 'R' ? 'used' : ''}" data-rope="R">${L('DESNO', 'RIGHT')}</button>
      </div>
      <p class="muted"><span id="my-taps">${local.mine}</span> ${L('tapova', 'taps')}</p>
    </section>`;
}

export function playerTap(pc, event) {
  const side = event?.target?.closest?.('[data-rope]')?.dataset.rope;
  const g = pc.state.game;
  const { local } = pc;
  // Tapkanje pre znaka „VUCI!“ = lažni start (kazna na početku runde).
  if (g?.step === 'teams' && teamOf(g, pc.id) && local.early !== g.round) {
    local.early = g.round;
    navigator.vibrate?.(200);
    pc.render();
    return;
  }
  if (!side || !g || g.step !== 'pull' || !teamOf(g, pc.id)) return;
  if (local.lockUntil > performance.now()) return;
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
