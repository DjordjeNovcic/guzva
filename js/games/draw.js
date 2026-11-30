// 🎨 Nacrtaj!
// Jedan igrač dobije tajnu reč i crta prstom na telefonu; crtež se uživo vidi na TV-u
// (i na telefonima ostalih). Ostali pogađaju kucanjem. Prvi +3, drugi +2, ostali +1,
// a crtač +1 za svakog ko pogodi (najviše +3). Svako crta jednom; sa više igrača runda je kraća.
// Na pola vremena stiže pomoć (prvo slovo i dužina reči). Pogađanje „skoro tačno“ se na TV-u
// ne ispisuje (odalo bi reč) — piše samo „🔥 blizu!“.
import { esc, shuffle } from '../ui.js';
import { P, editDistance, intro, introPhone, normalize, pickFresh, reactBar, sameAnswer, startTimer, stopTimer, takeDraft, textForm, timerPhone } from './common.js';
import { L, byLang, getLang } from '../i18n.js';

export const meta = {
  id: 'draw',
  get name() { return L('Nacrtaj!', 'Draw It!'); },
  emoji: '🎨',
  min: 3,
  get rules() { return L('Jedan crta tajnu reč prstom, ostali pogađaju kucanjem. Prvi koji pogodi <b>+3</b>, drugi <b>+2</b>, ostali <b>+1</b> — crtač <b>+1</b> za svakog ko pogodi (do +3).', 'One player draws a secret word with their finger, the rest type their guesses. First to guess <b>+3</b>, second <b>+2</b>, others <b>+1</b> — the artist gets <b>+1</b> for everyone who guesses (up to +3).'); },
};

const REVEAL_MS = 6000;
const DRAWER_CAP = 3;
// Vreme za crtež: svako crta jednom, a cela igra da stane u ~5 minuta (najmanje 40 s po crtežu).
const drawMs = (n) => Math.max(40, Math.min(75, Math.floor((300 / n - 6) / 5) * 5)) * 1000;
const COLORS = ['#111111', '#e53935', '#1e63e9', '#1fae4e', '#f97316', '#9333ea', '#ffffff'];
const WORDS_SR = [
  'kuća', 'sunce', 'mačka', 'pas', 'auto', 'drvo', 'cvet', 'riba', 'avion', 'brod', 'lopta', 'sat',
  'naočare', 'kišobran', 'jabuka', 'banana', 'gitara', 'telefon', 'ključ', 'srce', 'zvezda', 'mesec',
  'oblak', 'planina', 'most', 'voz', 'bicikl', 'kruna', 'šešir', 'cipela', 'čaša', 'flaša', 'stolica',
  'krevet', 'lampa', 'knjiga', 'olovka', 'makaze', 'zub', 'oko', 'nos', 'pica', 'sladoled', 'torta',
  'jaje', 'pečurka', 'kornjača', 'žirafa', 'slon', 'zec', 'pčela', 'pauk', 'leptir', 'robot', 'raketa',
  'duh', 'sneško', 'jelka', 'poklon', 'kamera', 'dinosaurus', 'gusar', 'zamak', 'vulkan', 'duga',
];
const WORDS_EN = [
  'house', 'sun', 'cat', 'dog', 'car', 'tree', 'flower', 'fish', 'plane', 'boat', 'ball', 'clock',
  'glasses', 'umbrella', 'apple', 'banana', 'guitar', 'phone', 'key', 'heart', 'star', 'moon',
  'cloud', 'mountain', 'bridge', 'train', 'bicycle', 'crown', 'hat', 'shoe', 'glass', 'bottle', 'chair',
  'bed', 'lamp', 'book', 'pencil', 'scissors', 'tooth', 'eye', 'nose', 'pizza', 'cake', 'egg',
  'mushroom', 'turtle', 'giraffe', 'elephant', 'rabbit', 'bee', 'spider', 'butterfly', 'robot', 'rocket',
  'ghost', 'snowman', 'present', 'camera', 'dinosaur', 'pirate', 'castle', 'volcano', 'rainbow', 'snake',
  'kite', 'ladder', 'candle', 'anchor', 'octopus', 'penguin', 'sandwich', 'tent', 'balloon', 'swing',
];
// Tačno: ista reč (bez kvačica, velikih slova, ćirilica = latinica) ili jedna greška / drugi padež.
const isRight = (guess, word) => normalize(guess) === normalize(word) || sameAnswer(guess, word);
// Blizu: još jedno-dva slova razlike (kod kratkih reči samo jedno), ili reč sadrži traženu.
function isClose(guess, word) {
  const x = normalize(guess);
  const y = normalize(word);
  if (!x || !y) return false;
  if (x.split(' ').includes(y) || (y.length >= 4 && x.includes(y))) return true;
  return editDistance(x, y) <= (y.length <= 4 ? 1 : 2);
}

