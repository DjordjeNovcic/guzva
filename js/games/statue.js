// 🗿 Statua
// Svi drže telefon, a na telefonu je čaša puna vode. Svaki pokret prosipa vodu.
// TV za to vreme izdaje zadatke („stani na jednu nogu“, „zatvori oči“…), a oni koji su
// ispali smeju da zasmejavaju ostale. Ko prospe svu vodu — ispada. Poslednji je Statua.
//
// Senzor: devicemotion (promena ubrzanja + rotacija). Bez senzora: drži prst mirno na tački.
import { esc, shuffle } from '../ui.js';

export const meta = {
  id: 'statue',
  name: 'Statua',
  emoji: '🗿',
  rules: 'Na telefonu je čaša vode — <b>ne prospi je</b>. Svaki pokret prosipa. TV izdaje zadatke, a ko ispadne, sme da zasmejava ostale. Poslednji koji stoji pobeđuje.',
};

const ROUNDS = 3;
const MAX_ROUND = 45000; // ms
const SURVIVOR_BONUS = 2;
const COMMANDS = [
  'Podigni jednu nogu 🦩',
  'Zatvori oči 🙈',
  'Polako čučni… pa ustani 🐢',
  'Gledaj nekog u oči i ne smej se 👀',
  'Reci „šuškava šušketara“ tri puta 🗣️',
  'Napravi facu kao da si zagrizao/la limun 🍋',
  'Stani na prste 🩰',
  'Otpevaj refren bilo koje pesme 🎤',
  'Polako se okreni oko sebe 🔄',
  'Mahni slobodnom rukom — telefon NE mrda 👋',
  'Duboko udahni… i izdahni 🌬️',
  'Nasmej se najširim osmehom 😁',
  'Skoči! …šalim se, NE SKAČI 😈',
];

// ---------------------------------------------------------------------------
// Glavni ekran
// ---------------------------------------------------------------------------

export function start(ctx) {
  ctx.state.game = {
    id: 'statue',
    nonce: Math.random().toString(36).slice(2, 7),
    round: 0,
    rounds: ROUNDS,
    step: 'intro',
    ids: [],
    levels: {},
    out: [],
    command: null,
    result: null,
  };
  ctx.broadcast();
  ctx.after(8000, () => nextRound(ctx));
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  g.ids = ctx.activePlayers().map((p) => p.id);
  g.levels = Object.fromEntries(g.ids.map((id) => [id, 100]));
  g.out = [];
  g.command = null;
  g.result = null;
  g.step = 'ready';
  ctx.broadcast();
  ctx.after(4000, () => live(ctx, g.round));
}

function live(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round) return;
  g.step = 'live';
  g.startedAt = performance.now();
  g.maxMs = MAX_ROUND;
  ctx.sound('go');
  ctx.broadcast();

  // Zadaci sa TV-a: prvi posle 3 s, pa na svakih 6 s.
  const commands = shuffle(COMMANDS);
  let t = 3000;
  commands.forEach((text, i) => {
    if (t > MAX_ROUND - 2000) return;
    ctx.after(t, () => {
      g.command = { text, seq: i + 1 };
      ctx.sound('pass');
      ctx.broadcast();
    });
    t += 6000;
  });
  // Vreme rundi je stvarno (fizički izazov), ne skraćujemo ga u ubrzanom režimu.
  ctx.after(MAX_ROUND / ctx.speed, () => finishRound(ctx, round));
}

let flushTimer = null;
function flushSoon(ctx) {
  if (flushTimer) return;
  flushTimer = setTimeout(() => { flushTimer = null; ctx.broadcast(); }, 350);
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (!g || g.step !== 'live' || payload.nonce !== g.nonce || payload.round !== g.round) return;
  if (!g.ids.includes(from) || g.out.includes(from)) return;

  if (type === 'lvl') {
    g.levels[from] = Math.max(0, Math.min(100, Math.round(Number(payload.level) || 0)));
    flushSoon(ctx);
    return;
  }
  if (type === 'spill') {
    g.levels[from] = 0;
    g.out.push(from);
    ctx.sound('out');
    const standing = g.ids.filter((id) => !g.out.includes(id) && ctx.player(id)?.connected);
    if (standing.length <= 1) {
      ctx.broadcast();
      // Kratka pauza da poslednji „oseti“ pobedu.
      ctx.after(1200, () => finishRound(ctx, g.round));
    } else ctx.broadcast();
  }
}

