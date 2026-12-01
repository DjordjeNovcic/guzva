// 💣 Bomba
// Jedan igrač drži bombu. Da bi je se rešio, mora da reši mali zadatak na telefonu
// (13 vrsta: preseci žicu, izračunaj, istapkaj, napumpaj, nađi uljeza, šifra, strelica, ohladi,
// redom, prebroj, sriči, najveći broj, boja reči), pa da izabere kome je baca. Ko prenapumpa — puca odmah!
// Fitilj je tajan i svaka runda ima drugu „raspodelu“ (nekad kratak, nekad dug, nekad bilo šta),
// a „vrućina“ (tresenje, brže tiktakanje) raste u nasumičnim trenucima, pa se kraj ne može izračunati.
// Preokreti: dve bombe (5+ igrača), samo u krug, kratak fitilj, vruć krompir (bez zadatka), teški zadaci, tihi fitilj.
// Kod koga eksplodira: −2. Svi ostali: +1.
import { esc, shuffle } from '../ui.js';
import { L, byLang } from '../i18n.js';
import { pickTwists, reactBar, since, twistBadge } from './common.js';
import { bombArt, boomArt, snapArt, sootFace } from '../art/bomb.js';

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

// 🌀 Preokreti (prvi je klasika). `min` = najmanje igrača.
const POOL = [
  { id: 'classic', weight: 2, emoji: '💣', get name() { return L('Klasika', 'Classic'); }, get hint() { return ''; } },
  { id: 'two', min: 5, emoji: '💣💣', get name() { return L('Dve bombe', 'Two bombs'); }, get hint() { return L('Dve bombe odjednom, svaka sa svojim fitiljem — ne možeš držati obe', 'Two bombs at once, each with its own fuse — nobody can hold both'); } },
  { id: 'ring', emoji: '🔁', get name() { return L('Samo u krug', 'Pass it on'); }, get hint() { return L('Bomba ide samo sledećem u krugu (redosled je na TV-u)', 'The bomb only goes to the next player in the circle (order on the TV)'); } },
  { id: 'short', emoji: '🧨', get name() { return L('Kratak fitilj', 'Short fuse'); }, get hint() { return L('Fitilj je baš kratak — zadaci su laki, BRZO!', 'A really short fuse — easy tasks, be QUICK!'); } },
  { id: 'potato', emoji: '🥔', get name() { return L('Vruć krompir', 'Hot potato'); }, get hint() { return L('Bez zadatka — samo je baci što pre!', 'No task — just throw it, fast!'); } },
  { id: 'hard', emoji: '🧠', get name() { return L('Teški zadaci', 'Hard tasks'); }, get hint() { return L('Zadaci su teži, ali i fitilj je duži', 'Harder tasks, but a longer fuse too'); } },
  { id: 'silent', emoji: '🤫', get name() { return L('Tihi fitilj', 'Silent fuse'); }, get hint() { return L('Nema tiktakanja ni tresenja — ne znaš koliko je ostalo', 'No ticking, no shaking — no idea how long is left'); } },
];
const twistOf = (g) => POOL.find((t) => t.id === g.twist) ?? POOL[0];

const ROUNDS = 3;
// Fitilj: svaka runda (klasika) bira nasumičnu „raspodelu“, pa se ni ona ne može naučiti.
const FUSES = [[14000, 32000], [6000, 12000], [8000, 40000], [20000, 36000], [10000, 24000]];
const FUSE_WEIGHTS = [3, 2, 2, 1, 2];
function pickFuse(twist) {
  if (twist === 'short') return rand(5000, 10000);
  if (twist === 'potato') return rand(7000, 18000);
  if (twist === 'hard') return rand(22000, 40000);
  if (twist === 'two') return rand(12000, 34000);
  const total = FUSE_WEIGHTS.reduce((a, b) => a + b, 0);
  let roll = Math.random() * total;
  const i = FUSE_WEIGHTS.findIndex((w) => (roll -= w) < 0);
  return rand(...FUSES[Math.max(0, i)]);
}

