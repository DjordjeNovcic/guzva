// 🌀 Lavirint
// Svi dobiju ISTI lavirint (svake runde nov). Kuglicu vodiš naginjanjem telefona; na TV-u se
// vide svi kako jure. Ko prvi stigne do izlaza 🏁 dobija najviše poena.
// Raznolikost: veličina lavirinta, start i izlaz (bilo gde, ali daleko jedan od drugog) i broj
// prečica (petlji) su nasumični svake runde, a runda često ima preokret: 🌑 mrak, 🔄 obrnute
// komande, 🔑 ključ pre izlaza, 🧊 klizanje do zida, 🌀 portali.
// Uređaj bez senzora (npr. računar): strelice na tastaturi ili prevlačenje prstom.
// Poeni: 1. mesto +5, 2. +3, 3. +2, ostali koji stignu +1.
// Redosled po vremenu koje izmeri sam telefon (mreža ne odlučuje), ali najviše 1 s bolje
// od onoga što vidi glavni ekran (da niko ne može da „prijavi“ nemoguće vreme).
// Svaki način vožnje (nagib, strelice, prevlačenje) ide najviše jedno polje na STEP_MS.
import { esc } from '../ui.js';
import { L } from '../i18n.js';
import { P, intro, introPhone, pickTwists, randStep, reactBar, resultsAttrs, revealSound, startTimer, stopTimer, timerHost, timerPhone, twistBadge } from './common.js';
import { avatarBall, ballArt, exitProp, fireworks, flagArt, keyProp, meBall, medalArt, portalProp } from '../art/maze.js';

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
const N = 1; const E = 2; const S = 4; const WEST = 8;
const POINTS = [5, 3, 2];
const TILT = 11;        // ° nagiba za pomeraj
const STEP_MS = 120;    // brzina kuglice: najviše jedno polje na STEP_MS, za SVAKI način vožnje
const GRACE = 1000;     // vreme sa telefona sme da bude najviše toliko bolje od vremena na glavnom ekranu
const READY_MS = 2600;  // najava preokreta pre runde
const LIGHT = 2.3;      // 🌑 mrak: koliko polja oko kuglice se vidi

export const TWISTS = [
  { id: 'classic', weight: 2, emoji: '🌀', get name() { return L('Klasika', 'Classic'); }, get hint() { return ''; } },
  { id: 'dark', emoji: '🌑', get name() { return L('Mrak', 'Darkness'); }, get hint() { return L('Na telefonu vidiš samo malo oko kuglice', 'Your phone only shows a little around your ball'); } },
  { id: 'invert', emoji: '🔄', get name() { return L('Obrnuto', 'Upside down'); }, get hint() { return L('Komande su obrnute: levo vozi desno, gore vozi dole', 'Controls are flipped: left goes right, up goes down'); } },
  { id: 'key', emoji: '🔑', get name() { return L('Ključ', 'Key'); }, get hint() { return L('Prvo pokupi 🔑 — bez ključa izlaz je zaključan', 'Grab the 🔑 first — the exit is locked without it'); } },
  { id: 'ice', emoji: '🧊', get name() { return L('Klizavo', 'Ice'); }, get hint() { return L('Kuglica klizi dok ne udari u zid', 'The ball slides until it hits a wall'); } },
  { id: 'portals', emoji: '🟣', get name() { return L('Portali', 'Portals'); }, get hint() { return L('Uđeš u 🟣 — izađeš na drugom 🟣', 'Step into a 🟣 — come out at the other 🟣'); } },
];
const twistOf = (g) => TWISTS.find((t) => t.id === g.twist) ?? TWISTS[0];

const DIRS = [[N, 0, -1, S, 'up'], [E, 1, 0, WEST, 'right'], [S, 0, 1, N, 'down'], [WEST, -1, 0, E, 'left']];
const DELTA = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };
const FLIP = { up: 'down', down: 'up', left: 'right', right: 'left' };
const same = (a, b) => a && b && a[0] === b[0] && a[1] === b[1];

