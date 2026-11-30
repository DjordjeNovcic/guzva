// ⏱️ Unutrašnji sat
// Svi istovremeno pokreću štopericu i pokušavaju da je zaustave TAČNO na zadatom vremenu.
// Sat se vidi samo prvih par sekundi (svake runde sve kraće), posle toga — broji u sebi.
// U poslednjoj rundi sat na glavnom ekranu se vidi sve vreme... ali ide sporije ili brže 😈
// Poeni: do 0,25 s greške 2, do 0,7 s 1. Najbliži u rundi dobija još +1.
// Ko je već stao je tajna do kraja runde (bez zvuka i bez oznake na TV-u).
// Sat na TV-u (i na tabli online sobe) je čist CSS — broji sam, bez JS petlje.
import { esc } from '../ui.js';
import { L } from '../i18n.js';
import { phoneCue, reactBar, resultsAttrs, revealSound } from './common.js';

export const meta = {
  id: 'clock',
  get name() { return L('Unutrašnji sat', 'Inner Clock'); },
  emoji: '⏱️',
  blitz: true,
  get rules() {
    return L(
      'Zaustavi štopericu <b>tačno</b> na zadatom vremenu. Sat se vidi samo na početku — posle broji u sebi. Greška do 0,25 s: <b>+2</b>, do 0,7 s: <b>+1</b>.',
      'Stop the stopwatch <b>exactly</b> on the target time. The clock only shows at the start — after that, count in your head. Off by up to 0.25 s: <b>+2</b>, up to 0.7 s: <b>+1</b>.',
    );
  },
};

// Klasičan raspored (za probe: ?clockfixed). U igri se ciljevi mešaju svaki put — vidi makeRounds().
const CLASSIC = [
  { target: 5000, visible: 2000 },
  { target: 10000, visible: 3000 },
  { target: 7500, visible: 1000 },
  { target: 12000, visible: 0 },
  { target: 10000, visible: 0, fakeTv: 0.85 }, // sat na TV-u ide sporije
];
const half = (min, max) => (min * 2 + Math.floor(Math.random() * ((max - min) * 2 + 1))) * 500; // ms, na pola sekunde
// Svaka partija ima druge ciljeve: od lakog (sat se vidi) do „na slepo“ i sata koji vara.
function makeRounds() {
  if (new URLSearchParams(location.search).has('clockfixed')) return CLASSIC;
  const cheat = Math.random() < 0.5 ? 0.8 + Math.random() * 0.1 : 1.12 + Math.random() * 0.13; // sat na TV-u sporiji ili brži
  const list = [
    { target: half(3, 6), visible: 2000 },
    { target: half(7, 11), visible: 3000 },
    { target: half(5, 9) + (Math.random() < 0.5 ? 250 : 0), visible: 1000 },
    { target: half(10, 15), visible: 0 },
    { target: half(6, 12), visible: 0, fakeTv: cheat },
  ];
  // Dve srednje runde ponekad zamene mesta, da redosled nije uvek isti.
  if (Math.random() < 0.5) [list[1], list[2]] = [list[2], list[1]];
  return list;
}
let ROUNDS = CLASSIC;
const BEST_BONUS = 1;
const GRACE = 4000; // koliko posle cilja čekamo one koji nisu stali

const dec = (s) => s.replace('.', L(',', '.')); // decimalni zarez / tačka po jeziku
export const fmt = (ms) => `${dec((ms / 1000).toFixed(2))} s`;
// Do 0,2 s greške = 3, do 0,5 s = 2, do 1 s = 1 (ranije je runda nosila i 13 poena).
const pointsFor = (diff) => (diff <= 250 ? 2 : diff <= 700 ? 1 : 0);
// „sat na TV-u je išao 15% sporije / 20% brže“
const cheatText = (rate) => (rate < 1
  ? L(`sat na TV-u je išao ${Math.round((1 - rate) * 100)}% sporije 😈`, `the TV clock ran ${Math.round((1 - rate) * 100)}% slow 😈`)
  : L(`sat na TV-u je išao ${Math.round((rate - 1) * 100)}% brže 😈`, `the TV clock ran ${Math.round((rate - 1) * 100)}% fast 😈`));