const WIRES = [
  { color: 'red', word: () => L('CRVENU', 'RED') },
  { color: 'blue', word: () => L('PLAVU', 'BLUE') },
  { color: 'green', word: () => L('ZELENU', 'GREEN') },
  { color: 'yellow', word: () => L('ŽUTU', 'YELLOW') },
  { color: 'purple', word: () => L('LJUBIČASTU', 'PURPLE') },
  { color: 'orange', word: () => L('NARANDŽASTU', 'ORANGE') },
];
// „Boja reči“: reč boje napisana drugom bojom — tapni onu NAPISANU traženom bojom.
const INKS = [
  { color: 'red', word: () => L('CRVENA', 'RED'), ink: () => L('CRVENOM', 'RED') },
  { color: 'blue', word: () => L('PLAVA', 'BLUE'), ink: () => L('PLAVOM', 'BLUE') },
  { color: 'green', word: () => L('ZELENA', 'GREEN'), ink: () => L('ZELENOM', 'GREEN') },
  { color: 'yellow', word: () => L('ŽUTA', 'YELLOW'), ink: () => L('ŽUTOM', 'YELLOW') },
  { color: 'purple', word: () => L('LJUBIČASTA', 'PURPLE'), ink: () => L('LJUBIČASTOM', 'PURPLE') },
  { color: 'orange', word: () => L('NARANDŽASTA', 'ORANGE'), ink: () => L('NARANDŽASTOM', 'ORANGE') },
];

// Parovi koji liče — „nađi drugačiji“.
const ODD = [['😀', '😃'], ['🐶', '🐕'], ['🍏', '🍐'], ['🌕', '🌝'], ['🔴', '🟠'], ['⏰', '⏲️'], ['😺', '😸'], ['🌲', '🌳'],
  ['😐', '😑'], ['🐭', '🐹'], ['🍋', '🍌'], ['⭐', '🌟'], ['🐢', '🦎'], ['🚗', '🚙'], ['🔵', '🟣'], ['🙂', '🙃'], ['🌸', '🌺'], ['🐻', '🐨']];
// „Prebroj bombe“: slične okrugle stvari između bombi.
const LOOKALIKES = ['⚫', '🎱', '🥥', '🫐', '🍒', '🌑', '🖤'];
const SPELL = () => byLang({ sr: ['BUM', 'TRAS', 'PUF', 'BOMBA', 'FITILJ', 'BAM', 'DUM', 'KABUM'], en: ['BOOM', 'BANG', 'POOF', 'BOMB', 'FUSE', 'KABOOM', 'BLAST', 'POP'] });
const ARROWS = { up: '⬆️', down: '⬇️', left: '⬅️', right: '➡️' };
const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };
const PUMP_MAX = 12;
const COOL_MS = 1500;

const rand = (min, max) => min + Math.random() * (max - min);
const randInt = (min, max) => Math.floor(rand(min, max + 1));
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// Žive bombe (one koje još nisu pukle).
const liveBombs = (g) => (g.bombs ?? []).filter((b) => !b.gone);
export const bombOf = (g, id) => liveBombs(g).find((b) => b.holder === id) ?? null;

// Kome sme da se baci: povezani igrači iz runde, osim sebe i onih koji već drže (drugu) bombu —
// i osim onoga ko ti ju je upravo dao, ALI samo ako postoji još neko (isto pravilo na telefonu i na glavnom ekranu).
// „Samo u krug“: jedino sledeći u krugu (preskaču se oni koji nisu tu).
export function throwTargets(g, players, holder) {
  const bomb = bombOf(g, holder);
  const ok = players.filter((p) => p.connected && p.id !== holder && g.ids.includes(p.id) && !bombOf(g, p.id));
  if (g.twist === 'ring' && g.ring?.length) {
    const start = g.ring.indexOf(holder);
    for (let k = 1; k <= g.ring.length; k++) {
      const next = ok.find((p) => p.id === g.ring[(start + k) % g.ring.length]);
      if (next) return { targets: [next], blocked: null };
    }
    return { targets: [], blocked: null };
  }
  const from = bomb?.from;
  const blocked = ok.length > 1 && ok.some((p) => p.id === from) ? from : null;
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
  const pool = POOL.filter((t) => !t.min || ids.length >= t.min);
  ctx.state.game = {
    id: 'bomb',
    nonce: Math.random().toString(36).slice(2, 7),
    round: 0,
    rounds: ROUNDS,
    step: 'intro',
    ids,
    first: pick(ids),
    twist: 'classic',
    bombs: [],
    heat: 0,
    passes: {},
    booms: [],
    ring: null,
    _twists: pickTwists('bomb', pool, ROUNDS).map((t) => t.id),
    _fuses: [], // tajna: početak, dužina, pragovi vrućine — za svaku bombu
  };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  g.ids = ctx.activePlayers().map((p) => p.id);
  g.twist = g._twists[g.round - 1] ?? 'classic';
  if (g.twist === 'two' && g.ids.length < 5) g.twist = 'classic';
  // Prva runda: onaj najavljen na uvodu. Posle: nasumično, ali ne poslednja žrtva.
  const lastVictims = g.booms.map((b) => b.id);
  const fresh = shuffle(g.ids.filter((id) => !lastVictims.includes(id)));
  const holders = [];
  if (g.round === 1 && g.ids.includes(g.first)) holders.push(g.first);
  for (const id of [...fresh, ...shuffle(g.ids)]) if (holders.length < (g.twist === 'two' ? 2 : 1) && !holders.includes(id)) holders.push(id);
  g.bombs = holders.map((holder, k) => ({ k, holder, from: null, seq: 1, heat: 0 }));
  g.ring = g.twist === 'ring' ? shuffle(g.ids) : null;
  g.heat = 0;
  g.passes = {};
  g.booms = [];
  g.step = 'live';
  g.token = `${g.nonce}:${g.round}`;
  const now = performance.now();
  g._fuses = g.bombs.map(() => ({ start: now, length: pickFuse(g.twist) * ctx.speed, nextTick: now, steps: heatSteps() }));
  ctx.broadcast();
  loop(ctx, g.token);
}

