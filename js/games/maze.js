// 🌀 Lavirint
// Svi dobiju ISTI lavirint (svake runde nov). Kuglicu vodiš naginjanjem telefona; na TV-u se
// vide svi kako jure. Ko prvi stigne do izlaza 🏁 dobija najviše poena.
// Uređaj bez senzora (npr. računar): strelice na tastaturi ili prevlačenje prstom.
// Poeni: 1. mesto +5, 2. +3, 3. +2, ostali koji stignu +1.
// Redosled po vremenu koje izmeri sam telefon (mreža ne odlučuje), ali najviše 1 s bolje
// od onoga što vidi glavni ekran (da niko ne može da „prijavi“ nemoguće vreme).
// Svaki način vožnje (nagib, strelice, prevlačenje) ide najviše jedno polje na STEP_MS.
import { esc } from '../ui.js';
import { L } from '../i18n.js';
import { P, intro, introPhone, resultsAttrs, revealSound, startTimer, stopTimer, timerHost, timerPhone } from './common.js';

export const meta = {
  id: 'maze',
  get name() { return L('Lavirint', 'Maze'); },
  emoji: '🌀',
  blitz: true,
  get rules() {
    return L('Svi imaju <b>isti lavirint</b>. Kuglicu vodiš <b>naginjanjem telefona</b> — ko prvi stigne do izlaza 🏁, nosi najviše poena.',
      'Everyone gets <b>the same maze</b>. Steer your ball by <b>tilting your phone</b> — first to the exit 🏁 scores the most points.');
  },
};

const ROUNDS = 2;
const ROUND_MS = 75000;
const W = 9;
const H = 13;
const N = 1; const E = 2; const S = 4; const WEST = 8;
const POINTS = [5, 3, 2];
const TILT = 11;        // ° nagiba za pomeraj
const STEP_MS = 120;    // brzina kuglice: najviše jedno polje na STEP_MS, za SVAKI način vožnje
const GRACE = 1000;     // vreme sa telefona sme da bude najviše toliko bolje od vremena na glavnom ekranu

// Lavirint (rekurzivni backtracker): svaka ćelija čuva zidove kao bitove N/E/S/W.
function makeMaze() {
  const cells = Array(W * H).fill(N | E | S | WEST);
  const seen = new Set([0]);
  const stack = [0];
  const dirs = [[N, 0, -1, S], [E, 1, 0, WEST], [S, 0, 1, N], [WEST, -1, 0, E]];
  while (stack.length) {
    const i = stack[stack.length - 1];
    const x = i % W; const y = Math.floor(i / W);
    const options = dirs.filter(([, dx, dy]) => {
      const nx = x + dx; const ny = y + dy;
      return nx >= 0 && ny >= 0 && nx < W && ny < H && !seen.has(ny * W + nx);
    });
    if (!options.length) { stack.pop(); continue; }
    const [bit, dx, dy, back] = options[Math.floor(Math.random() * options.length)];
    const j = (y + dy) * W + (x + dx);
    cells[i] &= ~bit;
    cells[j] &= ~back;
    seen.add(j);
    stack.push(j);
  }
  return { w: W, h: H, cells };
}

export function canMove(maze, [x, y], dir) {
  const bit = { up: N, right: E, down: S, left: WEST }[dir];
  return !(maze.cells[y * maze.w + x] & bit);
}
const DELTA = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };

// ---------------------------------------------------------------------------
// Glavni ekran
// ---------------------------------------------------------------------------

