// ⚡ Refleks
// Telefon je mračan. U nekom trenutku pozeleni i piše „SAD!“ — ko prvi tapne, nosi poene.
// Usput iskaču lažni signali; ko tapne na njih (ili pre vremena), gubi poen i ispada iz runde.
// Vreme reakcije meri SAM telefon (od trenutka kad je prikazao signal), pa kašnjenje mreže
// ne utiče na rezultat.
import { esc } from '../ui.js';
import { L } from '../i18n.js';

export const meta = {
  id: 'reflex',
  get name() { return L('Refleks', 'Reflex'); },
  emoji: '⚡',
  blitz: true,
  get rules() {
    return L(
      'Kad telefon pozeleni i piše <b>SAD!</b> — tapni što brže. Tapneš pre toga ili na lažni signal? <b>−1 poen</b>.',
      'When your phone turns green and says <b>NOW!</b> — tap as fast as you can. Tap too early or on a fake signal? <b>−1 point</b>.',
    );
  },
};

const ROUNDS = 5;
const POINTS = [3, 2, 1];
// Reči se biraju na jeziku sobe u trenutku igre (glavni ekran ih šalje telefonima).
const GO = () => ({ word: L('SAD!', 'NOW!'), color: 'green' });
const FAKES = () => [
  { word: L('PUŽ!', 'WOW!'), color: 'orange' },
  { word: L('SAT!', 'NEW!'), color: 'blue' },
  { word: L('SAN!', 'MOW!'), color: 'purple' },
  { word: L('SAĐ!', 'NOR!'), color: 'pink' },
  { word: L('SAD?', 'NOW?'), color: 'yellow' },
];
const TRAP = () => ({ word: L('STOJ!', 'STOP!'), color: 'green' }); // zeleno, ali nije signal 😈

const rand = (min, max) => min + Math.random() * (max - min);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// Što kasnija runda, to više zamki.
function planFakes(round) {
  const count = [0, 0, 1, 1 + Math.round(Math.random()), 2, 2][round] ?? 2;
  const fakes = Array.from({ length: count }, () => pick(FAKES()));
  if (round === ROUNDS) fakes.splice(Math.floor(Math.random() * (fakes.length + 1)), 0, TRAP());
  return fakes;
}

// ---------------------------------------------------------------------------
// Glavni ekran
// ---------------------------------------------------------------------------

export function start(ctx) {
  ctx.state.game = {
    id: 'reflex',
    nonce: Math.random().toString(36).slice(2, 7),
    round: 0,
    rounds: ROUNDS,
    step: 'intro',
    signal: null,
    seq: 0,
    ids: [],
    taps: {},
    out: {},
    result: [],
  };
  ctx.broadcast();
  ctx.after(5000, () => nextRound(ctx));
}

function setSignal(ctx, kind, look = {}) {
  const g = ctx.state.game;
  g.seq += 1;
  g.signal = { kind, seq: g.seq, ...look };
  g.step = kind;
  ctx.broadcast();
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  g.taps = {};
  g.out = {};
  g.result = [];
  g.ids = ctx.activePlayers().map((p) => p.id);
  setSignal(ctx, 'wait');

  // Vremenska linija runde: (pauza → lažni signal → mrak) × N → SAD!
  let t = 0;
  for (const fake of planFakes(g.round)) {
    t += rand(1100, 2400);
    ctx.after(t, () => { setSignal(ctx, 'fake', fake); ctx.sound('fake'); });
    t += 750;
    ctx.after(t, () => setSignal(ctx, 'wait'));
  }
  t += rand(1200, 3200);
  ctx.after(t, () => {
    setSignal(ctx, 'go', GO());
    ctx.sound('go');
    ctx.after(3000, () => endRound(ctx, g.round));
  });
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'tap' || !g || payload.nonce !== g.nonce || payload.round !== g.round) return;
  if (!['wait', 'fake', 'go'].includes(g.step)) return;
  if (!g.ids.includes(from) || from in g.taps || from in g.out) return;

  if (payload.saw === 'go' && g.step === 'go') {
    g.taps[from] = Math.max(0, Math.round(Number(payload.ms) || 0));
  } else {
    g.out[from] = payload.saw === 'fake' ? (payload.word || L('lažnjak', 'a fake')) : 'prerano';
    // Bez zvuka — zvuk bi odao da je neko pao.
  }

  const done = g.ids.every((id) => id in g.taps || id in g.out);
  if (done && g.step === 'go') endRound(ctx, g.round);
  else if (done) {
    // Svi su ispali pre signala — nema potrebe da čekamo.
    ctx.clearTimers();
    endRound(ctx, g.round);
  } else ctx.broadcast();
}

