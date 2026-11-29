// 🕵️ Saboter
// Svake runde jedan igrač je tajni saboter (samo on to zna, poruka mu stiže privatno).
// Ostali rešavaju brze zadatke: na TV-u piše boja (namerno drugom bojom napisana), a na
// telefonu tapneš to dugme. Saboter za to vreme kvari ekrane drugima: zamrzne, izmeša,
// smanji ili okrene naopačke. Na kraju svi glasaju ko je bio saboter.
//
// Poeni: tačan odgovor +1 · pogodio/la sabotera +2 · saboter +1 po sabotaži i +3 ako se izvukao.
import { esc, shuffle } from '../ui.js';
import { L } from '../i18n.js';

export const meta = {
  id: 'sabotage',
  get name() { return L('Saboter', 'Saboteur'); },
  emoji: '🕵️',
  min: 3,
  get rules() {
    return L(
      'Jedan od vas je <b>tajni saboter</b> i kvari ekrane ostalima dok rešavaju zadatke. Na kraju runde — <b>glasajte ko je to bio</b>. (I TV ponekad nasumično sabotira — da se saboter ne izvuče time što ga niko ne dira 😈)',
      'One of you is a <b>secret saboteur</b>, messing up everyone else\'s screens while they solve tasks. At the end of the round — <b>vote on who it was</b>. (The TV also sabotages people at random — so nobody gets off just because they were never hit 😈)',
    );
  },
};

const TASKS = 6;
const TASK_MS = 3800;
const VOTE_MS = 20000;
const COOLDOWN = 3500;
const MAX_SABOTAGE = 5;
const CATCH = 2;
const ESCAPE = 3;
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

// Tajna glavnog ekrana: ko je saboter u kojoj rundi.
let secret = { order: [], uses: 0, lastUse: 0 };

// ---------------------------------------------------------------------------
// Glavni ekran
// ---------------------------------------------------------------------------

export function start(ctx) {
  const ids = ctx.activePlayers().map((p) => p.id);
  // Saboter se bira nasumično SVAKE runde — može isti dvaput zaredom, a neko nijednom,
  // pa se ne može zaključiti „ostao je još samo on“.
  const rounds = 4;
  secret = { order: [], uses: 0, lastUse: 0 };
  ctx.state.game = {
    id: 'sabotage',
    nonce: Math.random().toString(36).slice(2, 7),
    round: 0,
    rounds,
    speed: ctx.speed,
    step: 'intro',
    ids,
    task: null,
    answers: {},
    effects: {},
    alert: null,
    votes: {},
    reveal: null,
  };
  ctx.broadcast();
  ctx.after(7000, () => nextRound(ctx));
}

const saboteur = (g) => secret.order[g.round - 1];

// Uloga ide privatno svakom telefonu (i ponovo na svakom koraku, za slučaj osvežavanja).
function sendRoles(ctx) {
  const g = ctx.state.game;
  for (const id of g.ids) {
    ctx.sendTo(id, 'role', { nonce: g.nonce, round: g.round, saboteur: id === saboteur(g) });
  }
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  g.ids = ctx.activePlayers().map((p) => p.id);
  // Nasumično, ali isti igrač najviše dva puta zaredom (inače bi ga brzo provalili).
  const [prev1, prev2] = [secret.order[g.round - 2], secret.order[g.round - 3]];
  const candidates = prev1 && prev1 === prev2 && g.ids.length > 1 ? g.ids.filter((id) => id !== prev1) : g.ids;
  secret.order[g.round - 1] = pick(candidates);
  secret.uses = 0;
  secret.lastUse = 0;
  g.task = null;
  g.answers = {};
  g.effects = {};
  g.alert = null;
  g.votes = {};
  g.reveal = null;
  g.taskPts = {};
  g.step = 'secret';
  ctx.broadcast();
  sendRoles(ctx);
  ctx.after(5000, () => nextTask(ctx, g.round, 1));
}