export function start(ctx) {
  ctx.state.game = { id: 'maze', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: ROUNDS, step: 'intro' };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

let flush = null;

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  g.ids = ctx.activePlayers().map((p) => p.id);
  Object.assign(g, { step: 'run', maze: makeMaze(), pos: {}, finish: [], times: {}, result: null });
  startTimer(ctx, g, ROUND_MS);
  g.startedAt = performance.now();
  ctx.sound('go');
  ctx.broadcast();
  ctx.after(ROUND_MS, () => endRound(ctx, g.round));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (!g || g.step !== 'run' || payload.nonce !== g.nonce || payload.round !== g.round || !g.ids.includes(from)) return;
  if (type === 'pos') {
    const x = Math.max(0, Math.min(W - 1, Math.floor(Number(payload.x) || 0)));
    const y = Math.max(0, Math.min(H - 1, Math.floor(Number(payload.y) || 0)));
    g.pos[from] = [x, y];
    flush ??= setTimeout(() => { flush = null; ctx.broadcast(); }, 150);
    return;
  }
  if (type === 'done' && !g.finish.includes(from)) {
    // Vreme sa telefona (bez kašnjenja mreže), ali ne bolje od GRACE u odnosu na glavni ekran.
    const hostMs = performance.now() - g.startedAt;
    const phoneMs = Math.max(0, Math.round(Number(payload.ms) || 0));
    g.times[from] = Math.round(Math.min(hostMs, Math.max(phoneMs, hostMs - GRACE)));
    g.finish.push(from);
    g.finish.sort((a, b) => g.times[a] - g.times[b]);
    g.pos[from] = [W - 1, H - 1];
    ctx.sound('cash');
    if (g.ids.every((id) => g.finish.includes(id) || !ctx.player(id)?.connected)) return endRound(ctx, g.round);
    ctx.broadcast();
  }
  return undefined;
}

function endRound(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'run') return;
  ctx.clearTimers();
  clearTimeout(flush);
  flush = null;
  stopTimer(g);
  const gained = {};
  g.finish.forEach((id, i) => { gained[id] = POINTS[i] ?? 1; });
  for (const [id, pts] of Object.entries(gained)) {
    const p = ctx.player(id);
    if (p) p.score += pts;
  }
  g.result = { gained };
  g.step = 'result';
  revealSound(ctx, g.ids.length);
  ctx.broadcast();
  ctx.after(Math.max(6500, 3000 + g.ids.length * 380), () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

// Lavirint kao SVG (zidovi linijama), sa kuglicama.
export function mazeSvg(maze, dots = [], cls = '') {
  const u = 10;
  const lines = [];
  maze.cells.forEach((c, i) => {
    const x = (i % maze.w) * u; const y = Math.floor(i / maze.w) * u;
    if (c & N) lines.push(`M${x} ${y}h${u}`);
    if (c & WEST) lines.push(`M${x} ${y}v${u}`);
    if (Math.floor(i / maze.w) === maze.h - 1 && c & S) lines.push(`M${x} ${y + u}h${u}`);
    if (i % maze.w === maze.w - 1 && c & E) lines.push(`M${x + u} ${y}v${u}`);
  });
  return `
    <svg class="maze ${cls}" viewBox="-1 -1 ${maze.w * u + 2} ${maze.h * u + 2}" data-maze='${JSON.stringify(maze)}'>
      <rect x="${(maze.w - 1) * u + 1}" y="${(maze.h - 1) * u + 1}" width="${u - 2}" height="${u - 2}" rx="2" fill="#33d17a55"/>
      <text x="${(maze.w - 0.5) * u}" y="${(maze.h - 0.5) * u + 2.4}" font-size="6.5" text-anchor="middle">🏁</text>
      <path d="${lines.join('')}" stroke="#cfe7ff" stroke-width="1.4" stroke-linecap="round" fill="none"/>
      ${dots.map((d) => `<text x="${(d.x + 0.5) * u}" y="${(d.y + 0.5) * u + 2.6}" font-size="${d.me ? 8 : 7}" text-anchor="middle" ${d.me ? 'id="me-ball"' : ''}>${d.label}</text>`).join('')}
    </svg>`;
}

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, L(`${g.rounds} runde · nov lavirint svake runde · na računaru: strelice`, `${g.rounds} rounds · a new maze every round · on a computer: arrow keys`));
  const label = `<div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>`;
  const dots = g.ids.filter((id) => g.pos[id]).map((id) => ({ x: g.pos[id][0], y: g.pos[id][1], label: P(players, id)?.avatar ?? '•' }));
  const startDots = g.ids.filter((id) => !g.pos[id]).map((id) => ({ x: 0, y: 0, label: P(players, id)?.avatar ?? '•' }));
  const list = g.step === 'result'
    ? `<ol ${resultsAttrs(g.ids.length)}>${g.ids.map((id) => ({ id, pts: g.result.gained[id] ?? 0, place: g.finish.indexOf(id) })).sort((a, b) => (a.place < 0) - (b.place < 0) || a.place - b.place).map((r, i) => `
        <li class="result-row ${r.place < 0 ? 'is-out' : ''}" style="--i:${i}"><span class="place">${r.place < 0 ? '–' : r.place + 1}</span><span class="avatar">${P(players, r.id)?.avatar ?? ''}</span><span class="name">${esc(P(players, r.id)?.name ?? '')}</span><span class="ms">${r.place < 0 ? L('nije stigao/la', 'didn’t make it') : `${L((g.times[r.id] / 1000).toFixed(1).replace('.', ','), (g.times[r.id] / 1000).toFixed(1))} s`}</span><span class="pts ${r.pts ? 'plus' : ''}">+${r.pts}</span></li>`).join('')}</ol>`
    : `<ul class="guess-feed">${g.finish.map((id, i) => `<li class="ok">${i + 1}. ${P(players, id)?.avatar ?? ''} ${esc(P(players, id)?.name ?? '')} 🏁</li>`).join('')}</ul>`;
  return `
    <section class="draw-live maze-live">
      <div class="draw-side">
        ${label}
        <h2>${L('🌀 Ko prvi do 🏁?', '🌀 Who reaches 🏁 first?')}</h2>
        ${g.step === 'run' ? timerHost(g) : ''}
        ${list}
      </div>
      ${mazeSvg(g.maze, [...startDots, ...dots], 'tv')}
    </section>`;
}