let flush = null;

export function start(ctx) {
  const ids = ctx.activePlayers().map((p) => p.id);
  const order = shuffle(ids);
  const lang = getLang() === 'en' ? 'en' : 'sr';
  ctx.state.game = {
    id: 'draw', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: order.length,
    step: 'intro', order, drawMs: drawMs(order.length),
    // Tajne (samo glavni ekran): reči za sve runde i trenutna reč.
    _words: pickFresh(`draw-${lang}`, byLang({ sr: WORDS_SR, en: WORDS_EN }), order.length),
    _word: '',
  };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

function nextRound(ctx) {
  const g = ctx.state.game;
  // Ko je otišao, preskače svoj red.
  do g.round += 1; while (g.round <= g.rounds && !ctx.player(g.order[g.round - 1])?.connected);
  if (g.round > g.rounds) { g.round = g.rounds; return ctx.finish(); }
  const drawer = g.order[g.round - 1];
  g._word = g._words[g.round - 1] ?? g._words[0];
  Object.assign(g, { step: 'draw', drawer, strokes: [], guessed: [], feed: [], hint: null, word: null, gained: null });
  g.ids = ctx.activePlayers().map((p) => p.id);
  if (!g.ids.includes(drawer)) g.ids.push(drawer);
  startTimer(ctx, g, g.drawMs);
  ctx.sound('go');
  ctx.broadcast();
  sendWord(ctx);
  const round = g.round;
  ctx.after(g.drawMs / 2, () => {
    if (g.round !== round || g.step !== 'draw') return;
    const w = g._word;
    g.hint = `${w[0].toUpperCase()} ${'_ '.repeat(w.length - 1).trim()}`;
    ctx.broadcast();
  });
  ctx.after(g.drawMs, () => endRound(ctx, round));
  // Crtač izašao — runda se završava odmah (inače 75 s praznog papira).
  const watch = () => {
    if (g.round !== round || g.step !== 'draw') return;
    if (!ctx.player(drawer)?.connected) return endRound(ctx, round);
    ctx.after(1000, watch);
  };
  ctx.after(1000, watch);
}

function sendWord(ctx) {
  const g = ctx.state.game;
  ctx.sendTo(g.drawer, 'draw-word', { nonce: g.nonce, round: g.round, word: g._word });
}

// Crtež se šalje najviše 4 puta u sekundi (svaki paket nosi celo stanje).
function flushSoon(ctx) {
  flush ??= setTimeout(() => { flush = null; if (ctx.state.game?.id === 'draw') ctx.broadcast(); }, 250);
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (!g || g.step !== 'draw' || payload.nonce !== g.nonce || payload.round !== g.round) return;

  // Telefon crtača se osvežio i nema reč — pošalji ponovo.
  if (type === 'need-word' && from === g.drawer) return sendWord(ctx);

  if (type === 'ink' && from === g.drawer && Array.isArray(payload.ops)) {
    for (const op of payload.ops.slice(0, 80)) {
      if (op.t === 'start' && g.strokes.length < 400) {
        g.strokes.push({ c: COLORS.includes(op.c) ? op.c : COLORS[0], w: Math.max(2, Math.min(40, Number(op.w) || 8)), p: [clampPt(op.p)] });
      } else if (op.t === 'pts' && g.strokes.length) {
        const s = g.strokes[g.strokes.length - 1];
        for (const pt of (op.p ?? []).slice(0, 200)) if (s.p.length < 600) s.p.push(clampPt(pt));
      } else if (op.t === 'clear') {
        g.strokes = [];
      }
    }
    flushSoon(ctx);
    return;
  }

  if (type === 'guess' && from !== g.drawer && g.ids.includes(from) && !g.guessed.includes(from)) {
    const text = String(payload.text ?? '').trim().slice(0, 30);
    if (!text) return;
    if (isRight(text, g._word)) {
      g.guessed.push(from);
      g.feed = [...g.feed, { id: from, ok: true }].slice(-6);
      ctx.sound('cash');
      ctx.sendTo(from, 'draw-guess', { nonce: g.nonce, round: g.round, text, res: 'ok' });
      const guessers = g.ids.filter((id) => id !== g.drawer && ctx.player(id)?.connected);
      if (guessers.every((id) => g.guessed.includes(id))) return endRound(ctx, g.round);
    } else if (isClose(text, g._word)) {
      // Skoro pogođeno: na TV-u bez teksta (odalo bi reč), a pogađač dobije „blizu!“.
      g.feed = [...g.feed, { id: from, close: true }].slice(-6);
      ctx.sendTo(from, 'draw-guess', { nonce: g.nonce, round: g.round, text, res: 'close' });
    } else {
      g.feed = [...g.feed, { id: from, text }].slice(-6);
      ctx.sendTo(from, 'draw-guess', { nonce: g.nonce, round: g.round, text, res: 'no' });
    }
    ctx.broadcast();
  }
}

const clampPt = (pt) => [Math.max(0, Math.min(1000, Math.round(Number(pt?.[0]) || 0))), Math.max(0, Math.min(1000, Math.round(Number(pt?.[1]) || 0)))];

function endRound(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'draw') return;
  ctx.clearTimers();
  clearTimeout(flush);
  flush = null;
  stopTimer(g);
  const gained = {};
  g.guessed.forEach((id, i) => { gained[id] = [3, 2][i] ?? 1; });
  if (g.guessed.length) gained[g.drawer] = Math.min(DRAWER_CAP, g.guessed.length);
  for (const [id, pts] of Object.entries(gained)) {
    const p = ctx.player(id);
    if (p) p.score += pts;
  }
  g.word = g._word;
  g.gained = gained;
  g.step = 'reveal';
  ctx.sound('end');
  ctx.broadcast();
  ctx.after(REVEAL_MS, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

export function drawingSvg(strokes, cls = '') {
  return `
    <svg class="drawing ${cls}" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid meet">
      <rect width="1000" height="1000" fill="#fffdf7"/>
      ${(strokes ?? []).map((s) => (s.p.length === 1
        ? `<circle cx="${s.p[0][0]}" cy="${s.p[0][1]}" r="${s.w / 2}" fill="${s.c}"/>`
        : `<polyline points="${s.p.map((pt) => pt.join(',')).join(' ')}" fill="none" stroke="${s.c}" stroke-width="${s.w}" stroke-linecap="round" stroke-linejoin="round"/>`)).join('')}
    </svg>`;
}

// Tajmer na TV-u: nov element za svako odbrojavanje (data-key) i stalan stil. timerHost iz common.js
// pri svakom osvežavanju table menja animation-delay, a browser tada „računa dvaput“ (traka ide duplo brže).
const tvTimer = (g, key) => (g.until ? `<div class="word-timer" data-key="tt-${key}"><div style="animation-duration:${Math.round(g.total)}ms"></div></div>` : '');

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, L(`${g.rounds} ${g.rounds < 5 ? 'runde' : 'rundi'} · svako crta jednom · ${g.drawMs / 1000} s po crtežu`, `${g.rounds} rounds · everyone draws once · ${g.drawMs / 1000} s per drawing`));
  const label = `<div class="round-label">${L('Runda', 'Round')} ${g.round}/${g.rounds}</div>`;
  const drawer = P(players, g.drawer);
  const feed = (g.feed ?? []).map((f) => `<li class="${f.ok ? 'ok' : f.close ? 'close' : ''}">${P(players, f.id)?.avatar ?? ''} ${f.ok ? `<b>${esc(P(players, f.id)?.name ?? '')} ${L('je pogodio/la!', 'got it!')} ✅</b>` : f.close ? `<b>🔥 ${L('blizu!', 'close!')}</b>` : esc(f.text)}</li>`).join('');
  // Online (bez TV-a): crtež je veliki na telefonu, pa ga tabla ne ponavlja (stiže samo jednom).
  const art = ctx.online ? '' : drawingSvg(g.strokes, 'tv');
  return `
    <section class="draw-live ${ctx.online ? 'no-art' : ''}">
      <div class="draw-side">
        ${label}
        <h2>🎨 ${L('Crta', 'Drawing')}: ${drawer?.avatar ?? ''} ${esc(drawer?.name ?? '')}</h2>
        ${g.step === 'reveal' ? `<h1 class="accent">${esc(g.word.toUpperCase())}</h1>` : `<p class="hint">${g.hint ? esc(g.hint) : L('Pogađajte na telefonu!', 'Guess on your phone!')}</p>`}
        ${g.step === 'draw' ? tvTimer(g, g.round) : ''}
        <ul class="guess-feed">${feed}</ul>
        ${g.step === 'reveal' ? `<div class="scoreboard">${Object.entries(g.gained).map(([id, pts]) => `<span class="score-chip">${P(players, id)?.avatar ?? ''} ${esc(P(players, id)?.name ?? '')} <b>+${pts}</b></span>`).join('') || `<span class="muted">${L('Niko nije pogodio 😅', 'Nobody got it 😅')}</span>`}</div>` : ''}
      </div>
      ${art}
    </section>`;
}

