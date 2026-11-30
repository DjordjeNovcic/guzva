// ⚡ Refleks
// Telefon je mračan. U nekom trenutku pozeleni i piše „SAD!“ — ko prvi tapne, nosi poene.
// Usput iskaču lažni signali; ko tapne na njih (ili pre vremena), gubi poen i ispada iz runde.
// Vreme reakcije meri SAM telefon (od trenutka kad je prikazao signal), pa kašnjenje mreže
// ne utiče na rezultat. Na TV-u znak kasni ~0,7 s (tv-late), a zvuk i vibracija na telefonu
// su ISTI za svaku promenu znaka — po zvuku se ne može znati da li je lažnjak.
// Ko je tapnuo i ko je pao je tajna do kraja runde (polja sa „_“ ostaju na glavnom ekranu).
import { esc } from '../ui.js';
import { L } from '../i18n.js';
import { phoneCue, reactBar, resultsAttrs, revealSound } from './common.js';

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
    last: null, // poslednji pravi/lažni znak (TV ga gasi sa zakašnjenjem)
    seq: 0,
    ids: [],
    _taps: {},
    _out: {},
    result: [],
  };
  ctx.broadcast();
  ctx.after(5000, () => nextRound(ctx));
}

// Korak igre je „live“ cele runde (da se scena na TV-u ne pravi iznova pri svakom znaku);
// koji je znak trenutno — piše u g.signal.
function setSignal(ctx, kind, look = {}) {
  const g = ctx.state.game;
  g.seq += 1;
  g.signal = { kind, seq: g.seq, ...look };
  if (kind !== 'wait') g.last = g.signal;
  g.step = 'live';
  // Isti neutralni „blip“ za svaki znak (i lažni i pravi): zvuk ne sme da oda lažnjak.
  // TV ga pušta sa zakašnjenjem; telefon ga pušta sam kad iscrta znak (phoneCue).
  if (kind !== 'wait') ctx.sound('blip', { tvLate: true, freq: CUE_FREQ });
  ctx.broadcast();
}
const CUE_FREQ = 880;
const SHOW_GO_MS = 1100; // stvarno vreme koliko SAD! najmanje stoji (TV ga pokaže tek posle 0,7 s)

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  g._taps = {};
  g._out = {};
  g.result = [];
  g.last = null;
  g.ids = ctx.activePlayers().map((p) => p.id);
  setSignal(ctx, 'wait');

  // Vremenska linija runde: (pauza → lažni signal → mrak) × N → SAD!
  let t = 0;
  for (const fake of planFakes(g.round)) {
    t += rand(1100, 2400);
    ctx.after(t, () => setSignal(ctx, 'fake', fake));
    t += 750;
    ctx.after(t, () => setSignal(ctx, 'wait'));
  }
  t += rand(1200, 3200);
  ctx.after(t, () => {
    g._goAt = performance.now();
    setSignal(ctx, 'go', GO());
    ctx.after(3000, () => endRound(ctx, g.round));
  });
}

// Šta je ovaj igrač već uradio u rundi (samo njemu — npr. posle osvežene stranice).
const mineOf = (g, id) => (id in g._taps ? { ms: g._taps[id] } : id in g._out ? { out: g._out[id] } : null);

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (!['tap', 'ask'].includes(type) || !g || payload?.nonce !== g.nonce || payload.round !== g.round) return;
  if (g.step !== 'live' || !g.ids.includes(from)) return;
  const known = mineOf(g, from);
  if (type === 'ask' || known) {
    if (known) ctx.sendTo(from, 'mine', { nonce: g.nonce, round: g.round, ...known });
    return;
  }

  const kind = g.signal?.kind;
  if (payload.saw === 'go' && kind === 'go') {
    g._taps[from] = Math.max(0, Math.round(Number(payload.ms) || 0));
  } else {
    // Telefon je video lažnjak — ili je tapnuo baš kad se znak menjao: važi ono što je video.
    const word = payload.saw === 'fake' ? String(payload.word || '').slice(0, 12) : '';
    g._out[from] = word || 'prerano';
    // Bez zvuka i bez oznake na tabli — to bi odalo da je neko pao.
  }

  const done = g.ids.every((id) => id in g._taps || id in g._out);
  if (done) {
    // Svi su tapnuli (ili ispali pre signala) — nema potrebe da čekamo.
    // Ali SAD! ostaje bar sekund, da se vidi i na TV-u (gde kasni 0,7 s).
    ctx.clearTimers();
    const shown = kind === 'go' ? performance.now() - g._goAt : Infinity;
    if (shown >= SHOW_GO_MS) endRound(ctx, g.round);
    else ctx.after((SHOW_GO_MS - shown) / ctx.speed, () => endRound(ctx, g.round));
  }
}