function finishRound(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'live') return;
  ctx.clearTimers();
  const n = g.ids.length;
  const standing = g.ids.filter((id) => !g.out.includes(id));

  // Poeni: koliko si igrača „nadživeo/la“. Ko je izdržao do kraja: + bonus.
  const rows = [
    ...standing.map((id) => ({ id, survived: true, pts: n - standing.length + SURVIVOR_BONUS })),
    ...[...g.out].reverse().map((id) => ({ id, pts: g.out.indexOf(id) })),
  ];
  for (const r of rows) {
    const p = ctx.player(r.id);
    if (p) p.score += r.pts;
  }
  g.result = rows;
  g.step = 'result';
  g.command = null;
  ctx.sound('end');
  ctx.broadcast();
  ctx.after(6500, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

function cup(level, big = false) {
  const lvl = Math.max(0, Math.min(100, level));
  return `
    <div class="cup ${big ? 'big' : ''} ${lvl < 35 ? 'low' : ''}">
      <div class="water" style="height:${lvl}%"></div>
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
        <p class="muted">${g.rounds} runde · do ${MAX_ROUND / 1000} s · na telefonu: uključi senzore ili drži prst mirno na tački</p>
      </section>`;
  }

  const label = `<div class="round-label">Runda ${g.round}/${g.rounds}</div>`;

  if (g.step === 'ready') {
    return `
      <section class="statue-live">
        ${label}
        <div class="huge">🗿</div>
        <h1>Uzmi telefon u ruku…</h1>
        <p class="rules">Drži ga ispred sebe. Od sad — ni mrd!</p>
      </section>`;
  }

  if (g.step === 'result') {
    const rows = g.result.map((r, i) => {
      const p = ctx.player(r.id);
      return `
        <li class="result-row" style="--i:${i}">
          <span class="place">${i + 1}</span>
          <span class="avatar">${p?.avatar ?? '❔'}</span>
          <span class="name">${esc(p?.name ?? '?')}</span>
          <span class="${r.survived ? 'ms' : 'bad'}">${r.survived ? '🗿 izdržao/la do kraja' : '💦 prosuo/la'}</span>
          <span class="pts ${r.pts > 0 ? 'plus' : ''}">+${r.pts}</span>
        </li>`;
    }).join('');
    const statues = g.result.filter((r) => r.survived).map((r) => ctx.player(r.id));
    return `
      <section class="game-result">
        ${label}
        <h1 class="pop-title">${statues.length === 1 ? `🗿 Statua runde: ${statues[0]?.avatar} <b>${esc(statues[0]?.name ?? '')}</b>` : statues.length ? `🗿 Izdržali: <b>${statues.length}</b>` : 'Svi su prosuli 💦'}</h1>
        <ol class="results">${rows}</ol>
      </section>`;
  }

  const cards = g.ids.map((id) => {
    const p = ctx.player(id);
    const out = g.out.includes(id);
    return `
      <div class="statue-card ${out ? 'out' : ''}">
        ${cup(out ? 0 : g.levels[id] ?? 100)}
        <span class="avatar">${p?.avatar ?? '❔'}</span>
        <span class="name">${esc(p?.name ?? '?')}</span>
        ${out ? `<span class="bad">💦 ${g.out.indexOf(id) + 1}. ispao/la</span>` : ''}
      </div>`;
  }).join('');

  return `
    <section class="statue-live">
      ${label}
      <div class="command ${g.command ? 'show' : ''}" ${g.command ? `data-seq="${g.command.seq}"` : ''}>${g.command ? esc(g.command.text) : 'Ni mrd… 🤫'}</div>
      ${g.out.length ? '<p class="muted">Ko je ispao: zasmejavaj ostale! 🤡</p>' : ''}
      <div class="statue-grid">${cards}</div>
    </section>`;
}

