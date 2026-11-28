// 💣 Bomba
// Jedan igrač drži bombu. Da bi je se rešio, mora da reši mali zadatak na telefonu
// (preseci pravu žicu, izračunaj, istapkaj), pa da izabere kome je baca.
// Fitilj je nasumičan i niko ne zna koliko traje — samo tiktakanje ubrzava.
// Kod koga eksplodira: −2. Svi ostali: +1.
import { esc, shuffle } from '../ui.js';

export const meta = {
  id: 'bomb',
  name: 'Bomba',
  emoji: '💣',
  rules: 'Kod koga je bomba, reši zadatak na telefonu i <b>baci je nekom drugom</b>. Fitilj je tajan. Kod koga pukne: <b>−2</b>, svi ostali <b>+1</b>.',
};

const ROUNDS = 3;
const FUSE = [18000, 35000]; // ms, nasumično u ovom opsegu
const WIRES = [
  { color: 'red', word: 'CRVENU' },
  { color: 'blue', word: 'PLAVU' },
  { color: 'green', word: 'ZELENU' },
  { color: 'yellow', word: 'ŽUTU' },
];

const rand = (min, max) => min + Math.random() * (max - min);
const randInt = (min, max) => Math.floor(rand(min, max + 1));
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// Tajne glavnog ekrana (fitilj) — ne šaljemo ih telefonima.
let fuse = { start: 0, length: 0, nextTick: 0 };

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
  };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  g.ids = ctx.activePlayers().map((p) => p.id);
  if (!g.ids.includes(g.holder)) g.holder = pick(g.ids);
  g.from = null;
  g.passSeq += 1;
  g.heat = 0;
  g.passes = {};
  g.boom = null;
  g.step = 'live';
  g.token = `${g.nonce}:${g.round}`;
  const now = performance.now();
  fuse = { start: now, length: rand(...FUSE) * ctx.speed, nextTick: now };
  ctx.broadcast();
  loop(ctx, g.token);
}

function loop(ctx, token) {
  const g = ctx.state.game;
  if (!g || g.step !== 'live' || g.token !== token) return;
  const now = performance.now();

  // Ako je onaj sa bombom otišao, bomba skače na nekog drugog.
  if (!ctx.player(g.holder)?.connected) {
    const others = ctx.activePlayers().map((p) => p.id);
    if (others.length) {
      g.holder = pick(others);
      g.from = null;
      g.passSeq += 1;
      ctx.broadcast();
    }
  }

  const progress = (now - fuse.start) / fuse.length;
  if (progress >= 1) return explode(ctx);

  const heat = Math.min(3, Math.floor(progress * 4));
  if (heat !== g.heat) {
    g.heat = heat;
    ctx.broadcast();
  }
  if (now >= fuse.nextTick) {
    ctx.sound('tick');
    fuse.nextTick = now + (950 - 780 * progress) * ctx.speed;
  }
  ctx.after(80, () => loop(ctx, token));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'pass' || !g || g.step !== 'live') return;
  if (payload.nonce !== g.nonce || payload.round !== g.round || payload.seq !== g.passSeq) return;
  if (from !== g.holder) return;
  const target = ctx.player(payload.to);
  if (!target?.connected || target.id === from) return;
  if (target.id === g.from && ctx.activePlayers().length > 2) return; // nema vraćanja odmah nazad

  g.passes[from] = (g.passes[from] ?? 0) + 1;
  g.from = from;
  g.holder = target.id;
  g.passSeq += 1;
  ctx.sound('pass');
  ctx.broadcast();
}

function explode(ctx) {
  const g = ctx.state.game;
  ctx.clearTimers();
  g.step = 'boom';
  g.boom = g.holder;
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
        <p class="muted">${g.rounds} runde · prvu bombu dobija ${first?.avatar ?? ''} <b>${esc(first?.name ?? '?')}</b> 😬</p>
      </section>`;
  }

  const roundLabel = `<div class="round-label">Runda ${g.round}/${g.rounds}</div>`;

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
        <h1>BUM! ${victim?.avatar ?? ''} ${esc(victim?.name ?? '?')}</h1>
        <p class="rules">${esc(victim?.name ?? '?')} <span class="pts minus">−2</span> · svi ostali <span class="pts plus">+1</span></p>
        ${top ? `<p class="muted">Najbrže ruke: ${top.avatar} ${esc(top.name)} (${topCount}× bacio/la)</p>` : ''}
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
      <h1 class="bomb-holder">Kod: ${holder?.avatar ?? ''} ${esc(holder?.name ?? '?')}</h1>
      <p class="muted">${giver ? `← dobio/la od ${giver.avatar} ${esc(giver.name)}` : 'Bacaj, bacaj!'}</p>
      <ul class="player-row">${chips}</ul>
    </section>`;
}

