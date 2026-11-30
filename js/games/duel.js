// 🤠 Dvoboj
// Dva revolveraša drže telefon spušten niz telo (cev ka podu). Na TV-u i zvukom stižu
// signali — na pravi „PUC!“ podigni telefon što brže. Lažnjaci (ČEKAJ…, PIVO!…) kažnjavaju
// nestrpljive: ko se trgne pre vremena, gubi dvoboj. Ostali se klade ko će pobediti.
//
// Telefon meri nagib (deviceorientation, beta < −45° = u futroli, > −25° = izvučen).
// Uređaji bez senzora (npr. računar) ne ulaze u dvoboj — samo se klade.
import { esc, shuffle } from '../ui.js';
import { L, byLang } from '../i18n.js';

export const meta = {
  id: 'duel',
  get name() { return L('Dvoboj', 'Duel'); },
  emoji: '🤠',
  get rules() {
    return L('Dvoje drže telefon spušten niz telo. Na <b>PUC!</b> ko prvi podigne telefon — pobeđuje. Trgneš se na lažni signal? <b>Gubiš.</b> Ostali se klade.',
      'Two players hold their phones down at their side. On <b>BANG!</b> the first to raise their phone wins. Flinch at a fake signal? <b>You lose.</b> Everyone else places bets.');
  },
};

const WIN = 3;
const BET = 1;
const goWord = () => L('PUC!', 'BANG!');
const GO = () => ({ word: goWord(), color: 'red' });
const FAKES = () => byLang({
  sr: [
    // Lažnjaci su namerno sasvim druge reči — ništa što liči na „PUC“.
    { word: 'ČEKAJ…', color: 'orange' },
    { word: 'PIVO!', color: 'blue' },
    { word: 'MAČKA!', color: 'purple' },
    { word: 'NE JOŠ!', color: 'pink' },
    { word: 'BURAZ!', color: 'yellow' },
  ],
  en: [
    { word: 'WAIT…', color: 'orange' },
    { word: 'BEER!', color: 'blue' },
    { word: 'DUCK!', color: 'purple' },
    { word: 'NOT YET!', color: 'pink' },
    { word: 'PIZZA!', color: 'yellow' },
  ],
});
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
// U dvoboj ulaze samo telefoni sa senzorima (ako ih ima bar dva).
function choosePair(ctx, g) {
  const all = ctx.activePlayers().map((p) => p.id);
  const withSensor = all.filter((id) => g.sensors?.[id]);
  const active = withSensor.length >= 2 ? withSensor : all;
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
  ctx.after(2000, () => maybeStandoff(ctx));
  ctx.after(15000, () => maybeStandoff(ctx, true)); // ne čekamo zauvek
}

