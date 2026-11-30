// 🔫 Vodeni pištolj
// Pištolj ide u krug. U jednoj od 6 komora je voda (tajno). Na potezu biraš: OKINI ili DODAJ dalje
// (dodaješ najviše jednom po rundi). Svaki okidač koji prođe nosi sve više: +1, +2, +3…
// Koga pokvasi: −3 i runda je gotova. Što manje komora ostane — to je strašnije.
// Posle okidanja: „klik… klik…“ (~1 s napetosti), pa tek onda suvo ili PLJAS.
// Ko izađe iz igre dok je na potezu — preskače se (ne okida se umesto njega).
import { esc, shuffle } from '../ui.js';
import { L } from '../i18n.js';
import { P, intro, introPhone, startTimer, stopTimer, timerHost, timerPhone } from './common.js';

export const meta = {
  id: 'squirt',
  emoji: '🔫',
  get name() { return L('Vodeni pištolj', 'Water Pistol'); },
  get rules() {
    return L(
      'Pištolj ide u krug, a u jednoj od 6 komora je <b>voda</b>. Na potezu: <b>💦 Okini</b> ili <b>👉 Dodaj</b> (samo jednom po rundi). Okidač koji prođe nosi sve više: <b>+1, +2, +3…</b> Koga pokvasi: <b>−3</b>.',
      'The pistol goes around, and one of the 6 chambers holds <b>water</b>. On your turn: <b>💦 Pull</b> or <b>👉 Pass</b> (only once per round). Every safe pull pays more: <b>+1, +2, +3…</b> Whoever gets soaked: <b>−3</b>.',
    );
  },
};

const CHAMBERS = 6;
const TURN_MS = 9000;
const SPLASH = -3;
const CLICK_MS = 1100; // napetost posle okidanja

export function start(ctx) {
  const order = shuffle(ctx.activePlayers().map((p) => p.id));
  const rounds = order.length <= 3 ? 3 : 2;
  ctx.state.game = { id: 'squirt', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds, order, step: 'intro', turnIndex: 0, log: [] };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  g.order = g.order.filter((id) => ctx.player(id)?.connected);
  if (g.order.length < 2) return ctx.finish();
  g._loaded = Math.floor(Math.random() * CHAMBERS); // tajna: komora sa vodom (0–5)
  Object.assign(g, { step: 'turn', pulls: 0, passed: {}, last: null, splash: null });
  // Rundu počinje sledeći u krugu (svaka runda drugi).
  g.turnIndex = (g.round - 1) % g.order.length;
  return turn(ctx);
}

function current(g) { return g.order[g.turnIndex % g.order.length]; }

function turn(ctx) {
  const g = ctx.state.game;
  // Preskoči one koji su otišli.
  for (let i = 0; i < g.order.length && !ctx.player(current(g))?.connected; i++) g.turnIndex += 1;
  g.step = 'turn';
  g.turnKey = `${g.round}:${g.pulls}:${g.turnIndex}`;
  startTimer(ctx, g, TURN_MS);
  ctx.broadcast();
  const key = g.turnKey;
  // Ko ne odluči na vreme: dodaje ako može, inače okida. Ko je izašao iz igre — preskače se.
  ctx.after(TURN_MS, () => {
    if (g.turnKey !== key || g.step !== 'turn') return;
    const id = current(g);
    if (!ctx.player(id)?.connected) return skip(ctx, id);
    return act(ctx, id, g.passed[id] ? 'pull' : 'pass', true);
  });
}

function skip(ctx, id) {
  const g = ctx.state.game;
  stopTimer(g);
  g.last = { id, move: 'skip' };
  g.turnIndex += 1;
  if (g.order.filter((pid) => ctx.player(pid)?.connected).length < 2) return ctx.finish();
  return turn(ctx);
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'squirt' || !g || g.step !== 'turn' || payload.nonce !== g.nonce || payload.key !== g.turnKey) return;
  if (from !== current(g) || !['pull', 'pass'].includes(payload.move)) return;
  if (payload.move === 'pass' && g.passed[from]) return; // dodaje se samo jednom po rundi
  act(ctx, from, payload.move, false);
}

function act(ctx, id, move, late) {
  const g = ctx.state.game;
  ctx.clearTimers();
  stopTimer(g);
  const p = ctx.player(id);
  if (move === 'pass' && !g.passed[id]) {
    g.passed[id] = true;
    g.last = { id, move: 'pass', late };
    ctx.sound('pass');
    g.turnIndex += 1;
    return turn(ctx);
  }
  // Okida: klik… klik… pa ishod. Komore idu redom, a voda je u komori `_loaded`.
  g.step = 'click';
  g.clicker = id;
  g.last = null;
  ctx.broadcast();
  ctx.sound('tick');
  ctx.after(CLICK_MS * 0.4, () => ctx.sound('tick'));
  ctx.after(CLICK_MS * 0.8, () => ctx.sound('tick'));
  ctx.after(CLICK_MS, () => fire(ctx, id, late));
  return undefined;
}

