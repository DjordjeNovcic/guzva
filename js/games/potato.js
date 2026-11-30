// 🧨 Vruć krompir
// Svako ima svoj krompir koji se greje. Hladiš ga mućkanjem telefona — ali potreban tempo
// stalno raste. Ko uspori, krompir mu se usija i ispada. Poslednji koji mućka pobeđuje.
// Tempo meri sam telefon; bez senzora se tapka po ekranu.
import { esc } from '../ui.js';
import { L } from '../i18n.js';
import { P, intro, introPhone } from './common.js';
import { fakeShake, handlePerm, listenMotion, motion, onMotion, permButton, sensorNote } from './motion.js';

export const meta = {
  id: 'potato',
  emoji: '🥔',
  blitz: true,
  get name() { return L('Vruć krompir', 'Hot Potato'); },
  get rules() {
    return L(
      'Krompir ti se greje! <b>Mućkaj telefon</b> da ga hladiš — a tempo koji treba <b>stalno raste</b>. Ko uspori, <b>izgori i ispada</b>. Svako ko te nadživi dobija <b>+1</b>, poslednji još <b>+3</b>.',
      'Your potato is heating up! <b>Shake your phone</b> to cool it — and the pace you need <b>keeps rising</b>. Slow down and you <b>burn out</b>. Everyone who outlasts you gets <b>+1</b>, the last one <b>+3</b> more.',
    );
  },
};

const MAX_MS = 45000;
const WIN_BONUS = 3;
const needAt = (sec) => Math.min(6, 1.5 + sec / 6); // mućkova u sekundi (6 je već ozbiljno mućkanje)

let flush = null;

export function start(ctx) {
  ctx.state.game = { id: 'potato', nonce: Math.random().toString(36).slice(2, 7), step: 'intro', speed: ctx.speed };
  ctx.broadcast();
  ctx.after(6000, () => go(ctx));
}

function go(ctx) {
  const g = ctx.state.game;
  const ids = ctx.activePlayers().map((p) => p.id);
  Object.assign(g, { step: 'hot', ids, alive: ids, out: [], heat: {}, sec: 0, need: needAt(0) });
  ctx.sound('go');
  ctx.broadcast();
  tick(ctx, 0);
  ctx.after(MAX_MS, () => end(ctx));
}

function tick(ctx, sec) {
  const g = ctx.state.game;
  if (g.step !== 'hot') return;
  g.sec = sec;
  g.need = needAt(sec);
  // Ko je otišao iz igre — izgoreo je.
  for (const id of g.alive) if (!ctx.player(id)?.connected) burn(ctx, id);
  if (g.step !== 'hot') return;
  ctx.sound('tick');
  ctx.broadcast();
  ctx.after(1000, () => tick(ctx, sec + 1));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (!g || g.step !== 'hot' || payload?.nonce !== g.nonce || !g.alive.includes(from)) return;
  if (type === 'heat') {
    g.heat[from] = Math.max(0, Math.min(1, Number(payload.h) || 0));
    flush ??= setTimeout(() => { flush = null; if (ctx.state.game === g && g.step === 'hot') ctx.broadcast(); }, 200);
  } else if (type === 'burn') burn(ctx, from);
}

function burn(ctx, id) {
  const g = ctx.state.game;
  if (!g.alive.includes(id)) return;
  g.alive = g.alive.filter((x) => x !== id);
  g.out = [...g.out, id];
  g.heat[id] = 1;
  // Svi koji su ga nadživeli dobijaju poen.
  for (const other of g.alive) { const p = ctx.player(other); if (p) p.score += 1; }
  ctx.sound('out');
  if (g.alive.length <= 1) return end(ctx);
  ctx.broadcast();
  return undefined;
}

function end(ctx) {
  const g = ctx.state.game;
  if (g.step !== 'hot') return;
  ctx.clearTimers();
  g.winner = g.alive.length === 1 ? g.alive[0] : null;
  if (g.winner) { const p = ctx.player(g.winner); if (p) p.score += WIN_BONUS; }
  g.step = 'winner';
  ctx.sound('end');
  ctx.broadcast();
  ctx.after(4500, () => ctx.finish());
}

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, L('Jedna runda do poslednjeg · tempo raste svake sekunde 🔥', 'One round, last one standing · the pace rises every second 🔥'));
  const cell = (id) => {
    const h = g.heat?.[id] ?? 0;
    const dead = !g.alive.includes(id);
    return `
      <div class="potato-cell ${dead ? 'dead' : ''}" data-key="${id}">
        <div class="potato-emoji" style="--h:${h}">${dead ? '💥' : '🥔'}</div>
        <div class="potato-bar"><i style="width:${Math.round(h * 100)}%"></i></div>
        <b>${P(players, id)?.avatar ?? ''} ${esc(P(players, id)?.name ?? '')}</b>
      </div>`;
  };
  if (g.step === 'winner') {
    const w = P(players, g.winner);
    return `
      <section class="talk-live potato-live">
        <div class="huge">${w ? '🏆🥔' : '🥵'}</div>
        <h1>${w ? `${w.avatar} ${esc(w.name)} ${L('ima najhladniji krompir!', 'has the coolest potato!')}` : L('Izdržali ste do kraja!', 'You all made it to the end!')}</h1>
        ${w ? `<p class="rules"><span class="pts plus">+${WIN_BONUS}</span> ${L('bonus za pobedu', 'winner bonus')}</p>` : ''}
        <div class="potato-row">${g.ids.map(cell).join('')}</div>
      </section>`;
  }
  return `
    <section class="talk-live potato-live">
      <div class="round-label">${L('Tempo', 'Pace')}: ${g.need.toFixed(1).replace('.', L(',', '.'))} ${L('mućka/s', 'shakes/s')}</div>
      <h1>${L('MUĆKAJ — NE STAJ! 🔥', "SHAKE — DON'T STOP! 🔥")}</h1>
      <div class="potato-row">${g.ids.map(cell).join('')}</div>
      <p class="muted">${L(`Još u igri: ${g.alive.length}`, `Still in: ${g.alive.length}`)}</p>
    </section>`;
}

