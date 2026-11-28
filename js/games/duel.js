// 🤠 Dvoboj
// Dva revolveraša drže telefon spušten niz telo (cev ka podu). Na TV-u i zvukom stižu
// signali — na pravi „PUC!“ podigni telefon što brže. Lažnjaci (PUH!, PUŽ!…) kažnjavaju
// nestrpljive: ko se trgne pre vremena, gubi dvoboj. Ostali se klade ko će pobediti.
//
// Dva načina igre na telefonu:
//  - senzor: telefon meri nagib (deviceorientation, beta < −45° = u futroli, > −25° = izvučen)
//  - prst: drži prst na ekranu = u futroli, pusti = izvučen (kad nema senzora ili dozvole)
import { esc, shuffle } from '../ui.js';
import { beep } from '../sound.js';

export const meta = {
  id: 'duel',
  name: 'Dvoboj',
  emoji: '🤠',
  rules: 'Dvoje drže telefon spušten niz telo. Na <b>PUC!</b> ko prvi podigne telefon — pobeđuje. Trgneš se na lažni signal? <b>Gubiš.</b> Ostali se klade.',
};

const WIN = 3;
const BET = 1;
const GO = { word: 'PUC!', color: 'red' };
const FAKES = [
  { word: 'PUH!', color: 'orange' },
  { word: 'PUŽ!', color: 'blue' },
  { word: 'PUK?', color: 'purple' },
  { word: 'BUĆ!', color: 'pink' },
  { word: 'PUF!', color: 'yellow' },
];
const HOLSTER_BELOW = -45; // stepeni
const DRAWN_ABOVE = -25;

const rand = (min, max) => min + Math.random() * (max - min);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// ---------------------------------------------------------------------------
// Glavni ekran
// ---------------------------------------------------------------------------

export function start(ctx) {
  const ids = ctx.activePlayers().map((p) => p.id);
  ctx.state.game = {
    id: 'duel',
    nonce: Math.random().toString(36).slice(2, 7),
    step: 'intro',
    ids,
    n: 0,
    total: ids.length <= 3 ? 3 : Math.min(ids.length, 8),
    count: Object.fromEntries(ids.map((id) => [id, 0])),
    last: [],
    duel: null,
    ready: {},
    signal: null,
    seq: 0,
    draws: {},
    bets: {},
    result: null,
  };
  ctx.broadcast();
  ctx.after(8000, () => nextDuel(ctx));
}

// Biramo one koji su najmanje puta igrali, i ne isti par dvaput zaredom.
function choosePair(ctx, g) {
  const active = ctx.activePlayers().map((p) => p.id);
  for (const id of active) g.count[id] ??= 0;
  const order = shuffle(active).sort((x, y) => g.count[x] - g.count[y]);
  const [a] = order;
  const b = order.slice(1).find((id) => !(g.last.includes(a) && g.last.includes(id))) ?? order[1];
  return [a, b];
}

function nextDuel(ctx) {
  const g = ctx.state.game;
  if (ctx.activePlayers().length < 2) return ctx.finish();
  g.n += 1;
  const [a, b] = choosePair(ctx, g);
  g.duel = { a, b };
  g.ids = ctx.activePlayers().map((p) => p.id);
  g.ready = { [a]: false, [b]: false };
  g.draws = {};
  g.bets = {};
  g.signal = null;
  g.result = null;
  g.step = 'pair';
  g.pairAt = performance.now();
  ctx.broadcast();
  ctx.after(3500, () => maybeStandoff(ctx));
  ctx.after(25000, () => maybeStandoff(ctx, true)); // ne čekamo zauvek
}

function maybeStandoff(ctx, force = false) {
  const g = ctx.state.game;
  if (g.step !== 'pair') return;
  const waited = (performance.now() - g.pairAt) / ctx.speed >= 3500;
  if (!force && !(waited && g.ready[g.duel.a] && g.ready[g.duel.b])) return;
  ctx.clearTimers();
  g.step = 'standoff';
  setSignal(ctx, 'wait');

  let t = 0;
  const fakes = Array.from({ length: Math.floor(rand(0, 3)) }, () => pick(FAKES));
  for (const fake of fakes) {
    t += rand(1400, 2600);
    ctx.after(t, () => { setSignal(ctx, 'fake', fake); ctx.sound('fake'); });
    t += 800;
    ctx.after(t, () => setSignal(ctx, 'wait'));
  }
  t += rand(1500, 3500);
  ctx.after(t, () => {
    setSignal(ctx, 'go', GO);
    ctx.sound('bang');
    ctx.after(3000, () => resolve(ctx, g.n));
  });
}