// Lavirint (rekurzivni backtracker): svaka ćelija čuva zidove kao bitove N/E/S/W.
// `loops` (0–1): deo zidova koji se još sruši — pa ima više puteva do izlaza.
function carve(w, h, loops) {
  const cells = Array(w * h).fill(N | E | S | WEST);
  const first = Math.floor(Math.random() * w * h);
  const seen = new Set([first]);
  const stack = [first];
  while (stack.length) {
    const i = stack[stack.length - 1];
    const x = i % w; const y = Math.floor(i / w);
    const options = DIRS.filter(([, dx, dy]) => {
      const nx = x + dx; const ny = y + dy;
      return nx >= 0 && ny >= 0 && nx < w && ny < h && !seen.has(ny * w + nx);
    });
    if (!options.length) { stack.pop(); continue; }
    const [bit, dx, dy, back] = options[Math.floor(Math.random() * options.length)];
    const j = (y + dy) * w + (x + dx);
    cells[i] &= ~bit;
    cells[j] &= ~back;
    seen.add(j);
    stack.push(j);
  }
  // Petlje: sruši ponešto unutrašnjih zidova.
  for (let i = 0; i < w * h; i++) {
    const x = i % w; const y = Math.floor(i / w);
    if (x < w - 1 && cells[i] & E && Math.random() < loops) { cells[i] &= ~E; cells[i + 1] &= ~WEST; }
    if (y < h - 1 && cells[i] & S && Math.random() < loops) { cells[i] &= ~S; cells[i + w] &= ~N; }
  }
  return cells;
}

// Udaljenosti (broj polja) od ćelije `from` do svih ostalih.
function distances(maze, from) {
  const { w, h, cells } = maze;
  const dist = Array(w * h).fill(-1);
  const start = from[1] * w + from[0];
  dist[start] = 0;
  const queue = [start];
  while (queue.length) {
    const i = queue.shift();
    const x = i % w; const y = Math.floor(i / w);
    for (const [bit, dx, dy] of DIRS) {
      if (cells[i] & bit) continue;
      const j = (y + dy) * w + (x + dx);
      if (dist[j] < 0) { dist[j] = dist[i] + 1; queue.push(j); }
    }
  }
  return dist;
}
const cellOf = (maze, i) => [i % maze.w, Math.floor(i / maze.w)];

// 🧊 Klizanje: za svaku ćeliju — posle koliko najmanje „klizanja“ kuglica PREĐE preko nje (0 = nikad).
function slideMoves(maze) {
  const { w, cells } = maze;
  const start = maze.start[1] * w + maze.start[0];
  const over = Array(cells.length).fill(0);
  const stops = new Map([[start, 0]]);
  const queue = [start];
  while (queue.length) {
    const s = queue.shift();
    const n = stops.get(s) + 1;
    for (const [bit, dx, dy] of DIRS) {
      let i = s;
      while (!(cells[i] & bit)) {
        i = (Math.floor(i / w) + dy) * w + (i % w) + dx;
        if (!over[i] && i !== start) over[i] = n;
      }
      if (i !== s && !stops.has(i)) { stops.set(i, n); queue.push(i); }
    }
  }
  return over;
}
const pickBest = (list, score, top = 3) => {
  const sorted = [...list].sort((a, b) => score(b) - score(a));
  return sorted[Math.floor(Math.random() * Math.min(top, sorted.length))];
};

