// 🗿 Statua
// Svi drže telefon, a na telefonu je čaša puna vode. Svaki pokret prosipa vodu.
// TV za to vreme izdaje zadatke („stani na jednu nogu“, „zatvori oči“…), a oni koji su
// ispali smeju da zasmejavaju ostale. Ko prospe svu vodu — ispada. Poslednji je Statua.
//
// Senzor: devicemotion (promena ubrzanja + rotacija). Bez senzora: drži prst mirno na tački.
import { esc, shuffle } from '../ui.js';
import { L, byLang } from '../i18n.js';

export const meta = {
  id: 'statue',
  get name() { return L('Statua', 'Statue'); },
  emoji: '🗿',
  get rules() {
    return L('Na telefonu je čaša vode — <b>ne prospi je</b>. Svaki pokret telefona prosipa. TV izdaje zadatke, a ko ispadne, sme da zasmejava ostale. Poslednji koji stoji pobeđuje.',
      'Your phone holds a glass of water — <b>don’t spill it</b>. Every movement spills some. The TV gives out tasks, and anyone who’s out may try to make the others laugh. Last one standing wins.');
  },
};

const ROUNDS = 3;
const MAX_ROUND = 45000; // ms
const SURVIVOR_BONUS = 2;
const COMMANDS = () => byLang({
  sr: [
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
  ],
  en: [
    'Lift one leg 🦩',
    'Close your eyes 🙈',
    'Slowly squat… and stand back up 🐢',
    'Look someone in the eye and don’t laugh 👀',
    'Say “red lorry, yellow lorry” three times 🗣️',
    'Pull a face like you just bit a lemon 🍋',
    'Stand on your tiptoes 🩰',
    'Sing the chorus of any song 🎤',
    'Slowly turn all the way around 🔄',
    'Wave your free hand — the phone does NOT move 👋',
    'Breathe in deeply… and out 🌬️',
    'Give your biggest, widest smile 😁',
    'Jump! …just kidding, DON’T JUMP 😈',
  ],
});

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
  const commands = shuffle(COMMANDS());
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

  if (type === 'nosensor') {
    g.ids = g.ids.filter((id) => id !== from);
    delete g.levels[from];
    const standing = g.ids.filter((id) => !g.out.includes(id) && ctx.player(id)?.connected);
    ctx.broadcast();
    if (g.ids.length >= 2 && standing.length <= 1) ctx.after(1200, () => finishRound(ctx, g.round));
    return;
  }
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
        <p class="muted">${L(`${g.rounds} runde · do ${MAX_ROUND / 1000} s · igra se pomeranjem telefona (senzori) 📱`, `${g.rounds} rounds · up to ${MAX_ROUND / 1000} s · played by moving your phone (sensors) 📱`)}</p>
      </section>`;
  }

  const label = `<div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>`;

  if (g.step === 'ready') {
    return `
      <section class="statue-live">
        ${label}
        <div class="huge">🗿</div>
        <h1>${L('Uzmi telefon u ruku…', 'Pick up your phone…')}</h1>
        <p class="rules">${L('Drži ga ispred sebe. Od sad — ni mrd!', 'Hold it out in front of you. From now on — freeze!')}</p>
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
          <span class="${r.survived ? 'ms' : 'bad'}">${r.survived ? L('🗿 izdržao/la do kraja', '🗿 lasted to the end') : L('💦 prosuo/la', '💦 spilled')}</span>
          <span class="pts ${r.pts > 0 ? 'plus' : ''}">+${r.pts}</span>
        </li>`;
    }).join('');
    const statues = g.result.filter((r) => r.survived).map((r) => ctx.player(r.id));
    return `
      <section class="game-result">
        ${label}
        <h1 class="pop-title">${statues.length === 1 ? L(`🗿 Statua runde: ${statues[0]?.avatar} <b>${esc(statues[0]?.name ?? '')}</b>`, `🗿 Statue of the round: ${statues[0]?.avatar} <b>${esc(statues[0]?.name ?? '')}</b>`) : statues.length ? L(`🗿 Izdržali: <b>${statues.length}</b>`, `🗿 Still standing: <b>${statues.length}</b>`) : L('Svi su prosuli 💦', 'Everyone spilled 💦')}</h1>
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
        ${out ? `<span class="bad">💦 ${L(`${g.out.indexOf(id) + 1}. ispao/la`, `out #${g.out.indexOf(id) + 1}`)}</span>` : ''}
      </div>`;
  }).join('');

  return `
    <section class="statue-live">
      ${label}
      <div class="command ${g.command ? 'show' : ''}" ${g.command ? `data-seq="${g.command.seq}"` : ''}>${g.command ? esc(g.command.text) : L('Ni mrd… 🤫', 'Freeze… 🤫')}</div>
      ${g.out.length ? `<p class="muted">${L('Ko je ispao: zasmejavaj ostale! 🤡', 'If you’re out: make the others laugh! 🤡')}</p>` : ''}
      <div class="statue-grid">${cards}</div>
    </section>`;
}

// ---------------------------------------------------------------------------
// Telefon
// ---------------------------------------------------------------------------

const motion = { ok: false, listening: false, needsPermission: false, granted: false };
let activePc = null;

// Osetljivost (sve je „procenata vode u sekundi“ po jedinici preko praga):
const GYRO_FREE = 6;     // °/s okretanja koje se ne računa (prirodno drhtanje)
const GYRO_RATE = 0.9;
const TILT_FREE = 10;    // ° nagiba u odnosu na početni položaj koji se ne računa
const TILT_RATE = 1.6;
const JOLT_FREE = 0.6;   // m/s² trzaja koji se ne računa
const JOLT_RATE = 12;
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
    if (first) activePc?.render();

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

    if (!activePc) return;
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
    .then((answer) => { motion.granted = answer === 'granted'; pc.render(); })
    .catch(() => pc.render());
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

// Telefon bez senzora (npr. laptop) ne može da igra Statuu — ovu igru gleda, bez gubitka poena.
function checkSensor(pc) {
  const g = pc.state.game;
  const key = `${g.nonce}:${g.round}`;
  if (pc.local.noSensorSent === key) return;
  setTimeout(() => {
    if (motion.ok || pc.local.noSensorSent === key || !playing(pc)) return;
    pc.local.noSensorSent = key;
    pc.send('nosensor', { nonce: g.nonce, round: g.round });
  }, GRACE);
}

const noSensorText = () => (motion.needsPermission && !motion.granted
  ? `<button class="btn primary big" data-statue="perm">🔓 ${L('Uključi senzore', 'Turn on motion sensors')}</button><p class="muted small">${L('Na računaru Statua ne radi — tad samo gledaš 🍿', 'Statue doesn’t work on a computer — there you just watch 🍿')}</p>`
  : `<p class="muted">${L('Ovaj uređaj nema senzore pokreta — Statuu igraš samo sa telefona. Ovu igru gledaš 🍿', 'This device has no motion sensors — Statue is phone-only. You’re watching this one 🍿')}</p>`);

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
    return `
      <section class="tap-zone intro duel-intro">
        <div class="huge">${meta.emoji}</div>
        <h2>${meta.name}</h2>
        <p>${meta.rules}</p>
        ${motion.ok ? `<p class="muted">${L('Senzori rade ✅ Drži telefon ispred sebe.', 'Sensors working ✅ Hold your phone out in front of you.')}</p>` : noSensorText()}
      </section>`;
  }

  if (g.step === 'result') {
    const r = g.result.find((x) => x.id === id);
    const place = g.result.findIndex((x) => x.id === id) + 1;
    return `
      <section class="tap-zone result">
        <div class="huge">${r?.survived ? '🗿' : r ? '💦' : '🍿'}</div>
        <h2>${r ? (r.survived ? L('Izdržao/la si!', 'You held still!') : L(`${place}. mesto`, `Place #${place}`)) : L('Gledao/la si', 'You watched')}</h2>
        ${r ? `<p class="pts-big">+${r.pts}</p>` : ''}
      </section>`;
  }

  if (!g.ids.includes(id)) {
    return `<section class="tap-zone intro"><div class="huge">🤡</div><h2>${L('Zasmejavaj ostale!', 'Make the others laugh!')}</h2>${motion.ok ? `<p class="muted">${L('Igraš od sledeće runde', 'You play from next round')}</p>` : noSensorText()}</section>`;
  }

  if (g.out.includes(id) || local.spilled) {
    return `
      <section class="tap-zone done out">
        <div class="huge">💦</div>
        <h2>${L('Prosuo/la si!', 'You spilled it!')}</h2>
        <p><b>${L('Sad zasmejavaj ostale 🤡', 'Now make the others laugh 🤡')}</b></p>
      </section>`;
  }

  if (g.step === 'ready') {
    return `
      <section class="tap-zone statue-phone ready">
        <div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>
        ${cup(100, true)}
        <h2>${L('Drži telefon ispred sebe — mirno', 'Hold your phone out in front of you — steady')}</h2>
        ${motion.ok ? '' : noSensorText()}
      </section>`;
  }

  // live
  if (local.liveAt == null) local.liveAt = performance.now();
  checkSensor(pc);
  return `
    <section class="tap-zone statue-phone">
      <div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>
      ${g.command ? `<p class="phone-command">${esc(g.command.text)}</p>` : `<p class="phone-command">${L('Ni mrd… 🤫', 'Freeze… 🤫')}</p>`}
      ${cup(local.level, true)}
      <div class="level"><div class="level-ring"></div><div id="bubble" class="bubble"></div></div>
      <p class="muted">${L('Mehurić u krug — drži mirno…', 'Keep the bubble in the circle — hold steady…')}</p>
    </section>`;
}

// iOS daje dozvolu za senzore samo na „pravi“ dodir (pointerup).
export function playerRelease(pc, event) {
  if (event?.target?.closest?.('[data-statue="perm"]')) askPermission(pc);
}