function setSignal(ctx, kind, look = {}) {
  const g = ctx.state.game;
  g.seq += 1;
  g.signal = { kind, seq: g.seq, ...look };
  ctx.broadcast();
}

const isDuelist = (g, id) => g.duel && (g.duel.a === id || g.duel.b === id);

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (!g || payload.nonce !== g.nonce || payload.n !== g.n) return;

  if (type === 'pose' && g.step === 'pair' && isDuelist(g, from)) {
    g.ready[from] = !!payload.holstered;
    ctx.broadcast();
    maybeStandoff(ctx);
    return;
  }

  if (type === 'bet' && (g.step === 'pair' || (g.step === 'standoff' && g.signal?.kind !== 'go'))) {
    if (isDuelist(g, from) || !isDuelist(g, payload.on) || from in g.bets) return;
    g.bets[from] = payload.on;
    ctx.broadcast();
    return;
  }

  if (type === 'draw' && g.step === 'standoff' && isDuelist(g, from) && !(from in g.draws)) {
    if (payload.saw !== 'go' || g.signal?.kind !== 'go') {
      g.draws[from] = { early: payload.saw === 'fake' ? (payload.word || 'lažnjak') : 'prerano' };
      ctx.sound('out');
      resolve(ctx, g.n);
      return;
    }
    g.draws[from] = { ms: Math.max(0, Math.round(Number(payload.ms) || 0)) };
    if (g.duel.a in g.draws && g.duel.b in g.draws) resolve(ctx, g.n);
    else {
      ctx.broadcast();
      // Daj drugom delić sekunde da mu poruka stigne (telefoni mere sami, ne redosled poruka).
      ctx.after(1200, () => resolve(ctx, g.n));
    }
  }
}

function resolve(ctx, n) {
  const g = ctx.state.game;
  if (g.n !== n || g.step !== 'standoff') return;
  ctx.clearTimers();
  const { a, b } = g.duel;
  const da = g.draws[a];
  const db = g.draws[b];

  let winner = null;
  let reason = 'none';
  if (da?.early || db?.early) {
    winner = da?.early ? b : a;
    reason = 'early';
  } else if (da?.ms != null || db?.ms != null) {
    const ma = da?.ms ?? Infinity;
    const mb = db?.ms ?? Infinity;
    winner = ma <= mb ? a : b;
    reason = 'faster';
  }

  const bettors = Object.entries(g.bets).filter(([, on]) => on === winner).map(([id]) => id);
  if (winner) ctx.player(winner).score += WIN;
  for (const id of bettors) { const p = ctx.player(id); if (p) p.score += BET; }
  g.count[a] += 1;
  g.count[b] += 1;
  g.last = [a, b];

  g.result = { winner, loser: winner ? (winner === a ? b : a) : null, reason, bettors };
  g.step = 'result';
  g.signal = null;
  ctx.sound(winner ? 'end' : 'out');
  ctx.broadcast();
  ctx.after(6000, () => (g.n < g.total ? nextDuel(ctx) : ctx.finish()));
}

