// ⏱️ Unutrašnji sat
// Svi istovremeno pokreću štopericu i pokušavaju da je zaustave TAČNO na zadatom vremenu.
// Sat se vidi samo prvih par sekundi (svake runde sve kraće), posle toga — broji u sebi.
// U poslednjoj rundi sat na glavnom ekranu se vidi sve vreme... ali kasni 😈
// Poeni: tačno = 10, svaka desetinka greške −1. Najbliži u rundi dobija još +3.
import { esc } from '../ui.js';

export const meta = {
  id: 'clock',
  name: 'Unutrašnji sat',
  emoji: '⏱️',
  blitz: true,
  rules: 'Zaustavi štopericu <b>tačno</b> na zadatom vremenu. Sat se vidi samo na početku — posle broji u sebi. Svaka desetinka greške <b>−1</b> od 10.',
};

const ROUNDS = [
  { target: 5000, visible: 2000 },
  { target: 10000, visible: 3000 },
  { target: 7500, visible: 1000 },
  { target: 12000, visible: 0 },
  { target: 10000, visible: 0, fakeTv: 0.85 }, // sat na TV-u ide sporije
];
const BEST_BONUS = 3;
const GRACE = 4000; // koliko posle cilja čekamo one koji nisu stali

export const fmt = (ms) => `${(ms / 1000).toFixed(2).replace('.', ',')} s`;
const pointsFor = (diff) => Math.max(0, 10 - Math.floor(diff / 100));

let hostClock = { startedAt: 0, loop: false };

// ---------------------------------------------------------------------------
// Glavni ekran
// ---------------------------------------------------------------------------

export function start(ctx) {
  ctx.state.game = {
    id: 'clock',
    nonce: Math.random().toString(36).slice(2, 7),
    round: 0,
    rounds: ROUNDS.length,
    step: 'intro',
    ids: [],
    stops: {},
    result: null,
  };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  Object.assign(g, ROUNDS[g.round - 1]);
  g.fakeTv = ROUNDS[g.round - 1].fakeTv ?? null;
  g.ids = ctx.activePlayers().map((p) => p.id);
  g.stops = {};
  g.result = null;
  g.step = 'ready';
  ctx.broadcast();
  ctx.after(3500, () => run(ctx, g.round));
}

function run(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round) return;
  g.step = 'run';
  hostClock.startedAt = performance.now();
  ctx.sound('go');
  ctx.broadcast();
  startHostLoop(ctx);
  // Pravilo igre je stvarno vreme, pa ga ne skraćujemo ni u ubrzanom režimu.
  ctx.after((g.target + GRACE) / ctx.speed, () => finishRound(ctx, round));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'stop' || !g || g.step !== 'run') return;
  if (payload.nonce !== g.nonce || payload.round !== g.round) return;
  if (!g.ids.includes(from) || from in g.stops) return;
  g.stops[from] = Math.max(0, Math.round(Number(payload.ms) || 0));
  ctx.sound('pass');
  if (g.ids.every((id) => id in g.stops)) return finishRound(ctx, g.round);
  return ctx.broadcast();
}