export function makeMaze(twist = 'classic') {
  const w = randStep(7, 11);
  const h = randStep(Math.max(10, w + 2), 15);
  const loops = twist === 'ice' ? randStep(0.1, 0.18, 0.01) : Math.random() < 0.4 ? 0 : randStep(0.03, 0.12, 0.01);
  const maze = { w, h, cells: carve(w, h, loops) };
  // Start: bilo koja ivica; izlaz: jedna od najdaljih ćelija od starta.
  const border = Array.from({ length: w * h }, (_, i) => i).filter((i) => { const [x, y] = cellOf(maze, i); return x === 0 || y === 0 || x === w - 1 || y === h - 1; });
  maze.start = cellOf(maze, border[Math.floor(Math.random() * border.length)]);
  const dS = distances(maze, maze.start);
  const all = Array.from({ length: w * h }, (_, i) => i);
  if (twist === 'ice') {
    // 🧊 Klizanje: izlaz mora da bude na nekom „klizištu“ do kog se stvarno može stići.
    const moves = slideMoves(maze);
    const reach = all.filter((i) => moves[i] > 0);
    if (Math.max(0, ...reach.map((i) => moves[i])) < 4) return makeMaze(twist);
    maze.exit = cellOf(maze, pickBest(reach, (i) => moves[i] * 6 + dS[i]));
    return maze;
  }
  maze.exit = cellOf(maze, pickBest(all, (i) => dS[i]));
  const dE = distances(maze, maze.exit);
  const free = all.filter((i) => !same(cellOf(maze, i), maze.start) && !same(cellOf(maze, i), maze.exit));
  if (twist === 'key') {
    // Ključ: što veće skretanje sa puta start → izlaz.
    maze.key = cellOf(maze, pickBest(free.filter((i) => dS[i] >= 4), (i) => dS[i] + dE[i] + Math.random()));
  }
  if (twist === 'portals') {
    // Portali: jedan blizu starta, drugi blizu izlaza (prečica — ako je nađeš).
    const a = pickBest(free.filter((i) => dS[i] >= 2 && dS[i] <= 6), (i) => -dS[i] + Math.random() * 3, 5);
    const b = pickBest(free.filter((i) => i !== a && dE[i] >= 3 && dE[i] <= 8), (i) => dS[i] - dE[i] + Math.random() * 3, 5);
    if (a != null && b != null) maze.portals = [cellOf(maze, a), cellOf(maze, b)];
  }
  return maze;
}

export function canMove(maze, [x, y], dir) {
  const bit = { up: N, right: E, down: S, left: WEST }[dir];
  return !(maze.cells[y * maze.w + x] & bit);
}

// Najmanje koraka do svih ćelija, sa portalima (ulazak u 🟣 odmah izbaci na drugom) — donja granica
// za proveru da niko ne „stigne“ brže nego što kuglica može da se kotrlja.
function stepsFrom(maze, from) {
  const { w, h, cells } = maze;
  const idx = (c) => c[1] * w + c[0];
  const warp = new Map();
  if (maze.portals) { const [a, b] = maze.portals.map(idx); warp.set(a, b); warp.set(b, a); }
  const dist = Array(w * h).fill(-1);
  const start = idx(from);
  dist[start] = 0;
  const queue = [start];
  while (queue.length) {
    const i = queue.shift();
    const x = i % w; const y = Math.floor(i / w);
    for (const [bit, dx, dy] of DIRS) {
      if (cells[i] & bit) continue;
      const step = (y + dy) * w + (x + dx);
      const j = warp.get(step) ?? step;
      if (dist[j] < 0) { dist[j] = dist[i] + 1; queue.push(j); }
    }
  }
  return dist;
}
function minSteps(maze) {
  const at = (c) => c[1] * maze.w + c[0];
  if (maze.key) return stepsFrom(maze, maze.start)[at(maze.key)] + stepsFrom(maze, maze.key)[at(maze.exit)];
  return stepsFrom(maze, maze.start)[at(maze.exit)];
}

// Dužina najkraćeg puta (za vreme runde).
function pathLength(maze) {
  const dS = distances(maze, maze.start);
  const at = (c) => c[1] * maze.w + c[0];
  if (maze.key) return dS[at(maze.key)] + distances(maze, maze.key)[at(maze.exit)];
  return dS[at(maze.exit)];
}

// ---------------------------------------------------------------------------
// Glavni ekran
// ---------------------------------------------------------------------------