export function renderHost(ctx) {
  const g = ctx.state.game;
  const P = (id) => ctx.player(id);

  if (g.step === 'intro') {
    return `
      <section class="game-intro">
        <div class="huge">${meta.emoji}</div>
        <h1>${meta.name}</h1>
        <p class="rules">${meta.rules}</p>
        <p class="muted">${g.total} dvoboja · pobeda +${WIN} · tačna opklada +${BET}<br>Na telefonu: dozvoli senzore, ili igraj prstom (drži pa pusti).</p>
      </section>`;
  }

  const { a, b } = g.duel;
  const label = `<div class="round-label">Dvoboj ${g.n}/${g.total}</div>`;
  const betsOn = (id) => Object.values(g.bets).filter((on) => on === id).length;

  const fighter = (id, side) => {
    const p = P(id);
    const d = g.draws[id];
    let status = '';
    if (g.step === 'pair') status = g.ready[id] ? '<span class="ready yes">🔫 spreman</span>' : '<span class="ready">⏳ spusti telefon</span>';
    if (g.step === 'standoff') status = d?.ms != null ? '<span class="ready yes">💨 pucao/la!</span>' : '<span class="ready">🤫</span>';
    if (g.step === 'result') {
      const r = g.result;
      status = d?.early ? `<span class="ready no">💀 ${d.early === 'prerano' ? 'prerano' : `pao/la na „${esc(d.early)}“`}</span>`
        : d?.ms != null ? `<span class="ready yes">${d.ms} ms</span>`
          : r.winner === id ? '<span class="ready yes">😎 hladne glave</span>' : '<span class="ready">—</span>';
      if (r.winner === id) status += '<span class="crown">🏆</span>';
    }
    const cls = g.step === 'result' ? (g.result.winner === id ? 'won' : g.result.winner ? 'lost' : '') : '';
    return `
      <div class="fighter ${side} ${cls}">
        <span class="avatar">${p?.avatar ?? '❔'}</span>
        <span class="name">${esc(p?.name ?? '?')}</span>
        ${status}
        ${betsOn(id) ? `<span class="bets">💰 ${betsOn(id)}</span>` : ''}
      </div>`;
  };

  let middle = '<div class="vs">VS</div>';
  if (g.step === 'standoff') {
    const s = g.signal ?? { kind: 'wait' };
    middle = `<div class="duel-signal signal-${s.kind} color-${s.color ?? 'none'}">${s.kind === 'wait' ? '🌵' : esc(s.word)}</div>`;
  }
  if (g.step === 'result') {
    const r = g.result;
    middle = `<div class="duel-signal">${r.winner ? '💥' : '🤷'}</div>`;
  }

  let footer = '';
  if (g.step === 'pair') footer = '<p class="rules">Telefon niz telo, cev ka podu 👇 · ostali: kladite se na telefonu!</p>';
  if (g.step === 'standoff') footer = '<p class="muted">Tišina… ne mrdaj… 🤫</p>';
  if (g.step === 'result') {
    const r = g.result;
    const w = P(r.winner);
    const line = !r.winner ? 'Niko nije pucao 🤷'
      : r.reason === 'early' ? `${w.avatar} ${esc(w.name)} pobeđuje — protivnik se trgnuo! 💀`
        : `${w.avatar} ${esc(w.name)} je brži/a! 🤠`;
    const bet = r.bettors.length
      ? `Tačne opklade (+${BET}): ${r.bettors.map((id) => `${P(id)?.avatar ?? ''} ${esc(P(id)?.name ?? '')}`).join(', ')}`
      : (Object.keys(g.bets).length ? 'Niko nije pogodio opkladu 😅' : '');
    footer = `<h1 class="duel-line">${line}</h1>${bet ? `<p class="muted">${bet}</p>` : ''}`;
  }

  return `
    <section class="duel-live">
      ${label}
      <div class="arena">${fighter(a, 'left')}${middle}${fighter(b, 'right')}</div>
      ${footer}
    </section>`;
}

// ---------------------------------------------------------------------------
// Telefon
// ---------------------------------------------------------------------------

const sensor = { ok: false, beta: null, listening: false, needsPermission: false, granted: false };
let mode = null; // 'sensor' | 'finger'
let userPicked = false; // igrač je sam izabrao način — senzor ga više ne menja
let activePc = null;

function listen() {
  if (sensor.listening || typeof window === 'undefined') return;
  sensor.listening = true;
  sensor.needsPermission = typeof window.DeviceOrientationEvent?.requestPermission === 'function';
  window.addEventListener('deviceorientation', (event) => {
    if (event.beta == null) return;
    const first = !sensor.ok;
    sensor.ok = true;
    sensor.beta = event.beta;
    if (first && !userPicked && mode !== 'sensor') { mode = 'sensor'; activePc?.render(); }
    if (mode === 'sensor' && activePc) onSensorPose(activePc);
  });
}

function askPermission(pc) {
  window.DeviceOrientationEvent.requestPermission()
    .then((answer) => {
      sensor.granted = answer === 'granted';
      if (sensor.granted) { mode = 'sensor'; userPicked = true; }
      pc.render();
    })
    .catch(() => pc.render());
}

function onSensorPose(pc) {
  const beta = sensor.beta;
  if (beta < HOLSTER_BELOW) setHolstered(pc, true);
  else if (beta > DRAWN_ABOVE) setHolstered(pc, false);
}

