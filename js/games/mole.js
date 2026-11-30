// 🔨 Krtica
// Na telefonu je 9 rupa, a krtice iskaču — svima ISTIM redom i u isto vreme od početka runde,
// da bude fer. Tapni krticu 🐹 (+1) ili zlatnu ⭐ (+3), ali ne tapni bombu 💣 (−2).
// Krtice su sve brže kako runda odmiče, a poslednje 3,5 s je ⭐ ZLATNA GROZNICA (skoro sve zlatne).
// Na TV-u se poeni vide uživo. TV (i tabla u online sobi) crta krtice samo CSS animacijom —
// glavni ekran nema petlju koja dira `document` (u online sobi to je telefon onoga ko vodi igru).
import { esc } from '../ui.js';
import { P, intro, introPhone, reactBar, resultsAttrs, revealSound } from './common.js';
import { L } from '../i18n.js';

export const meta = {
  id: 'mole',
  get name() { return L('Krtica', 'Whack-a-Mole'); },
  emoji: '🔨',
  blitz: true,
  get rules() { return L('Tapni krticu 🐹 (1) i zlatnu ⭐ (3) — ali <b>ne bombu</b> 💣 (−2)! Svima iskaču istim redom, a kraj runde je <b>⭐ zlatna groznica</b>. Ko skupi najviše u rundi: <b>+3</b>, drugi <b>+2</b>, treći <b>+1</b>.', 'Tap a mole 🐹 (1) and a golden one ⭐ (3) — but <b>not the bomb</b> 💣 (−2)! They pop up in the same order for everyone, and every round ends in a <b>⭐ golden frenzy</b>. Best tally each round: <b>+3</b>, second <b>+2</b>, third <b>+1</b>.'); },
};

const ROUNDS = 2;
const ROUND_MS = 22000;
const HOLES = 9;
const KINDS = { mole: { emoji: '🐹', pts: 1 }, gold: { emoji: '⭐', pts: 3 }, bomb: { emoji: '💣', pts: -2 } };
export const FRENZY_AT = ROUND_MS - 3500; // ⭐ zlatna groznica: poslednje 3,5 s

// Raspored iskakanja: [kada (ms), rupa, vrsta, koliko traje (ms)] — isti za sve.
function makeSchedule() {
  const events = [];
  const add = (t, kind, len) => {
    const busy = events.filter((e) => e[0] + e[3] > t).map((e) => e[1]);
    let hole;
    do { hole = Math.floor(Math.random() * HOLES); } while (busy.includes(hole) && busy.length < HOLES);
    events.push([Math.round(t), hole, kind, Math.round(len)]);
  };
  let t = 900;
  while (t < FRENZY_AT - 300) {
    const progress = t / ROUND_MS;
    const r = Math.random();
    add(t, r < 0.16 ? 'bomb' : r < 0.24 ? 'gold' : 'mole', 1100 - progress * 500);
    t += 380 + Math.random() * (520 - progress * 300);
  }
  // Zlatna groznica: zvezde iskaču gusto i kratko, a među njima poneka bomba.
  t = FRENZY_AT;
  while (t < ROUND_MS - 500) {
    add(t, Math.random() < 0.22 ? 'bomb' : 'gold', 650);
    t += 170 + Math.random() * 70;
  }
  return events;
}

const visibleAt = (schedule, t) => schedule
  .map((e, i) => ({ i, at: e[0], hole: e[1], kind: e[2], len: e[3] }))
  .filter((e) => t >= e.at && t < e.at + e.len);

// ---------------------------------------------------------------------------
// Glavni ekran
// ---------------------------------------------------------------------------

let flush = null;

export function start(ctx) {
  ctx.state.game = { id: 'mole', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: ROUNDS, step: 'intro' };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  g.ids = ctx.activePlayers().map((p) => p.id);
  Object.assign(g, { step: 'run', schedule: makeSchedule(), hits: {}, scores: {}, length: ROUND_MS });
  for (const id of g.ids) { g.hits[id] = []; g.scores[id] = 0; }
  ctx.sound('go');
  ctx.broadcast();
  ctx.after(FRENZY_AT / ctx.speed, () => { if (g.step === 'run') ctx.sound('cash'); });
  // Malo vremena posle kraja, da stignu poslednji tapovi.
  ctx.after((ROUND_MS + 800) / ctx.speed, () => endRound(ctx, g.round));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'whack' || !g || g.step !== 'run' || payload.nonce !== g.nonce || payload.round !== g.round || !g.ids.includes(from)) return;
  const i = Math.floor(Number(payload.i));
  const e = g.schedule[i];
  if (!e || g.hits[from].includes(i)) return;
  g.hits[from].push(i);
  g.scores[from] += KINDS[e[2]].pts;
  ctx.sound(e[2] === 'bomb' ? 'out' : 'tick');
  flush ??= setTimeout(() => { flush = null; ctx.broadcast(); }, 200);
}