function finishRound(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'run') return;
  ctx.clearTimers();

  const rows = g.ids.map((id) => {
    const ms = g.stops[id];
    if (ms == null) return { id, miss: true, pts: 0 };
    const diff = Math.abs(ms - g.target);
    return { id, ms, diff, pts: pointsFor(diff) };
  }).sort((a, b) => (a.miss ? 1 : 0) - (b.miss ? 1 : 0) || (a.diff ?? 0) - (b.diff ?? 0));

  const best = rows.find((r) => !r.miss);
  if (best) { best.best = true; best.pts += BEST_BONUS; }
  for (const r of rows) {
    const p = ctx.player(r.id);
    if (p) p.score += r.pts;
  }
  g.result = rows;
  g.step = 'result';
  ctx.sound('end');
  ctx.broadcast();
  ctx.after(7000, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

function startHostLoop(ctx) {
  if (hostClock.loop) return;
  hostClock.loop = true;
  const frame = () => {
    const g = ctx.state.game;
    const el = document.getElementById('tv-clock');
    if (!g || g.id !== 'clock' || g.step !== 'run' || ctx.state.phase !== 'game') {
      hostClock.loop = false;
      return;
    }
    if (el) paintClock(el, performance.now() - hostClock.startedAt, g);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// Šta sat pokazuje posle `real` ms: pravo vreme dok je vidljiv, pa „??“,
// ili — u rundi sa lažnim satom — sporije vreme sve vreme.
function clockText(real, g) {
  if (g.fakeTv) return fmt(real * g.fakeTv);
  return real < g.visible ? fmt(real) : '??,?? s';
}

function paintClock(el, real, g) {
  el.textContent = clockText(real, g);
  el.classList.toggle('hidden-clock', !g.fakeTv && real >= g.visible);
}

export function renderHost(ctx) {
  const g = ctx.state.game;

  if (g.step === 'intro') {
    return `
      <section class="game-intro">
        <div class="huge">${meta.emoji}</div>
        <h1>${meta.name}</h1>
        <p class="rules">${meta.rules}</p>
        <p class="muted">${g.rounds} rundi · najbliži u rundi +${BEST_BONUS} · ćuti i broji 🤫</p>
      </section>`;
  }

  const roundLabel = `<div class="round-label">Runda ${g.round}/${g.rounds}</div>`;
  const hint = g.fakeTv
    ? 'Sat se vidi sve vreme. Veruj sebi, ne satu 😈'
    : g.visible ? `Sat se vidi prve ${g.visible / 1000} s` : 'Sat se ne vidi uopšte 🙈';

  if (g.step === 'ready') {
    return `
      <section class="clock-live">
        ${roundLabel}
        <p class="clock-goal-label">Zaustavi na</p>
        <div class="clock-goal">${fmt(g.target)}</div>
        <p class="rules">${hint}</p>
        <p class="muted">Spremi palac…</p>
      </section>`;
  }

  if (g.step === 'result') return renderResult(ctx, roundLabel);

  const real = performance.now() - hostClock.startedAt;
  const chips = g.ids.map((id) => {
    const p = ctx.player(id);
    const done = id in g.stops;
    return `<li class="player-chip ${done ? 'cashed' : ''}"><span class="avatar">${p?.avatar ?? '❔'}</span><span class="name">${esc(p?.name ?? '?')}</span><span>${done ? '✋' : '⏳'}</span></li>`;
  }).join('');
  return `
    <section class="clock-live">
      ${roundLabel}
      <p class="clock-goal-label">Cilj: <b>${fmt(g.target)}</b></p>
      <div id="tv-clock" class="tv-clock ${!g.fakeTv && real >= g.visible ? 'hidden-clock' : ''}">${clockText(real, g)}</div>
      <p class="muted">${hint}</p>
      <ul class="player-row">${chips}</ul>
    </section>`;
}

function renderResult(ctx, roundLabel) {
  const g = ctx.state.game;
  const span = 2000; // vremenska linija: cilj ± 2 s
  const pos = (ms) => Math.max(0, Math.min(100, 50 + ((ms - g.target) / span) * 50));

  const marks = g.result.filter((r) => !r.miss).map((r, i) => {
    const p = ctx.player(r.id);
    const off = Math.abs(r.ms - g.target) > span;
    return `
      <div class="mark ${r.best ? 'best' : ''} ${off ? 'off' : ''}" style="left:${pos(r.ms)}%; --row:${i % 3}">
        <span class="avatar">${p?.avatar ?? '❔'}</span>
        <span class="t">${fmt(r.ms)}</span>
      </div>`;
  }).join('');

  const rows = g.result.map((r, i) => {
    const p = ctx.player(r.id);
    const sign = r.ms > g.target ? '+' : '−';
    return `
      <li class="result-row ${r.miss ? 'is-out' : ''}" style="--i:${i}">
        <span class="place">${r.miss ? '–' : i + 1}</span>
        <span class="avatar">${p?.avatar ?? '❔'}</span>
        <span class="name">${esc(p?.name ?? '?')} ${r.best ? `<span class="tag-pill lion">🎯 +${BEST_BONUS}</span>` : ''}</span>
        ${r.miss ? '<span class="bad">💤 nije stao/la</span>' : `<span class="ms">${fmt(r.ms)} <small class="muted">(${sign}${(r.diff / 1000).toFixed(2).replace('.', ',')})</small></span>`}
        <span class="pts ${r.pts > 0 ? 'plus' : ''}">+${r.pts}</span>
      </li>`;
  }).join('');

  return `
    <section class="game-result">
      ${roundLabel}
      <h1 class="pop-title">Cilj: <b>${fmt(g.target)}</b>${g.fakeTv ? ' <small class="muted">(sat na TV-u je išao 15% sporije 😈)</small>' : ''}</h1>
      <div class="timeline">
        <div class="axis"></div>
        <div class="target-line"><span>🎯</span></div>
        <span class="edge left">−2 s</span><span class="edge right">+2 s</span>
        ${marks}
      </div>
      <ol class="results">${rows}</ol>
    </section>`;
}

// ---------------------------------------------------------------------------
// Telefon
// ---------------------------------------------------------------------------

function startPhoneLoop(pc) {
  if (pc.local.loop) return;
  pc.local.loop = true;
  const frame = () => {
    const g = pc.state?.game;
    const el = document.getElementById('p-clock');
    if (!g || g.id !== 'clock' || g.step !== 'run' || !el || pc.local.stopped) {
      pc.local.loop = false;
      return;
    }
    const real = performance.now() - pc.local.startAt;
    const visible = real < g.visible;
    el.textContent = visible ? fmt(real) : '🙈';
    el.classList.toggle('hidden-clock', !visible);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  const key = `${g.nonce}:${g.round}`;
  if (local.key !== key) { local.key = key; local.startAt = null; local.stopped = null; }

  if (g.step === 'intro') {
    return `
      <section class="tap-zone intro">
        <div class="huge">${meta.emoji}</div>
        <h2>${meta.name}</h2>
        <p>${meta.rules}</p>
        <p class="muted">Ceo ekran je STOP dugme.</p>
      </section>`;
  }

  if (g.step === 'ready') {
    return `
      <section class="tap-zone clock-phone ready">
        <div class="round-label">Runda ${g.round}/${g.rounds}</div>
        <p class="muted">Zaustavi na</p>
        <div class="clock-goal">${fmt(g.target)}</div>
        <p>${g.visible ? `Sat vidiš prve ${g.visible / 1000} s` : 'Sat ne vidiš uopšte 🙈'}</p>
        <p class="muted">Kreće za trenutak…</p>
      </section>`;
  }

  if (g.step === 'result') {
    const r = g.result.find((x) => x.id === id);
    if (!r) return '<section class="tap-zone result"><div class="huge">🍿</div><h2>Igraš od sledeće runde</h2></section>';
    const big = r.miss ? '💤' : r.best ? '🎯' : r.diff < 300 ? '👌' : r.diff < 1000 ? '🤏' : '🫠';
    return `
      <section class="tap-zone result">
        <div class="huge">${big}</div>
        <h2>${r.miss ? 'Nisi stao/la' : fmt(r.ms)}</h2>
        ${r.miss ? '' : `<p>Cilj ${fmt(g.target)} · ${r.ms > g.target ? 'kasno' : 'rano'} za ${(r.diff / 1000).toFixed(2).replace('.', ',')} s</p>`}
        <p class="pts-big">+${r.pts}</p>
      </section>`;
  }

  // --- teče vreme ---
  if (!g.ids.includes(id)) {
    return '<section class="tap-zone intro"><div class="huge">🍿</div><h2>Igraš od sledeće runde</h2></section>';
  }
  if (local.stopped != null || id in (g.stops ?? {})) {
    return `
      <section class="tap-zone done ok">
        <div class="huge">✋</div>
        <h2>Stao/la si!</h2>
        <p>Koliko si blizu — videćeš ${pc.state.online ? 'gore na tabli' : 'na TV-u'} 😏</p>
      </section>`;
  }
  if (local.startAt == null) {
    // Merimo od trenutka kad se ekran zaista iscrta.
    local.startAt = performance.now();
    requestAnimationFrame(() => { local.startAt = performance.now(); });
    navigator.vibrate?.(40);
  }
  startPhoneLoop(pc);
  return `
    <section class="tap-zone clock-phone">
      <div class="round-label">Runda ${g.round}/${g.rounds}</div>
      <p class="muted">Cilj ${fmt(g.target)}</p>
      <div id="p-clock" class="p-clock">${g.visible ? fmt(0) : '🙈'}</div>
      <div class="stop-btn">STOP ✋</div>
    </section>`;
}

export function playerTap(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  if (!g || g.step !== 'run' || !g.ids.includes(id)) return;
  if (local.stopped != null || local.startAt == null || id in (g.stops ?? {})) return;
  local.stopped = Math.round(performance.now() - local.startAt);
  navigator.vibrate?.(30);
  pc.send('stop', { nonce: g.nonce, round: g.round, ms: local.stopped });
  pc.render();
}