// Promena položaja revolveraša: u futroli ↔ izvučen.
function setHolstered(pc, holstered) {
  const g = pc.state?.game;
  const { local, id } = pc;
  if (!g || g.id !== 'duel' || !g.duel || !isDuelist(g, id)) return;
  if (local.holstered === holstered) return;
  local.holstered = holstered;

  if (g.step === 'pair') {
    pc.send('pose', { nonce: g.nonce, n: g.n, holstered });
    pc.render();
    return;
  }
  if (g.step === 'standoff' && !holstered && !local.drew) {
    const saw = g.signal?.kind ?? 'wait';
    const payload = { nonce: g.nonce, n: g.n, saw };
    if (saw === 'go') payload.ms = Math.round(performance.now() - local.goAt);
    if (saw === 'fake') payload.word = g.signal.word;
    local.drew = saw === 'go' ? { ms: payload.ms } : { early: true };
    navigator.vibrate?.(saw === 'go' ? 30 : [200, 80, 200]);
    pc.send('draw', payload);
    pc.render();
  }
}

export function renderPlayer(pc) {
  listen();
  activePc = pc;
  const g = pc.state.game;
  const { local, id } = pc;
  const P = (pid) => pc.state.players.find((p) => p.id === pid);

  if (g.step === 'intro') {
    const canAsk = sensor.needsPermission && !sensor.granted;
    return `
      <section class="tap-zone intro duel-intro">
        <div class="huge">${meta.emoji}</div>
        <h2>${meta.name}</h2>
        <p>${meta.rules}</p>
        ${canAsk ? '<button class="btn primary big" data-duel="perm">🔓 Uključi senzore</button>' : ''}
        <p class="muted">${modeLine()}</p>
        ${modeToggle()}
      </section>`;
  }

  const key = `${g.nonce}:${g.n}`;
  if (local.key !== key) {
    local.key = key;
    local.holstered = null;
    local.drew = null;
    local.goSeq = null;
  }
  const { a, b } = g.duel;
  const me = id === a || id === b;
  const foe = P(id === a ? b : a);

  if (g.step === 'result') {
    const r = g.result;
    let big = '🍿'; let line = 'Dvoboj je gotov';
    let pts = 0;
    if (me) {
      if (r.winner === id) { big = '🏆'; line = r.reason === 'early' ? 'Pobeda — protivnik se trgnuo!' : `Brži/a si! ${g.draws[id]?.ms ?? ''} ms`; pts = WIN; }
      else if (g.draws[id]?.early) { big = '💀'; line = 'Trgao/la si se prerano!'; }
      else if (r.winner) { big = '⚰️'; line = `${esc(foe?.name ?? '')} je bio/la brži/a`; }
      else { big = '🤷'; line = 'Niko nije pucao'; }
    } else if (id in g.bets) {
      const ok = g.bets[id] === r.winner;
      big = ok ? '💰' : '💸';
      line = ok ? 'Pogodio/la si opkladu!' : 'Promašena opklada';
      pts = ok ? BET : 0;
    }
    return `
      <section class="tap-zone result">
        <div class="huge">${big}</div>
        <h2>${line}</h2>
        ${pts ? `<p class="pts-big">+${pts}</p>` : ''}
      </section>`;
  }

  // --- posmatrači: kladionica ---
  if (!me) {
    const myBet = g.bets?.[id];
    const open = g.step === 'pair' || g.signal?.kind !== 'go';
    if (myBet || !open) {
      const on = P(myBet);
      return `
        <section class="tap-zone intro">
          <div class="huge">${on ? on.avatar : '🍿'}</div>
          <h2>${on ? `Tvoja opklada: ${esc(on.name)}` : 'Gledaj dvoboj!'}</h2>
          <p class="muted">${pc.state.online ? 'Gledaj tablu gore ⬆️' : 'Gledaj u TV 📺'}</p>
        </section>`;
    }
    return `
      <section class="tap-zone intro bet-zone">
        <p class="muted">Dvoboj ${g.n}/${g.total}</p>
        <h2>Ko će pobediti?</h2>
        <div class="throw-grid">
          ${[a, b].map((pid) => `
            <button class="throw-target" data-duel="bet" data-v="${pid}">
              <span class="avatar">${P(pid)?.avatar ?? '❔'}</span><span class="name">${esc(P(pid)?.name ?? '?')}</span>
            </button>`).join('')}
        </div>
        <p class="muted small">Tačna opklada +${BET}</p>
      </section>`;
  }

  // --- revolveraš ---
  if (mode === 'sensor' && sensor.beta != null && local.holstered == null) onSensorPose(pc);

  if (local.drew) {
    return `
      <section class="tap-zone done ${local.drew.early ? 'out' : 'ok'}">
        <div class="huge">${local.drew.early ? '💀' : '💨'}</div>
        <h2>${local.drew.early ? 'Prerano!' : `${local.drew.ms} ms`}</h2>
        <p>${local.drew.early ? 'Trgao/la si se pre PUC!' : pc.state.online ? 'Pucao/la si! Gledaj tablu gore…' : 'Pucao/la si! Gledaj TV…'}</p>
      </section>`;
  }

  if (g.step === 'standoff') {
    const s = g.signal ?? { kind: 'wait' };
    if (s.kind === 'go' && local.goSeq !== s.seq) {
      local.goSeq = s.seq;
      local.goAt = performance.now();
      navigator.vibrate?.(120);
    }
    // Bez TV-a: telefon u „futroli“ sam pušta i lažne i pravi signal.
    if (pc.state.online && local.soundSeq !== s.seq) {
      local.soundSeq = s.seq;
      if (s.kind === 'go') beep('bang');
      if (s.kind === 'fake') beep('fake');
    }
    return `
      <section class="tap-zone duel-phone standoff signal-${s.kind} color-${s.kind === 'go' ? 'red' : 'none'}" data-duel-signal="${s.kind}">
        <div class="tap-word">${s.kind === 'go' ? 'PUC!' : '🤫'}</div>
        <p class="muted">${mode === 'finger' ? 'Pusti prst na PUC!' : 'Podigni telefon na PUC!'}</p>
      </section>`;
  }

  // pair: priprema
  const ready = local.holstered === true;
  const how = mode === 'finger'
    ? (ready ? 'Drži prst… ne puštaj do PUC!' : 'Stavi prst na ekran i DRŽI 👆')
    : (ready ? 'Telefon je u futroli. Ne mrdaj…' : 'Spusti telefon niz telo, ekranom ka nozi, vrh ka podu 👇');
  return `
    <section class="tap-zone duel-phone ${ready ? 'ready' : ''}">
      <div class="round-label">Dvoboj ${g.n}/${g.total}</div>
      <p class="muted">Protiv: ${foe?.avatar ?? ''} <b>${esc(foe?.name ?? '?')}</b></p>
      <div class="huge">${ready ? '🔫' : mode === 'finger' ? '👆' : '👇'}</div>
      <h2>${how}</h2>
      ${ready ? '<p class="muted">Slušaj TV 👂</p>' : modeToggle()}
    </section>`;
}

