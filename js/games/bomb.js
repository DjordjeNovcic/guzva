// 💣 Bomba
// Jedan igrač drži bombu. Da bi je se rešio, mora da reši mali zadatak na telefonu
// (preseci žicu, izračunaj, istapkaj, napumpaj, nađi uljeza, ukucaj šifru, strelica, ohladi),
// pa da izabere kome je baca. Ako prenapumpaš — bomba pukne odmah, kod tebe!
// Fitilj je nasumičan i niko ne zna koliko traje. „Vrućina“ (tresenje, brže tiktakanje)
// raste u nasumičnim trenucima svake runde, pa se ni po njoj ne može izračunati kraj.
// Kod koga eksplodira: −2. Svi ostali: +1.
import { esc, shuffle } from '../ui.js';
import { L } from '../i18n.js';
import { reactBar, since } from './common.js';

export const meta = {
  id: 'bomb',
  get name() { return L('Bomba', 'Bomb'); },
  emoji: '💣',
  get rules() {
    return L(
      'Kod koga je bomba, reši zadatak na telefonu i <b>baci je nekom drugom</b>. Fitilj je tajan. Kod koga pukne: <b>−2</b>, svi ostali <b>+1</b>. Pazi — ko <b>prenapumpa</b> bombu, puca odmah! 🎈',
      'Got the bomb? Solve the task on your phone and <b>throw it to someone else</b>. The fuse is secret. Whoever’s holding it when it blows: <b>−2</b>, everyone else <b>+1</b>. Careful — <b>overpump</b> the bomb and it goes off instantly! 🎈',
    );
  },
};

const ROUNDS = 3;
const FUSE = [15000, 32000]; // ms, nasumično u ovom opsegu
const FUSE_SHORT = [6000, 12000]; // ponekad je fitilj baš kratak — nikad ne znaš 😈
const SHORT_CHANCE = 0.3;
const pickFuse = () => rand(...(Math.random() < SHORT_CHANCE ? FUSE_SHORT : FUSE));
const WIRES = [
  { color: 'red', word: () => L('CRVENU', 'RED') },
  { color: 'blue', word: () => L('PLAVU', 'BLUE') },
  { color: 'green', word: () => L('ZELENU', 'GREEN') },
  { color: 'yellow', word: () => L('ŽUTU', 'YELLOW') },
];

// Parovi koji liče — „nađi drugačiji“.
const ODD = [['😀', '😃'], ['🐶', '🐕'], ['🍏', '🍐'], ['🌕', '🌝'], ['🔴', '🟠'], ['⏰', '⏲️'], ['😺', '😸'], ['🌲', '🌳']];
const ARROWS = { up: '⬆️', down: '⬇️', left: '⬅️', right: '➡️' };
const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };
const PUMP_MAX = 12;
const COOL_MS = 1500;

const rand = (min, max) => min + Math.random() * (max - min);
const randInt = (min, max) => Math.floor(rand(min, max + 1));
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// Kome sme da se baci: povezani igrači iz runde, osim sebe — i osim onoga ko ti ju je
// upravo dao, ALI samo ako postoji još neko (isto pravilo na telefonu i na glavnom ekranu).
export function throwTargets(g, players, holder) {
  const ok = players.filter((p) => p.connected && p.id !== holder && g.ids.includes(p.id));
  const blocked = ok.length > 1 && ok.some((p) => p.id === g.from) ? g.from : null;
  return { targets: ok.filter((p) => p.id !== blocked), blocked };
}

// Pragovi „vrućine“ (deo fitilja) — nasumični svake runde, da se kraj ne može izračunati.
function heatSteps() {
  const a = rand(0.15, 0.4);
  const b = a + rand(0.15, 0.3);
  const c = Math.min(0.92, b + rand(0.1, 0.25));
  return [a, b, c];
}
const TICK_MS = [900, 650, 420, 240]; // razmak tiktakanja po vrućini (uz malo nasumičnosti)

// ---------------------------------------------------------------------------
// Glavni ekran
// ---------------------------------------------------------------------------

