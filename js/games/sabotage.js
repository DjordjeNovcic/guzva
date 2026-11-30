// 🕵️ Saboter
// Svake runde jedan igrač je tajni saboter (samo on to zna, uloga mu stiže privatno).
// Ostali rešavaju brze zadatke: na TV-u piše boja (namerno drugom bojom napisana), a na
// telefonu tapneš to dugme. Saboter za to vreme kvari ekrane drugima: zamrzne, izmeša,
// smanji ili okrene naopačke. Na kraju svi glasaju ko je bio saboter.
//
// Svi telefoni izgledaju ISTO (da se ništa ne vidi preko ramena): ulogu vidiš samo dok držiš
// prst na ekranu, saboter ima iste boje kao svi (njegovi odgovori se ne broje), a svoje moći
// otvara dugim pritiskom na prazan deo ekrana — iskoče na tren, pa nestanu.
//
// Poeni po rundi: bar 5/6 tačnih +1 · pogodio/la sabotera +2 ·
// saboter +1 po sabotaži (najviše +3) i +3 ako se izvuče.
import { esc, shuffle } from '../ui.js';
import { L } from '../i18n.js';
import { REVEAL_STEP, reactBar, resultsAttrs, revealSound } from './common.js';

export const meta = {
  id: 'sabotage',
  get name() { return L('Saboter', 'Saboteur'); },
  emoji: '🕵️',
  min: 3,
  get rules() {
    return L(
      'Jedan od vas je <b>tajni saboter</b> i kvari ekrane ostalima dok rešavaju zadatke. Na kraju runde — <b>glasajte ko je to bio</b>. Svi telefoni izgledaju isto: ulogu vidiš dok držiš prst, a saboter moći otvara <b>dugim pritiskom</b>. (I TV ponekad nasumično sabotira 😈)',
      'One of you is a <b>secret saboteur</b>, messing up everyone else\'s screens while they solve tasks. At the end of the round — <b>vote on who it was</b>. All phones look the same: hold your finger to see your role, and the saboteur opens their powers with a <b>long press</b>. (The TV also sabotages people at random 😈)',
    );
  },
};

const TASKS = 6;
const TASK_MS = 3800;
const VOTE_MS = 20000;
const COOLDOWN = 3500;
const MAX_SABOTAGE = 5;
const TASK_GOAL = 5; // toliko tačnih od 6 za +1
const CATCH = 2;
const ESCAPE = 3;
const SAB_CAP = 3; // najviše poena za sabotaže po rundi
const HOLD_MS = 600; // dug pritisak za moći
const PANEL_MS = 3500; // koliko moći ostaju otvorene bez dodira
const COLORS = [
  { id: 'red', get word() { return L('CRVENA', 'RED'); } },
  { id: 'blue', get word() { return L('PLAVA', 'BLUE'); } },
  { id: 'green', get word() { return L('ZELENA', 'GREEN'); } },
  { id: 'yellow', get word() { return L('ŽUTA', 'YELLOW'); } },
  { id: 'purple', get word() { return L('LJUBIČASTA', 'PURPLE'); } },
  { id: 'orange', get word() { return L('NARANDŽASTA', 'ORANGE'); } },
];
export const POWERS = {
  freeze: { emoji: '🧊', get name() { return L('Zamrzni', 'Freeze'); }, ms: 1800, get tv() { return L('je zamrznut/a!', 'is frozen!'); } },
  shuffle: { emoji: '🌀', get name() { return L('Izmešaj', 'Shuffle'); }, ms: 3000, get tv() { return L('ima izmešana dugmad!', 'has shuffled buttons!'); } },
  shrink: { emoji: '🔍', get name() { return L('Smanji', 'Shrink'); }, ms: 3000, get tv() { return L('ima mikro dugmad!', 'has tiny buttons!'); } },
  flip: { emoji: '🙃', get name() { return L('Obrni', 'Flip'); }, ms: 3500, get tv() { return L('gleda naopačke!', 'is upside down!'); } },
};

const pick = (list) => list[Math.floor(Math.random() * list.length)];
// Koliko traje otkrivanje glasova red po red, pre nego što se pokaže saboter.
const unmaskAt = (n) => 250 + Math.min(n, 10) * REVEAL_STEP;