// ---------------------------------------------------------------------------
// Telefon
// ---------------------------------------------------------------------------

function makeTask() {
  const type = pick(['wire', 'wire', 'math', 'taps']);
  if (type === 'wire') {
    const target = pick(WIRES);
    const ink = pick(WIRES.filter((w) => w !== target)); // reč je jedna boja, a napisana drugom 😈
    return { type, target: target.color, word: target.word, ink: ink.color, order: shuffle(WIRES).map((w) => w.color) };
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
        <p class="${mine ? 'error' : 'muted'}">${mine ? 'Prva bomba je TVOJA. Spremi se! 😬' : 'Drži telefon u ruci!'}</p>
      </section>`;
  }

  if (g.step === 'boom') {
    const me = g.boom === id;
    return `
      <section class="tap-zone result ${me ? 'boom-me' : ''}">
        <div class="huge">${me ? '💥' : '😅'}</div>
        <h2>${me ? 'BUM! Kod tebe je puklo.' : 'Preživeo/la si!'}</h2>
        <p class="pts-big">${me ? '−2' : '+1'}</p>
      </section>`;
  }

  // --- traje runda ---
  if (g.holder !== id) {
    const holder = find(g.holder);
    return `
      <section class="tap-zone bomb-watch">
        <div class="round-label">Runda ${g.round}/${g.rounds}</div>
        <p class="muted">Bomba je kod</p>
        <div class="huge">${holder?.avatar ?? '❔'}</div>
        <h2>${esc(holder?.name ?? '?')}</h2>
        <p class="muted">${g.from === id ? 'Rešio/la si je se! 😎' : 'Samo da ne dođe kod tebe…'}</p>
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
  if (local.thrown) {
    body = '<div class="huge">✈️</div><h2>Leti…</h2>';
  } else if (local.solved) {
    const blocked = g.ids.length > 2 ? g.from : null;
    const targets = players.filter((p) => p.connected && p.id !== id && p.id !== blocked);
    body = `
      <h2>Kome je baciš?</h2>
      <div class="throw-grid">
        ${targets.map((p) => `
          <button class="throw-target" data-bomb="throw" data-v="${p.id}">
            <span class="avatar">${p.avatar}</span><span class="name">${esc(p.name)}</span>
          </button>`).join('')}
      </div>
      ${blocked ? `<p class="muted small">${esc(find(blocked)?.name ?? '')} ti je baš dao/la bombu — ne može nazad.</p>` : ''}`;
  } else if (local.lockUntil > performance.now()) {
    body = '<div class="huge">🔒</div><h2>Pogrešno!</h2><p>Sekund kazne…</p>';
  } else {
    body = renderTask(local.task);
  }

  return `
    <section class="tap-zone bomb-holder-phone heat-${g.heat}">
      <div class="bomb-banner">💣 BOMBA JE KOD TEBE!</div>
      <div class="bomb-task">${body}</div>
    </section>`;
}

function renderTask(task) {
  if (task.type === 'wire') {
    return `
      <h2>Preseci <span class="ink ink-${task.ink}">${task.word}</span> žicu</h2>
      <div class="wires">
        ${task.order.map((c) => `<button class="wire wire-${c}" data-bomb="wire" data-v="${c}" aria-label="žica"></button>`).join('')}
      </div>`;
  }
  if (task.type === 'math') {
    return `
      <h2 class="math">${task.text} = ?</h2>
      <div class="options">
        ${task.options.map((o) => `<button class="option" data-bomb="opt" data-v="${o}">${o}</button>`).join('')}
      </div>`;
  }
  return `
    <h2>Tapni bombu ${task.need}×</h2>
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