function nextTask(ctx, round, n) {
  const g = ctx.state.game;
  if (g.round !== round) return;
  if (n > TASKS) return startVote(ctx, round);
  const target = pick(COLORS);
  const ink = pick(COLORS.filter((c) => c !== target));
  g.step = 'tasks';
  g.task = { n, total: TASKS, seq: `${round}:${n}`, color: target.id, word: target.word, ink: ink.id };
  g.answers = {};
  ctx.sound('pass');
  ctx.broadcast();
  sendRoles(ctx);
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
  ctx.sound('fake');
  ctx.broadcast();
  ctx.after(VOTE_MS, () => reveal(ctx, round));
}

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

  if (type === 'ans' && g.step === 'tasks' && g.task && payload.seq === g.task.seq && from !== sab && !(from in g.answers)) {
    const ok = payload.color === g.task.color;
    g.answers[from] = ok;
    if (ok) g.taskPts[from] = (g.taskPts[from] ?? 0) + 1;
    ctx.broadcast();
    return;
  }

  if (type === 'sabotage' && g.step === 'tasks' && from === sab) {
    const power = POWERS[payload.power];
    const target = payload.target;
    const now = performance.now();
    if (!power || !g.ids.includes(target) || target === sab) return;
    if (secret.uses >= MAX_SABOTAGE || now - secret.lastUse < COOLDOWN * ctx.speed) return;
    secret.uses += 1;
    secret.lastUse = now;
    applyEffect(ctx, target, payload.power);
    return;
  }

  if (type === 'vote' && g.step === 'vote' && g.ids.includes(payload.on) && payload.on !== from && !(from in g.votes)) {
    g.votes[from] = payload.on;
    ctx.broadcast();
    if (g.ids.every((id) => id in g.votes || !ctx.player(id)?.connected)) reveal(ctx, g.round);
  }
}