// ---------------------------------------------------------------------------
// Telefon
// ---------------------------------------------------------------------------

const tilt = { ok: false, listening: false, needsPermission: false, granted: false, beta: 0, gamma: 0, base: null };
let activePc = null;

function listen() {
  if (tilt.listening || typeof window === 'undefined') return;
  tilt.listening = true;
  tilt.needsPermission = typeof window.DeviceOrientationEvent?.requestPermission === 'function';
  window.addEventListener('deviceorientation', (event) => {
    if (event.beta == null) return;
    const first = !tilt.ok;
    tilt.ok = true;
    tilt.beta = event.beta;
    tilt.gamma = event.gamma ?? 0;
    if (first) activePc?.render();
  });
  // Računar: strelice. Svaki pritisak ide u red (najviše 2 unapred), a red se prazni brzinom
  // kuglice — držanje strelice (ponavljanje tastature ~30/s) nije brže od naginjanja.
  // Strelice „hvatamo“ samo dok lavirint stvarno traje (inače ne rade u kasnijim poljima za kucanje).
  window.addEventListener('keydown', (event) => {
    const dir = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[event.key];
    if (!dir || !activePc || !running(activePc)) return;
    event.preventDefault();
    const { local } = activePc;
    local.queue ??= [];
    local.slide = null;
    if (event.repeat ? !local.queue.length : local.queue.length < 2) local.queue.push(dir);
    drive(activePc);
  });
}

function running(pc) {
  const g = pc.state?.game;
  return g && g.id === 'maze' && g.step === 'run' && g.ids.includes(pc.id) && !g.finish.includes(pc.id) && !pc.local.done;
}