// ---------------------------------------------------------------------------
// Glavni ekran
// ---------------------------------------------------------------------------

export function start(ctx) {
  ROUNDS = makeRounds();
  ctx.state.game = {
    id: 'clock',
    nonce: Math.random().toString(36).slice(2, 7),
    round: 0,
    rounds: ROUNDS.length,
    step: 'intro',
    ids: [],
    _stops: {}, // tajna: ko je stao i kad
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
  g._stops = {};
  g.result = null;
  g.step = 'ready';
  ctx.broadcast();
  ctx.after(3500, () => run(ctx, g.round));
}

function run(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round) return;
  g.step = 'run';
  // Znak za start svira SAM telefon kad iscrta sat (phoneCue) — TV ćuti, da ne bi bio prvi.
  // Online: zvuk ide uz stanje, tačno kad i sat na telefonu.
  if (ctx.online) ctx.sound('go');
  ctx.broadcast();
  // Pravilo igre je stvarno vreme, pa ga ne skraćujemo ni u ubrzanom režimu.
  ctx.after((g.target + GRACE) / ctx.speed, () => finishRound(ctx, round));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (!['stop', 'ask'].includes(type) || !g || g.step !== 'run') return;
  if (payload?.nonce !== g.nonce || payload.round !== g.round || !g.ids.includes(from)) return;
  if (from in g._stops) {
    // Telefon posle osvežavanja ne zna da je već stao — kažemo samo njemu.
    ctx.sendTo(from, 'stopped', { nonce: g.nonce, round: g.round, ms: g._stops[from] });
    return;
  }
  if (type === 'ask') return;
  g._stops[from] = Math.max(0, Math.round(Number(payload.ms) || 0));
  // Bez zvuka i bez oznake — niko ne sme da zna da je neko već stao.
  if (g.ids.every((id) => id in g._stops)) finishRound(ctx, g.round);
}