function maybeStandoff(ctx, force = false) {
  const g = ctx.state.game;
  if (g.step !== 'pair') return;
  const waited = (performance.now() - g.pairAt) / ctx.speed >= 2000;
  if (!force && !(waited && g.ready[g.duel.a] && g.ready[g.duel.b])) return;
  ctx.clearTimers();
  g.step = 'standoff';
  setSignal(ctx, 'wait');

  let t = 0;
  // Kraće čekanje: najčešće nema lažnjaka ili je jedan, retko dva.
  const roll = Math.random();
  const fakes = Array.from({ length: roll < 0.45 ? 0 : roll < 0.9 ? 1 : 2 }, () => pick(FAKES()));
  for (const fake of fakes) {
    t += rand(900, 1800);
    ctx.after(t, () => { setSignal(ctx, 'fake', fake); ctx.sound('fake'); });
    t += 700;
    ctx.after(t, () => setSignal(ctx, 'wait'));
  }
  t += rand(900, 2400);
  ctx.after(t, () => {
    setSignal(ctx, 'go', GO());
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
  if (type === 'sensor' && g && payload.nonce === g.nonce) {
    g.sensors = { ...g.sensors, [from]: true };
    return;
  }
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
      g.draws[from] = { early: payload.saw === 'fake' ? (payload.word || L('lažnjak', 'a fake')) : 'prerano' };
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
  ctx.after(4500, () => (g.n < g.total ? nextDuel(ctx) : ctx.finish()));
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
        <p class="muted">${L(`${g.total} dvoboja · pobeda +${WIN} · tačna opklada +${BET}<br>Igra se pomeranjem telefona — na iPhone-u dozvoli senzore.`, `${g.total} duels · win +${WIN} · right bet +${BET}<br>You play by moving your phone — on iPhone, allow motion sensors.`)}</p>
      </section>`;
  }

  const { a, b } = g.duel;
  const label = `<div class="round-label">${L(`Dvoboj ${g.n}/${g.total}`, `Duel ${g.n}/${g.total}`)}</div>`;
  const betsOn = (id) => Object.values(g.bets).filter((on) => on === id).length;

  const fighter = (id, side) => {
    const p = P(id);
    const d = g.draws[id];
    let status = '';
    if (g.step === 'pair') status = g.ready[id] ? `<span class="ready yes">🔫 ${L('spreman', 'ready')}</span>` : `<span class="ready">⏳ ${L('spusti telefon', 'lower your phone')}</span>`;
    if (g.step === 'standoff') status = d?.ms != null ? `<span class="ready yes">💨 ${L('pucao/la!', 'fired!')}</span>` : '<span class="ready">🤫</span>';
    if (g.step === 'result') {
      const r = g.result;
      status = d?.early ? `<span class="ready no">💀 ${d.early === 'prerano' ? L('prerano', 'too early') : L(`pao/la na „${esc(d.early)}“`, `fell for “${esc(d.early)}”`)}</span>`
        : d?.ms != null ? `<span class="ready yes">${d.ms} ms</span>`
          : r.winner === id ? `<span class="ready yes">😎 ${L('hladne glave', 'cool head')}</span>` : '<span class="ready">—</span>';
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
  if (g.step === 'pair') footer = `<p class="rules">${L('Telefon niz telo, cev ka podu 👇 · ostali: kladite se na telefonu!', 'Phone at your side, barrel to the floor 👇 · everyone else: bet on your phone!')}</p>`;
  if (g.step === 'standoff') footer = `<p class="muted">${L('Tišina… ne mrdaj… 🤫', 'Quiet… don’t move… 🤫')}</p>`;
  if (g.step === 'result') {
    const r = g.result;
    const w = P(r.winner);
    const line = !r.winner ? L('Niko nije pucao 🤷', 'Nobody fired 🤷')
      : r.reason === 'early' ? L(`${w.avatar} ${esc(w.name)} pobeđuje — protivnik se trgnuo! 💀`, `${w.avatar} ${esc(w.name)} wins — the opponent flinched! 💀`)
        : L(`${w.avatar} ${esc(w.name)} je brži/a! 🤠`, `${w.avatar} ${esc(w.name)} is quicker on the draw! 🤠`);
    const bet = r.bettors.length
      ? `${L('Tačne opklade', 'Winning bets')} (+${BET}): ${r.bettors.map((id) => `${P(id)?.avatar ?? ''} ${esc(P(id)?.name ?? '')}`).join(', ')}`
      : (Object.keys(g.bets).length ? L('Niko nije pogodio opkladu 😅', 'Nobody called it 😅') : '');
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
    if (first && activePc) { reportSensor(activePc); activePc.render(); }
    if (activePc) onSensorPose(activePc);
  });
}

// Javi glavnom ekranu da ovaj telefon ima senzore (samo takvi ulaze u dvoboj).
function reportSensor(pc) {
  const g = pc.state?.game;
  if (!sensor.ok || !g || g.id !== 'duel' || pc.local.sensorSent === g.nonce) return;
  pc.local.sensorSent = g.nonce;
  pc.send('sensor', { nonce: g.nonce, n: g.n });
}

function askPermission(pc) {
  window.DeviceOrientationEvent.requestPermission()
    .then((answer) => { sensor.granted = answer === 'granted'; pc.render(); })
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

const noSensorText = () => (sensor.needsPermission && !sensor.granted
  ? `<button class="btn primary big" data-duel="perm">🔓 ${L('Uključi senzore', 'Turn on motion sensors')}</button><p class="muted small">${L('Bez senzora (npr. računar) samo se kladiš 🍿', 'Without sensors (e.g. a computer) you can only bet 🍿')}</p>`
  : `<p class="muted">${L('Ovaj uređaj nema senzore pokreta — u dvoboju se samo kladiš 🍿', 'This device has no motion sensors — you can only bet in this duel 🍿')}</p>`);

export function renderPlayer(pc) {
  listen();
  activePc = pc;
  const g = pc.state.game;
  const { local, id } = pc;
  const P = (pid) => pc.state.players.find((p) => p.id === pid);
  reportSensor(pc);

  if (g.step === 'intro') {
    return `
      <section class="tap-zone intro duel-intro">
        <div class="huge">${meta.emoji}</div>
        <h2>${meta.name}</h2>
        <p>${meta.rules}</p>
        ${sensor.ok ? `<p class="muted">${L('Senzori rade ✅ — telefon niz telo, na PUC! ga podigni.', 'Sensors working ✅ — phone at your side, raise it on BANG!')}</p>` : noSensorText()}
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
    let big = '🍿'; let line = L('Dvoboj je gotov', 'The duel is over');
    let pts = 0;
    if (me) {
      if (r.winner === id) { big = '🏆'; line = r.reason === 'early' ? L('Pobeda — protivnik se trgnuo!', 'You win — your opponent flinched!') : L(`Brži/a si! ${g.draws[id]?.ms ?? ''} ms`, `Fastest draw! ${g.draws[id]?.ms ?? ''} ms`); pts = WIN; }
      else if (g.draws[id]?.early) { big = '💀'; line = L('Trgao/la si se prerano!', 'You flinched too early!'); }
      else if (r.winner) { big = '⚰️'; line = L(`${esc(foe?.name ?? '')} je bio/la brži/a`, `${esc(foe?.name ?? '')} was quicker`); }
      else { big = '🤷'; line = L('Niko nije pucao', 'Nobody fired'); }
    } else if (id in g.bets) {
      const ok = g.bets[id] === r.winner;
      big = ok ? '💰' : '💸';
      line = ok ? L('Pogodio/la si opkladu!', 'Your bet came in!') : L('Promašena opklada', 'Bet lost');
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
          <h2>${on ? L(`Tvoja opklada: ${esc(on.name)}`, `Your bet: ${esc(on.name)}`) : L('Gledaj dvoboj!', 'Watch the duel!')}</h2>
          <p class="muted">${pc.state.online ? L('Gledaj tablu gore ⬆️', 'Watch the board above ⬆️') : L('Gledaj u TV 📺', 'Watch the TV 📺')}</p>
        </section>`;
    }
    return `
      <section class="tap-zone intro bet-zone">
        <p class="muted">${L(`Dvoboj ${g.n}/${g.total}`, `Duel ${g.n}/${g.total}`)}</p>
        <h2>${L('Ko će pobediti?', 'Who’ll win?')}</h2>
        <div class="throw-grid">
          ${[a, b].map((pid) => `
            <button class="throw-target" data-duel="bet" data-v="${pid}">
              <span class="avatar">${P(pid)?.avatar ?? '❔'}</span><span class="name">${esc(P(pid)?.name ?? '?')}</span>
            </button>`).join('')}
        </div>
        <p class="muted small">${L(`Tačna opklada +${BET}`, `Right bet +${BET}`)}</p>
      </section>`;
  }

  // --- revolveraš ---
  if (sensor.beta != null && local.holstered == null) onSensorPose(pc);

  if (local.drew) {
    return `
      <section class="tap-zone done ${local.drew.early ? 'out' : 'ok'}">
        <div class="huge">${local.drew.early ? '💀' : '💨'}</div>
        <h2>${local.drew.early ? L('Prerano!', 'Too early!') : `${local.drew.ms} ms`}</h2>
        <p>${local.drew.early ? L('Trgao/la si se pre PUC!', 'You flinched before BANG!') : pc.state.online ? L('Pucao/la si! Gledaj tablu gore…', 'You fired! Watch the board above…') : L('Pucao/la si! Gledaj TV…', 'You fired! Watch the TV…')}</p>
      </section>`;
  }

  if (g.step === 'standoff') {
    const s = g.signal ?? { kind: 'wait' };
    if (s.kind === 'go' && local.goSeq !== s.seq) {
      local.goSeq = s.seq;
      local.goAt = performance.now();
      navigator.vibrate?.(120);
    }
    return `
      <section class="tap-zone duel-phone standoff signal-${s.kind} color-${s.kind === 'go' ? 'red' : 'none'}" data-duel-signal="${s.kind}">
        <div class="tap-word">${s.kind === 'go' ? goWord() : '🤫'}</div>
        <p class="muted">${L('Podigni telefon na PUC!', 'Raise your phone on BANG!')}</p>
      </section>`;
  }

  // pair: priprema
  const ready = local.holstered === true;
  return `
    <section class="tap-zone duel-phone ${ready ? 'ready' : ''}">
      <div class="round-label">${L(`Dvoboj ${g.n}/${g.total}`, `Duel ${g.n}/${g.total}`)}</div>
      <p class="muted">${L('Protiv', 'Versus')}: ${foe?.avatar ?? ''} <b>${esc(foe?.name ?? '?')}</b></p>
      <div class="huge">${ready ? '🔫' : '👇'}</div>
      <h2>${ready ? L('Telefon je u futroli. Ne mrdaj…', 'Phone holstered. Don’t move…') : L('Spusti telefon niz telo, ekranom ka nozi, vrh ka podu 👇', 'Hold your phone down at your side, screen to your leg, top to the floor 👇')}</h2>
      ${ready ? `<p class="muted">${pc.state.online ? L('Slušaj telefon', 'Listen to your phone') : L('Slušaj TV', 'Listen to the TV')} 👂</p>` : sensor.ok ? '' : noSensorText()}
    </section>`;
}

// Pušten prst (pointerup) — dugmad; iOS dozvolu za senzore daje samo na „pravi“ dodir.
export function playerRelease(pc, event) {
  const g = pc.state.game;
  const btn = event?.target?.closest?.('[data-duel]');
  if (!btn) return undefined;
  const what = btn.dataset.duel;
  if (what === 'perm') return askPermission(pc);
  if (what === 'bet' && g?.duel) {
    pc.send('bet', { nonce: g.nonce, n: g.n, on: btn.dataset.v });
    g.bets = { ...g.bets, [pc.id]: btn.dataset.v }; // odmah pokaži, glavni ekran potvrđuje
    return pc.render();
  }
  return undefined;
}