// Jedan korak (jedno polje). Vraća false ako je zid.
function move(pc, dir) {
  if (!running(pc)) return false;
  const g = pc.state.game;
  const { local } = pc;
  if (!canMove(g.maze, local.at, dir)) return false;
  local.at = [local.at[0] + DELTA[dir][0], local.at[1] + DELTA[dir][1]];
  local.lastMove = performance.now();
  paintBall(pc);
  const now = performance.now();
  if (now - (local.sentAt ?? 0) > 120) {
    local.sentAt = now;
    pc.send('pos', { nonce: g.nonce, round: g.round, x: local.at[0], y: local.at[1] });
  } else {
    clearTimeout(local.posTimer);
    local.posTimer = setTimeout(() => pc.send('pos', { nonce: g.nonce, round: g.round, x: local.at[0], y: local.at[1] }), 130);
  }
  if (local.at[0] === g.maze.w - 1 && local.at[1] === g.maze.h - 1) {
    local.done = true;
    navigator.vibrate?.([60, 40, 60]);
    pc.send('done', { nonce: g.nonce, round: g.round, ms: Math.round(performance.now() - local.startAt) });
    pc.render();
  }
  return true;
}

// Vožnja: najviše jedno polje na STEP_MS. Redom: strelice iz reda, klizanje posle prevlačenja
// (staje na raskrsnici), pa nagib telefona.
function drive(pc) {
  if (!running(pc)) return;
  const { local } = pc;
  if (performance.now() - (local.lastMove ?? 0) < STEP_MS) return;
  if (local.queue?.length) { move(pc, local.queue.shift()); return; }
  if (local.slide) {
    const g = pc.state.game;
    if (!move(pc, local.slide)) { local.slide = null; return; }
    const exits = ['up', 'right', 'down', 'left'].filter((d) => canMove(g.maze, local.at, d)).length;
    if (exits !== 2) local.slide = null;
    return;
  }
  if (!tilt.ok) return;
  tilt.base ??= { beta: tilt.beta, gamma: tilt.gamma };
  const db = tilt.beta - tilt.base.beta;
  const dg = tilt.gamma - tilt.base.gamma;
  if (Math.max(Math.abs(db), Math.abs(dg)) < TILT) {
    // Dok telefon „miruje“, ravan položaj polako prati ruku — da kuglica ne beži sama
    // ako se držanje malo promeni tokom igre.
    tilt.base.beta += db * 0.02;
    tilt.base.gamma += dg * 0.02;
    return;
  }
  move(pc, Math.abs(dg) > Math.abs(db) ? (dg > 0 ? 'right' : 'left') : (db > 0 ? 'down' : 'up'));
}

function paintBall(pc) {
  const ball = document.getElementById('me-ball');
  if (!ball) return;
  ball.setAttribute('x', (pc.local.at[0] + 0.5) * 10);
  ball.setAttribute('y', (pc.local.at[1] + 0.5) * 10 + 2.6);
}

// Petlja vožnje (često proverava, ali kuglica ide najviše jedno polje na STEP_MS).
function startTiltLoop(pc) {
  if (pc.local.tiltLoop) return;
  pc.local.tiltLoop = setInterval(() => {
    if (!running(pc)) { clearInterval(pc.local.tiltLoop); pc.local.tiltLoop = null; return; }
    drive(pc);
  }, 30);
}