function finishRound(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'run') return;
  ctx.clearTimers();

  const rows = g.ids.map((id) => {
    const ms = g._stops[id];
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
  ctx.broadcast();
  revealSound(ctx, rows.length);
  ctx.after(6000 + rows.length * 380, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

// Sat od čistog CSS-a: sekunde i stotinke su brojači (@property, vidi games-a.css) koji teku od
// trenutka kad se element pojavi. Vidi se `visible` ms, pa „??,?? s“. U rundi sa lažnim satom
// teče brzinom `rate` (sporije ili brže) i vidi se sve vreme.
function cssClock(g) {
  const rate = g.fakeTv ?? 1;
  const secs = Math.ceil((g.target + GRACE) / 1000) + 2;
  const vis = g.fakeTv ? 600000 : g.visible;
  return `
    <div class="tv-clock css-clock" data-key="c${g.round}" style="--sep:'${L(',', '.')}'; --secs:${secs}; --sec-dur:${Math.round((secs * 1000) / rate)}ms; --cs-dur:${Math.round(1000 / rate)}ms; --vis:${vis}ms">
      <span class="clk-run"></span><span class="clk-hid hidden-clock">${L('??,?? s', '??.?? s')}</span>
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
        <p class="muted">${L(`${g.rounds} rundi · najbliži u rundi +${BEST_BONUS} · ćuti i broji 🤫`, `${g.rounds} rounds · closest each round +${BEST_BONUS} · shh, keep counting 🤫`)}</p>
      </section>`;
  }

  const roundLabel = `<div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>`;
  const hint = g.fakeTv
    ? L('Sat se vidi sve vreme. Veruj sebi, ne satu 😈', 'The clock is visible the whole time. Trust yourself, not the clock 😈')
    : g.visible ? L(`Sat se vidi prve ${g.visible / 1000} s`, `The clock shows for the first ${g.visible / 1000} s`) : L('Sat se ne vidi uopšte 🙈', 'No clock at all this time 🙈');

  if (g.step === 'ready') {
    return `
      <section class="clock-live">
        ${roundLabel}
        <p class="clock-goal-label">${L('Zaustavi na', 'Stop at')}</p>
        <div class="clock-goal">${fmt(g.target)}</div>
        <p class="rules">${hint}</p>
        <p class="muted">${L('Spremi palac…', 'Thumbs ready…')}</p>
      </section>`;
  }

  if (g.step === 'result') return renderResult(ctx, roundLabel);

  // Ko je stao — tajna do kraja runde: svi izgledaju isto.
  const chips = g.ids.map((id) => {
    const p = ctx.player(id);
    return `<li class="player-chip"><span class="avatar">${p?.avatar ?? '❔'}</span><span class="name">${esc(p?.name ?? '?')}</span><span>⏳</span></li>`;
  }).join('');
  return `
    <section class="clock-live">
      ${roundLabel}
      <p class="clock-goal-label">${L('Cilj', 'Target')}: <b>${fmt(g.target)}</b></p>
      ${cssClock(g)}
      <p class="muted">${hint}</p>
      <ul class="player-row">${chips}</ul>
    </section>`;
}

function renderResult(ctx, roundLabel) {
  const g = ctx.state.game;
  const span = 2000; // vremenska linija: cilj ± 2 s
  const pos = (ms) => Math.max(0, Math.min(100, 50 + ((ms - g.target) / span) * 50));

  const n = g.result.length;
  const marks = g.result.map((r, i) => ({ r, i })).filter(({ r }) => !r.miss).map(({ r, i }) => {
    const p = ctx.player(r.id);
    const off = Math.abs(r.ms - g.target) > span;
    // Oznaka na liniji pada u istom trenutku kad i njen red u listi (od najdaljeg ka najbližem).
    return `
      <div class="mark ${r.best ? 'best' : ''} ${off ? 'off' : ''}" style="left:${pos(r.ms)}%; --row:${i % 3}; --i:${i}; --n:${n}">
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
        ${r.miss ? `<span class="bad">💤 ${L('nije stao/la', 'didn’t stop')}</span>` : `<span class="ms">${fmt(r.ms)} <small class="muted">(${sign}${dec((r.diff / 1000).toFixed(2))})</small></span>`}
        <span class="pts ${r.pts > 0 ? 'plus' : ''}">+${r.pts}</span>
      </li>`;
  }).join('');

  return `
    <section class="game-result">
      ${roundLabel}
      <h1 class="pop-title">${L('Cilj', 'Target')}: <b>${fmt(g.target)}</b>${g.fakeTv ? ` <small class="muted">(${cheatText(g.fakeTv)})</small>` : ''}</h1>
      <div class="timeline clock-reveal">
        <div class="axis"></div>
        <div class="target-line"><span>🎯</span></div>
        <span class="edge left">−2 s</span><span class="edge right">+2 s</span>
        ${marks}
      </div>
      <ol ${resultsAttrs(n)}>${rows}</ol>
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
  if (local.key !== key) { local.key = key; local.startAt = null; local.stopped = null; local.asked = false; }

  if (g.step === 'intro') {
    return `
      <section class="tap-zone intro">
        <div class="huge">${meta.emoji}</div>
        <h2>${meta.name}</h2>
        <p>${meta.rules}</p>
        <p class="muted">${L('Ceo ekran je STOP dugme.', 'The whole screen is the STOP button.')}</p>
      </section>`;
  }

  if (g.step === 'ready') {
    return `
      <section class="tap-zone clock-phone ready">
        <div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>
        <p class="muted">${L('Zaustavi na', 'Stop at')}</p>
        <div class="clock-goal">${fmt(g.target)}</div>
        <p>${g.visible ? L(`Sat vidiš prve ${g.visible / 1000} s`, `You see the clock for the first ${g.visible / 1000} s`) : L('Sat ne vidiš uopšte 🙈', 'You won’t see the clock at all 🙈')}</p>
        <p class="muted">${L('Kreće za trenutak…', 'Starting in a moment…')}</p>
      </section>`;
  }

  if (g.step === 'result') {
    const r = g.result.find((x) => x.id === id);
    if (!r) return `<section class="tap-zone result"><div class="huge">🍿</div><h2>${L('Igraš od sledeće runde', 'You’re in from next round')}</h2></section>`;
    const big = r.miss ? '💤' : r.best ? '🎯' : r.diff < 300 ? '👌' : r.diff < 1000 ? '🤏' : '🫠';
    return `
      <section class="tap-zone result">
        <div class="huge">${big}</div>
        <h2>${r.miss ? L('Nisi stao/la', 'You didn’t stop') : fmt(r.ms)}</h2>
        ${r.miss ? '' : `<p>${L(`Cilj ${fmt(g.target)} · ${r.ms > g.target ? 'kasno' : 'rano'} za ${dec((r.diff / 1000).toFixed(2))} s`, `Target ${fmt(g.target)} · ${dec((r.diff / 1000).toFixed(2))} s ${r.ms > g.target ? 'late' : 'early'}`)}</p>`}
        <p class="pts-big">+${r.pts}</p>
      </section>`;
  }

  // --- teče vreme ---
  if (!g.ids.includes(id)) {
    return `<section class="tap-zone intro"><div class="huge">🍿</div><h2>${L('Igraš od sledeće runde', 'You’re in from next round')}</h2>${reactBar(L('Navijaj:', 'Cheer:'))}</section>`;
  }
  // Da li sam već stao zna samo ovaj telefon; posle osvežavanja pita glavni ekran.
  if (local.stopped == null && !local.asked) {
    local.asked = true;
    pc.send('ask', { nonce: g.nonce, round: g.round });
  }
  if (local.stopped != null) {
    return `
      <section class="tap-zone done ok">
        <div class="huge">✋</div>
        <h2>${L('Stao/la si!', 'Stopped!')}</h2>
        <p>${pc.state.online ? L('Koliko si blizu — videćeš gore na tabli 😏', 'How close were you? Check the board up top 😏') : L('Koliko si blizu — videćeš na TV-u 😏', 'How close were you? Watch the TV 😏')}</p>
      </section>`;
  }
  if (local.startAt == null) {
    // Merimo od trenutka kad se ekran zaista iscrta.
    local.startAt = performance.now();
    requestAnimationFrame(() => { local.startAt = performance.now(); });
    navigator.vibrate?.(40);
    phoneCue(pc, `clock:${key}`, 'go');
  }
  startPhoneLoop(pc);
  return `
    <section class="tap-zone clock-phone">
      <div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>
      <p class="muted">${L('Cilj', 'Target')} ${fmt(g.target)}</p>
      <div id="p-clock" class="p-clock">${g.visible ? fmt(0) : '🙈'}</div>
      <div class="stop-btn">STOP ✋</div>
    </section>`;
}

export function playerTap(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  if (!g || g.step !== 'run' || !g.ids.includes(id)) return;
  if (local.stopped != null || local.startAt == null) return;
  local.stopped = Math.round(performance.now() - local.startAt);
  navigator.vibrate?.(30);
  pc.send('stop', { nonce: g.nonce, round: g.round, ms: local.stopped });
  pc.render();
}

export function onPrivate(pc, type, payload) {
  const g = pc.state?.game;
  if (type !== 'stopped' || !g || g.id !== 'clock' || payload?.nonce !== g.nonce || payload.round !== g.round) return;
  if (pc.local.stopped == null) {
    pc.local.stopped = payload.ms;
    pc.render();
  }
}
