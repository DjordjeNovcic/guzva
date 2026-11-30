// 🔨 Krtica
// Na telefonu su rupe, a krtice iskaču — svima ISTIM redom i u isto vreme od početka runde,
// da bude fer. Tapni krticu 🐹 (+1) ili zlatnu ⭐ (+3), ali ne tapni bombu 💣 (−2). Retko iskoči i
// detelina 🍀 (+5, kratko). Na kraju (ili negde u rundi) je ⭐ ZLATNA GROZNICA.
// Raznolikost: broj rupa (6/9/12), dužina runde, tempo (sve brže, stalno, talasi, naleti),
// udeo bombi i zvezda — sve nasumično; runde imaju preokrete: 🐀 pacovi, 🌑 mrak, 🔄 obrnuto
// (udaraj bombe), 🌊 talasi, ⭐ groznica na početku, 👯 parovi.
// Na TV-u se poeni vide uživo. TV (i tabla u online sobi) crta krtice samo CSS animacijom —
// glavni ekran nema petlju koja dira `document` (u online sobi to je telefon onoga ko vodi igru).
import { esc } from '../ui.js';
import { P, intro, introPhone, pickTwists, randPick, randStep, reactBar, resultsAttrs, revealSound, twistBadge } from './common.js';
import { L } from '../i18n.js';

export const meta = {
  id: 'mole',
  get name() { return L('Krtica', 'Whack-a-Mole'); },
  emoji: '🔨',
  blitz: true,
  get rules() { return L('Tapni krticu 🐹 (1), zlatnu ⭐ (3) i detelinu 🍀 (5) — ali <b>ne bombu</b> 💣 (−2)! Svima iskaču istim redom, a negde u rundi je <b>⭐ zlatna groznica</b>. Ko skupi najviše u rundi: <b>+3</b>, drugi <b>+2</b>, treći <b>+1</b>.', 'Tap a mole 🐹 (1), a golden one ⭐ (3) and a clover 🍀 (5) — but <b>not the bomb</b> 💣 (−2)! They pop up in the same order for everyone, and somewhere in each round there\'s a <b>⭐ golden frenzy</b>. Best tally each round: <b>+3</b>, second <b>+2</b>, third <b>+1</b>.'); },
};

const ROUNDS = 2;
const READY_MS = 2400;
const DARK_SHOW = 320; // 🌑 mrak: koliko ms se vidi šta je iskočilo (pa samo 👀)
const EMOJI = { mole: '🐹', gold: '⭐', bomb: '💣', rat: '🐀', clover: '🍀' };
const PTS = { mole: 1, gold: 3, bomb: -2, rat: -1, clover: 5 };
const REVERSE_PTS = { mole: -2, gold: 3, bomb: 1, rat: -1, clover: 5 };

export const TWISTS = [
  { id: 'classic', weight: 2, emoji: '🔨', get name() { return L('Klasika', 'Classic'); }, get hint() { return ''; } },
  { id: 'rats', emoji: '🐀', get name() { return L('Pacovi', 'Rats'); }, get hint() { return L('Među krticama ima pacova 🐀 — oni nose −1', 'Rats 🐀 sneak in among the moles — they cost −1'); } },
  { id: 'dark', emoji: '🌑', get name() { return L('Mrak', 'Darkness'); }, get hint() { return L('Vidiš ih samo na tren, posle samo 👀', 'You only see them for a blink, then just 👀'); } },
  { id: 'reverse', emoji: '🔄', get name() { return L('Obrnuto', 'Upside down'); }, get hint() { return L('Udaraj BOMBE 💣 (+1) — krtice 🐹 sad nose −2', 'Whack the BOMBS 💣 (+1) — moles 🐹 now cost −2'); } },
  { id: 'waves', emoji: '🌊', get name() { return L('Talasi', 'Waves'); }, get hint() { return L('Čas sporo, čas ludo brzo', 'Slow, then crazy fast, then slow again'); } },
  { id: 'early', emoji: '⭐', get name() { return L('Groznica odmah', 'Frenzy first'); }, get hint() { return L('Zlatna groznica je na POČETKU runde', 'The golden frenzy comes at the START'); } },
  { id: 'twins', emoji: '👯', get name() { return L('Parovi', 'Pairs'); }, get hint() { return L('Iskaču po dve odjednom', 'They pop up two at a time'); } },
];
const twistOf = (g) => TWISTS.find((t) => t.id === g.twist) ?? TWISTS[0];