// ---------------------------------------------------------------------------
// Telefon
// ---------------------------------------------------------------------------

export function onPrivate(pc, type, payload) {
  const key = `${payload.nonce}:${payload.round}`;
  if (type === 'draw-word') {
    pc.local.word = { key, word: payload.word };
    if (pc.state?.game?.id === 'draw') { pc.local.forceRender = true; pc.render(); }
  }
  // Šta je bilo sa mojim pokušajem (vidi samo pogađač): blizu ili ne.
  if (type === 'draw-guess') {
    pc.local.guess = { key, text: payload.text, res: payload.res, n: (pc.local.guess?.n ?? 0) + 1 };
    if (payload.res === 'close') navigator.vibrate?.([30, 40, 30]);
    if (pc.state?.game?.id === 'draw') pc.render();
  }
}

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  const players = pc.state.players;
  if (g.step === 'intro') return introPhone(meta, L('Kad si ti na redu — crtaj prstom, bez slova i brojeva! ✍️', 'When it\'s your turn — draw with your finger, no letters or numbers! ✍️'));
  const key = `${g.nonce}:${g.round}`;
  if (local.key !== key) { local.key = key; local.draft = {}; local.myStrokes = []; local.color = COLORS[0]; }

  if (g.step === 'draw' && g.drawer === id) {
    // Dok crtaš, ekran se ne crta ispočetka (prekinulo bi potez) — osim kad stigne reč.
    const mounted = document.getElementById('draw-canvas')?.dataset.key === key;
    const hasWord = local.word?.key === key;
    // Osvežen telefon: reč se traži ponovo (najviše jednom u 2 s), a crtež se vrati sa glavnog ekrana.
    if (!hasWord && mayAsk(pc, key)) pc.send('need-word', { nonce: g.nonce, round: g.round });
    if (!local.myStrokes.length && g.strokes?.length && !local.drawing) local.myStrokes = g.strokes.map((s) => ({ ...s, p: [...s.p] }));
    if (mounted && !local.forceRender) return null;
    local.forceRender = false;
    const word = hasWord ? local.word.word : '…';
    requestAnimationFrame(() => repaint(pc));
    return `
      <section class="tap-zone draw-phone">
        <p class="muted">${L('Nacrtaj (ne piši slova!):', 'Draw (no letters!):')}</p>
        <h2 class="secret-word">${esc(word.toUpperCase())}</h2>
        <canvas id="draw-canvas" data-key="${key}" width="1000" height="1000"></canvas>
        <div class="palette">
          ${COLORS.map((c) => `<button class="swatch ${c === local.color ? 'on' : ''}" data-d="color" data-v="${c}" style="background:${c}" aria-label="${L('boja', 'colour')}"></button>`).join('')}
          <button class="btn" data-d="clear">🗑️</button>
        </div>
        ${timerPhone(g, local)}
      </section>`;
  }

  if (g.step === 'draw') {
    const done = g.guessed?.includes(id);
    const mine = local.guess?.key === key ? local.guess : null;
    const note = mine && !done
      ? `<p class="draw-note ${mine.res}" data-fx="g${mine.n}">${mine.res === 'close' ? `🔥 ${L('Blizu!', 'Close!')} „${esc(mine.text)}“` : `❌ „${esc(mine.text)}“`}</p>`
      : '';
    return `
      <section class="tap-zone talk-phone guess-phone">
        <p class="muted">${L('Crta', 'Drawing')}: ${P(players, g.drawer)?.avatar ?? ''} ${esc(P(players, g.drawer)?.name ?? '')} ${g.hint ? `· <b>${esc(g.hint)}</b>` : ''}</p>
        ${g.strokes ? drawingSvg(g.strokes, 'phone') : ''}
        ${timerPhone(g, local)}
        ${done ? `<h2 class="ok-text">${L('✅ Pogodio/la si!', '✅ You got it!')}</h2>${reactBar(L('Navijaj:', 'Cheer:'))}` : `${note}${textForm(local, { name: 'g-guess', placeholder: L('Šta je to?', 'What is it?'), button: L('Pogađam', 'Guess'), max: 30 })}`}
      </section>`;
  }

  const pts = g.gained?.[id] ?? 0;
  return `
    <section class="tap-zone result">
      ${g.strokes ? drawingSvg(g.strokes, 'phone') : ''}
      <h2>${L('Bilo je', 'It was')}: ${esc((g.word ?? '').toUpperCase())}</h2>
      <p class="pts-big">+${pts}</p>
    </section>`;
}