function loop(ctx, token) {
  const g = ctx.state.game;
  if (!g || g.step !== 'live' || g.token !== token) return;
  const now = performance.now();
  let changed = false;

  for (const bomb of liveBombs(g)) {
    // Ako je onaj sa bombom otišao, bomba skače na nekog drugog.
    if (!ctx.player(bomb.holder)?.connected) {
      const others = ctx.activePlayers().map((p) => p.id).filter((id) => g.ids.includes(id) && !bombOf(g, id));
      if (others.length) {
        bomb.holder = pick(others);
        bomb.from = null;
        bomb.seq += 1;
        changed = true;
      }
    }
    const fuse = g._fuses[bomb.k];
    const progress = (now - fuse.start) / fuse.length;
    if (progress >= 1) {
      explode(ctx, bomb.k);
      if (g.step !== 'live') return;
      changed = true;
      continue;
    }
    // „Tihi fitilj“: bez vrućine i bez tiktakanja.
    const heat = g.twist === 'silent' ? 0 : fuse.steps.filter((at) => progress >= at).length;
    if (heat !== bomb.heat) { bomb.heat = heat; changed = true; }
    if (g.twist !== 'silent' && now >= fuse.nextTick) {
      ctx.sound('tick');
      fuse.nextTick = now + TICK_MS[heat] * rand(0.8, 1.2) * ctx.speed;
    }
  }
  const heat = Math.max(0, ...liveBombs(g).map((b) => b.heat));
  if (heat !== g.heat) { g.heat = heat; changed = true; }
  if (changed) ctx.broadcast();
  ctx.after(80, () => loop(ctx, token));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (!['pass', 'overload'].includes(type) || !g || g.step !== 'live') return;
  if (payload.nonce !== g.nonce || payload.round !== g.round) return;
  const bomb = liveBombs(g).find((b) => b.k === payload.k);
  if (!bomb || bomb.holder !== from || payload.seq !== bomb.seq) return;
  if (type === 'overload') return explode(ctx, bomb.k, 'overload'); // prenapumpao/la — puca odmah
  // Isto pravilo kao na telefonu: nema vraćanja odmah nazad, osim ako nema nikog drugog.
  if (!throwTargets(g, ctx.state.players, from).targets.some((p) => p.id === payload.to)) return;
  const target = ctx.player(payload.to);

  g.passes[from] = (g.passes[from] ?? 0) + 1;
  bomb.from = from;
  bomb.holder = target.id;
  bomb.seq += 1;
  ctx.sound('pass');
  ctx.broadcast();
}