export function start(ctx) {
  const ids = ctx.activePlayers().map((p) => p.id);
  ctx.state.game = {
    id: 'bomb',
    nonce: Math.random().toString(36).slice(2, 7),
    round: 0,
    rounds: ROUNDS,
    step: 'intro',
    ids,
    holder: pick(ids),
    from: null,
    passSeq: 0,
    heat: 0,
    passes: {},
    boom: null,
    _fuse: null, // tajna: početak, dužina, pragovi vrućine
  };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  g.ids = ctx.activePlayers().map((p) => p.id);
  // Prva runda: onaj najavljen na uvodu. Posle: nasumično, ali ne poslednja žrtva.
  if (g.round > 1 || !g.ids.includes(g.holder)) {
    const fresh = g.ids.filter((id) => id !== g.boom);
    g.holder = pick(fresh.length ? fresh : g.ids);
  }
  g.from = null;
  g.passSeq += 1;
  g.heat = 0;
  g.passes = {};
  g.boom = null;
  g.step = 'live';
  g.token = `${g.nonce}:${g.round}`;
  const now = performance.now();
  g._fuse = { start: now, length: pickFuse() * ctx.speed, nextTick: now, steps: heatSteps() };
  ctx.broadcast();
  loop(ctx, g.token);
}

function loop(ctx, token) {
  const g = ctx.state.game;
  if (!g || g.step !== 'live' || g.token !== token) return;
  const now = performance.now();

  // Ako je onaj sa bombom otišao, bomba skače na nekog drugog.
  if (!ctx.player(g.holder)?.connected) {
    const others = ctx.activePlayers().map((p) => p.id).filter((id) => g.ids.includes(id));
    if (others.length) {
      g.holder = pick(others);
      g.from = null;
      g.passSeq += 1;
      ctx.broadcast();
    }
  }

  const fuse = g._fuse;
  const progress = (now - fuse.start) / fuse.length;
  if (progress >= 1) return explode(ctx);

  const heat = fuse.steps.filter((at) => progress >= at).length;
  if (heat !== g.heat) {
    g.heat = heat;
    ctx.broadcast();
  }
  if (now >= fuse.nextTick) {
    ctx.sound('tick');
    fuse.nextTick = now + TICK_MS[heat] * rand(0.8, 1.2) * ctx.speed;
  }
  ctx.after(80, () => loop(ctx, token));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (!['pass', 'overload'].includes(type) || !g || g.step !== 'live') return;
  if (payload.nonce !== g.nonce || payload.round !== g.round || payload.seq !== g.passSeq) return;
  if (from !== g.holder) return;
  if (type === 'overload') return explode(ctx, 'overload'); // prenapumpao/la — puca odmah
  // Isto pravilo kao na telefonu: nema vraćanja odmah nazad, osim ako nema nikog drugog.
  if (!throwTargets(g, ctx.state.players, from).targets.some((p) => p.id === payload.to)) return;
  const target = ctx.player(payload.to);

  g.passes[from] = (g.passes[from] ?? 0) + 1;
  g.from = from;
  g.holder = target.id;
  g.passSeq += 1;
  ctx.sound('pass');
  ctx.broadcast();
}