// Crtanje na telefonu: lokalno odmah, a ka glavnom ekranu u paketima na ~120 ms (TV osvežava na ~250 ms).
function canvasPoint(event) {
  const canvas = document.getElementById('draw-canvas');
  const rect = canvas.getBoundingClientRect();
  return [Math.round(((event.clientX - rect.left) / rect.width) * 1000), Math.round(((event.clientY - rect.top) / rect.height) * 1000)];
}

function queue(pc, op) {
  const { local } = pc;
  local.ops ??= [];
  local.ops.push(op);
  local.sender ??= setTimeout(() => {
    local.sender = null;
    const g = pc.state.game;
    const ops = local.ops.splice(0);
    if (ops.length && g.step === 'draw') pc.send('ink', { nonce: g.nonce, round: g.round, ops });
  }, 120);
}

function repaint(pc) {
  const canvas = document.getElementById('draw-canvas');
  if (!canvas) return;
  const c2 = canvas.getContext('2d');
  c2.fillStyle = '#fffdf7';
  c2.fillRect(0, 0, 1000, 1000);
  for (const s of pc.local.myStrokes ?? []) drawStroke(c2, s);
}

function drawStroke(c2, s) {
  c2.strokeStyle = s.c;
  c2.fillStyle = s.c;
  c2.lineWidth = s.w;
  c2.lineCap = 'round';
  c2.lineJoin = 'round';
  if (s.p.length === 1) {
    c2.beginPath();
    c2.arc(s.p[0][0], s.p[0][1], s.w / 2, 0, Math.PI * 2);
    c2.fill();
    return;
  }
  c2.beginPath();
  c2.moveTo(...s.p[0]);
  for (const pt of s.p.slice(1)) c2.lineTo(...pt);
  c2.stroke();
}