// ---------------------------------------------------------------------------
// Glavni ekran
// ---------------------------------------------------------------------------

export function start(ctx) {
  const ids = ctx.activePlayers().map((p) => p.id);
  // Saboter se bira nasumično SVAKE runde — može isti dvaput zaredom, a neko nijednom,
  // pa se ne može zaključiti „ostao je još samo on“.
  ctx.state.game = {
    id: 'sabotage',
    nonce: Math.random().toString(36).slice(2, 7),
    round: 0,
    rounds: 4,
    speed: ctx.speed,
    step: 'intro',
    ids,
    task: null,
    effects: {},
    alert: null,
    votes: {}, // javno tek na otkrivanju
    voted: {}, // ko je glasao (ne i za koga)
    _votes: {},
    reveal: null,
    // Tajne (samo glavni ekran): ko je saboter po rundama, sabotaže, tačni odgovori.
    _order: [],
    _uses: 0,
    _lastUse: 0,
    _right: {},
    _answered: {},
  };
  ctx.broadcast();
  ctx.after(7000, () => nextRound(ctx));
}

const saboteur = (g) => g._order[g.round - 1];

// Uloga ide privatno (na početku runde i kad telefon pita — npr. posle osvežavanja).
function sendRole(ctx, id) {
  const g = ctx.state.game;
  ctx.sendTo(id, 'role', { nonce: g.nonce, round: g.round, saboteur: id === saboteur(g) });
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  g.ids = ctx.activePlayers().map((p) => p.id);
  // Nasumično, ali isti igrač najviše dva puta zaredom (inače bi ga brzo provalili).
  const [prev1, prev2] = [g._order[g.round - 2], g._order[g.round - 3]];
  const candidates = prev1 && prev1 === prev2 && g.ids.length > 1 ? g.ids.filter((id) => id !== prev1) : g.ids;
  g._order[g.round - 1] = pick(candidates);
  Object.assign(g, { _uses: 0, _lastUse: 0, _right: {}, _answered: {}, task: null, effects: {}, alert: null, votes: {}, voted: {}, _votes: {}, reveal: null, step: 'secret' });
  ctx.broadcast();
  for (const id of g.ids) sendRole(ctx, id);
  ctx.after(6000, () => nextTask(ctx, g.round, 1));
}

function nextTask(ctx, round, n) {
  const g = ctx.state.game;
  if (g.round !== round) return;
  if (n > TASKS) return startVote(ctx, round);
  const target = pick(COLORS);
  const ink = pick(COLORS.filter((c) => c !== target));
  g.step = 'tasks';
  g.task = { n, total: TASKS, seq: `${round}:${n}`, color: target.id, word: target.word, ink: ink.id };
  g._answered = {};
  ctx.sound('pass');
  ctx.broadcast();
  // Mamac: TV ponekad sam sabotira nekog (često baš sabotera), pa „nikad dirnut“ ne znači „kriv“.
  if (Math.random() < 0.55) {
    const victim = Math.random() < 0.5 ? saboteur(g) : pick(g.ids);
    ctx.after(400 + Math.random() * (TASK_MS - 1200), () => {
      if (g.round !== round || g.task?.n !== n) return;
      applyEffect(ctx, victim, pick(Object.keys(POWERS)));
    });
  }
  ctx.after(TASK_MS, () => nextTask(ctx, round, n + 1));
}

function startVote(ctx, round) {
  const g = ctx.state.game;
  g.step = 'vote';
  g.task = null;
  g.effects = {};
  g.alert = null;
  g.votes = {};
  g.voted = {};
  g._votes = {};
  ctx.sound('fake');
  ctx.broadcast();
  ctx.after(VOTE_MS, () => reveal(ctx, round));
  // Ako neko izađe usred glasanja, ne čekamo ceo tajmer na njegov glas.
  const check = () => {
    if (g.round !== round || g.step !== 'vote') return;
    if (allVoted(ctx)) reveal(ctx, round);
    else ctx.after(1000, check);
  };
  ctx.after(1000, check);
}