// ---------------------------------------------------------------------------
// Telefon
// ---------------------------------------------------------------------------

const motion = { ok: false, listening: false, needsPermission: false, granted: false, last: null };
let mode = null; // 'sensor' | 'finger'
let userPicked = false;
let activePc = null;

// Osetljivost (sve je „procenata vode u sekundi“ po jedinici preko praga):
const GYRO_FREE = 6;     // °/s okretanja koje se ne računa (prirodno drhtanje)
const GYRO_RATE = 0.9;
const TILT_FREE = 10;    // ° nagiba u odnosu na početni položaj koji se ne računa
const TILT_RATE = 1.6;
const JOLT_FREE = 0.6;   // m/s² trzaja koji se ne računa
const JOLT_RATE = 12;
const FINGER_NOISE = 1.5; // px
const FINGER_RATE = 1.2;
const GRACE = 1200;      // ms na početku runde kad se ne računa

function listen() {
  if (motion.listening || typeof window === 'undefined') return;
  motion.listening = true;
  motion.needsPermission = typeof window.DeviceMotionEvent?.requestPermission === 'function';
  window.addEventListener('devicemotion', (event) => {
    const a = event.accelerationIncludingGravity;
    if (!a || a.x == null) return;
    const first = !motion.ok;
    motion.ok = true;
    if (first && !userPicked && mode !== 'sensor') { mode = 'sensor'; activePc?.render(); }

    const now = performance.now();
    const dt = Math.min(0.1, (now - (motion.t ?? now)) / 1000);
    motion.t = now;

    // Pravac gravitacije (ublažen) = kako je telefon nagnut.
    const g = motion.grav;
    motion.grav = g ? { x: g.x + (a.x - g.x) * 0.2, y: g.y + (a.y - g.y) * 0.2, z: g.z + (a.z - g.z) * 0.2 } : { x: a.x, y: a.y, z: a.z };
    // Trzaj: ubrzanje bez gravitacije (ako ga telefon ne daje, razlika od ublaženog).
    const lin = event.acceleration?.x != null ? event.acceleration
      : { x: a.x - motion.grav.x, y: a.y - motion.grav.y, z: a.z - motion.grav.z };
    const jolt = Math.hypot(lin.x ?? 0, lin.y ?? 0, lin.z ?? 0);
    // Žiroskop: koliko brzo se telefon okreće (°/s).
    const r = event.rotationRate ?? {};
    const gyro = Math.hypot(r.alpha ?? 0, r.beta ?? 0, r.gamma ?? 0);
    const tilt = motion.base ? angle(motion.grav, motion.base) : 0;
    motion.tilt = tilt;

    if (mode !== 'sensor' || !activePc) return;
    const pc = activePc;
    // Tokom početnog predaha samo pamtimo kako je telefon „mirno“ postavljen.
    if (playing(pc) && performance.now() - pc.local.liveAt < GRACE) motion.base = { ...motion.grav };
    paintLevel();
    const amount = Math.max(0, gyro - GYRO_FREE) * GYRO_RATE
      + Math.max(0, tilt - TILT_FREE) * TILT_RATE
      + Math.max(0, jolt - JOLT_FREE) * JOLT_RATE;
    drain(pc, amount * dt);
  });
}

function angle(u, v) {
  const dot = u.x * v.x + u.y * v.y + u.z * v.z;
  const len = Math.hypot(u.x, u.y, u.z) * Math.hypot(v.x, v.y, v.z) || 1;
  return (Math.acos(Math.max(-1, Math.min(1, dot / len))) * 180) / Math.PI;
}