export function renderPlayer(pc) {
  listen();
  activePc = pc;
  const g = pc.state.game;
  const { local, id } = pc;
  const players = pc.state.players;
  if (g.step === 'intro') {
    return introPhone(meta, tilt.ok ? L('Drži telefon ravno ispred sebe — naginji ga da voziš kuglicu.', 'Hold your phone flat in front of you — tilt it to roll the ball.')
      : tilt.needsPermission && !tilt.granted ? '' : L('Bez senzora: strelice ili prevlačenje prstom.', 'No sensors: use arrow keys or swipe.'))
      .replace('</section>', `${tilt.needsPermission && !tilt.granted ? `<button class="btn primary big" data-maze="perm">🔓 ${L('Uključi senzore', 'Turn on motion sensors')}</button>` : ''}</section>`);
  }
  const key = `${g.nonce}:${g.round}`;
  if (local.key !== key) {
    local.key = key;
    local.at = [0, 0];
    local.done = false;
    local.queue = [];
    local.slide = null;
    local.startAt = performance.now();
    tilt.base = null; // „ravno“ je položaj na početku runde
  }
  if (g.step === 'result') {
    const place = g.finish.indexOf(id);
    const pts = g.result.gained[id] ?? 0;
    return `
      <section class="tap-zone result">
        <div class="huge">${place === 0 ? '🏆' : place > 0 ? '🏁' : '🌀'}</div>
        <h2>${place >= 0 ? L(`${place + 1}. mesto`, `Place #${place + 1}`) : L('Nisi stigao/la do izlaza', 'You didn’t reach the exit')}</h2>
        <p class="pts-big">+${pts}</p>
      </section>`;
  }
  if (!g.ids.includes(id)) return `<section class="tap-zone intro"><div class="huge">🍿</div><h2>${L('Igraš od sledeće runde', 'You play from next round')}</h2></section>`;
  if (local.done || g.finish.includes(id)) {
    return `<section class="tap-zone done ok"><div class="huge">🏁</div><h2>${L('Stigao/la si!', 'You made it!')} ${g.finish.indexOf(id) >= 0 ? L(`${g.finish.indexOf(id) + 1}. mesto`, `Place #${g.finish.indexOf(id) + 1}`) : ''}</h2><p class="muted">${L('Gledaj ostale…', 'Watch the others…')}</p>${timerPhone(g, local)}</section>`;
  }
  startTiltLoop(pc);
  const others = g.ids.filter((pid) => pid !== id && g.pos?.[pid]).map((pid) => ({ x: g.pos[pid][0], y: g.pos[pid][1], label: P(players, pid)?.avatar ?? '•' }));
  return `
    <section class="tap-zone maze-phone">
      <div class="maze-top"><span class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</span>${timerPhone(g, local)}</div>
      ${mazeSvg(g.maze, [...others, { x: local.at[0], y: local.at[1], label: P(players, id)?.avatar ?? '🔵', me: true }], 'phone')}
      <p class="muted">${tilt.ok ? L('Naginji telefon 📱 ili prevuci prstom 👆', 'Tilt your phone 📱 or swipe 👆') : L('Strelice ili prevlačenje 👆', 'Arrow keys or swipe 👆')}</p>
      ${tilt.ok ? `<button class="btn maze-center" data-maze="center">🎯 ${L('Centriraj', 'Re-centre')}</button>` : ''}
      ${tilt.needsPermission && !tilt.granted ? `<button class="btn primary" data-maze="perm">🔓 ${L('Uključi senzore', 'Turn on motion sensors')}</button>` : ''}
    </section>`;
}

export function playerTap(pc, event) {
  pc.local.swipe = { x: event.clientX, y: event.clientY };
}

export function playerRelease(pc, event) {
  if (event?.target?.closest?.('[data-maze="perm"]')) {
    window.DeviceOrientationEvent.requestPermission().then((a) => { tilt.granted = a === 'granted'; pc.render(); }).catch(() => {});
    return;
  }
  if (event?.target?.closest?.('[data-maze="center"]')) {
    // „Centriraj“: ovaj položaj telefona je od sada ravno.
    tilt.base = tilt.ok ? { beta: tilt.beta, gamma: tilt.gamma } : null;
    navigator.vibrate?.(20);
    return;
  }
  // Prevlačenje prstom radi uvek — i kad senzor radi (ako nekog telefon zeza, vozi prstom).
  const s = pc.local.swipe;
  pc.local.swipe = null;
  if (!s) return;
  const dx = event.clientX - s.x; const dy = event.clientY - s.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24 || !running(pc)) return;
  // Prevlačenje: kuglica klizi do prve raskrsnice, ali istom brzinom kao i ostali načini.
  pc.local.queue = [];
  pc.local.slide = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  drive(pc);
}