const allVoted = (ctx) => {
  const g = ctx.state.game;
  return g.ids.every((id) => id in g._votes || !ctx.player(id)?.connected);
};

let effectSeq = 0;
function applyEffect(ctx, target, powerKey) {
  const g = ctx.state.game;
  effectSeq += 1;
  g.effects[target] = { power: powerKey, seq: `${g.nonce}:${effectSeq}`, ms: POWERS[powerKey].ms };
  g.alert = { target, power: powerKey, seq: effectSeq };
  ctx.sound('out');
  ctx.broadcast();
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (!g || payload.nonce !== g.nonce || payload.round !== g.round || !g.ids.includes(from)) return;
  const sab = saboteur(g);

  if (type === 'need-role' && g.step !== 'intro') return sendRole(ctx, from);

  // Odgovor: svi mogu da tapnu (i saboter — da mu telefon izgleda isto), ali saboteru se ne broji.
  // Ko je odgovorio i da li tačno — zna samo taj telefon (TV to ne pokazuje).
  if (type === 'ans' && g.step === 'tasks' && g.task && payload.seq === g.task.seq && !(from in g._answered)) {
    const ok = payload.color === g.task.color;
    g._answered[from] = ok;
    if (ok && from !== sab) g._right[from] = (g._right[from] ?? 0) + 1;
    ctx.sendTo(from, 'sab-ans', { nonce: g.nonce, round: g.round, seq: g.task.seq, ok });
    return;
  }

  if (type === 'sabotage' && g.step === 'tasks' && from === sab) {
    const power = POWERS[payload.power];
    const target = payload.target;
    const now = performance.now();
    const ack = (ok) => ctx.sendTo(from, 'sab-ack', { nonce: g.nonce, round: g.round, ok, uses: g._uses, cool: Math.max(0, COOLDOWN * ctx.speed - (now - g._lastUse)) });
    if (!power || !g.ids.includes(target) || target === sab) return ack(false);
    if (g._uses >= MAX_SABOTAGE || now - g._lastUse < COOLDOWN * ctx.speed) return ack(false);
    g._uses += 1;
    g._lastUse = now;
    applyEffect(ctx, target, payload.power);
    return ack(true);
  }

  if (type === 'vote' && g.step === 'vote' && g.ids.includes(payload.on) && payload.on !== from && !(from in g._votes)) {
    // Za koga je ko glasao — tajna do otkrivanja (javno je samo da je glasao).
    g._votes[from] = payload.on;
    g.voted[from] = true;
    ctx.broadcast();
    if (allVoted(ctx)) reveal(ctx, g.round);
  }
}