// Plan runde: rupe, dužina, tempo, udeo bombi/zvezda i groznica — sve nasumično.
function makePlan(twist) {
  const holes = randPick([6, 9, 9, 12]);
  const ms = randStep(18000, 26000, 1000);
  const frenzyLen = randStep(3000, 4500, 250);
  const frenzy = twist === 'early' ? [700, 700 + frenzyLen] : [ms - frenzyLen, ms - 300];
  const curve = twist === 'waves' ? 'waves' : randPick(['ramp', 'ramp', 'steady', 'bursts']);
  return { holes, ms, frenzy, curve, bomb: twist === 'reverse' ? randStep(0.38, 0.48, 0.01) : randStep(0.1, 0.2, 0.01), gold: randStep(0.05, 0.1, 0.01), wave: randStep(2600, 4200, 100) };
}

// Raspored iskakanja: [kada (ms), rupa, vrsta, koliko traje (ms)] — isti za sve.
function makeSchedule(plan, twist) {
  const events = [];
  const add = (t, kind, len) => {
    const busy = events.filter((e) => e[0] + e[3] > t).map((e) => e[1]);
    if (busy.length >= plan.holes) return;
    let hole;
    do { hole = Math.floor(Math.random() * plan.holes); } while (busy.includes(hole));
    events.push([Math.round(t), hole, kind, Math.round(len)]);
  };
  const inFrenzy = (t) => t >= plan.frenzy[0] && t < plan.frenzy[1];
  // Tempo: razmak između dve krtice (ms) u trenutku t.
  const gap = (t) => {
    const p = t / plan.ms;
    if (plan.curve === 'steady') return 340 + Math.random() * 260;
    if (plan.curve === 'waves') return Math.sin((t / plan.wave) * Math.PI * 2) > 0 ? 170 + Math.random() * 90 : 520 + Math.random() * 300;
    if (plan.curve === 'bursts') return Math.random() < 0.18 ? 110 + Math.random() * 60 : 420 + Math.random() * 380;
    return 380 + Math.random() * (520 - p * 300); // ramp: sve brže
  };
  const life = (t) => (plan.curve === 'steady' ? 850 : 1100 - (t / plan.ms) * 500);
  let t = twist === 'early' ? plan.frenzy[0] : 900;
  let clovers = randStep(0, 2);
  while (t < plan.ms - 500) {
    if (inFrenzy(t)) {
      // Zlatna groznica: zvezde iskaču gusto i kratko, a među njima poneka bomba.
      add(t, Math.random() < (twist === 'reverse' ? 0.4 : 0.22) ? 'bomb' : 'gold', 650);
      t += 170 + Math.random() * 70;
      continue;
    }
    const r = Math.random();
    let kind = r < plan.bomb ? 'bomb' : r < plan.bomb + plan.gold ? 'gold' : 'mole';
    if (kind === 'mole' && twist === 'rats' && Math.random() < 0.35) kind = 'rat';
    if (clovers > 0 && t > 3000 && Math.random() < 0.05) { kind = 'clover'; clovers -= 1; }
    add(t, kind, kind === 'clover' ? 550 : life(t));
    if (twist === 'twins') add(t, Math.random() < plan.bomb ? 'bomb' : 'mole', life(t));
    t += gap(t) * (twist === 'twins' ? 1.6 : 1);
  }
  return events.sort((a, b) => a[0] - b[0]);
}

const visibleAt = (schedule, t) => schedule
  .map((e, i) => ({ i, at: e[0], hole: e[1], kind: e[2], len: e[3] }))
  .filter((e) => t >= e.at && t < e.at + e.len);

// ---------------------------------------------------------------------------
// Glavni ekran
// ---------------------------------------------------------------------------

let flush = null;

export function start(ctx) {
  const twists = pickTwists('mole', TWISTS, ROUNDS).map((t) => t.id);
  ctx.state.game = { id: 'mole', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: ROUNDS, step: 'intro', _twists: twists };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  g.ids = ctx.activePlayers().map((p) => p.id);
  g.twist = g._twists[g.round - 1] ?? 'classic';
  const plan = makePlan(g.twist);
  Object.assign(g, { holes: plan.holes, length: plan.ms, frenzy: plan.frenzy, pts: g.twist === 'reverse' ? REVERSE_PTS : PTS, schedule: makeSchedule(plan, g.twist), hits: {}, scores: {}, gained: null });
  for (const id of g.ids) { g.hits[id] = []; g.scores[id] = 0; }
  if (g.twist === 'classic') return run(ctx);
  g.step = 'ready';
  ctx.sound('count');
  ctx.broadcast();
  ctx.after(READY_MS, () => run(ctx));
  return undefined;
}