// Bomba `k` puca kod onoga ko je drži: on −2, svi ostali +1. Kad puknu sve bombe — kraj runde.
function explode(ctx, k, why = 'fuse') {
  const g = ctx.state.game;
  const bomb = g.bombs[k];
  if (!bomb || bomb.gone || g.step !== 'live') return;
  bomb.gone = true;
  g.booms.push({ id: bomb.holder, why, k });
  for (const p of ctx.state.players) {
    if (!g.ids.includes(p.id)) continue;
    p.score += p.id === bomb.holder ? -2 : 1;
  }
  ctx.sound('boom');
  if (liveBombs(g).length) { ctx.broadcast(); return; }
  ctx.clearTimers();
  g.step = 'boom';
  g.heat = 0;
  ctx.broadcast();
  ctx.after(5500, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

export function renderHost(ctx) {
  const { state } = ctx;
  const g = state.game;

  if (g.step === 'intro') {
    const first = ctx.player(g.first);
    return `
      <section class="game-intro">
        <div class="huge">${bombArt({ heat: 1 })}</div>
        <h1>${meta.name}</h1>
        <p class="rules">${meta.rules}</p>
        <p class="muted">${L(`${g.rounds} runde · fitilj je svaki put drugačiji · prvu bombu dobija`, `${g.rounds} rounds · a different fuse every time · first bomb goes to`)} ${first?.avatar ?? ''} <b>${esc(first?.name ?? '?')}</b> 😬</p>
      </section>`;
  }

  const roundLabel = `<div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>`;

  if (g.step === 'boom') {
    const victims = g.booms.map((b) => ({ ...b, p: ctx.player(b.id) }));
    const [topId, topCount] = Object.entries(g.passes).sort((a, b) => b[1] - a[1])[0] ?? [];
    const top = ctx.player(topId);
    const ranked = [...state.players].sort((a, b) => b.score - a.score);
    // Žrtve: čađava lica (avatar pocrni i dimi se).
    const names = victims.map((v) => `<span class="boom-victim">${sootFace(v.p?.avatar ?? '❔')} ${esc(v.p?.name ?? '?')}</span>`).join(`<small>${L(' i ', ' and ')}</small>`);
    return `
      <section class="bomb-boom">
        <div class="flash"></div>
        ${roundLabel}
        <div class="boom-emoji">${boomArt(L('BUM!', 'BOOM!'))}</div>
        <h1 class="boom-names">${names}</h1>
        ${victims.some((v) => v.why === 'overload') ? `<p class="rules">${L('🎈 Prenapumpao/la je bombu! 😂', '🎈 Overpumped the bomb! 😂')}</p>` : ''}
        <p class="rules">${victims.length > 1 ? L('svako', 'each') : esc(victims[0]?.p?.name ?? '?')} <span class="pts minus">−2</span> · ${L('svi ostali', 'everyone else')} <span class="pts plus">+${victims.length}</span></p>
        ${top ? `<p class="muted">${L('Najbrže ruke', 'Fastest hands')}: ${top.avatar} ${esc(top.name)} (${L(`${topCount}× bacio/la`, `${topCount}× thrown`)})</p>` : ''}
        <div class="scoreboard">
          ${ranked.map((p) => `<span class="score-chip">${p.avatar} ${esc(p.name)} <b>${p.score}</b></span>`).join('')}
        </div>
      </section>`;
  }

  const live = liveBombs(g);
  // Igrači stoje u jednom redu (jednake kolone), pa se zna gde je ko — bomba može da PRELETI od jednog do drugog.
  const order = g.ring ?? g.ids;
  const at = (id) => `${(((order.indexOf(id) + 0.5) / order.length) * 100).toFixed(2)}%`;
  const chips = order.map((id) => {
    const p = ctx.player(id);
    const mine = live.find((b) => b.holder === id);
    const boomed = g.booms.some((b) => b.id === id);
    return `
      <li class="player-chip ${mine ? 'has-bomb' : ''} ${boomed ? 'sooty' : ''} ${p?.connected ? '' : 'away'}">
        <span class="avatar">${p?.avatar ?? '❔'}</span>
        <span class="name">${esc(p?.name ?? '?')}</span>
        ${mine ? `<span class="bomb-mini" data-key="m${mine.k}:${mine.seq}">${bombArt({ heat: mine.heat })}</span>` : boomed ? '<span class="chip-soot" aria-hidden="true"><i></i><i></i><i></i></span>' : ''}
      </li>`;
  }).join('');
  // Let bombe: od onoga ko je bacio do onoga ko je uhvatio (nov element za svako bacanje → animacija krene jednom).
  // Na početku runde (ili kad bomba „skoči“ jer je neko otišao) pada odozgo.
  const flights = live.filter((b) => order.includes(b.holder)).map((b) => {
    const thrown = b.from && order.includes(b.from);
    const hop = thrown ? Math.abs(order.indexOf(b.holder) - order.indexOf(b.from)) : 0;
    return `<div class="bomb-fly ${thrown ? '' : 'drop'}" data-key="f${g.round}:${b.k}:${b.seq}" style="--fx:${at(thrown ? b.from : b.holder)}; --tx:${at(b.holder)}; --hop:${hop}"><i><b>${bombArt({ heat: b.heat })}</b></i></div>`;
  }).join('');
  const giver = live.length === 1 ? ctx.player(live[0].from) : null;
  // Prva bomba je pukla, druga još gori („Dve bombe“).
  const last = g.booms[g.booms.length - 1];
  const splash = last ? `<div class="statue-splash bomb-splash" data-seq="b${g.booms.length}"><span class="drops">${boomArt(L('BUM!', 'BOOM!'))}</span><b>${sootFace(ctx.player(last.id)?.avatar ?? '')} ${esc(ctx.player(last.id)?.name ?? '?')}</b><span>−2 · ${L('druga bomba još gori!', 'the other bomb is still lit!')}</span></div>` : '';
  // Velika bomba: lice i fitilj prate „vrućinu“; pri svakom bacanju poskoči (nov element po bacanju). Ispod nje piše kod koga je.
  const big = live.map((b) => {
    const holder = ctx.player(b.holder);
    return `
      <div class="bm-col">
        <div class="bm-toss h${b.heat}" data-key="t${g.round}:${b.k}:${b.seq}" aria-hidden="true"><div class="bm-wob"><div class="bm-sq">${bombArt({ heat: b.heat })}</div></div></div>
        <h1 class="bomb-holder" data-key="${b.k}:${b.seq}">${L('Kod', 'Holding')}: ${holder?.avatar ?? ''} ${esc(holder?.name ?? '?')}</h1>
      </div>`;
  }).join('');

  return `
    <section class="bomb-live heat-${g.heat} ${live.length > 1 ? 'two-bombs' : ''}">
      ${roundLabel}
      ${twistBadge(twistOf(g), true)}
      <div class="bomb-big bm-row">${big}</div>
      <p class="muted">${giver ? `← ${L('dobio/la od', 'got it from')} ${giver.avatar} ${esc(giver.name)}` : L('Bacaj, bacaj!', 'Throw it, throw it!')}</p>
      <div class="bomb-table" style="--cols:${order.length}">
        <ul class="player-row bomb-chips ${g.ring ? 'bomb-ring' : ''}">${chips}</ul>
        ${flights}
      </div>
      ${splash}
    </section>`;
}

// ---------------------------------------------------------------------------
// Telefon
// ---------------------------------------------------------------------------

// Zadatak: `level` 'easy' (kratak fitilj), 'normal' ili 'hard' (teški zadaci).
const TASKS = ['wire', 'wire', 'math', 'taps', 'pump', 'pump', 'odd', 'code', 'arrow', 'cool', 'order', 'count', 'spell', 'max', 'stroop'];
const EASY = ['taps', 'arrow', 'wire', 'odd', 'max', 'math'];
function makeTask(level = 'normal') {
  const hard = level === 'hard';
  const type = pick(level === 'easy' ? EASY : TASKS);
  if (type === 'pump') {
    // Pumpaj do zelenog polja. Svaki tap doda 1 ili 2 — ne znaš koliko. Preko vrha: BUM.
    const lo = randInt(5, hard ? 9 : 8);
    return { type, lo, hi: lo + (hard ? 1 : 2), level: 0 };
  }
  if (type === 'odd') {
    const [same, other] = shuffle(pick(ODD));
    const cells = hard ? 20 : 12;
    return { type, same, other, cells, at: randInt(0, cells - 1) };
  }
  if (type === 'code') {
    return { type, digits: Array.from({ length: hard ? 5 : randInt(3, 4) }, () => randInt(1, 9)), typed: 0 };
  }
  if (type === 'arrow') {
    const dir = pick(Object.keys(ARROWS));
    const flip = hard || Math.random() < 0.6;
    return { type, dir, flip, ans: flip ? OPPOSITE[dir] : dir };
  }
  if (type === 'cool') return { type, holdStart: 0, ms: hard ? 2600 : randInt(12, 20) * 100 };
  if (type === 'wire') {
    const set = shuffle(WIRES).slice(0, hard ? 6 : randInt(4, 5));
    const target = pick(set);
    const ink = pick(set.filter((w) => w !== target)); // reč je jedna boja, a napisana drugom 😈
    return { type, target: target.color, word: target.word(), ink: ink.color, order: shuffle(set).map((w) => w.color) };
  }
  if (type === 'math') {
    let text; let ans;
    if (hard) {
      const a = randInt(3, 9); const b = randInt(3, 9); const c = randInt(2, 9);
      text = `${a} × ${b} − ${c}`; ans = a * b - c;
    } else {
      const a = randInt(3, 15); const b = randInt(2, 9);
      const plus = Math.random() < 0.55;
      text = `${a} ${plus ? '+' : '−'} ${b}`; ans = plus ? a + b : a - b;
    }
    const options = new Set([ans]);
    while (options.size < 3) options.add(ans + pick([-3, -2, -1, 1, 2, 3, 10]));
    return { type, text, ans, options: shuffle([...options]) };
  }
  if (type === 'order') {
    const n = hard ? 9 : randInt(4, 6);
    return { type, n, pos: shuffle(Array.from({ length: 9 }, (_, i) => i)).slice(0, n), next: 1 };
  }
  if (type === 'count') {
    const bombs = hard ? randInt(8, 13) : randInt(3, 8);
    const others = hard ? randInt(6, 9) : randInt(3, 7);
    const items = shuffle([...Array(bombs).fill('💣'), ...Array.from({ length: others }, () => pick(LOOKALIKES))]);
    const options = shuffle([...new Set([bombs, bombs + pick([-2, -1]), bombs + pick([1, 2])])]);
    return { type, items, ans: bombs, options };
  }
  if (type === 'spell') {
    const words = SPELL();
    const word = pick(hard ? words.filter((w) => w.length >= 5) : words.filter((w) => w.length <= 5));
    return { type, word, letters: shuffle([...word].map((ch, i) => ({ ch, i }))), typed: 0 };
  }
  if (type === 'max') {
    const n = hard ? 9 : 6;
    const nums = new Set();
    while (nums.size < n) nums.add(randInt(hard ? 100 : 10, hard ? 999 : 99));
    const list = shuffle([...nums]);
    return { type, nums: list, ans: Math.max(...list) };
  }
  if (type === 'stroop') {
    const set = shuffle(INKS).slice(0, hard ? 6 : 4);
    // Svaka reč napisana tuđom bojom; tapni onu čije je MASTILO traženo.
    const inks = shuffle(set.map((x) => x.color));
    const words = set.map((w, i) => ({ word: w.word(), color: w.color, ink: inks[i] === w.color ? inks[(i + 1) % inks.length] : inks[i] }));
    const target = pick(words);
    return { type, words, ink: target.ink, inkWord: INKS.find((x) => x.color === target.ink).ink(), ans: target.color };
  }
  return { type: 'taps', need: hard ? randInt(12, 16) : randInt(6, 10), count: 0 };
}
const levelOf = (g) => (g.twist === 'short' ? 'easy' : g.twist === 'hard' ? 'hard' : 'normal');

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  const players = pc.state.players;
  const find = (pid) => players.find((p) => p.id === pid);

  if (g.step === 'intro') {
    const mine = g.first === id;
    return `
      <section class="tap-zone intro">
        <div class="huge">${bombArt({ heat: mine ? 2 : 0 })}</div>
        <h2>${meta.name}</h2>
        <p>${meta.rules}</p>
        <p class="${mine ? 'error' : 'muted'}">${mine ? L('Prva bomba je TVOJA. Spremi se! 😬', 'The first bomb is YOURS. Get ready! 😬') : L('Drži telefon u ruci!', 'Keep your phone in hand!')}</p>
      </section>`;
  }

  if (g.step === 'boom') {
    const me = g.booms.find((b) => b.id === id);
    const gain = g.booms.filter((b) => b.id !== id).length;
    return `
      <section class="tap-zone result ${me ? 'boom-me' : ''}">
        <div class="huge">${me ? boomArt(L('BUM!', 'BOOM!')) : '😅'}</div>
        <h2>${me ? (me.why === 'overload' ? L('BUM! Prenapumpao/la si! 🎈', 'BOOM! You overpumped it! 🎈') : L('BUM! Kod tebe je puklo.', 'BOOM! It blew up on you.')) : L('Preživeo/la si!', 'You survived!')}</h2>
        <p class="pts-big">${me ? `${gain ? `+${gain} ` : ''}−2` : `+${gain}`}</p>
      </section>`;
  }

  // --- traje runda ---
  const bomb = bombOf(g, id);
  const tw = twistOf(g);
  if (!bomb) {
    const live = liveBombs(g);
    const watched = live.map((b) => find(b.holder));
    const gave = live.some((b) => b.from === id);
    return `
      <section class="tap-zone bomb-watch">
        <div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>
        ${twistBadge(tw)}
        <p class="muted">${live.length > 1 ? L('Bombe su kod', 'The bombs are with') : L('Bomba je kod', 'The bomb is with')}</p>
        <div class="huge watch-bombs">${live.map((b, i) => `<span class="wb">${watched[i]?.avatar ?? '❔'}<i class="wb-bomb h${b.heat}">${bombArt({ heat: b.heat })}</i></span>`).join(' ')}</div>
        <h2>${watched.map((p) => esc(p?.name ?? '?')).join(L(' i ', ' & '))}</h2>
        <p class="muted">${gave ? L('Rešio/la si je se! 😎', 'Got rid of it! 😎') : L('Samo da ne dođe kod tebe…', 'Just pray it doesn’t come to you…')}</p>
        ${reactBar(L('Zezaj onoga sa bombom:', 'Tease the bomb holder:'))}
      </section>`;
  }

  // Bomba je kod mene. Novi zadatak za svako novo primanje bombe.
  const key = `${g.nonce}:${g.round}:${bomb.k}:${bomb.seq}`;
  if (local.key !== key) {
    local.key = key;
    local.task = g.twist === 'potato' ? null : makeTask(levelOf(g));
    local.solved = g.twist === 'potato'; // „Vruć krompir“: odmah biraš kome
    local.thrown = false;
    local.lockUntil = 0;
    navigator.vibrate?.([120, 60, 120]);
  }
  if (local.heat !== bomb.heat) {
    local.heat = bomb.heat;
    if (bomb.heat > 0) navigator.vibrate?.(Array.from({ length: bomb.heat * 2 }, () => 90));
  }

  let body;
  let view = 'task'; // za animaciju: koji deo zadatka se vidi
  if (local.thrown) {
    view = 'thrown';
    body = local.task?.level > PUMP_MAX ? `<div class="huge">${boomArt(L('BUM!', 'BOOM!'))}</div><h2>${L('Prenapumpano!', 'Overpumped!')}</h2>`
      : `<div class="huge fly bomb-away"><i>${bombArt({ heat: bomb.heat })}</i></div><h2>${L('Leti…', 'Flying…')}</h2>`;
  } else if (local.solved) {
    view = 'solved';
    const { targets, blocked } = throwTargets(g, players, id);
    body = `
      ${local.task ? snapArt(L('KLIK!', 'CLICK!')) : ''}
      <h2>${g.twist === 'ring' ? L('Dodaj sledećem!', 'Pass it on!') : L('Kome je baciš?', 'Who gets it?')}</h2>
      <div class="throw-grid ${targets.length === 1 ? 'one' : ''}">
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
    body = renderTask(local.task, bomb.heat, local);
  }

  return `
    <section class="tap-zone bomb-holder-phone heat-${bomb.heat}">
      <div class="bomb-banner"><i class="bb-bomb">${bombArt({ heat: bomb.heat })}</i> ${L('BOMBA JE KOD TEBE!', 'YOU’VE GOT THE BOMB!')}</div>
      ${g.twist !== 'classic' ? `<div class="bomb-tw">${tw.emoji} ${tw.name}</div>` : ''}
      <div class="bomb-task view-${view}" style="--since:${since(local, 'bomb-task', `${key}:${view}:${view === 'task' ? local.task?.type : ''}`)}">${body}</div>
    </section>`;
}

function renderTask(task, heat = 0, local = {}) {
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
      <div class="odd-grid ${task.cells > 12 ? 'many' : ''}">
        ${Array.from({ length: task.cells ?? 12 }, (_, i) => `<button class="odd-cell" data-bomb="odd" data-v="${i}">${i === task.at ? task.other : task.same}</button>`).join('')}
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
      <button class="cool-btn ${holding ? 'holding' : ''}" data-bomb="cool" style="--cool:${task.ms ?? COOL_MS}ms">🧊<span class="cool-bar"><i></i></span></button>`;
  }
  if (task.type === 'order') {
    const cells = Array.from({ length: 9 }, (_, slot) => {
      const num = task.pos.indexOf(slot) + 1;
      if (!num) return '<span class="order-cell empty"></span>';
      return `<button class="order-cell ${num < task.next ? 'done' : ''}" data-bomb="order" data-v="${num}">${num}</button>`;
    }).join('');
    return `<h2>${L(`Tapni redom 1 → ${task.n}`, `Tap in order 1 → ${task.n}`)}</h2><div class="order-grid">${cells}</div>`;
  }
  if (task.type === 'count') {
    return `
      <h2>${L('Koliko ima 💣?', 'How many 💣?')}</h2>
      <div class="count-grid">${task.items.map((e) => `<span>${e}</span>`).join('')}</div>
      <div class="options">${task.options.map((o) => `<button class="option" data-bomb="opt" data-v="${o}">${o}</button>`).join('')}</div>`;
  }
  if (task.type === 'spell') {
    return `
      <h2>${L('Složi', 'Spell')}: <span class="code-digits">${[...task.word].map((ch, i) => `<b class="${i < task.typed ? 'done' : ''}">${ch}</b>`).join('')}</span></h2>
      <div class="keypad spell-pad">
        ${task.letters.map((l) => `<button class="key ${l.i < task.typed ? 'used' : ''}" data-bomb="letter" data-v="${l.i}" ${l.i < task.typed ? 'disabled' : ''}>${l.ch}</button>`).join('')}
      </div>`;
  }
  if (task.type === 'max') {
    return `
      <h2>${L('Tapni NAJVEĆI broj', 'Tap the BIGGEST number')}</h2>
      <div class="options max-grid">${task.nums.map((o) => `<button class="option" data-bomb="opt" data-v="${o}">${o}</button>`).join('')}</div>`;
  }
  if (task.type === 'stroop') {
    return `
      <h2>${L('Tapni reč napisanu', 'Tap the word written in')} <span class="ink ink-${task.ink}">${task.inkWord}</span> ${L('bojom', '')}</h2>
      <div class="stroop-grid">${task.words.map((w) => `<button class="stroop-word ink-${w.ink}" data-bomb="stroop" data-v="${w.color}" data-ink="${w.ink}">${w.word}</button>`).join('')}</div>`;
  }
  return `
    <h2>${L(`Tapni bombu ${task.need}×`, `Tap the bomb ${task.need}×`)}</h2>
    <button class="tap-bomb" data-bomb="tap"><i class="tb-art" style="--fx0:${since(local, 'bomb-tap', task.count)}">${bombArt({ heat })}</i><span>${task.count}/${task.need}</span></button>`;
}

export function playerTap(pc, event) {
  const el = event?.target?.closest?.('[data-bomb]');
  const g = pc.state.game;
  const bomb = g && bombOf(g, pc.id);
  if (!el || !g || g.step !== 'live' || !bomb) return;
  const { local } = pc;
  if (local.thrown || local.lockUntil > performance.now()) return;
  const task = local.task;
  const value = el.dataset.v;
  const msg = { nonce: g.nonce, round: g.round, k: bomb.k, seq: bomb.seq };

  const solved = () => { local.solved = true; navigator.vibrate?.(30); pc.render(); };
  const wrong = () => {
    local.lockUntil = performance.now() + 1200;
    local.task = makeTask(levelOf(g));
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
        pc.send('overload', msg);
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
    case 'letter':
      // Isto slovo može biti dvaput u reči — važi bilo koje sa istim slovom.
      if (task.letters.find((l) => l.i === Number(value))?.ch !== task.word[task.typed]) return wrong();
      // Označi baš to dugme kao iskorišćeno: zameni mu indeks sa onim na redu.
      {
        const a = task.letters.find((l) => l.i === Number(value));
        const b = task.letters.find((l) => l.i === task.typed);
        if (a && b && a !== b) [a.i, b.i] = [b.i, a.i];
      }
      task.typed += 1;
      navigator.vibrate?.(10);
      return task.typed >= task.word.length ? solved() : pc.render();
    case 'order':
      if (Number(value) < task.next) return undefined; // već tapnut
      if (Number(value) !== task.next) return wrong();
      task.next += 1;
      navigator.vibrate?.(10);
      return task.next > task.n ? solved() : pc.render();
    case 'stroop':
      return el.dataset.ink === task.ink ? solved() : wrong();
    case 'arrow':
      return value === task.ans ? solved() : wrong();
    case 'cool': {
      const started = performance.now();
      task.holdStart = started;
      el.classList.add('holding'); // bez ponovnog crtanja — da prst ostane „na“ istom dugmetu
      setTimeout(() => {
        // Još drži isti pritisak? Ohlađeno.
        if (local.task === task && task.holdStart === started) { task.holdStart = 0; solved(); }
      }, task.ms ?? COOL_MS);
      return undefined;
    }
    case 'tap':
      task.count += 1;
      navigator.vibrate?.(10);
      return task.count >= task.need ? solved() : pc.render();
    case 'throw': {
      local.thrown = true;
      pc.send('pass', { ...msg, to: value });
      pc.render();
      // Ako glavni ekran odbije bacanje (npr. meta je upravo otišla), vrati izbor.
      const key = local.key;
      setTimeout(() => {
        if (local.key === key && bombOf(pc.state.game ?? {}, pc.id)) {
          local.thrown = false;
          pc.render();
        }
      }, 1500);
      return undefined;
    }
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