function explode(ctx, why = 'fuse') {
  const g = ctx.state.game;
  ctx.clearTimers();
  g.step = 'boom';
  g.boom = g.holder;
  g.why = why;
  for (const p of ctx.state.players) {
    if (!g.ids.includes(p.id)) continue;
    p.score += p.id === g.boom ? -2 : 1;
  }
  ctx.sound('boom');
  ctx.broadcast();
  ctx.after(5500, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

export function renderHost(ctx) {
  const { state } = ctx;
  const g = state.game;

  if (g.step === 'intro') {
    const first = ctx.player(g.holder);
    return `
      <section class="game-intro">
        <div class="huge">${meta.emoji}</div>
        <h1>${meta.name}</h1>
        <p class="rules">${meta.rules}</p>
        <p class="muted">${L(`${g.rounds} runde · prvu bombu dobija`, `${g.rounds} rounds · first bomb goes to`)} ${first?.avatar ?? ''} <b>${esc(first?.name ?? '?')}</b> 😬</p>
      </section>`;
  }

  const roundLabel = `<div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>`;

  if (g.step === 'boom') {
    const victim = ctx.player(g.boom);
    const [topId, topCount] = Object.entries(g.passes).sort((a, b) => b[1] - a[1])[0] ?? [];
    const top = ctx.player(topId);
    const ranked = [...state.players].sort((a, b) => b.score - a.score);
    return `
      <section class="bomb-boom">
        <div class="flash"></div>
        ${roundLabel}
        <div class="boom-emoji">💥</div>
        <h1>${L('BUM!', 'BOOM!')} ${victim?.avatar ?? ''} ${esc(victim?.name ?? '?')}</h1>
        ${g.why === 'overload' ? `<p class="rules">${L('🎈 Prenapumpao/la je bombu! 😂', '🎈 Overpumped the bomb! 😂')}</p>` : ''}
        <p class="rules">${esc(victim?.name ?? '?')} <span class="pts minus">−2</span> · ${L('svi ostali', 'everyone else')} <span class="pts plus">+1</span></p>
        ${top ? `<p class="muted">${L('Najbrže ruke', 'Fastest hands')}: ${top.avatar} ${esc(top.name)} (${L(`${topCount}× bacio/la`, `${topCount}× thrown`)})</p>` : ''}
        <div class="scoreboard">
          ${ranked.map((p) => `<span class="score-chip">${p.avatar} ${esc(p.name)} <b>${p.score}</b></span>`).join('')}
        </div>
      </section>`;
  }

  const holder = ctx.player(g.holder);
  const giver = ctx.player(g.from);
  const chips = g.ids.map((id) => {
    const p = ctx.player(id);
    const has = id === g.holder;
    return `
      <li class="player-chip ${has ? 'has-bomb' : ''} ${p?.connected ? '' : 'away'}">
        <span class="avatar">${p?.avatar ?? '❔'}</span>
        <span class="name">${esc(p?.name ?? '?')}</span>
        ${has ? '<span class="bomb-mini">💣</span>' : ''}
      </li>`;
  }).join('');

  return `
    <section class="bomb-live heat-${g.heat}">
      ${roundLabel}
      <div class="bomb-big" aria-hidden="true">💣</div>
      <h1 class="bomb-holder" data-key="${g.passSeq ?? 0}">${L('Kod', 'Holding')}: ${holder?.avatar ?? ''} ${esc(holder?.name ?? '?')}</h1>
      <p class="muted">${giver ? `← ${L('dobio/la od', 'got it from')} ${giver.avatar} ${esc(giver.name)}` : L('Bacaj, bacaj!', 'Throw it, throw it!')}</p>
      <ul class="player-row">${chips}</ul>
    </section>`;
}

// ---------------------------------------------------------------------------
// Telefon
// ---------------------------------------------------------------------------

function makeTask() {
  const type = pick(['wire', 'wire', 'math', 'taps', 'pump', 'pump', 'odd', 'code', 'arrow', 'cool']);
  if (type === 'pump') {
    // Pumpaj do zelenog polja. Svaki tap doda 1 ili 2 — ne znaš koliko. Preko vrha: BUM.
    const lo = randInt(6, 8);
    return { type, lo, hi: lo + 2, level: 0 };
  }
  if (type === 'odd') {
    const [same, other] = shuffle(pick(ODD));
    return { type, same, other, at: randInt(0, 11) };
  }
  if (type === 'code') {
    return { type, digits: Array.from({ length: 3 }, () => randInt(1, 9)), typed: 0 };
  }
  if (type === 'arrow') {
    const dir = pick(Object.keys(ARROWS));
    const flip = Math.random() < 0.6;
    return { type, dir, flip, ans: flip ? OPPOSITE[dir] : dir };
  }
  if (type === 'cool') return { type, holdStart: 0 };
  if (type === 'wire') {
    const target = pick(WIRES);
    const ink = pick(WIRES.filter((w) => w !== target)); // reč je jedna boja, a napisana drugom 😈
    return { type, target: target.color, word: target.word(), ink: ink.color, order: shuffle(WIRES).map((w) => w.color) };
  }
  if (type === 'math') {
    const a = randInt(3, 12);
    const b = randInt(2, 9);
    const plus = Math.random() < 0.6;
    const ans = plus ? a + b : a - b;
    const options = new Set([ans]);
    while (options.size < 3) options.add(ans + pick([-3, -2, -1, 1, 2, 3]));
    return { type, text: `${a} ${plus ? '+' : '−'} ${b}`, ans, options: shuffle([...options]) };
  }
  return { type: 'taps', need: randInt(6, 10), count: 0 };
}

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  const players = pc.state.players;
  const find = (pid) => players.find((p) => p.id === pid);

  if (g.step === 'intro') {
    const mine = g.holder === id;
    return `
      <section class="tap-zone intro">
        <div class="huge">${meta.emoji}</div>
        <h2>${meta.name}</h2>
        <p>${meta.rules}</p>
        <p class="${mine ? 'error' : 'muted'}">${mine ? L('Prva bomba je TVOJA. Spremi se! 😬', 'The first bomb is YOURS. Get ready! 😬') : L('Drži telefon u ruci!', 'Keep your phone in hand!')}</p>
      </section>`;
  }

  if (g.step === 'boom') {
    const me = g.boom === id;
    return `
      <section class="tap-zone result ${me ? 'boom-me' : ''}">
        <div class="huge">${me ? '💥' : '😅'}</div>
        <h2>${me ? (g.why === 'overload' ? L('BUM! Prenapumpao/la si! 🎈', 'BOOM! You overpumped it! 🎈') : L('BUM! Kod tebe je puklo.', 'BOOM! It blew up on you.')) : L('Preživeo/la si!', 'You survived!')}</h2>
        <p class="pts-big">${me ? '−2' : '+1'}</p>
      </section>`;
  }

  // --- traje runda ---
  if (g.holder !== id) {
    const holder = find(g.holder);
    return `
      <section class="tap-zone bomb-watch">
        <div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>
        <p class="muted">${L('Bomba je kod', 'The bomb is with')}</p>
        <div class="huge">${holder?.avatar ?? '❔'}</div>
        <h2>${esc(holder?.name ?? '?')}</h2>
        <p class="muted">${g.from === id ? L('Rešio/la si je se! 😎', 'Got rid of it! 😎') : L('Samo da ne dođe kod tebe…', 'Just pray it doesn’t come to you…')}</p>
        ${reactBar(L('Zezaj onoga sa bombom:', 'Tease the bomb holder:'))}
      </section>`;
  }

  // Bomba je kod mene. Novi zadatak za svako novo primanje bombe.
  const key = `${g.nonce}:${g.round}:${g.passSeq}`;
  if (local.key !== key) {
    local.key = key;
    local.task = makeTask();
    local.solved = false;
    local.thrown = false;
    local.lockUntil = 0;
    navigator.vibrate?.([120, 60, 120]);
  }
  if (local.heat !== g.heat) {
    local.heat = g.heat;
    if (g.heat > 0) navigator.vibrate?.(Array.from({ length: g.heat * 2 }, () => 90));
  }

  let body;
  let view = 'task'; // za animaciju: koji deo zadatka se vidi
  if (local.thrown) {
    view = 'thrown';
    body = local.task?.level > PUMP_MAX ? `<div class="huge">💥</div><h2>${L('Prenapumpano!', 'Overpumped!')}</h2>` : `<div class="huge fly">✈️</div><h2>${L('Leti…', 'Flying…')}</h2>`;
  } else if (local.solved) {
    view = 'solved';
    const { targets, blocked } = throwTargets(g, players, id);
    body = `
      <h2>${L('Kome je baciš?', 'Who gets it?')}</h2>
      <div class="throw-grid">
        ${targets.map((p) => `
          <button class="throw-target" data-bomb="throw" data-v="${p.id}">
            <span class="avatar">${p.avatar}</span><span class="name">${esc(p.name)}</span>
          </button>`).join('')}
      </div>
      ${blocked ? `<p class="muted small">${L(`${esc(find(blocked)?.name ?? '')} ti je baš dao/la bombu — ne može nazad.`, `${esc(find(blocked)?.name ?? '')} just gave you the bomb — no throwing it back.`)}</p>` : ''}`;
  } else if (local.lockUntil > performance.now()) {
    view = 'lock';
    body = `<div class="huge lock">🔒</div><h2>${L('Pogrešno!', 'Wrong!')}</h2><p>${L('Sekund kazne…', 'Penalty second…')}</p>`;
  } else {
    body = renderTask(local.task);
  }

  return `
    <section class="tap-zone bomb-holder-phone heat-${g.heat}">
      <div class="bomb-banner">💣 ${L('BOMBA JE KOD TEBE!', 'YOU’VE GOT THE BOMB!')}</div>
      <div class="bomb-task view-${view}" style="--since:${since(local, 'bomb-task', `${key}:${view}:${view === 'task' ? local.task?.type : ''}`)}">${body}</div>
    </section>`;
}

function renderTask(task) {
  if (task.type === 'wire') {
    return `
      <h2>${L('Preseci', 'Cut the')} <span class="ink ink-${task.ink}">${task.word}</span> ${L('žicu', 'wire')}</h2>
      <div class="wires">
        ${task.order.map((c) => `<button class="wire wire-${c}" data-bomb="wire" data-v="${c}" aria-label="${L('žica', 'wire')}"></button>`).join('')}
      </div>`;
  }
  if (task.type === 'math') {
    return `
      <h2 class="math">${task.text} = ?</h2>
      <div class="options">
        ${task.options.map((o) => `<button class="option" data-bomb="opt" data-v="${o}">${o}</button>`).join('')}
      </div>`;
  }
  if (task.type === 'pump') {
    const pct = (v) => `${(v / PUMP_MAX) * 100}%`;
    return `
      <h2>${L('Napumpaj do <span class="pump-green">zelenog</span>', 'Pump to the <span class="pump-green">green</span>')}</h2>
      <p class="muted small">${L('Svaki tap: +1 ili +2 · preko vrha = 💥 kod tebe!', 'Each tap: +1 or +2 · over the top = 💥 on you!')}</p>
      <div class="pump-row">
        <div class="pump-gauge" data-level="${task.level}" data-lo="${task.lo}" data-hi="${task.hi}">
          <div class="pump-zone" style="bottom:${pct(task.lo - 0.5)};height:${pct(task.hi - task.lo + 1)}"></div>
          <div class="pump-fill ${task.level > task.hi ? 'over' : ''}" style="height:${pct(task.level)}"></div>
        </div>
        <div class="pump-buttons">
          <button class="pump-btn" data-bomb="pump">🎈<span>${L('Pumpaj', 'Pump')}</span></button>
          <button class="btn primary" data-bomb="pump-done">${L('Gotovo', 'Done')} ✅</button>
        </div>
      </div>`;
  }
  if (task.type === 'odd') {
    return `
      <h2>${L('Tapni drugačiji!', 'Tap the odd one!')}</h2>
      <div class="odd-grid">
        ${Array.from({ length: 12 }, (_, i) => `<button class="odd-cell" data-bomb="odd" data-v="${i}">${i === task.at ? task.other : task.same}</button>`).join('')}
      </div>`;
  }
  if (task.type === 'code') {
    return `
      <h2>${L('Šifra', 'Code')}: <span class="code-digits">${task.digits.map((d, i) => `<b class="${i < task.typed ? 'done' : ''}">${d}</b>`).join('')}</span></h2>
      <div class="keypad">
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => `<button class="key" data-bomb="key" data-v="${d}">${d}</button>`).join('')}
      </div>`;
  }
  if (task.type === 'arrow') {
    return `
      <h2>${task.flip ? L('<span class="ink ink-red">SUPROTNO</span> od', '<span class="ink ink-red">OPPOSITE</span> of') : L('<span class="ink ink-green">ISTO</span> kao', '<span class="ink ink-green">SAME</span> as')} <span class="arrow-big">${ARROWS[task.dir]}</span></h2>
      <div class="arrow-pad">
        ${['up', 'left', 'right', 'down'].map((d) => `<button class="arrow-btn arrow-${d}" data-bomb="arrow" data-v="${d}">${ARROWS[d]}</button>`).join('')}
      </div>`;
  }
  if (task.type === 'cool') {
    const holding = task.holdStart > 0;
    return `
      <h2>${L('Ohladi bombu!', 'Cool the bomb!')}</h2>
      <p class="muted small">${L('Drži 🧊 prstom dok se ne ohladi — ako pustiš ranije, kreće ispočetka.', 'Hold 🧊 until it cools down — let go early and it starts over.')}</p>
      <button class="cool-btn ${holding ? 'holding' : ''}" data-bomb="cool" style="--cool:${COOL_MS}ms">🧊<span class="cool-bar"><i></i></span></button>`;
  }
  return `
    <h2>${L(`Tapni bombu ${task.need}×`, `Tap the bomb ${task.need}×`)}</h2>
    <button class="tap-bomb" data-bomb="tap">💣<span>${task.count}/${task.need}</span></button>`;
}

export function playerTap(pc, event) {
  const el = event?.target?.closest?.('[data-bomb]');
  const g = pc.state.game;
  if (!el || !g || g.step !== 'live' || g.holder !== pc.id) return;
  const { local } = pc;
  if (local.thrown || local.lockUntil > performance.now()) return;
  const task = local.task;
  const value = el.dataset.v;

  const solved = () => { local.solved = true; navigator.vibrate?.(30); pc.render(); };
  const wrong = () => {
    local.lockUntil = performance.now() + 1200;
    local.task = makeTask();
    navigator.vibrate?.(300);
    pc.render();
    setTimeout(pc.render, 1250);
  };

  switch (el.dataset.bomb) {
    case 'wire':
      return value === task.target ? solved() : wrong();
    case 'opt':
      return Number(value) === task.ans ? solved() : wrong();
    case 'pump': {
      task.level += randInt(1, 2);
      navigator.vibrate?.(15 + task.level * 4);
      if (task.level > PUMP_MAX) {
        // Prenapumpano — bomba puca odmah, kod tebe.
        local.thrown = true;
        navigator.vibrate?.(500);
        pc.send('overload', { nonce: g.nonce, round: g.round, seq: g.passSeq });
      }
      return pc.render();
    }
    case 'pump-done':
      return task.level >= task.lo && task.level <= task.hi ? solved() : wrong();
    case 'odd':
      return Number(value) === task.at ? solved() : wrong();
    case 'key':
      if (Number(value) !== task.digits[task.typed]) return wrong();
      task.typed += 1;
      navigator.vibrate?.(10);
      return task.typed >= task.digits.length ? solved() : pc.render();
    case 'arrow':
      return value === task.ans ? solved() : wrong();
    case 'cool': {
      const started = performance.now();
      task.holdStart = started;
      el.classList.add('holding'); // bez ponovnog crtanja — da prst ostane „na“ istom dugmetu
      setTimeout(() => {
        // Još drži isti pritisak? Ohlađeno.
        if (local.task === task && task.holdStart === started) { task.holdStart = 0; solved(); }
      }, COOL_MS);
      return undefined;
    }
    case 'tap':
      task.count += 1;
      navigator.vibrate?.(10);
      return task.count >= task.need ? solved() : pc.render();
    case 'throw':
      local.thrown = true;
      pc.send('pass', { nonce: g.nonce, round: g.round, seq: g.passSeq, to: value });
      pc.render();
      // Ako glavni ekran odbije bacanje (npr. meta je upravo otišla), vrati izbor.
      setTimeout(() => {
        if (pc.state.game?.holder === pc.id && local.key === `${g.nonce}:${g.round}:${g.passSeq}`) {
          local.thrown = false;
          pc.render();
        }
      }, 1500);
      return undefined;
    default:
      return undefined;
  }
}

// Pušten prst — „Ohladi bombu“: ako je pušteno pre vremena, kreće ispočetka.
export function playerRelease(pc) {
  const task = pc.local.task;
  if (task?.type !== 'cool' || !task.holdStart) return;
  task.holdStart = 0;
  document.querySelector('.cool-btn')?.classList.remove('holding');
}