// --- telefon ----------------------------------------------------------------
let cur = null;
let wired = false;
let loop = null;
const stamps = []; // vremena poslednjih mućkova

function active(pc) {
  const g = pc?.state?.game;
  return g && g.id === 'potato' && g.step === 'hot' && g.alive.includes(pc.id) && !pc.local.burned;
}

function wire() {
  if (wired) return;
  wired = true;
  onMotion((kind) => { if (kind === 'shake' && active(cur)) stamps.push(performance.now()); });
}

function startLoop() {
  if (loop) return;
  loop = setInterval(() => {
    const pc = cur;
    if (!active(pc)) { clearInterval(loop); loop = null; return; }
    const g = pc.state.game;
    const { local } = pc;
    const now = performance.now();
    while (stamps.length && now - stamps[0] > 1000) stamps.shift();
    const rate = stamps.length; // mućkova u poslednjoj sekundi
    const slow = (g.speed || 1); // probe ubrzavaju igru
    local.heat = Math.max(0, Math.min(1, (local.heat ?? 0) + (rate >= g.need ? -0.05 : 0.034 / slow)));
    const bar = document.getElementById('potato-fill');
    if (bar) bar.style.width = `${Math.round(local.heat * 100)}%`;
    const face = document.getElementById('potato-me');
    if (face) face.style.setProperty('--h', local.heat);
    const r = document.getElementById('potato-rate');
    if (r) r.textContent = `${rate} / ${Math.ceil(g.need)}`;
    if (local.heat >= 1) {
      local.burned = true;
      navigator.vibrate?.(400);
      pc.send('burn', { nonce: g.nonce });
      pc.render();
    } else if (now - (local.sentAt ?? 0) > 350) {
      local.sentAt = now;
      pc.send('heat', { nonce: g.nonce, h: Number(local.heat.toFixed(2)) });
    }
  }, 100);
}

export function renderPlayer(pc) {
  listenMotion();
  wire();
  cur = pc;
  const g = pc.state.game;
  const { local, id } = pc;
  if (g.step === 'intro') {
    return introPhone(meta, L('Kreni lagano — biće sve brže!', 'Start easy — it only gets faster!'))
      .replace('</section>', `${permButton()}${sensorNote()}</section>`);
  }
  if (local.key !== g.nonce) { local.key = g.nonce; local.heat = 0; local.burned = false; local.sentAt = 0; stamps.length = 0; }
  if (g.step === 'winner') {
    const me = g.winner === id;
    return `<section class="tap-zone result"><div class="huge">${me ? '🏆' : '🥔'}</div><h2>${me ? L('Pobeda! Najhladniji krompir!', 'You win! Coolest potato!') : L('Kraj!', 'Game over!')}</h2>${me ? `<p class="pts-big">+${WIN_BONUS}</p>` : ''}</section>`;
  }
  if (!g.ids.includes(id)) return `<section class="tap-zone intro"><div class="huge">🍿</div><h2>${L('Igraš od sledeće igre', "You're in from the next game")}</h2></section>`;
  if (!g.alive.includes(id) || local.burned) {
    return `<section class="tap-zone done out"><div class="huge">💥🥔</div><h2>${L('Izgoreo ti je krompir!', 'Your potato burned!')}</h2><p class="muted">${L('Gledaj ko će izdržati…', 'Watch who lasts…')}</p></section>`;
  }
  startLoop();
  return `
    <section class="tap-zone potato-phone">
      <div class="round-label">${L('Tempo raste!', 'The pace is rising!')}</div>
      <div class="huge potato-emoji" id="potato-me" style="--h:${local.heat ?? 0}">🥔</div>
      <h2>${L('MUĆKAJ!', 'SHAKE!')}</h2>
      <div class="potato-bar big"><i id="potato-fill" style="width:${Math.round((local.heat ?? 0) * 100)}%"></i></div>
      <p class="muted">${L('Tvoj tempo / potrebno', 'Your pace / needed')}: <b id="potato-rate">0 / ${Math.ceil(g.need)}</b></p>
      ${motion.ok ? '' : `<p class="muted small">${L('Tapkaj po ekranu!', 'Tap the screen!')}</p>`}
    </section>`;
}

export function playerTap(pc) {
  if (active(pc) && !motion.ok) { cur = pc; fakeShake(); }
}

export function playerRelease(pc, event) { handlePerm(pc, event); }