// Tajna nije stigla (npr. telefon se osvežio)? Pitaj glavni ekran — ali tek ako ne stigne ni posle 1,5 s
// (obično stigne odmah), i najviše jednom u 2 s.
function mayAsk(pc, key) {
  const { local } = pc;
  const now = performance.now();
  if (local.askKey !== key) { local.askKey = key; local.askFirst = now; local.askedAt = -1e9; setTimeout(() => pc.render(), 1600); return false; }
  if (now - local.askFirst < 1500 || now - local.askedAt < 2000) return false;
  local.askedAt = now;
  return true;
}

export function playerTap(pc, event) {
  const g = pc.state.game;
  if (g.step !== 'draw' || g.drawer !== pc.id) return;
  const { local } = pc;
  const btn = event.target.closest?.('[data-d]');
  if (btn?.dataset.d === 'color') {
    local.color = btn.dataset.v;
    document.querySelectorAll('.swatch').forEach((el) => el.classList.toggle('on', el === btn));
    return;
  }
  if (btn?.dataset.d === 'clear') {
    local.myStrokes = [];
    queue(pc, { t: 'clear' });
    repaint(pc);
    return;
  }
  if (event.target.id !== 'draw-canvas') return;
  const pt = canvasPoint(event);
  const stroke = { c: local.color, w: local.color === '#ffffff' ? 36 : 10, p: [pt] };
  local.myStrokes.push(stroke);
  local.drawing = stroke;
  queue(pc, { t: 'start', c: stroke.c, w: stroke.w, p: pt });
  drawStroke(document.getElementById('draw-canvas').getContext('2d'), stroke);
}