function modeLine() {
  if (mode === 'sensor') return 'Senzori rade ✅ — telefon niz telo, na PUC! ga podigni.';
  if (sensor.needsPermission && !sensor.granted) return 'Uključi senzore, ili igraj prstom.';
  return 'Igraš prstom: drži prst na ekranu, pusti ga na PUC!';
}

function modeToggle() {
  if (!sensor.ok && !(sensor.needsPermission && !sensor.granted)) return '';
  return `<button class="btn" data-duel="mode">${mode === 'sensor' ? '👆 Igraj prstom' : '📱 Igraj senzorima'}</button>`;
}

function ensureMode() {
  if (!mode) mode = sensor.ok ? 'sensor' : 'finger';
}

export function playerTap(pc, event) {
  ensureMode();
  const g = pc.state.game;
  if (event?.target?.closest?.('[data-duel]')) return; // dugmad rešava playerRelease
  if (mode !== 'finger' || !g?.duel || !isDuelist(g, pc.id)) return;
  if (g.step === 'pair') setHolstered(pc, true);
}

// Pušten prst (pointerup) — i za dugmad, jer iOS dozvolu za senzore daje samo na „pravi“ dodir.
export function playerRelease(pc, event) {
  ensureMode();
  const g = pc.state.game;
  const btn = event?.target?.closest?.('[data-duel]');
  if (btn) {
    const what = btn.dataset.duel;
    if (what === 'perm') return askPermission(pc);
    if (what === 'mode') {
      if (mode === 'finger' && sensor.needsPermission && !sensor.granted) return askPermission(pc);
      mode = mode === 'sensor' ? 'finger' : 'sensor';
      userPicked = true;
      pc.local.holstered = null;
      if (g?.step === 'pair' && isDuelist(g, pc.id)) pc.send('pose', { nonce: g.nonce, n: g.n, holstered: false });
      return pc.render();
    }
    if (what === 'bet' && g?.duel) {
      pc.send('bet', { nonce: g.nonce, n: g.n, on: btn.dataset.v });
      g.bets = { ...g.bets, [pc.id]: btn.dataset.v }; // odmah pokaži, glavni ekran potvrđuje
      return pc.render();
    }
    return undefined;
  }
  if (mode === 'finger' && g?.duel && isDuelist(g, pc.id)) setHolstered(pc, false);
  return undefined;
}