// Libela: mehurić beži od centra koliko je telefon nagnut u odnosu na početak.
function paintLevel() {
  const bubble = document.getElementById('bubble');
  if (!bubble || !motion.grav) return;
  const base = motion.base ?? motion.grav;
  const dx = Math.max(-1, Math.min(1, (motion.grav.x - base.x) / 4));
  const dy = Math.max(-1, Math.min(1, (base.y - motion.grav.y) / 4));
  bubble.style.transform = `translate(${dx * 44}px, ${dy * 44}px)`;
  bubble.classList.toggle('warn', (motion.tilt ?? 0) > TILT_FREE);
}

function askPermission(pc) {
  window.DeviceMotionEvent.requestPermission()
    .then((answer) => {
      motion.granted = answer === 'granted';
      if (motion.granted) { mode = 'sensor'; userPicked = true; }
      pc.render();
    })
    .catch(() => pc.render());
}

function ensureMode() {
  if (!mode) mode = motion.ok ? 'sensor' : 'finger';
}

function playing(pc) {
  const g = pc.state?.game;
  return g && g.id === 'statue' && g.step === 'live' && g.ids.includes(pc.id) && !g.out.includes(pc.id) && !pc.local.spilled;
}

function drain(pc, amount) {
  if (!playing(pc) || amount <= 0) return;
  const { local } = pc;
  if (performance.now() - local.liveAt < GRACE) return;
  local.level = Math.max(0, local.level - amount);
  paint(pc);
  const g = pc.state.game;
  if (local.level <= 0) {
    local.spilled = true;
    navigator.vibrate?.([200, 80, 200]);
    pc.send('spill', { nonce: g.nonce, round: g.round });
    pc.render();
    return;
  }
  // Javljamo nivo glavnom ekranu (ne prečesto).
  const now = performance.now();
  if (now - (local.sentAt ?? 0) > 300 && Math.abs(local.level - (local.sentLevel ?? 100)) >= 3) {
    local.sentAt = now;
    local.sentLevel = local.level;
    pc.send('lvl', { nonce: g.nonce, round: g.round, level: local.level });
  }
}

function paint(pc) {
  const water = document.querySelector('.cup.big .water');
  if (water) water.style.height = `${pc.local.level}%`;
  document.querySelector('.cup.big')?.classList.toggle('low', pc.local.level < 35);
}

// Prst: dok prst nije na tački, voda curi.
function startFingerLeak(pc) {
  if (pc.local.leak) return;
  pc.local.leak = setInterval(() => {
    if (!playing(pc)) { clearInterval(pc.local.leak); pc.local.leak = null; return; }
    if (mode === 'finger' && !pc.local.holding) drain(pc, 3);
  }, 100);
}