export function start(ctx) {
  const twists = pickTwists('maze', TWISTS, ROUNDS).map((t) => t.id);
  ctx.state.game = { id: 'maze', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: ROUNDS, step: 'intro', _twists: twists };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

let flush = null;

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  g.ids = ctx.activePlayers().map((p) => p.id);
  const twist = g._twists[g.round - 1] ?? 'classic';
  const maze = makeMaze(twist);
  const len = pathLength(maze) * (twist === 'ice' ? 0.6 : 1);
  g.ms = Math.round(Math.max(45000, Math.min(90000, 32000 + len * 900)) / 1000) * 1000;
  Object.assign(g, { twist, maze, pos: {}, keys: {}, finish: [], times: {}, result: null, _done: {} });
  // Najkraće moguće vreme do izlaza (prvi korak odmah, pa jedno polje na STEP_MS; malo popuštanja).
  g._minMs = Math.max(0, minSteps(maze) - 1) * STEP_MS * 0.8;
  if (twist === 'classic') return go(ctx);
  // Preokret: kratka najava (lavirint se već vidi), pa kreće.
  g.step = 'ready';
  stopTimer(g);
  ctx.sound('count');
  ctx.broadcast();
  ctx.after(READY_MS, () => go(ctx));
  return undefined;
}

function go(ctx) {
  const g = ctx.state.game;
  g.step = 'run';
  startTimer(ctx, g, g.ms);
  g.startedAt = performance.now();
  ctx.sound('go');
  ctx.broadcast();
  const round = g.round;
  ctx.after(g.ms, () => endRound(ctx, round));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (!g || g.step !== 'run' || payload?.nonce !== g.nonce || payload.round !== g.round || !g.ids.includes(from)) return;
  if (type === 'pos') {
    const x = Math.max(0, Math.min(g.maze.w - 1, Math.floor(Number(payload.x) || 0)));
    const y = Math.max(0, Math.min(g.maze.h - 1, Math.floor(Number(payload.y) || 0)));
    if (g.finish.includes(from)) return;
    g.pos[from] = [x, y];
    // Ključ se računa tek kad glavni ekran vidi kuglicu NA ključu (telefon to javlja odmah).
    if (g.maze.key && same(g.pos[from], g.maze.key)) g.keys[from] = true;
    if (Object.hasOwn(g._done, from) && arrive(ctx, from)) return;
    flush ??= setTimeout(() => { flush = null; ctx.broadcast(); }, 150);
    return;
  }
  if (type === 'done' && !g.finish.includes(from) && !Object.hasOwn(g._done, from)) {
    g._done[from] = Math.max(0, Math.round(Number(payload.ms) || 0));
    arrive(ctx, from);
  }
}