function reveal(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'vote') return;
  ctx.clearTimers();
  const sab = saboteur(g);

  const tally = {};
  g.votes = { ...g._votes };
  for (const on of Object.values(g.votes)) tally[on] = (tally[on] ?? 0) + 1;
  const top = Math.max(0, ...Object.values(tally));
  const sabVotes = tally[sab] ?? 0;
  const caught = sabVotes > 0 && sabVotes === top;

  const gained = {};
  const add = (id, pts) => { if (pts) gained[id] = (gained[id] ?? 0) + pts; };
  for (const [id, n] of Object.entries(g._right)) if (n >= TASK_GOAL) add(id, 1);
  for (const [voter, on] of Object.entries(g.votes)) if (voter !== sab && on === sab) add(voter, CATCH);
  add(sab, Math.min(SAB_CAP, g._uses) + (caught ? 0 : ESCAPE));
  for (const [id, pts] of Object.entries(gained)) {
    const p = ctx.player(id);
    if (p) p.score += pts;
  }

  g.reveal = { saboteur: sab, caught, tally, gained, uses: g._uses, right: { ...g._right } };
  g.step = 'reveal';
  // Glasovi se otkrivaju red po red (tik), pa saboter — uz sirenu ili prasak.
  revealSound(ctx, g.ids.length);
  ctx.after(unmaskAt(g.ids.length) + 300, () => ctx.sound(caught ? 'end' : 'boom'));
  ctx.broadcast();
  ctx.after(unmaskAt(g.ids.length) + 6000, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

export function renderHost(ctx) {
  const g = ctx.state.game;
  const P = (id) => ctx.player(id);

  if (g.step === 'intro') {
    return `
      <section class="game-intro">
        <div class="huge">${meta.emoji}</div>
        <h1>${meta.name}</h1>
        <p class="rules">${meta.rules}</p>
        <p class="muted">${L(`${g.rounds} runde · bar ${TASK_GOAL}/${TASKS} tačnih +1 · pogodiš sabotera +${CATCH} · saboter +1 po sabotaži (do +${SAB_CAP}), +${ESCAPE} ako se izvuče<br>Ne pokazuj nikome svoj telefon 🤫`, `${g.rounds} rounds · ${TASK_GOAL}/${TASKS} right +1 · catch the saboteur +${CATCH} · saboteur +1 per sabotage (up to +${SAB_CAP}), +${ESCAPE} for getting away<br>Don't show your phone to anyone 🤫`)}</p>
      </section>`;
  }

  const label = `<div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>`;

  if (g.step === 'secret') {
    return `
      <section class="sab-live">
        ${label}
        <div class="huge">👆</div>
        <h1>${L('Drži prst na telefonu da vidiš ulogu', 'Hold your finger on your phone to see your role')}</h1>
        <p class="rules">${L('Krišom! Jedan od vas je upravo postao saboter…', 'Secretly! One of you just became the saboteur…')}</p>
      </section>`;
  }

  if (g.step === 'tasks') {
    const t = g.task;
    // Namerno NE pokazujemo ko je odgovorio: to zna samo telefon koji je odgovorio.
    const chips = g.ids.map((id) => {
      const p = P(id);
      const fx = g.effects[id];
      return `<li class="player-chip">
        <span class="avatar">${p?.avatar ?? '❔'}</span><span class="name">${esc(p?.name ?? '?')}</span>
        <span>${fx ? POWERS[fx.power].emoji : '🙂'}</span></li>`;
    }).join('');
    const alert = g.alert
      ? `<div class="sab-alert" data-seq="${g.alert.seq}">${POWERS[g.alert.power].emoji} ${esc(P(g.alert.target)?.name ?? '?')} ${POWERS[g.alert.power].tv}</div>`
      : '<div class="sab-alert empty"></div>';
    return `
      <section class="sab-live">
        ${label}
        <p class="muted">${L(`Zadatak ${t.n}/${t.total} · tapni na telefonu boju koja PIŠE`, `Task ${t.n}/${t.total} · tap the colour that's WRITTEN`)}</p>
        <div class="sab-word ink-${t.ink}" data-seq="${t.seq}" data-answer="${t.color}">${COLORS.find((c) => c.id === t.color)?.word ?? t.word}</div>
        <div class="sab-timer" style="animation-duration:${TASK_MS * ctx.speed}ms" data-seq="${t.seq}"></div>
        ${alert}
        <ul class="player-row">${chips}</ul>
      </section>`;
  }

  if (g.step === 'vote') {
    const voted = Object.keys(g.voted ?? {}).length;
    return `
      <section class="sab-live">
        ${label}
        <div class="huge">🗳️</div>
        <h1>${L('Ko je saboter?', 'Who\'s the saboteur?')}</h1>
        <p class="rules">${L('Glasajte na telefonu · glasalo', 'Vote on your phones · voted')}: <b>${voted}/${g.ids.length}</b></p>
        <ul class="player-row">${g.ids.map((id) => `<li class="player-chip ${g.voted?.[id] ? 'cashed' : ''}"><span class="avatar">${P(id)?.avatar}</span><span class="name">${esc(P(id)?.name ?? '?')}</span><span>${g.voted?.[id] ? '✅' : '🤔'}</span></li>`).join('')}</ul>
      </section>`;
  }

  // reveal: prvo glasovi red po red (najviše glasova poslednji), pa saboter
  const r = g.reveal;
  const sab = P(r.saboteur);
  const rows = g.ids
    .map((id) => ({ id, votes: r.tally[id] ?? 0, pts: r.gained[id] ?? 0 }))
    .sort((a, b) => b.votes - a.votes);
  const late = `style="--late:${unmaskAt(rows.length)}ms"`;
  return `
    <section class="sab-live sab-reveal">
      ${label}
      <p class="muted">${L('Glasovi…', 'The votes…')}</p>
      <ol ${resultsAttrs(rows.length)}>
        ${rows.map((row, i) => `
          <li class="result-row sab-vote-row" style="--i:${i}">
            <span class="place" title="${L('glasova', 'votes')}">${row.votes}×</span>
            <span class="avatar">${P(row.id)?.avatar ?? '❔'}</span>
            <span class="name">${esc(P(row.id)?.name ?? '?')} <span class="sab-late sab-badge" ${late}>${row.id === r.saboteur ? '🕵️' : r.right[row.id] >= TASK_GOAL ? `✅ ${r.right[row.id]}/${TASKS}` : ''}</span></span>
            <span class="muted">${g.votes[row.id] ? `🗳️ → ${P(g.votes[row.id])?.avatar ?? ''}` : L('nije glasao/la', 'didn\'t vote')}</span>
            <span class="pts sab-late ${row.pts > 0 ? 'plus' : ''}" ${late}>+${row.pts}</span>
          </li>`).join('')}
      </ol>
      <div class="sab-late sab-verdict" ${late}>
        <div class="sab-unmask"><span class="avatar">${sab?.avatar ?? '❔'}</span> ${esc(sab?.name ?? '?')} 🕵️</div>
        <h1 class="${r.caught ? 'caught' : 'escaped'}">${r.caught ? L('UHVAĆEN/A! 🚨', 'CAUGHT! 🚨') : L(`Izvukao/la se! 😎 (+${ESCAPE})`, `Got away with it! 😎 (+${ESCAPE})`)}</h1>
        <p class="muted">${L('Sabotaža u rundi', 'Sabotages this round')}: ${r.uses}</p>
      </div>
    </section>`;
}

// ---------------------------------------------------------------------------
// Telefon
// ---------------------------------------------------------------------------

export function onPrivate(pc, type, payload) {
  const g = pc.state?.game;
  const { local } = pc;
  if (type === 'role') {
    const before = local.role;
    local.role = { key: `${payload.nonce}:${payload.round}`, saboteur: !!payload.saboteur };
    if (g?.id === 'sabotage' && (before?.key !== local.role.key || before?.saboteur !== local.role.saboteur)) pc.render();
  }
  if (type === 'sab-ans') {
    local.result = { seq: payload.seq, ok: !!payload.ok };
    if (g?.id === 'sabotage') pc.render();
  }
  // Glavni ekran javlja koliko je sabotaža stvarno prošlo (i koliko još traje punjenje).
  if (type === 'sab-ack' && local.roundKey === `${payload.nonce}:${payload.round}`) {
    local.uses = payload.uses;
    local.coolUntil = performance.now() + (payload.cool ?? 0);
    if (g?.id === 'sabotage') pc.render();
    if (payload.cool) setTimeout(() => pc.render(), payload.cool + 30);
  }
}

function amSaboteur(pc) {
  const g = pc.state.game;
  const role = pc.local.role;
  return !!role && role.key === `${g.nonce}:${g.round}` && role.saboteur;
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

function askRole(pc) {
  const g = pc.state.game;
  const key = `${g.nonce}:${g.round}`;
  if (pc.local.role?.key === key || !mayAsk(pc, key)) return;
  pc.send('need-role', { nonce: g.nonce, round: g.round });
}

// Efekat sabotaže na mom telefonu: traje `ms` od trenutka kad je stigao.
function myEffect(pc) {
  const g = pc.state.game;
  const fx = g.effects?.[pc.id];
  const { local } = pc;
  if (fx && local.fxSeq !== fx.seq) {
    local.fxSeq = fx.seq;
    local.fx = { power: fx.power, until: performance.now() + fx.ms };
    navigator.vibrate?.([60, 40, 60, 40, 60]);
    setTimeout(() => pc.render(), fx.ms + 20);
    if (fx.power === 'shuffle') {
      clearInterval(local.shuffler);
      local.shuffler = setInterval(() => {
        if (!local.fx || performance.now() > local.fx.until) { clearInterval(local.shuffler); return; }
        local.order = shuffle(COLORS.map((c) => c.id));
        pc.render();
      }, 450);
    }
  }
  if (local.fx && performance.now() < local.fx.until) return local.fx.power;
  return null;
}

const panelOpen = (local) => local.panelUntil && performance.now() < local.panelUntil;

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  const P = (pid) => pc.state.players.find((p) => p.id === pid);
  const roundKey = `${g.nonce}:${g.round}`;
  if (local.roundKey !== roundKey) {
    local.roundKey = roundKey;
    local.voted = null;
    local.coolUntil = 0;
    local.fx = null;
    local.uses = 0;
    local.panelUntil = 0;
    local.peek = false;
  }

  if (g.step === 'intro') {
    return `
      <section class="tap-zone intro">
        <div class="huge">${meta.emoji}</div>
        <h2>${meta.name}</h2>
        <p>${meta.rules}</p>
        <p class="muted">${L('Drži telefon tako da ga niko ne vidi 🤫', 'Keep your phone where nobody can see it 🤫')}</p>
      </section>`;
  }

  if (!g.ids.includes(id)) {
    return `<section class="tap-zone intro"><div class="huge">🍿</div><h2>${L('Gledaj i sumnjaj', 'Watch and suspect')}</h2><p class="muted">${L('Igraš od sledeće runde', 'You\'re in from next round')}</p>${reactBar(L('Navijaj:', 'Cheer:'))}</section>`;
  }

  if (g.step !== 'reveal') askRole(pc);
  const sab = amSaboteur(pc);
  const hasRole = local.role?.key === roundKey;

  // Uloga: isti neutralan ekran za sve — tekst se vidi samo dok je prst na ekranu.
  if (g.step === 'secret') {
    const peek = local.peek;
    let body = `<div class="huge">👆</div><h2>${L('Drži prst ovde', 'Hold your finger here')}</h2><p class="muted">${L('…da vidiš svoju tajnu ulogu. Pustiš — nestane.', '…to see your secret role. Let go — it disappears.')}</p>`;
    if (peek && !hasRole) body = `<div class="huge">⏳</div><h2>${L('Čekaj…', 'Hold on…')}</h2><p class="muted">&nbsp;</p>`;
    else if (peek && sab) body = `<div class="huge">🕵️</div><h2>${L('Ti si SABOTER', 'You\'re the SABOTEUR')}</h2><p class="muted">${L('Tapkaj boje kao svi. Za moći <b>drži prst na praznom delu</b> ekrana.', 'Tap colours like everyone. For powers, <b>long-press an empty spot</b>.')}</p>`;
    else if (peek) body = `<div class="huge">🙂</div><h2>${L('Ti si igrač', 'You\'re a player')}</h2><p class="muted">${L('Rešavaj zadatke i <b>gledaj ko se čudno ponaša</b>.', 'Solve the tasks and <b>watch who\'s acting weird</b>.')}</p>`;
    return `<section class="tap-zone sab-phone secret ${peek ? 'peek' : ''}" data-sab="peek">${body}</section>`;
  }

  if (g.step === 'tasks') {
    const t = g.task;
    if (local.taskSeq !== t.seq) {
      local.taskSeq = t.seq;
      local.order = shuffle(COLORS.map((c) => c.id));
      local.answered = null;
    }
    const fx = myEffect(pc);
    const result = local.result?.seq === t.seq ? local.result.ok : null;
    const answer = result ?? local.answered;
    const inner = answer != null
      ? `<div class="sab-done ${answer === true ? 'ok' : answer === false ? 'out' : ''}">
          <div class="huge">${answer === true ? '✅' : answer === false ? '❌' : '⏳'}</div>
          <h2>${answer === true ? L('Tačno!', 'Correct!') : answer === false ? L('Pogrešno', 'Wrong') : L('Poslato…', 'Sent…')}</h2>
          <p class="muted">${L('Sledeći zadatak stiže…', 'Next task coming…')}</p>
        </div>`
      : `<div class="color-grid">
          ${local.order.map((c) => `<button class="color-btn c-${c}" data-sab="ans" data-v="${c}" aria-label="${c}"></button>`).join('')}
        </div>`;
    return `
      <section class="tap-zone sab-phone tasks fx-${fx ?? 'none'}">
        <p class="muted">${L('Zadatak', 'Task')} ${t.n}/${t.total} · ${pc.state.online ? L('boja piše gore na tabli', 'the colour is on the board above') : L('gledaj TV', 'watch the TV')} ⬆️</p>
        ${inner}
        ${fx === 'freeze' ? `<div class="freeze-overlay">🧊<br>${L('Zamrznut/a si!', 'You\'re frozen!')}</div>` : ''}
        <p class="fx-note">${fx ? `${POWERS[fx].emoji} ${L('Neko te sabotira!', 'Someone\'s sabotaging you!')}` : '&nbsp;'}</p>
      </section>
      ${panelOpen(local) ? renderPanel(pc, sab) : ''}`;
  }

  if (g.step === 'vote') {
    const mine = local.voted;
    if (mine || g.voted?.[id]) {
      return `
        <section class="tap-zone intro">
          <div class="huge">${P(mine)?.avatar ?? '🗳️'}</div>
          <h2>${mine ? `${L('Glas', 'Vote')}: ${esc(P(mine)?.name ?? '?')}` : L('Glasao/la si', 'You voted')}</h2>
          <p class="muted">${L('Čekamo ostale…', 'Waiting for the others…')}</p>
          ${reactBar(L('Navijaj:', 'Cheer:'))}
        </section>`;
    }
    return `
      <section class="tap-zone intro bet-zone">
        <h2>${L('Ko je saboter? 🕵️', 'Who\'s the saboteur? 🕵️')}</h2>
        <div class="throw-grid">
          ${g.ids.filter((pid) => pid !== id).map((pid) => `
            <button class="throw-target" data-sab="vote" data-v="${pid}">
              <span class="avatar">${P(pid)?.avatar ?? '❔'}</span><span class="name">${esc(P(pid)?.name ?? '?')}</span>
            </button>`).join('')}
        </div>
      </section>`;
  }

  // reveal — telefon kaže rezultat tek kad ga TV otkrije
  const r = g.reveal;
  const pts = r.gained[id] ?? 0;
  let big = '🤷'; let line = '';
  if (r.saboteur === id) { big = r.caught ? '🚨' : '😎'; line = r.caught ? L('Provalili su te!', 'They got you!') : L('Izvukao/la si se!', 'You got away with it!'); }
  else if (g.votes[id] === r.saboteur) { big = '🎯'; line = L('Pogodio/la si sabotera!', 'You caught the saboteur!'); }
  else { big = '🙈'; line = L(`Saboter je bio/la ${esc(P(r.saboteur)?.name ?? '?')}`, `The saboteur was ${esc(P(r.saboteur)?.name ?? '?')}`); }
  const tasks = r.saboteur === id ? '' : `<p class="muted">${L('Zadaci', 'Tasks')}: ${r.right[id] ?? 0}/${TASKS} ${(r.right[id] ?? 0) >= TASK_GOAL ? '✅ +1' : ''}</p>`;
  return `
    <section class="tap-zone result sab-phone-reveal" style="--late:${unmaskAt(g.ids.length)}ms">
      <div class="sab-drum"><div class="huge">🥁</div><h2>${L('Gledaj tablu…', 'Watch the board…')}</h2></div>
      <div class="sab-late-phone">
        <div class="huge">${big}</div>
        <h2>${line}</h2>
        ${tasks}
        <p class="pts-big">+${pts}</p>
      </div>
    </section>`;
}

// Moći (samo saboter) ili poruka „nisi saboter“ — iskoče posle dugog pritiska i same se sklone.
function renderPanel(pc, sab) {
  const g = pc.state.game;
  const { local, id } = pc;
  if (!sab) {
    return `
      <div class="sab-panel">
        <div class="huge">🙂</div>
        <h2>${L('Nisi saboter', 'You\'re not the saboteur')}</h2>
        <p class="muted">${L('Rešavaj zadatke i pazi ko se čudno ponaša.', 'Solve tasks and watch who acts weird.')}</p>
        <button class="btn" data-sab="close">✖</button>
      </div>`;
  }
  const P = (pid) => pc.state.players.find((p) => p.id === pid);
  local.power ??= 'freeze';
  const left = MAX_SABOTAGE - (local.uses ?? 0);
  const cooling = local.coolUntil && performance.now() < local.coolUntil;
  return `
    <div class="sab-panel powers">
      <p class="muted">🕵️ ${L('Preostalo', 'Left')}: <b>${left}</b>${cooling ? L(' · ⏳ punjenje…', ' · ⏳ recharging…') : ''}</p>
      <div class="power-row">
        ${Object.entries(POWERS).map(([key, p]) => `
          <button class="power ${local.power === key ? 'on' : ''}" data-sab="power" data-v="${key}">${p.emoji}<span>${p.name}</span></button>`).join('')}
      </div>
      <div class="throw-grid">
        ${g.ids.filter((pid) => pid !== id).map((pid) => `
          <button class="throw-target ${cooling || left <= 0 ? 'dim' : ''}" data-sab="target" data-v="${pid}">
            <span class="avatar">${P(pid)?.avatar ?? '❔'}</span><span class="name">${esc(P(pid)?.name ?? '?')}</span>
          </button>`).join('')}
      </div>
      <button class="btn" data-sab="close">✖</button>
    </div>`;
}

function openPanel(pc, ms = PANEL_MS) {
  const { local } = pc;
  local.panelUntil = performance.now() + ms;
  clearTimeout(local.panelTimer);
  local.panelTimer = setTimeout(() => pc.render(), ms + 20);
  pc.render();
}

export function playerTap(pc, event) {
  const g = pc.state.game;
  if (!g) return;
  const { local } = pc;
  const btn = event?.target?.closest?.('[data-sab]');
  const base = { nonce: g.nonce, round: g.round };
  const what = btn?.dataset.sab;
  const value = btn?.dataset.v;

  // Uloga: vidi se dok je prst na ekranu.
  if (g.step === 'secret') {
    local.peek = true;
    pc.render();
    return;
  }

  if (g.step === 'tasks') {
    const sab = amSaboteur(pc);
    if (what === 'ans' && local.answered == null && !panelOpen(local)) {
      if (myEffect(pc) === 'freeze') { navigator.vibrate?.(150); return; }
      // Naopačke: samo je ekran okrenut, dodir je pošten.
      local.answered = 'sent';
      pc.send('ans', { ...base, seq: g.task.seq, color: value });
      pc.render();
      return;
    }
    if (what === 'close') { local.panelUntil = 0; pc.render(); return; }
    if (what === 'power' && sab) { local.power = value; openPanel(pc); return; }
    if (what === 'target' && sab) {
      if (myEffect(pc) === 'freeze' || (local.uses ?? 0) >= MAX_SABOTAGE) { navigator.vibrate?.(150); return; }
      if (local.coolUntil && performance.now() < local.coolUntil) { navigator.vibrate?.(100); return; }
      const cool = COOLDOWN * (g.speed ?? 1);
      local.coolUntil = performance.now() + cool; // glavni ekran potvrdi (sab-ack) i ispravi brojač
      pc.send('sabotage', { ...base, power: local.power ?? 'freeze', target: value });
      navigator.vibrate?.(30);
      local.panelUntil = 0; // moći se odmah sklone — da niko ne vidi preko ramena
      pc.render();
      return;
    }
    // Dug pritisak na prazan deo ekrana: saboteru moći, ostalima „nisi saboter“ (isti pokret za sve).
    if (!btn && !panelOpen(local)) {
      clearTimeout(local.holdTimer);
      local.holdTimer = setTimeout(() => {
        local.holdTimer = null;
        if (pc.state.game?.step !== 'tasks' || myEffect(pc) === 'freeze') return;
        navigator.vibrate?.(25);
        openPanel(pc);
      }, HOLD_MS);
    }
    return;
  }

  if (what === 'vote' && g.step === 'vote' && !local.voted) {
    local.voted = value;
    pc.send('vote', { ...base, on: value });
    pc.render();
  }
}

export function playerRelease(pc) {
  const { local } = pc;
  clearTimeout(local.holdTimer);
  local.holdTimer = null;
  if (local.peek) { local.peek = false; pc.render(); }
}