function run(ctx) {
  const g = ctx.state.game;
  g.step = 'run';
  ctx.sound('go');
  ctx.broadcast();
  const round = g.round;
  ctx.after(g.frenzy[0] / ctx.speed, () => { if (g.step === 'run' && g.round === round) ctx.sound('cash'); });
  // Malo vremena posle kraja, da stignu poslednji tapovi.
  ctx.after((g.length + 800) / ctx.speed, () => endRound(ctx, round));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'whack' || !g || g.step !== 'run' || payload.nonce !== g.nonce || payload.round !== g.round || !g.ids.includes(from)) return;
  const i = Math.floor(Number(payload.i));
  const e = g.schedule[i];
  if (!e || g.hits[from].includes(i)) return;
  g.hits[from].push(i);
  g.scores[from] += g.pts[e[2]];
  ctx.sound(g.pts[e[2]] < 0 ? 'out' : 'tick');
  flush ??= setTimeout(() => { flush = null; ctx.broadcast(); }, 200);
}

function endRound(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'run') return;
  ctx.clearTimers();
  clearTimeout(flush);
  flush = null;
  // Zbir sa krtica služi samo za poredak u rundi: 1. +3, 2. +2, 3. +1.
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

const colsOf = (holes) => (holes === 12 ? 4 : 3);
const inFrenzy = (g, t) => t >= g.frenzy[0] && t < g.frenzy[1];

// Samo telefon: crta svoje rupe po svom vremenu (i ne prikazuje krtice koje je već udario).
function paintHoles(g, t, hit) {
  const holes = document.querySelectorAll('.mole-hole');
  if (!holes.length) return;
  const now = visibleAt(g.schedule, t);
  const dark = g.twist === 'dark';
  holes.forEach((el, h) => {
    const e = now.find((x) => x.hole === h);
    const whacked = e && hit.includes(e.i);
    const kind = e && !whacked ? e.kind : '';
    const hidden = dark && kind && t - e.at > DARK_SHOW;
    const look = whacked ? `hit-${e.kind}` : hidden ? 'dark' : kind;
    if (el.dataset.look !== look || el.dataset.i !== String(e?.i ?? '')) {
      el.dataset.kind = kind;
      el.dataset.look = look;
      el.dataset.i = e?.i ?? '';
      // Udarena krtica ostaje vidljiva kao 💥/✨ dok ne bi ionako nestala.
      const bad = e && g.pts[e.kind] < 0;
      el.className = `mole-hole ${hidden ? 'dark' : kind} ${whacked ? (bad ? 'boom' : 'whacked') : ''}`;
      el.querySelector('span').textContent = whacked ? (bad ? '💥' : '✨') : hidden ? '👀' : kind ? EMOJI[kind] : '';
    }
  });
  const bar = document.getElementById('mole-time');
  if (bar) bar.style.transform = `scaleX(${Math.max(0, 1 - t / g.length)})`;
}

// TV / tabla: sve krtice runde su u HTML-u, a svaka iskoči CSS animacijom u svoje vreme
// (kašnjenje = trenutak iskakanja). HTML se ne menja tokom runde, pa ga osvežavanje ne prekida.
const popHtml = (g, e) => (g.twist === 'dark'
  ? `<i class="real" style="animation-delay:${e[0] + DARK_SHOW}ms">${EMOJI[e[2]]}</i><i class="eyes" style="animation-delay:${e[0] + DARK_SHOW}ms">👀</i>`
  : EMOJI[e[2]]);
const tvGrid = (g) => `
  <div class="mole-tv ${g.twist === 'dark' ? 'dark' : ''}" data-key="mole-r${g.round}" style="--cols:${colsOf(g.holes)}">
    <div class="mole-frenzy" style="animation: mole-frenzy .5s cubic-bezier(.2, 1.6, .4, 1) ${g.frenzy[0]}ms forwards, mole-gone 0s linear ${g.frenzy[1]}ms forwards">⭐ ${L('ZLATNA GROZNICA!', 'GOLDEN FRENZY!')} ⭐</div>
    <div class="mole-grid tv">${Array.from({ length: g.holes }, (_, h) => `<div class="mole-hole">${g.schedule.filter((e) => e[1] === h)
      .map((e) => `<span class="pop ${g.twist === 'dark' ? '' : e[2]}" style="animation-delay:${e[0]}ms; animation-duration:${e[3]}ms">${popHtml(g, e)}</span>`).join('')}</div>`).join('')}</div>
    <div class="mole-time tv"><div style="animation-duration:${g.length}ms"></div></div>
  </div>`;