// Stigao/la: samo ako je poslednji javljeni položaj izlaz, sa ključem (🔑) i ne brže nego što
// kuglica može (najkraći put × STEP_MS). „done“ koji stigne pre poslednjeg „pos“ čeka na njega.
function arrive(ctx, from) {
  const g = ctx.state.game;
  if (g.finish.includes(from) || !same(g.pos[from], g.maze.exit) || (g.maze.key && !g.keys[from])) return false;
  const hostMs = performance.now() - g.startedAt;
  if (hostMs < g._minMs) { delete g._done[from]; return false; }
  // Vreme sa telefona (bez kašnjenja mreže), ali ne bolje od GRACE u odnosu na glavni ekran.
  const phoneMs = g._done[from];
  g.times[from] = Math.round(Math.max(g._minMs, Math.min(hostMs, Math.max(phoneMs, hostMs - GRACE))));
  g.finish.push(from);
  g.finish.sort((a, b) => g.times[a] - g.times[b]);
  ctx.sound('cash');
  if (g.ids.every((id) => g.finish.includes(id) || !ctx.player(id)?.connected)) endRound(ctx, g.round);
  else ctx.broadcast();
  return true;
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

// Lavirint kao SVG u strip stilu (crteži: js/art/maze.js), sa kuglicama.
// dots: [{ x, y, label, id?, me?, place? }] — na TV-u kuglice imaju ključ po igraču (isti element klizi
// CSS prelazom od polja do polja, a za njim kasne dve tačkice — „trag“).
// opts.dark: samo krug oko sopstvene kuglice se vidi (maska prati kuglicu, vidi paintBall).
// opts.trail: poslednja polja moje kuglice (telefon); opts.fx: broj stiglih (svaki novi = vatromet na cilju).
const cellAt = ([x, y]) => `${(x + 0.5) * 10} ${(y + 0.5) * 10}`;
const moveTo = (x, y, dx = 0, dy = 0) => `transform:translate(${((x + 0.5) * 10 + dx).toFixed(1)}px,${((y + 0.5) * 10 + dy).toFixed(1)}px)`;
const trailPts = (trail = []) => trail.map(([x, y]) => `${(x + 0.5) * 10},${(y + 0.5) * 10}`).join(' ');
export function mazeSvg(maze, dots = [], cls = '', { dark = false, me = null, hasKey = false, trail = null, fx = 0, twist = '' } = {}) {
  const u = 10;
  const lines = [];
  maze.cells.forEach((c, i) => {
    const x = (i % maze.w) * u; const y = Math.floor(i / maze.w) * u;
    if (c & N) lines.push(`M${x} ${y}h${u}`);
    if (c & WEST) lines.push(`M${x} ${y}v${u}`);
    if (Math.floor(i / maze.w) === maze.h - 1 && c & S) lines.push(`M${x} ${y + u}h${u}`);
    if (i % maze.w === maze.w - 1 && c & E) lines.push(`M${x + u} ${y}v${u}`);
  });
  const W = maze.w * u; const H = maze.h * u;
  const locked = maze.key && !hasKey;
  const ice = twist === 'ice';
  const items = `
      <g transform="translate(${cellAt(maze.exit)})">${exitProp(locked)}</g>
      ${maze.key && !hasKey ? `<g transform="translate(${cellAt(maze.key)})">${keyProp()}</g>` : ''}
      ${(maze.portals ?? []).map((c, i) => `<g transform="translate(${cellAt(c)})">${portalProp(i)}</g>`).join('')}`;
  const floor = `
      <rect class="mz-floor" x="0" y="0" width="${W}" height="${H}"/><rect class="mz-tiles" x="0" y="0" width="${W}" height="${H}" fill="url(#mz-chk)"/>
      ${ice ? `<path class="mz-shine" d="M${W * 0.1} 0L0 ${W * 0.1}M${W * 0.55} 0L0 ${W * 0.55}M${W} ${H * 0.3}L${W - H * 0.3} ${H}M${W} ${H * 0.62}L${W * 0.5} ${H}"/>` : ''}`;
  const walls = '<use href="#mz-w" class="mz-wall-sh" transform="translate(.9 1.1)"/><use href="#mz-w" class="mz-wall"/><use href="#mz-w" class="mz-wall-hi"/>';
  const balls = dots.map((d) => {
    if (d.me) return `<polyline id="me-trail" class="mz-trail" points="${trailPts(trail ?? [[d.x, d.y]])}"/><g id="me-ball" class="mz-me" x="${(d.x + 0.5) * u}" y="${(d.y + 0.5) * u + 2.6}" style="${moveTo(d.x, d.y)}">${meBall()}</g>`;
    // Stigli se „rašire“ oko cilja (da se vide svi), sa medaljom.
    const fan = d.place >= 0 ? [Math.cos(d.place * 2.2 - 2.4) * Math.min(3.4, 1.2 + d.place), Math.sin(d.place * 2.2 - 2.4) * Math.min(3.4, 1.2 + d.place)] : [0, 0];
    return `<g class="mz-p ${d.place >= 0 ? 'fin' : ''}" ${d.id ? `data-key="p-${esc(d.id)}"` : ''}>
        ${d.id ? `<circle class="mz-tr t2" r="1.3" style="${moveTo(d.x, d.y)}"/><circle class="mz-tr t1" r="2" style="${moveTo(d.x, d.y)}"/>` : ''}
        <g class="mz-ball" style="${moveTo(d.x, d.y, fan[0], fan[1])}">${avatarBall(d.label, { medal: d.place ?? -1 })}</g></g>`;
  }).join('');
  const lit = dark && me ? `<mask id="maze-light"><rect x="-1" y="-1" width="${W + 2}" height="${H + 2}" fill="#000"/>
        <circle id="me-light" cx="${(me[0] + 0.5) * u}" cy="${(me[1] + 0.5) * u}" r="${LIGHT * u}" fill="#fff"/></mask>` : '';
  return `
    <svg class="maze ${cls} ${dark ? 'dark' : ''} ${ice ? 'ice' : ''}" viewBox="-1.5 -1.5 ${W + 3} ${H + 3}" style="--ar:${maze.w} / ${maze.h}; --arn:${(maze.w / maze.h).toFixed(4)}" data-maze='${JSON.stringify(maze)}'>
      <defs><pattern id="mz-chk" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="10" height="10"/><rect x="10" y="10" width="10" height="10"/></pattern><path id="mz-w" d="${lines.join('')}"/>${lit}</defs>
      <g ${lit ? 'mask="url(#maze-light)"' : ''}>${floor}${items}${walls}${balls}
        ${fx ? `<g transform="translate(${cellAt(maze.exit)})" data-key="fw${fx}">${fireworks()}</g>` : ''}</g>
    </svg>`;
}

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, L(`${g.rounds} runde · svaki lavirint je drugačiji (veličina, start, izlaz) · ponekad i preokret 🌀 · na računaru: strelice`, `${g.rounds} rounds · every maze is different (size, start, exit) · sometimes a twist 🌀 · on a computer: arrow keys`));
  const label = `<div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>`;
  // Kuglice uvek istim redom (ključ po igraču): element ostaje isti i klizi od polja do polja.
  const dots = g.ids.map((id) => ({ id, x: (g.pos[id] ?? g.maze.start)[0], y: (g.pos[id] ?? g.maze.start)[1], label: P(players, id)?.avatar ?? '•', place: g.finish.indexOf(id) }));
  const list = g.step === 'result'
    ? `<ol ${resultsAttrs(g.ids.length)}>${g.ids.map((id) => ({ id, pts: g.result.gained[id] ?? 0, place: g.finish.indexOf(id) })).sort((a, b) => (a.place < 0) - (b.place < 0) || a.place - b.place).map((r, i) => `
        <li class="result-row ${r.place < 0 ? 'is-out' : ''}" style="--i:${i}"><span class="place">${r.place < 0 ? '–' : r.place + 1}</span><span class="avatar">${P(players, r.id)?.avatar ?? ''}</span><span class="name">${esc(P(players, r.id)?.name ?? '')}</span><span class="ms">${r.place < 0 ? L('nije stigao/la', 'didn’t make it') : `${L((g.times[r.id] / 1000).toFixed(1).replace('.', ','), (g.times[r.id] / 1000).toFixed(1))} s`}</span><span class="pts ${r.pts ? 'plus' : ''}">+${r.pts}</span></li>`).join('')}</ol>`
    : `<ul class="guess-feed">${g.finish.map((id, i) => `<li class="ok maze-fin">${medalArt(i)} ${P(players, id)?.avatar ?? ''} ${esc(P(players, id)?.name ?? '')} 🏁</li>`).join('')}
        ${g.maze.key ? g.ids.filter((id) => g.keys[id] && !g.finish.includes(id)).map((id) => `<li class="maze-haskey">🔑 ${P(players, id)?.avatar ?? ''} ${esc(P(players, id)?.name ?? '')}</li>`).join('') : ''}</ul>`;
  return `
    <section class="draw-live maze-live" data-twist="${g.twist}">
      <div class="draw-side">
        ${label}
        ${twistBadge(twistOf(g), g.step === 'ready')}
        <h2>${g.step === 'ready' ? L('Spremi se… 🌀', 'Get ready… 🌀') : L('🌀 Ko prvi do 🏁?', '🌀 Who reaches 🏁 first?')}</h2>
        ${g.step === 'run' ? timerHost(g) : ''}
        ${list}
      </div>
      ${mazeSvg(g.maze, dots, 'tv', { fx: g.finish.length, twist: g.twist })}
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

// Jedan korak (jedno polje). Vraća false ako je zid. `dir` je smer koji je igrač „hteo“ (pre obrtanja).
function move(pc, want) {
  if (!running(pc)) return false;
  const g = pc.state.game;
  const { local } = pc;
  const maze = g.maze;
  const dir = g.twist === 'invert' ? FLIP[want] : want;
  if (!canMove(maze, local.at, dir)) { bumpBall(pc, dir); return false; }
  local.at = [local.at[0] + DELTA[dir][0], local.at[1] + DELTA[dir][1]];
  local.dir = dir;
  local.trail = [...(local.trail ?? [[...maze.start]]), [...local.at]].slice(-7);
  // 🟣 Portal: izlaziš na drugom portalu.
  const portal = maze.portals?.findIndex((c) => same(c, local.at)) ?? -1;
  if (portal >= 0) { local.at = [...maze.portals[1 - portal]]; local.trail = [[...local.at]]; local.warp = performance.now(); local.slide = null; local.ice = null; navigator.vibrate?.(25); }
  const gotKey = maze.key && !local.hasKey && same(local.at, maze.key);
  if (gotKey) { local.hasKey = true; navigator.vibrate?.([30, 30, 30]); pc.render(); }
  local.lastMove = performance.now();
  paintBall(pc);
  const now = performance.now();
  const send = () => pc.send('pos', { nonce: g.nonce, round: g.round, x: local.at[0], y: local.at[1], k: local.hasKey ? 1 : 0 });
  // Ključ i izlaz se javljaju odmah (glavni ekran ih proverava po položaju).
  if (gotKey || same(local.at, maze.exit) || now - (local.sentAt ?? 0) > 120) {
    clearTimeout(local.posTimer);
    local.sentAt = now;
    send();
  } else {
    clearTimeout(local.posTimer);
    local.posTimer = setTimeout(send, 130);
  }
  if (same(local.at, maze.exit) && (!maze.key || local.hasKey)) {
    local.done = true;
    navigator.vibrate?.([60, 40, 60]);
    pc.send('done', { nonce: g.nonce, round: g.round, ms: Math.round(performance.now() - local.startAt) });
    pc.render();
  }
  return portal < 0;
}

// Vožnja: najviše jedno polje na STEP_MS. Redom: 🧊 klizanje do zida, strelice iz reda, klizanje
// posle prevlačenja (staje na raskrsnici), pa nagib telefona.
function drive(pc) {
  if (!running(pc)) return;
  const { local } = pc;
  const g = pc.state.game;
  if (performance.now() - (local.lastMove ?? 0) < STEP_MS) return;
  const ice = g.twist === 'ice';
  if (local.ice) { if (!move(pc, local.ice)) local.ice = null; return; }
  const start = (dir) => { if (ice) { local.ice = dir; if (!move(pc, dir)) local.ice = null; } else move(pc, dir); };
  if (local.queue?.length) { start(local.queue.shift()); return; }
  if (local.slide) {
    const dir = local.slide;
    if (ice) { local.slide = null; start(dir); return; }
    if (!move(pc, dir)) { local.slide = null; return; }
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
  start(Math.abs(dg) > Math.abs(db) ? (dg > 0 ? 'right' : 'left') : (db > 0 ? 'down' : 'up'));
}

function paintBall(pc) {
  const ball = document.getElementById('me-ball');
  if (!ball) return;
  const { local } = pc;
  const x = (local.at[0] + 0.5) * 10; const y = (local.at[1] + 0.5) * 10;
  ball.setAttribute('x', x);
  ball.setAttribute('y', y + 2.6);
  ball.dataset.dir = local.dir ?? '';
  // Portal: kuglica „iskoči“ na drugom kraju (bez klizanja preko celog lavirinta).
  const warped = performance.now() - (local.warp ?? -1e9) < 60;
  ball.classList.toggle('warp', warped);
  ball.style.transform = `translate(${x}px,${y}px)`;
  document.getElementById('me-trail')?.setAttribute('points', trailPts(local.trail));
  const light = document.getElementById('me-light');
  if (light) { light.setAttribute('cx', x); light.setAttribute('cy', y); }
}

// Udar u zid: kuglica se na tren spljošti uza zid (najviše jednom u 350 ms — nagib „gura“ stalno).
function bumpBall(pc, dir) {
  const now = performance.now();
  if (now - (pc.local.bumpAt ?? 0) < 350) return;
  pc.local.bumpAt = now;
  const inner = document.querySelector('#me-ball .mz-me-in');
  if (!inner) return;
  const fresh = inner.cloneNode(true); // nov element = animacija kreće ispočetka
  fresh.setAttribute('class', `mz-me-in bump-${dir}`);
  inner.replaceWith(fresh);
}

// Petlja vožnje (često proverava, ali kuglica ide najviše jedno polje na STEP_MS).
function startTiltLoop(pc) {
  if (pc.local.tiltLoop) return;
  pc.local.tiltLoop = setInterval(() => {
    if (!running(pc)) { clearInterval(pc.local.tiltLoop); pc.local.tiltLoop = null; return; }
    drive(pc);
  }, 30);
}

const HOW = () => ({
  invert: L('🔄 Obrnuto: levo vozi desno!', '🔄 Flipped: left goes right!'),
  ice: L('🧊 Klizi do zida', '🧊 Slides to the wall'),
  key: L('🔑 Prvo ključ, pa 🏁', '🔑 Key first, then 🏁'),
  dark: L('🌑 Mrak — pamti put', '🌑 Darkness — remember the way'),
  portals: L('🟣 → 🟣 portali', '🟣 → 🟣 portals'),
});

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
  const key = `${g.nonce}:${g.round}:${g.step === 'ready' ? 'r' : 'go'}`;
  if (local.key !== key) {
    local.key = key;
    local.at = [...g.maze.start];
    local.done = false;
    local.hasKey = false;
    local.queue = [];
    local.slide = null;
    local.ice = null;
    local.dir = null;
    local.trail = [[...g.maze.start]];
    local.startAt = performance.now();
    tilt.base = null; // „ravno“ je položaj na početku runde
  }
  const tw = twistOf(g);
  if (g.step === 'result') {
    const place = g.finish.indexOf(id);
    const pts = g.result.gained[id] ?? 0;
    return `
      <section class="tap-zone result">
        <div class="huge maze-huge">${place >= 0 ? medalArt(place) : ballArt({ mood: 'sad' })}</div>
        <h2>${place >= 0 ? L(`${place + 1}. mesto`, `Place #${place + 1}`) : L('Nisi stigao/la do izlaza', 'You didn’t reach the exit')}</h2>
        <p class="pts-big">+${pts}</p>
      </section>`;
  }
  if (!g.ids.includes(id)) return `<section class="tap-zone intro"><div class="huge">🍿</div><h2>${L('Igraš od sledeće runde', 'You play from next round')}</h2>${reactBar(L('Navijaj:', 'Cheer:'))}</section>`;
  if (g.step === 'ready') {
    return `<section class="tap-zone intro maze-ready"><div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div><div class="huge">${tw.emoji}</div>${twistBadge(tw, true)}<h2>${L('Spremi se…', 'Get ready…')}</h2></section>`;
  }
  if (local.done || g.finish.includes(id)) {
    return `<section class="tap-zone done ok maze-done"><div class="huge maze-huge">${flagArt()}${g.finish.indexOf(id) >= 0 ? `<span class="maze-place">${medalArt(g.finish.indexOf(id))}</span>` : ''}</div><h2>${L('Stigao/la si!', 'You made it!')} ${g.finish.indexOf(id) >= 0 ? L(`${g.finish.indexOf(id) + 1}. mesto`, `Place #${g.finish.indexOf(id) + 1}`) : ''}</h2><p class="muted">${L('Gledaj ostale…', 'Watch the others…')}</p>${timerPhone(g, local)}${reactBar(L('Navijaj:', 'Cheer:'))}</section>`;
  }
  startTiltLoop(pc);
  const others = g.ids.filter((pid) => pid !== id && g.pos?.[pid]).map((pid) => ({ x: g.pos[pid][0], y: g.pos[pid][1], label: P(players, pid)?.avatar ?? '•' }));
  const how = HOW()[g.twist];
  return `
    <section class="tap-zone maze-phone" data-twist="${g.twist}" data-fx="${local.hasKey ? 'key' : ''}">
      <div class="maze-top"><span class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</span>${timerPhone(g, local)}</div>
      ${mazeSvg(g.maze, [...others, { x: local.at[0], y: local.at[1], label: P(players, id)?.avatar ?? '🔵', me: true }], 'phone', { dark: g.twist === 'dark', me: local.at, hasKey: local.hasKey, trail: local.trail, twist: g.twist })}
      ${how ? `<p class="maze-how">${how}${g.twist === 'key' && local.hasKey ? ' ✅' : ''}</p>` : ''}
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