export function renderPlayer(pc) {
  listen();
  activePc = pc;
  const g = pc.state.game;
  const { local, id } = pc;

  const key = `${g.nonce}:${g.round}`;
  if (local.key !== key) {
    local.key = key;
    local.level = 100;
    local.spilled = false;
    local.liveAt = null;
    local.sentLevel = 100;
    motion.base = null;
  }

  if (g.step === 'intro') {
    const canAsk = motion.needsPermission && !motion.granted;
    return `
      <section class="tap-zone intro duel-intro">
        <div class="huge">${meta.emoji}</div>
        <h2>${meta.name}</h2>
        <p>${meta.rules}</p>
        ${canAsk ? '<button class="btn primary big" data-statue="perm">🔓 Uključi senzore</button>' : ''}
        <p class="muted">${mode === 'sensor' || motion.ok ? 'Senzori rade ✅' : 'Igraš prstom: drži ga mirno na tački.'}</p>
        ${modeToggle()}
      </section>`;
  }

  if (g.step === 'result') {
    const r = g.result.find((x) => x.id === id);
    const place = g.result.findIndex((x) => x.id === id) + 1;
    return `
      <section class="tap-zone result">
        <div class="huge">${r?.survived ? '🗿' : '💦'}</div>
        <h2>${r ? (r.survived ? 'Izdržao/la si!' : `${place}. mesto`) : 'Gledao/la si'}</h2>
        ${r ? `<p class="pts-big">+${r.pts}</p>` : ''}
      </section>`;
  }

  if (!g.ids.includes(id)) {
    return '<section class="tap-zone intro"><div class="huge">🤡</div><h2>Zasmejavaj ostale!</h2><p class="muted">Igraš od sledeće runde</p></section>';
  }

  if (g.out.includes(id) || local.spilled) {
    return `
      <section class="tap-zone done out">
        <div class="huge">💦</div>
        <h2>Prosuo/la si!</h2>
        <p><b>Sad zasmejavaj ostale 🤡</b></p>
      </section>`;
  }

  ensureMode();

  if (g.step === 'ready') {
    return `
      <section class="tap-zone statue-phone ready">
        <div class="round-label">Runda ${g.round}/${g.rounds}</div>
        ${cup(100, true)}
        <h2>${mode === 'finger' ? 'Stavi prst na tačku i ne mrdaj' : 'Drži telefon ispred sebe — mirno'}</h2>
        ${mode === 'finger' ? '<div class="finger-dot" data-statue="dot"></div>' : ''}
        ${modeToggle()}
      </section>`;
  }

  // live
  if (local.liveAt == null) local.liveAt = performance.now();
  startFingerLeak(pc);
  return `
    <section class="tap-zone statue-phone">
      <div class="round-label">Runda ${g.round}/${g.rounds}</div>
      ${g.command ? `<p class="phone-command">${esc(g.command.text)}</p>` : '<p class="phone-command">Ni mrd… 🤫</p>'}
      ${cup(local.level, true)}
      ${mode === 'finger'
        ? `<div class="finger-dot ${local.holding ? 'held' : ''}" data-statue="dot"></div><p class="muted">${local.holding ? 'Drži…' : 'STAVI PRST NA TAČKU!'}</p>`
        : '<div class="level"><div class="level-ring"></div><div id="bubble" class="bubble"></div></div><p class="muted">Mehurić u krug — drži mirno…</p>'}
    </section>`;
}

function modeToggle() {
  if (!motion.ok && !(motion.needsPermission && !motion.granted)) return '';
  return `<button class="btn" data-statue="mode">${mode === 'sensor' ? '👆 Igraj prstom' : '📱 Igraj senzorima'}</button>`;
}

export function playerTap(pc, event) {
  ensureMode();
  if (event?.target?.closest?.('[data-statue="mode"],[data-statue="perm"]')) return;
  if (mode !== 'finger') return;
  pc.local.holding = true;
  pc.local.lastPoint = { x: event.clientX, y: event.clientY };
  const dot = document.querySelector('.finger-dot');
  dot?.classList.add('held');
}

export function playerMove(pc, event) {
  if (mode !== 'finger' || !pc.local.holding) return;
  const last = pc.local.lastPoint;
  pc.local.lastPoint = { x: event.clientX, y: event.clientY };
  if (!last) return;
  const moved = Math.hypot(event.clientX - last.x, event.clientY - last.y);
  drain(pc, Math.max(0, moved - FINGER_NOISE) * FINGER_RATE);
}

export function playerRelease(pc, event) {
  const btn = event?.target?.closest?.('[data-statue]');
  const what = btn?.dataset.statue;
  if (what === 'perm') return askPermission(pc);
  if (what === 'mode') {
    if (mode !== 'sensor' && motion.needsPermission && !motion.granted) return askPermission(pc);
    mode = mode === 'sensor' ? 'finger' : 'sensor';
    userPicked = true;
    return pc.render();
  }
  if (mode === 'finger' && pc.local.holding) {
    pc.local.holding = false;
    // Pustio prst usred runde = prosuo (u pripremi je dozvoljeno).
    if (playing(pc) && performance.now() - pc.local.liveAt >= GRACE) drain(pc, 1000);
    else pc.render();
  }
  return undefined;
}