function reveal(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'vote') return;
  ctx.clearTimers();
  const sab = saboteur(g);

  const tally = {};
  for (const on of Object.values(g.votes)) tally[on] = (tally[on] ?? 0) + 1;
  const top = Math.max(0, ...Object.values(tally));
  const sabVotes = tally[sab] ?? 0;
  const caught = sabVotes > 0 && sabVotes === top;

  const gained = {};
  const add = (id, pts) => { if (pts) gained[id] = (gained[id] ?? 0) + pts; };
  for (const [id, pts] of Object.entries(g.taskPts)) add(id, pts);
  for (const [voter, on] of Object.entries(g.votes)) if (voter !== sab && on === sab) add(voter, CATCH);
  add(sab, secret.uses + (caught ? 0 : ESCAPE));
  for (const [id, pts] of Object.entries(gained)) {
    const p = ctx.player(id);
    if (p) p.score += pts;
  }

  g.reveal = { saboteur: sab, caught, tally, gained, uses: secret.uses };
  g.step = 'reveal';
  ctx.sound(caught ? 'end' : 'boom');
  ctx.broadcast();
  ctx.after(8000, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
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
        <p class="muted">${L(`${g.rounds} runde · tačan odgovor +1 · pogodiš sabotera +${CATCH} · saboter +1 po sabotaži, +${ESCAPE} ako se izvuče<br>Ne pokazuj nikome svoj telefon 🤫`, `${g.rounds} rounds · right answer +1 · catch the saboteur +${CATCH} · saboteur +1 per sabotage, +${ESCAPE} for getting away<br>Don't show your phone to anyone 🤫`)}</p>
      </section>`;
  }

  const label = `<div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>`;

  if (g.step === 'secret') {
    return `
      <section class="sab-live">
        ${label}
        <div class="huge">🤫</div>
        <h1>${L('Pogledaj svoj telefon — krišom', 'Check your phone — secretly')}</h1>
        <p class="rules">${L('Jedan od vas je upravo postao saboter…', 'One of you just became the saboteur…')}</p>
      </section>`;
  }

  if (g.step === 'tasks') {
    const t = g.task;
    // Namerno NE pokazujemo ko je odgovorio: saboter nikad ne odgovara, pa bi ga to odalo.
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
    const voted = Object.keys(g.votes).length;
    return `
      <section class="sab-live">
        ${label}
        <div class="huge">🗳️</div>
        <h1>${L('Ko je saboter?', 'Who\'s the saboteur?')}</h1>
        <p class="rules">${L('Glasajte na telefonu · glasalo', 'Vote on your phones · voted')}: <b>${voted}/${g.ids.length}</b></p>
        <ul class="player-row">${g.ids.map((id) => `<li class="player-chip ${id in g.votes ? 'cashed' : ''}"><span class="avatar">${P(id)?.avatar}</span><span class="name">${esc(P(id)?.name ?? '?')}</span><span>${id in g.votes ? '✅' : '🤔'}</span></li>`).join('')}</ul>
      </section>`;
  }

  // reveal
  const r = g.reveal;
  const sab = P(r.saboteur);
  const rows = g.ids
    .map((id) => ({ id, votes: r.tally[id] ?? 0, pts: r.gained[id] ?? 0 }))
    .sort((a, b) => b.votes - a.votes);
  return `
    <section class="sab-live">
      ${label}
      <p class="muted">${L('Saboter je bio/la…', 'The saboteur was…')}</p>
      <div class="sab-unmask"><span class="avatar">${sab?.avatar ?? '❔'}</span> ${esc(sab?.name ?? '?')} 🕵️</div>
      <h1 class="${r.caught ? 'caught' : 'escaped'}">${r.caught ? L('UHVAĆEN/A! 🚨', 'CAUGHT! 🚨') : L(`Izvukao/la se! 😎 (+${ESCAPE})`, `Got away with it! 😎 (+${ESCAPE})`)}</h1>
      <p class="muted">${L('Sabotaža u rundi', 'Sabotages this round')}: ${r.uses}</p>
      <ol class="results sab-votes">
        ${rows.map((row, i) => `
          <li class="result-row ${row.id === r.saboteur ? '' : 'is-out'}" style="--i:${i}">
            <span class="place" title="${L('glasova', 'votes')}">${row.votes}×</span>
            <span class="avatar">${P(row.id)?.avatar ?? '❔'}</span>
            <span class="name">${esc(P(row.id)?.name ?? '?')} ${row.id === r.saboteur ? '🕵️' : ''}</span>
            <span class="muted">${g.votes[row.id] ? `🗳️ → ${P(g.votes[row.id])?.avatar ?? ''} ${esc(P(g.votes[row.id])?.name ?? '?')}` : L('nije glasao/la', 'didn\'t vote')}</span>
            <span class="pts ${row.pts > 0 ? 'plus' : ''}">+${row.pts}</span>
          </li>`).join('')}
      </ol>
    </section>`;
}

// ---------------------------------------------------------------------------
// Telefon
// ---------------------------------------------------------------------------

export function onPrivate(pc, type, payload) {
  if (type !== 'role') return;
  const g = pc.state?.game;
  const before = pc.local.role;
  pc.local.role = { key: `${payload.nonce}:${payload.round}`, saboteur: !!payload.saboteur };
  if (!before || before.key !== pc.local.role.key || before.saboteur !== pc.local.role.saboteur) {
    if (g?.id === 'sabotage') pc.render();
  }
}

function amSaboteur(pc) {
  const g = pc.state.game;
  const role = pc.local.role;
  return !!role && role.key === `${g.nonce}:${g.round}` && role.saboteur;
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
    return `<section class="tap-zone intro"><div class="huge">🍿</div><h2>${L('Gledaj i sumnjaj', 'Watch and suspect')}</h2><p class="muted">${L('Igraš od sledeće runde', 'You\'re in from next round')}</p></section>`;
  }

  const sab = amSaboteur(pc);

  if (g.step === 'secret') {
    if (!pc.local.role) return `<section class="tap-zone intro"><div class="huge">⏳</div><h2>${L('Čekaj…', 'Hold on…')}</h2></section>`;
    return sab
      ? `<section class="tap-zone sab-phone secret evil">
          <div class="huge">🕵️</div>
          <h2>${L('TI SI SABOTER', 'YOU ARE THE SABOTEUR')}</h2>
          <p>${L('Kvari ekrane ostalima dok rešavaju zadatke. Ne dozvoli da te provale. 😈', 'Mess up everyone\'s screens while they solve tasks. Don\'t get caught. 😈')}</p>
          <p class="muted">${L('Pravi se da igraš normalno…', 'Act natural…')}</p>
        </section>`
      : `<section class="tap-zone sab-phone secret">
          <div class="huge">🙂</div>
          <h2>${L('Ti si igrač', 'You\'re a player')}</h2>
          <p>${L('Rešavaj zadatke i <b>gledaj ko se čudno ponaša</b>.', 'Solve the tasks and <b>watch who\'s acting weird</b>.')}</p>
        </section>`;
  }

  if (g.step === 'tasks') {
    if (sab) return renderPowers(pc);
    const t = g.task;
    if (local.taskSeq !== t.seq) {
      local.taskSeq = t.seq;
      local.order = shuffle(COLORS.map((c) => c.id));
      local.answered = null;
    }
    const fx = myEffect(pc);
    const answer = g.answers?.[id] ?? local.answered;
    if (answer != null) {
      return `
        <section class="tap-zone done ${answer === true || answer === 'sent' ? 'ok' : 'out'}">
          <div class="huge">${answer === true ? '✅' : answer === false ? '❌' : '⏳'}</div>
          <h2>${answer === true ? L('Tačno! +1', 'Correct! +1') : answer === false ? L('Pogrešno', 'Wrong') : L('Poslato…', 'Sent…')}</h2>
          <p class="muted">${L('Sledeći zadatak stiže…', 'Next task coming…')}</p>
        </section>`;
    }
    return `
      <section class="tap-zone sab-phone tasks fx-${fx ?? 'none'}">
        <p class="muted">${L('Zadatak', 'Task')} ${t.n}/${t.total} · ${pc.state.online ? L('boja piše gore na tabli', 'the colour is on the board above') : L('gledaj TV', 'watch the TV')} ⬆️</p>
        <div class="color-grid">
          ${local.order.map((c) => `<button class="color-btn c-${c}" data-sab="ans" data-v="${c}" aria-label="${c}"></button>`).join('')}
        </div>
        ${fx === 'freeze' ? `<div class="freeze-overlay">🧊<br>${L('Zamrznut/a si!', 'You\'re frozen!')}</div>` : ''}
        ${fx ? `<p class="fx-note">${POWERS[fx].emoji} ${L('Neko te sabotira!', 'Someone\'s sabotaging you!')}</p>` : ''}
      </section>`;
  }

  if (g.step === 'vote') {
    const mine = g.votes?.[id] ?? local.voted;
    if (mine) {
      return `
        <section class="tap-zone intro">
          <div class="huge">${P(mine)?.avatar ?? '🗳️'}</div>
          <h2>${L('Glas', 'Vote')}: ${esc(P(mine)?.name ?? '?')}</h2>
          <p class="muted">${L('Čekamo ostale…', 'Waiting for the others…')}</p>
        </section>`;
    }
    return `
      <section class="tap-zone intro bet-zone">
        <h2>${sab ? L('Glasaj — da ne bude sumnjivo 😏', 'Vote — so it doesn\'t look suspicious 😏') : L('Ko je saboter? 🕵️', 'Who\'s the saboteur? 🕵️')}</h2>
        <div class="throw-grid">
          ${g.ids.filter((pid) => pid !== id).map((pid) => `
            <button class="throw-target" data-sab="vote" data-v="${pid}">
              <span class="avatar">${P(pid)?.avatar ?? '❔'}</span><span class="name">${esc(P(pid)?.name ?? '?')}</span>
            </button>`).join('')}
        </div>
      </section>`;
  }

  // reveal
  const r = g.reveal;
  const pts = r.gained[id] ?? 0;
  let big = '🤷'; let line = '';
  if (r.saboteur === id) { big = r.caught ? '🚨' : '😎'; line = r.caught ? L('Provalili su te!', 'They got you!') : L('Izvukao/la si se!', 'You got away with it!'); }
  else if (g.votes[id] === r.saboteur) { big = '🎯'; line = L('Pogodio/la si sabotera!', 'You caught the saboteur!'); }
  else { big = '🙈'; line = L(`Saboter je bio/la ${esc(P(r.saboteur)?.name ?? '?')}`, `The saboteur was ${esc(P(r.saboteur)?.name ?? '?')}`); }
  return `
    <section class="tap-zone result">
      <div class="huge">${big}</div>
      <h2>${line}</h2>
      <p class="pts-big">+${pts}</p>
    </section>`;
}

function renderPowers(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  const P = (pid) => pc.state.players.find((p) => p.id === pid);
  local.power ??= 'freeze';
  local.uses ??= 0;
  const left = MAX_SABOTAGE - local.uses;
  const fx = myEffect(pc);
  const cooling = local.coolUntil && performance.now() < local.coolUntil;
  return `
    <section class="tap-zone sab-phone powers fx-${fx ?? 'none'}">
      ${fx === 'freeze' ? `<div class="freeze-overlay">🧊<br>${L('Zamrznut/a si!', 'You\'re frozen!')}</div>` : ''}
      <p class="muted">🕵️ ${L('Saboter · preostalo', 'Saboteur · left')}: <b>${left}</b>${cooling ? L(' · ⏳ punjenje…', ' · ⏳ recharging…') : ''}</p>
      <div class="power-row">
        ${Object.entries(POWERS).map(([key, p]) => `
          <button class="power ${local.power === key ? 'on' : ''}" data-sab="power" data-v="${key}">${p.emoji}<span>${p.name}</span></button>`).join('')}
      </div>
      <p>${L('Koga? 👇', 'Who? 👇')}</p>
      <div class="throw-grid">
        ${g.ids.filter((pid) => pid !== id).map((pid) => `
          <button class="throw-target ${cooling || left <= 0 ? 'dim' : ''}" data-sab="target" data-v="${pid}">
            <span class="avatar">${P(pid)?.avatar ?? '❔'}</span><span class="name">${esc(P(pid)?.name ?? '?')}</span>
          </button>`).join('')}
      </div>
    </section>`;
}

export function playerTap(pc, event) {
  const btn = event?.target?.closest?.('[data-sab]');
  const g = pc.state.game;
  if (!btn || !g) return;
  const { local } = pc;
  const base = { nonce: g.nonce, round: g.round };
  const what = btn.dataset.sab;
  const value = btn.dataset.v;

  if (what === 'ans' && g.step === 'tasks' && !amSaboteur(pc) && local.answered == null) {
    const fx = myEffect(pc);
    if (fx === 'freeze') { navigator.vibrate?.(150); return; }
    // Naopačke: dodir pogađa „suprotno“ dugme? Ne — samo je ekran okrenut, dodir je pošten.
    local.answered = 'sent';
    pc.send('ans', { ...base, seq: g.task.seq, color: value });
    pc.render();
    return;
  }
  if (what === 'power' && amSaboteur(pc)) {
    local.power = value;
    pc.render();
    return;
  }
  if (what === 'target' && amSaboteur(pc) && g.step === 'tasks') {
    if (myEffect(pc) === 'freeze' || (local.uses ?? 0) >= MAX_SABOTAGE) { navigator.vibrate?.(150); return; }
    if (local.coolUntil && performance.now() < local.coolUntil) { navigator.vibrate?.(100); return; }
    local.uses = (local.uses ?? 0) + 1;
    local.coolUntil = performance.now() + COOLDOWN * (g.speed ?? 1);
    pc.send('sabotage', { ...base, power: local.power ?? 'freeze', target: value });
    navigator.vibrate?.(30);
    pc.render();
    setTimeout(() => pc.render(), COOLDOWN + 30);
    return;
  }
  if (what === 'vote' && g.step === 'vote' && !local.voted) {
    local.voted = value;
    pc.send('vote', { ...base, on: value });
    pc.render();
  }
}