const grid = (g) => `
  <div class="mole-grid" style="--cols:${colsOf(g.holes)}">${Array.from({ length: g.holes }, (_, h) => `<button class="mole-hole" data-hole="${h}"><span></span></button>`).join('')}</div>
  <div class="mole-time"><div id="mole-time"></div></div>`;

const legend = (g) => `<p class="mole-legend">${Object.keys(EMOJI).filter((k) => k !== 'rat' || g.twist === 'rats').map((k) => `<span>${EMOJI[k]} ${g.pts[k] > 0 ? '+' : ''}${g.pts[k]}</span>`).join('')}</p>`;

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, L(`${g.rounds} runde · svaka runda drugačija: rupe, tempo, groznica · pazi na 💣 i preokrete 🌀`, `${g.rounds} rounds · every round different: holes, pace, frenzy · watch out for 💣 and twists 🌀`));
  const label = `<div class="round-label">${L('Runda', 'Round')} ${g.round}/${g.rounds}</div>`;
  const rows = [...g.ids].sort((a, b) => g.scores[b] - g.scores[a]);
  const board = `<ol ${g.step === 'result' ? resultsAttrs(rows.length) : 'class="results"'}>${rows.map((id, i) => `
    <li class="result-row" style="--i:${i}"><span class="place">${i + 1}</span><span class="avatar">${P(players, id)?.avatar ?? ''}</span><span class="name">${esc(P(players, id)?.name ?? '')}</span><span class="ms">${L('zbir', 'tally')} ${g.scores[id]}</span><span class="pts ${g.step === 'result' && g.gained?.[id] ? 'plus' : ''}">${g.step === 'result' ? `+${g.gained?.[id] ?? 0}` : ''}</span></li>`).join('')}</ol>`;
  const tw = twistOf(g);
  return `
    <section class="draw-live mole-live" data-twist="${g.twist}">
      <div class="draw-side">${label}${twistBadge(tw, g.step === 'ready')}<h2>${g.step === 'run' ? L('🔨 Udri krticu!', '🔨 Whack the mole!') : g.step === 'ready' ? L('Spremi se… 🔨', 'Get ready… 🔨') : L('🔨 Rezultat runde', '🔨 Round results')}</h2>${g.step !== 'result' ? legend(g) : ''}${board}</div>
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
    paintHoles(g, t, pc.local.hit);
    const score = document.getElementById('mole-score');
    if (score) score.textContent = pc.local.score;
    const phone = document.querySelector('.mole-phone');
    const fr = inFrenzy(g, t);
    if (phone && phone.classList.contains('frenzy') !== fr) {
      phone.classList.toggle('frenzy', fr);
      if (fr) navigator.vibrate?.(60);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  if (g.step === 'intro') return introPhone(meta, L('Krtice iskaču — svaka runda drugačije. Prst spreman! 🔨', 'The moles pop up — every round differently. Finger ready! 🔨'));
  const key = `${g.nonce}:${g.round}:${g.step === 'ready' ? 'r' : 'go'}`;
  if (local.key !== key) {
    local.key = key;
    local.hit = [];
    local.score = 0;
    local.startAt = performance.now();
    requestAnimationFrame(() => { local.startAt = performance.now(); });
  }
  const tw = twistOf(g);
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
  if (g.step === 'ready') {
    return `<section class="tap-zone intro"><div class="round-label">${L('Runda', 'Round')} ${g.round}/${g.rounds}</div><div class="huge">${tw.emoji}</div>${twistBadge(tw, true)}${legend(g)}<h2>${L('Spremi se…', 'Get ready…')}</h2></section>`;
  }
  startPhoneLoop(pc);
  const frenzy = inFrenzy(g, performance.now() - local.startAt);
  return `
    <section class="tap-zone mole-phone ${frenzy ? 'frenzy' : ''} ${g.twist === 'dark' ? 'dark' : ''}" data-twist="${g.twist}">
      <div class="mole-frenzy-phone">⭐ ${L('ZLATNA GROZNICA!', 'GOLDEN FRENZY!')} ⭐</div>
      <div class="mole-head"><span class="round-label">${L('Runda', 'Round')} ${g.round}/${g.rounds}</span><b>${L('Zbir', 'Tally')}: <span id="mole-score">${local.score}</span></b></div>
      ${g.twist === 'classic' ? '' : `<p class="mole-tw">${tw.emoji} ${tw.name}</p>`}
      ${grid(g)}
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
  local.score += g.pts[e.kind];
  const bad = g.pts[e.kind] < 0;
  navigator.vibrate?.(bad ? [120, 50, 120] : 15);
  hole.classList.add(bad ? 'boom' : 'whacked');
  pc.send('whack', { nonce: g.nonce, round: g.round, i: e.i });
}