function endRound(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step === 'result') return;
  ctx.clearTimers();

  const fastest = Object.entries(g._taps).sort((a, b) => a[1] - b[1]);
  const result = fastest.map(([id, ms], i) => ({ id, ms, pts: POINTS[i] ?? 0 }));
  for (const id of g.ids) if (!(id in g._taps) && !(id in g._out)) result.push({ id, miss: true, pts: 0 });
  for (const [id, word] of Object.entries(g._out)) result.push({ id, out: word, pts: -1 });

  for (const r of result) {
    const p = ctx.player(r.id);
    if (p) p.score += r.pts;
  }
  g.result = result;
  g.step = 'result';
  g.signal = null;
  g.last = null;
  ctx.broadcast();
  revealSound(ctx, result.length);
  ctx.after(4500 + result.length * 250, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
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
        ? `<span class="bad">🙈 ${r.out === 'prerano' ? L('prerano', 'too early') : L(`pao/la na „${esc(r.out)}“`, `fell for “${esc(r.out)}”`)}</span>`
        : r.miss ? `<span class="muted">💤 ${L('nije tapnuo/la', 'no tap')}</span>` : `<span class="ms">${r.ms} ms</span>`;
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
      <section class="game-result reflex-result">
        ${roundLabel}
        <ol ${resultsAttrs(g.result.length)}>${rows}</ol>
        ${shameLine(ctx, g)}
        ${renderScoreboard(state)}
      </section>`;
  }

  const sig = g.signal ?? { kind: 'wait' };
  const chips = g.ids.map((id) => {
    const p = ctx.player(id);
    // Dok runda traje ne vidi se ko je tapnuo ni ko je pao — da se niko ne ravna po drugima.
    return `<li class="player-chip"><span class="avatar">${p?.avatar}</span><span class="name">${esc(p?.name)}</span><span>⏳</span></li>`;
  }).join('');

  return `
    <section class="game-live">
      ${roundLabel}
      ${signalStack(sig, g.last, (s) => `<div class="signal signal-${s.kind} color-${s.color ?? 'none'}">${esc(s.word)}</div>`, '<div class="signal signal-wait color-none">…</div>')}
      <ul class="player-row">${chips}</ul>
    </section>`;
}

// Znak na TV-u: ispod je „mrak“, a preko njega poslednji pravi/lažni znak.
// Na pravom TV-u znak se pojavi ~0,7 s kasnije (tv-late) i isto toliko kasnije nestane (tv-gone),
// da telefon uvek bude prvi. Na tabli online sobe (board-body) nema kašnjenja.
export function signalStack(sig, last, draw, base) {
  const shown = sig.kind !== 'wait' ? sig : last;
  const top = shown ? `<div class="sig-layer ${sig.kind === 'wait' ? 'tv-gone' : ''}" data-seq="${shown.seq}"><div class="tv-late">${draw(shown)}</div></div>` : '';
  return `<div class="sig-stack">${base}${top}</div>`;
}

// „🙈 Mika je pao/la na PUŽ!“ — ko je pao na koju zamku (smešniji deo rezultata).
function shameLine(ctx, g) {
  const fell = g.result.filter((r) => r.out);
  if (!fell.length) return '';
  const lines = fell.map((r) => {
    const p = ctx.player(r.id);
    const who = `${p?.avatar ?? ''} <b>${esc(p?.name ?? '?')}</b>`;
    return r.out === 'prerano'
      ? L(`🙈 ${who} je tapnuo/la u mraku!`, `🙈 ${who} tapped in the dark!`)
      : L(`🙈 ${who} je pao/la na <span class="fake-word">${esc(r.out)}</span>`, `🙈 ${who} fell for <span class="fake-word">${esc(r.out)}</span>`);
  });
  // Sa mnogo igrača: najviše tri reda (lažnjaci pre „preranih“), ostali samo brojem.
  const fakesFirst = lines.map((l, i) => ({ l, early: fell[i].out === 'prerano' })).sort((x, y) => x.early - y.early).map((x) => x.l);
  const more = fakesFirst.length - 3;
  return `<div class="shame" style="--n:${g.result.length}">${fakesFirst.slice(0, 3).map((l) => `<p>${l}</p>`).join('')}${more > 0 ? `<p class="muted">${L(`…i još ${more} 🙈`, `…and ${more} more 🙈`)}</p>` : ''}</div>`;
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
  if (local.key !== key) { local.key = key; local.mine = null; local.asked = false; }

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
    let big = '💤'; let line = L('Nisi tapnuo/la', 'You didn’t tap');
    if (r?.out) { big = '🙈'; line = r.out === 'prerano' ? L('Prerano!', 'Too early!') : L(`Pao/la si na „${esc(r.out)}“`, `You fell for “${esc(r.out)}”`); }
    else if (r?.ms != null) { big = ['🥇', '🥈', '🥉'][place - 1] ?? '👍'; line = `${r.ms} ms`; }
    const pts = r ? (r.pts > 0 ? `+${r.pts}` : String(r.pts)) : '0';
    return `
      <section class="tap-zone result">
        <div class="huge">${big}</div>
        <h2>${line}</h2>
        <p class="pts-big">${pts} ${Math.abs(r?.pts ?? 0) === 1 ? L('poen', 'point') : L('poena', 'points')}</p>
      </section>`;
  }

  if (!g.ids.includes(id)) {
    return `<section class="tap-zone intro"><div class="huge">🍿</div><h2>${L('Igraš od sledeće runde', 'You play from next round')}</h2>${reactBar(L('Navijaj:', 'Cheer:'))}</section>`;
  }

  // Ko je tapnuo je tajna (ne stiže u stanju) — telefon to pamti sam; posle osvežavanja pita glavni ekran.
  if (!local.mine && !local.asked) {
    local.asked = true;
    pc.send('ask', { nonce: g.nonce, round: g.round });
  }
  const mine = local.mine;
  if (mine?.out) {
    return `
      <section class="tap-zone done out">
        <div class="huge">🙈</div>
        <h2>${mine.out === 'prerano' ? L('Prerano!', 'Too early!') : L(`Pao/la si na „${esc(mine.out)}“!`, `You fell for “${esc(mine.out)}”!`)}</h2>
        <p>${L('−1 poen. Pssst — ne odaj ostalima 🤫', '−1 point. Shhh — don’t tell the others 🤫')}</p>
      </section>`;
  }
  if (mine?.ms != null) {
    return `
      <section class="tap-zone done ok">
        <div class="huge">✅</div>
        <h2>${mine.ms} ms</h2>
        <p>${L('Čekamo ostale…', 'Waiting for the others…')}</p>
      </section>`;
  }

  const sig = g.signal ?? { kind: 'wait' };
  if (sig.kind !== 'wait' && local.cueSeq !== sig.seq) {
    local.cueSeq = sig.seq;
    // Isti zvuk i ista vibracija za SVAKI znak — i za lažni i za pravi.
    phoneCue(pc, `${key}:${sig.seq}`, 'blip', { freq: CUE_FREQ });
    navigator.vibrate?.(40);
    if (sig.kind === 'go') {
      // Merimo od trenutka kad se zeleni ekran zaista iscrta.
      local.goSeq = sig.seq;
      local.goAt = performance.now();
      requestAnimationFrame(() => { local.goAt = performance.now(); });
    }
  }
  return `
    <section class="tap-zone signal-${sig.kind} color-${sig.color ?? 'none'}">
      <div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>
      <div class="tap-word">${sig.kind === 'wait' ? L('Čekaj…', 'Wait…') : esc(sig.word)}</div>
    </section>`;
}

export function onPrivate(pc, type, payload) {
  const g = pc.state?.game;
  if (type !== 'mine' || !g || g.id !== 'reflex' || payload?.nonce !== g.nonce || payload.round !== g.round) return;
  if (!pc.local.mine) {
    pc.local.mine = payload.ms != null ? { ms: payload.ms } : { out: payload.out };
    pc.render();
  }
}

export function playerTap(pc) {
  const g = pc.state.game;
  if (!g || g.step !== 'live') return;
  const { local, id } = pc;
  if (local.mine) return;
  if (!g.ids.includes(id)) return; // ušao usred runde — igra od sledeće

  const saw = g.signal?.kind ?? 'wait';
  const payload = { nonce: g.nonce, round: g.round, saw };
  if (saw === 'go' && local.goSeq === g.signal.seq) {
    payload.ms = Math.round(performance.now() - local.goAt);
    local.mine = { ms: payload.ms };
    navigator.vibrate?.(20);
  } else {
    if (saw === 'go') payload.saw = 'wait'; // znak još nije iscrtan
    if (saw === 'fake') payload.word = g.signal.word;
    local.mine = { out: saw === 'fake' ? g.signal.word : 'prerano' };
    navigator.vibrate?.([80, 40, 80]);
  }
  pc.send('tap', payload);
  pc.render();
}