export function playerMove(pc, event) {
  const s = pc.local.drawing;
  if (!s || !document.getElementById('draw-canvas')) return;
  const pt = canvasPoint(event);
  const last = s.p[s.p.length - 1];
  if (Math.hypot(pt[0] - last[0], pt[1] - last[1]) < 6) return;
  s.p.push(pt);
  pc.local.pending ??= [];
  pc.local.pending.push(pt);
  const c2 = document.getElementById('draw-canvas').getContext('2d');
  c2.strokeStyle = s.c;
  c2.lineWidth = s.w;
  c2.lineCap = 'round';
  c2.beginPath();
  c2.moveTo(...last);
  c2.lineTo(...pt);
  c2.stroke();
  if (pc.local.pending.length >= 4) { queue(pc, { t: 'pts', p: pc.local.pending.splice(0) }); }
}

export function playerRelease(pc) {
  if (!pc.local.drawing) return;
  if (pc.local.pending?.length) queue(pc, { t: 'pts', p: pc.local.pending.splice(0) });
  pc.local.drawing = null;
}

export function playerSubmit(pc, form) {
  const g = pc.state.game;
  if (form.dataset.form !== 'g-guess' || g.step !== 'draw') return;
  const text = takeDraft(pc.local, 'g-guess').trim();
  if (text) pc.send('guess', { nonce: g.nonce, round: g.round, text });
  pc.render();
}