function endRound(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step === 'result') return;
  ctx.clearTimers();

  const fastest = Object.entries(g.taps).sort((a, b) => a[1] - b[1]);
  const result = fastest.map(([id, ms], i) => ({ id, ms, pts: POINTS[i] ?? 0 }));
  for (const [id, word] of Object.entries(g.out)) result.push({ id, out: word, pts: -1 });
  for (const id of g.ids) if (!(id in g.taps) && !(id in g.out)) result.push({ id, miss: true, pts: 0 });

  for (const r of result) {
    const p = ctx.player(r.id);
    if (p) p.score += r.pts;
  }
  g.result = result;
  g.step = 'result';
  g.signal = null;
  ctx.broadcast();
  ctx.after(4500, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

export function renderHost(ctx) {
  const { state } = ctx;
  const g = state.game;

  if (g.step === 'intro') {
    return `
      <section class="game-intro">
        <div class="huge">${meta.emoji}</div>
        <h1>${meta.name}</h1>
        <p class="rules">${meta.rules}</p>
        <p class="muted">${L(`Gledaj u svoj telefon · ${g.rounds} rundi · zamke su sve gore 😈`, `Watch your phone · ${g.rounds} rounds · the traps get nastier 😈`)}</p>
      </section>`;
  }

  const roundLabel = `<div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>`;

  if (g.step === 'result') {
    const rows = g.result.map((r, i) => {
      const p = ctx.player(r.id);
      const what = r.out
        ? `<span class="bad">🙈 ${r.out === 'prerano' ? L('prerano', 'too early') : L(`pao na „${esc(r.out)}“`, `fell for “${esc(r.out)}”`)}</span>`
        : r.miss ? `<span class="muted">💤 ${L('nije tapnuo', 'no tap')}</span>` : `<span class="ms">${r.ms} ms</span>`;
      const pts = r.pts > 0 ? `+${r.pts}` : String(r.pts);
      return `
        <li class="result-row ${r.out ? 'is-out' : ''}" style="--i:${i}">
          <span class="place">${r.ms != null ? i + 1 : '–'}</span>
          <span class="avatar">${p?.avatar ?? '❔'}</span>
          <span class="name">${esc(p?.name ?? '?')}</span>
          ${what}
          <span class="pts ${r.pts > 0 ? 'plus' : r.pts < 0 ? 'minus' : ''}">${pts}</span>
        </li>`;
    }).join('');
    return `
      <section class="game-result">
        ${roundLabel}
        <ol class="results">${rows}</ol>
        ${renderScoreboard(state)}
      </section>`;
  }

  const sig = g.signal ?? { kind: 'wait' };
  const word = sig.kind === 'wait' ? '…' : sig.word;
  const chips = g.ids.map((id) => {
    const p = ctx.player(id);
    // Dok runda traje ne vidi se ko je tapnuo ni ko je pao — da se niko ne ravna po drugima.
    return `<li class="player-chip"><span class="avatar">${p?.avatar}</span><span class="name">${esc(p?.name)}</span><span>⏳</span></li>`;
  }).join('');

  return `
    <section class="game-live">
      ${roundLabel}
      <div class="signal signal-${sig.kind} color-${sig.color ?? 'none'}">${esc(word)}</div>
      <ul class="player-row">${chips}</ul>
    </section>`;
}

function renderScoreboard(state) {
  const ranked = [...state.players].sort((a, b) => b.score - a.score);
  return `
    <div class="scoreboard">
      ${ranked.map((p) => `<span class="score-chip">${p.avatar} ${esc(p.name)} <b>${p.score}</b></span>`).join('')}
    </div>`;
}

// ---------------------------------------------------------------------------
// Telefon
// ---------------------------------------------------------------------------

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  const key = `${g.nonce}:${g.round}`;
  if (local.key !== key) { local.key = key; local.mine = null; }

  if (g.step === 'intro') {
    return `
      <section class="tap-zone intro">
        <div class="huge">${meta.emoji}</div>
        <h2>${meta.name}</h2>
        <p>${meta.rules}</p>
        <p class="muted">${L('Ceo ekran je dugme. Spremi palac!', 'The whole screen is a button. Thumbs ready!')}</p>
      </section>`;
  }

  if (g.step === 'result') {
    const r = g.result.find((x) => x.id === id);
    const place = g.result.filter((x) => x.ms != null).findIndex((x) => x.id === id) + 1;
    let big = '💤'; let line = L('Nisi tapnuo', 'You didn’t tap');
    if (r?.out) { big = '🙈'; line = r.out === 'prerano' ? L('Prerano!', 'Too early!') : L(`Pao si na „${esc(r.out)}“`, `You fell for “${esc(r.out)}”`); }
    else if (r?.ms != null) { big = ['🥇', '🥈', '🥉'][place - 1] ?? '👍'; line = `${r.ms} ms`; }
    const pts = r ? (r.pts > 0 ? `+${r.pts}` : String(r.pts)) : '0';
    return `
      <section class="tap-zone result">
        <div class="huge">${big}</div>
        <h2>${line}</h2>
        <p class="pts-big">${pts} ${Math.abs(r?.pts ?? 0) === 1 ? L('poen', 'point') : L('poena', 'points')}</p>
      </section>`;
  }

  // Ako sam već tapnuo ili ispao u ovoj rundi — pokaži to, signal me više ne zanima.
  const confirmedOut = g.out?.[id];
  const confirmedMs = g.taps?.[id];
  const mine = local.mine;
  if (confirmedOut || mine?.out) {
    return `
      <section class="tap-zone done out">
        <div class="huge">🙈</div>
        <h2>${(confirmedOut ?? mine.out) === 'prerano' ? L('Prerano!', 'Too early!') : L('Pao si na zamku!', 'You fell for a trap!')}</h2>
        <p>${L('−1 poen. Čekaj sledeću rundu.', '−1 point. Wait for the next round.')}</p>
      </section>`;
  }
  if (confirmedMs != null || mine?.ms != null) {
    return `
      <section class="tap-zone done ok">
        <div class="huge">✅</div>
        <h2>${confirmedMs ?? mine.ms} ms</h2>
        <p>${L('Čekamo ostale…', 'Waiting for the others…')}</p>
      </section>`;
  }

  const sig = g.signal ?? { kind: 'wait' };
  if (sig.kind === 'go' && local.goSeq !== sig.seq) {
    // Merimo od trenutka kad se zeleni ekran zaista iscrta.
    local.goSeq = sig.seq;
    local.goAt = performance.now();
    requestAnimationFrame(() => { local.goAt = performance.now(); });
    navigator.vibrate?.(40);
  }
  return `
    <section class="tap-zone signal-${sig.kind} color-${sig.color ?? 'none'}">
      <div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>
      <div class="tap-word">${sig.kind === 'wait' ? L('Čekaj…', 'Wait…') : esc(sig.word)}</div>
    </section>`;
}

export function playerTap(pc) {
  const g = pc.state.game;
  if (!g || !['wait', 'fake', 'go'].includes(g.step)) return;
  const { local, id } = pc;
  if (local.mine || id in (g.taps ?? {}) || id in (g.out ?? {})) return;
  if (!g.ids.includes(id)) return; // ušao usred runde — igra od sledeće

  const saw = g.signal?.kind ?? 'wait';
  const payload = { nonce: g.nonce, round: g.round, saw };
  if (saw === 'go') {
    payload.ms = Math.round(performance.now() - local.goAt);
    local.mine = { ms: payload.ms };
    navigator.vibrate?.(20);
  } else {
    if (saw === 'fake') payload.word = g.signal.word;
    local.mine = { out: saw === 'fake' ? g.signal.word : 'prerano' };
    navigator.vibrate?.([80, 40, 80]);
  }
  pc.send('tap', payload);
  pc.render();
}