function endRound(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'run') return;
  ctx.clearTimers();
  clearTimeout(flush);
  flush = null;
  // Zbir sa krtica (🐹 +1, ⭐ +3, 💣 −2) služi samo za poredak u rundi: 1. +3, 2. +2, 3. +1.
  const order = [...g.ids].sort((a, b) => g.scores[b] - g.scores[a]);
  g.gained = {};
  let place = 0;
  order.forEach((id, i) => {
    if (i > 0 && g.scores[id] !== g.scores[order[i - 1]]) place = i;
    g.gained[id] = g.scores[id] > 0 ? [3, 2, 1][place] ?? 0 : 0;
    const p = ctx.player(id);
    if (p) p.score += g.gained[id];
  });
  g.step = 'result';
  revealSound(ctx, g.ids.length);
  ctx.broadcast();
  ctx.after(Math.max(6000, 3000 + g.ids.length * 380), () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

// Samo telefon: crta svoje rupe po svom vremenu (i ne prikazuje krtice koje je već udario).
function paintHoles(schedule, t, hit) {
  const holes = document.querySelectorAll('.mole-hole');
  if (!holes.length) return;
  const now = visibleAt(schedule, t);
  holes.forEach((el, h) => {
    const e = now.find((x) => x.hole === h);
    const whacked = e && hit.includes(e.i);
    const kind = e && !whacked ? e.kind : '';
    const look = whacked ? `hit-${e.kind}` : kind;
    if (el.dataset.look !== look || el.dataset.i !== String(e?.i ?? '')) {
      el.dataset.kind = kind;
      el.dataset.look = look;
      el.dataset.i = e?.i ?? '';
      // Udarena krtica ostaje vidljiva kao 💥/✨ dok ne bi ionako nestala.
      el.className = `mole-hole ${kind} ${whacked ? (e.kind === 'bomb' ? 'boom' : 'whacked') : ''}`;
      el.querySelector('span').textContent = whacked ? (e.kind === 'bomb' ? '💥' : '✨') : kind ? KINDS[kind].emoji : '';
    }
  });
  const bar = document.getElementById('mole-time');
  if (bar) bar.style.transform = `scaleX(${Math.max(0, 1 - t / ROUND_MS)})`;
}

// TV / tabla: sve krtice runde su u HTML-u, a svaka iskoči CSS animacijom u svoje vreme
// (kašnjenje = trenutak iskakanja). HTML se ne menja tokom runde, pa ga osvežavanje ne prekida.
const tvGrid = (g) => `
  <div class="mole-tv" data-key="mole-r${g.round}">
    <div class="mole-frenzy" style="animation-delay:${FRENZY_AT}ms">⭐ ${L('ZLATNA GROZNICA!', 'GOLDEN FRENZY!')} ⭐</div>
    <div class="mole-grid tv">${Array.from({ length: HOLES }, (_, h) => `<div class="mole-hole">${g.schedule.filter((e) => e[1] === h)
      .map((e) => `<span class="pop ${e[2]}" style="animation-delay:${e[0]}ms; animation-duration:${e[3]}ms">${KINDS[e[2]].emoji}</span>`).join('')}</div>`).join('')}</div>
    <div class="mole-time tv"><div style="animation-duration:${ROUND_MS}ms"></div></div>
  </div>`;

const grid = () => `
  <div class="mole-grid">${Array.from({ length: HOLES }, (_, h) => `<button class="mole-hole" data-hole="${h}"><span></span></button>`).join('')}</div>
  <div class="mole-time"><div id="mole-time"></div></div>`;

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, L(`${g.rounds} runde po ${ROUND_MS / 1000} s · sve brže · pazi na 💣`, `${g.rounds} rounds of ${ROUND_MS / 1000} s · getting faster · watch out for 💣`));
  const label = `<div class="round-label">${L('Runda', 'Round')} ${g.round}/${g.rounds}</div>`;
  const rows = [...g.ids].sort((a, b) => g.scores[b] - g.scores[a]);
  const board = `<ol ${g.step === 'result' ? resultsAttrs(rows.length) : 'class="results"'}>${rows.map((id, i) => `
    <li class="result-row" style="--i:${i}"><span class="place">${i + 1}</span><span class="avatar">${P(players, id)?.avatar ?? ''}</span><span class="name">${esc(P(players, id)?.name ?? '')}</span><span class="ms">${L('zbir', 'tally')} ${g.scores[id]}</span><span class="pts ${g.step === 'result' && g.gained?.[id] ? 'plus' : ''}">${g.step === 'result' ? `+${g.gained?.[id] ?? 0}` : ''}</span></li>`).join('')}</ol>`;
  return `
    <section class="draw-live mole-live">
      <div class="draw-side">${label}<h2>${g.step === 'run' ? L('🔨 Udri krticu!', '🔨 Whack the mole!') : L('🔨 Rezultat runde', '🔨 Round results')}</h2>${board}</div>
      ${g.step === 'run' ? `<div class="mole-board">${tvGrid(g)}</div>` : ''}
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
    if (!g || g.id !== 'mole' || g.step !== 'run') { pc.local.loop = false; return; }
    const t = performance.now() - pc.local.startAt;
    paintHoles(g.schedule, t, pc.local.hit);
    const score = document.getElementById('mole-score');
    if (score) score.textContent = pc.local.score;
    const phone = document.querySelector('.mole-phone');
    if (phone && phone.classList.contains('frenzy') !== t >= FRENZY_AT) {
      phone.classList.toggle('frenzy', t >= FRENZY_AT);
      if (t >= FRENZY_AT) navigator.vibrate?.(60);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  if (g.step === 'intro') return introPhone(meta, L('Krtice iskaču sve brže. Prst spreman! 🔨', 'The moles pop up faster and faster. Finger ready! 🔨'));
  const key = `${g.nonce}:${g.round}`;
  if (local.key !== key) {
    local.key = key;
    local.hit = [];
    local.score = 0;
    local.startAt = performance.now();
    requestAnimationFrame(() => { local.startAt = performance.now(); });
  }
  if (g.step === 'result') {
    if (!g.ids.includes(id)) return `<section class="tap-zone intro"><div class="huge">🍿</div><h2>${L('Igraš od sledeće runde', 'You\'re in from the next round')}</h2>${reactBar(L('Navijaj:', 'Cheer:'))}</section>`;
    const pts = g.gained?.[id] ?? 0;
    const rank = [...g.ids].sort((a, b) => g.scores[b] - g.scores[a]).indexOf(id) + 1;
    return `
      <section class="tap-zone result">
        <div class="huge">${rank === 1 ? '🏆' : pts > 0 ? '🔨' : '💥'}</div>
        <h2>${L(`${rank}. mesto`, `${rank}${['st', 'nd', 'rd'][rank - 1] ?? 'th'} place`)}</h2>
        <p class="muted">${L('Zbir sa krtica', 'Mole tally')}: ${g.scores[id] ?? 0}</p>
        <p class="pts-big">+${pts}</p>
      </section>`;
  }
  if (!g.ids.includes(id)) return `<section class="tap-zone intro"><div class="huge">🍿</div><h2>${L('Igraš od sledeće runde', 'You\'re in from the next round')}</h2>${reactBar(L('Navijaj:', 'Cheer:'))}</section>`;
  startPhoneLoop(pc);
  const frenzy = performance.now() - local.startAt >= FRENZY_AT;
  return `
    <section class="tap-zone mole-phone ${frenzy ? 'frenzy' : ''}">
      <div class="mole-frenzy-phone">⭐ ${L('ZLATNA GROZNICA!', 'GOLDEN FRENZY!')} ⭐</div>
      <div class="mole-head"><span class="round-label">${L('Runda', 'Round')} ${g.round}/${g.rounds}</span><b>${L('Zbir', 'Tally')}: <span id="mole-score">${local.score}</span></b></div>
      ${grid()}
    </section>`;
}

export function playerTap(pc, event) {
  const hole = event?.target?.closest?.('[data-hole]');
  const g = pc.state.game;
  if (!hole || g.step !== 'run') return;
  const { local } = pc;
  const t = performance.now() - local.startAt;
  const e = visibleAt(g.schedule, t).find((x) => x.hole === Number(hole.dataset.hole) && !local.hit.includes(x.i));
  if (!e) return;
  local.hit.push(e.i);
  local.score += KINDS[e.kind].pts;
  navigator.vibrate?.(e.kind === 'bomb' ? [120, 50, 120] : 15);
  hole.classList.add(e.kind === 'bomb' ? 'boom' : 'whacked');
  pc.send('whack', { nonce: g.nonce, round: g.round, i: e.i });
}