function fire(ctx, id, late) {
  const g = ctx.state.game;
  if (g.step !== 'click') return undefined;
  const p = ctx.player(id);
  if (g.pulls === g._loaded) {
    if (p) p.score += SPLASH;
    g.splash = id;
    g.last = { id, move: 'splash', late };
    g.step = 'splash';
    ctx.sound('boom');
    ctx.broadcast();
    ctx.after(5000, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
    return undefined;
  }
  g.pulls += 1;
  if (p) p.score += g.pulls;
  g.last = { id, move: 'pull', pts: g.pulls, late };
  ctx.sound('cash');
  g.turnIndex += 1;
  return turn(ctx);
}

// --- prikaz ----------------------------------------------------------------

function cylinder(g) {
  return `<div class="squirt-cyl">${Array.from({ length: CHAMBERS }, (_, i) => `<span class="cham ${i < g.pulls ? 'used' : ''} ${g.step === 'splash' && i === g.pulls ? 'wet' : ''}"></span>`).join('')}</div>`;
}

function lastLine(g, players) {
  const l = g.last;
  if (!l) return '';
  const who = `${P(players, l.id)?.avatar ?? ''} ${esc(P(players, l.id)?.name ?? '')}`;
  if (l.move === 'pass') return L(`${who} je dodao/la dalje 👉${l.late ? ' (isteklo vreme)' : ''}`, `${who} passed 👉${l.late ? ' (time ran out)' : ''}`);
  if (l.move === 'skip') return L(`${who} je izašao/la — preskačemo ⏭`, `${who} left — skipped ⏭`);
  if (l.move === 'pull') return L(`${who} okinuo/la — suvo! <span class="pts plus">+${l.pts}</span>`, `${who} pulled — dry! <span class="pts plus">+${l.pts}</span>`);
  return '';
}

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, L(`${g.rounds} ${g.rounds === 1 ? 'runda' : 'runde'} · pištolj ide u krug · 6 komora, jedna je mokra 💦`, `${g.rounds} ${g.rounds === 1 ? 'round' : 'rounds'} · the pistol goes around · 6 chambers, one is wet 💦`));
  const label = `<div class="round-label">${L('Runda', 'Round')} ${g.round}/${g.rounds}</div>`;
  const row = `<ul class="player-row">${g.order.map((id) => `
    <li class="player-chip ${id === current(g) && g.step === 'turn' ? 'has-bomb' : ''} ${g.splash === id ? 'wet' : ''}">
      <span class="avatar">${P(players, id)?.avatar ?? ''}</span><span class="name">${esc(P(players, id)?.name ?? '')}</span>
      <span>${g.passed?.[id] ? '👉' : ''}${g.splash === id ? '💦' : ''}</span>
    </li>`).join('')}</ul>`;
  const left = CHAMBERS - g.pulls;

  if (g.step === 'splash') {
    const w = P(players, g.splash);
    return `
      <section class="talk-live squirt-live splash" data-key="splash-${g.round}">${label}
        <div class="squirt-gun">🔫</div>
        <h1 class="squirt-verdict">💦 ${L('PLJAS!', 'SPLASH!')} ${w?.avatar ?? ''} ${esc(w?.name ?? '')}</h1>
        <p class="rules"><span class="pts minus">${SPLASH}</span> · ${L(`voda je bila u komori ${g.pulls + 1}`, `the water was in chamber ${g.pulls + 1}`)}</p>
        ${cylinder(g)}
        ${row}
      </section>`;
  }
  if (g.step === 'click') {
    const c = P(players, g.clicker);
    return `
      <section class="talk-live squirt-live click">${label}
        <div class="squirt-gun">🔫</div>
        <h1 class="squirt-click">${c?.avatar ?? ''} ${L('okida… klik…', 'pulls… click…')} 😬</h1>
        ${cylinder(g)}
        <p class="rules">${L(`šansa za vodu <b>1/${CHAMBERS - g.pulls}</b>`, `chance of water <b>1/${CHAMBERS - g.pulls}</b>`)}</p>
        ${row}
      </section>`;
  }
  const now = P(players, current(g));
  return `
    <section class="talk-live squirt-live">${label}
      <div class="squirt-gun">🔫</div>
      <h1>${L('Na potezu', 'Up next')}: ${now?.avatar ?? ''} ${esc(now?.name ?? '?')}</h1>
      ${cylinder(g)}
      <p class="rules">${L(`Sledeći okidač: <span class="pts plus">+${g.pulls + 1}</span> · šansa za vodu <b>1/${left}</b>`, `Next pull: <span class="pts plus">+${g.pulls + 1}</span> · chance of water <b>1/${left}</b>`)}</p>
      ${timerHost(g)}
      <p class="muted">${lastLine(g, players)}</p>
      ${row}
    </section>`;
}

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  const players = pc.state.players;
  if (g.step === 'intro') return introPhone(meta, L('Kad si na potezu — odluči brzo. Ostali navijaju 😈', "When it's your turn — decide fast. Everyone else cheers 😈"));
  if (!g.order.includes(id)) return `<section class="tap-zone intro"><div class="huge">🍿</div><h2>${L('Igraš od sledeće igre', "You're in from the next game")}</h2></section>`;

  if (g.step === 'splash') {
    const me = g.splash === id;
    return `
      <section class="tap-zone done ${me ? 'out' : 'ok'}">
        <div class="huge">${me ? '💦😱' : '😅'}</div>
        <h2>${me ? L('Pokvasio/la si se!', 'You got soaked!') : L('Suv/a si!', 'You stayed dry!')}</h2>
        ${me ? `<p class="pts-big">${SPLASH}</p>` : ''}
      </section>`;
  }

  const left = CHAMBERS - g.pulls;
  if (g.step === 'click') {
    const mine = g.clicker === id;
    const c = P(players, g.clicker);
    return `<section class="tap-zone squirt-phone ${mine ? 'mine' : ''} click"><div class="huge squirt-gun">🔫</div><h2>${mine ? L('Klik… klik… 😬', 'Click… click… 😬') : L(`${c?.avatar ?? ''} ${esc(c?.name ?? '')} okida… 😬`, `${c?.avatar ?? ''} ${esc(c?.name ?? '')} pulls… 😬`)}</h2>${cylinder(g)}</section>`;
  }
  if (current(g) !== id) {
    const now = P(players, current(g));
    return `
      <section class="tap-zone squirt-phone">
        <div class="round-label">${L('Runda', 'Round')} ${g.round}/${g.rounds}</div>
        <div class="huge">🔫</div>
        <h2>${L('Na potezu', 'Up next')}: ${now?.avatar ?? ''} ${esc(now?.name ?? '?')}</h2>
        ${cylinder(g)}
        <p class="muted">${L(`Šansa za vodu: 1/${left}`, `Chance of water: 1/${left}`)}</p>
        ${timerPhone(g, local)}
      </section>`;
  }
  if (local.sentKey === g.turnKey) return `<section class="tap-zone squirt-phone"><div class="huge">🤞</div><h2>…</h2></section>`;
  if (local.vibeKey !== g.turnKey) { local.vibeKey = g.turnKey; navigator.vibrate?.([80, 60, 80]); }
  const canPass = !g.passed?.[id];
  return `
    <section class="tap-zone squirt-phone mine">
      <div class="round-label">${L('Runda', 'Round')} ${g.round}/${g.rounds}</div>
      <h2>${L('Ti si na potezu! 🔫', 'Your turn! 🔫')}</h2>
      ${cylinder(g)}
      <p>${L(`Okidač nosi <b>+${g.pulls + 1}</b> · voda: <b>1/${left}</b>`, `A pull pays <b>+${g.pulls + 1}</b> · water: <b>1/${left}</b>`)}</p>
      ${timerPhone(g, local)}
      <div class="squirt-buttons">
        <button class="btn primary big" data-g="squirt" data-v="pull">💦 ${L('Okini', 'Pull')}</button>
        <button class="btn big" data-g="squirt" data-v="pass" ${canPass ? '' : 'disabled'}>👉 ${canPass ? L('Dodaj dalje', 'Pass') : L('Već si dodao/la', 'Already passed')}</button>
      </div>
    </section>`;
}

export function playerTap(pc, event) {
  const btn = event?.target?.closest?.('[data-g="squirt"]');
  const g = pc.state.game;
  if (!btn || btn.disabled || g.step !== 'turn' || current(g) !== pc.id || pc.local.sentKey === g.turnKey) return;
  pc.local.sentKey = g.turnKey;
  navigator.vibrate?.(btn.dataset.v === 'pull' ? 120 : 20);
  pc.send('squirt', { nonce: g.nonce, key: g.turnKey, move: btn.dataset.v });
  pc.render();
}
