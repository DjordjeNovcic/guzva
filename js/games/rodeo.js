// 🤠 Rodeo
// Telefon je bik! Tabla izvikuje komande — NAGNI LEVO, NAGNI DESNO, PROTRESI ×N, MIRUJ, NAOPAKO,
// RAVNO (kao poslužavnik), LEVO PA DESNO… — i svaka sledeća daje manje vremena. Ko ne stigne
// (ili se mrdne na MIRUJ), pada sa bika.
// Raznolikost: koliko komandi ima runda, koliko traje MIRUJ i koliko puta treba protresti su
// nasumični; runde imaju preokrete: ⚡ brzi bik, 🗣️ Simon kaže (lažne komande), 🪞 ogledalo
// (levo↔desno), 🔗 samo kombinacije, 🏔️ maraton.
// Komande proverava sam telefon (senzori); bez senzora ima dugmad.
// Telefon sudi sam, po SVOM roku (od trenutka kad je video komandu), i javi uspeh ili pad.
// Glavni ekran čeka javke do roka + GRACE (spora mreža ne obara), a završi ranije kad svi jave.
// Nagib i „naopako“ važe tek kad je telefon prilično miran (ne trese se) i tako ga držiš ~300 ms —
// inače bi stalno tresenje „pogodilo“ svaku komandu.
import { esc } from '../ui.js';
import { L } from '../i18n.js';
import { P, intro, introPhone, phoneCue, pickTwists, randPick, randStep, reactBar, twistBadge } from './common.js';
import { fakeShake, handlePerm, listenMotion, motion, onMotion, permButton, sensorNote } from './motion.js';
import { bullArt, dizzyArt, riderArt, rodeoScene } from '../art/rodeo.js';
import { heroIntro } from '../art/c1fx.js';

export const meta = {
  id: 'rodeo',
  emoji: '🤠',
  get name() { return L('Rodeo', 'Rodeo'); },
  get rules() {
    return L(
      'Telefon je bik! Radi šta tabla kaže: <b>nagni levo/desno</b>, <b>protresi</b>, <b>okreni naopako</b>, <b>položi ravno</b> ili <b>MIRUJ</b>. Vremena je sve manje. Ko ne stigne — <b>pada</b>. U svakoj rundi: poslednji na biku <b>+3</b>, ko je pao pre njega <b>+2</b>, pa <b>+1</b>.',
      'Your phone is the bull! Do what the board says: <b>tilt left/right</b>, <b>shake</b>, <b>flip it over</b>, <b>lay it flat</b> or <b>FREEZE</b>. You get less and less time. Too slow — you <b>fall off</b>. Each round: last rider <b>+3</b>, the one who fell before them <b>+2</b>, then <b>+1</b>.',
    );
  },
};

const BASIC = ['left', 'right', 'shake', 'still', 'flip', 'flat', 'combo'];
const BUTTONS = ['left', 'right', 'shake', 'flip', 'flat'];
const HEATS = 3;       // koliko rundi (u svakoj svi ponovo jašu)
const WIN_BONUS = 3;
const GRACE = 1500;  // ms: koliko glavni ekran čeka javke posle roka
const HOLD_MS = 300; // nagib/naopako treba zadržati ovoliko
const CALM = 12;     // m/s²: jači trzaj od ovoga poništava „zadržavanje“ (telefon se trese)
const MIRROR = { left: 'right', right: 'left' };
const label = (k) => ({
  left: L('NAGNI LEVO', 'TILT LEFT'), right: L('NAGNI DESNO', 'TILT RIGHT'), shake: L('PROTRESI!', 'SHAKE!'),
  still: L('MIRUJ!', 'FREEZE!'), flip: L('NAOPAKO!', 'FLIP IT!'), flat: L('RAVNO!', 'LAY IT FLAT!'),
}[k]);
const ICON = { left: '⬅️', right: '➡️', shake: '📳', still: '🧊', flip: '🙃', flat: '🍽️' };

export const TWISTS = [
  { id: 'classic', weight: 2, emoji: '🤠', get name() { return L('Klasika', 'Classic'); }, get hint() { return ''; } },
  { id: 'fast', emoji: '⚡', get name() { return L('Brzi bik', 'Bucking bull'); }, get hint() { return L('Svaka komanda ima trećinu manje vremena', 'Every command gets a third less time'); } },
  { id: 'simon', emoji: '🗣️', get name() { return L('Simon kaže', 'Simon says'); }, get hint() { return L('Radi samo kad piše „SIMON KAŽE“ — sivu komandu NE radi', 'Only obey “SIMON SAYS” — DON’T do the grey command'); } },
  { id: 'mirror', emoji: '🪞', get name() { return L('Ogledalo', 'Mirror'); }, get hint() { return L('LEVO znači DESNO, DESNO znači LEVO', 'LEFT means RIGHT, RIGHT means LEFT'); } },
  { id: 'combo', emoji: '🔗', get name() { return L('Kombinacije', 'Combos'); }, get hint() { return L('Svaka komanda ima dva poteza zaredom', 'Every command is two moves in a row'); } },
  { id: 'marathon', emoji: '🏔️', get name() { return L('Maraton', 'Marathon'); }, get hint() { return L('Više komandi, a vreme se brže skraćuje', 'More commands, and the time shrinks faster'); } },
];
const twistOf = (g) => TWISTS.find((t) => t.id === g.twist) ?? TWISTS[0];

export function start(ctx) {
  const ids = ctx.activePlayers().map((p) => p.id);
  const twists = pickTwists('rodeo', TWISTS, HEATS).map((t) => t.id);
  ctx.state.game = { id: 'rodeo', nonce: Math.random().toString(36).slice(2, 7), round: 0, heat: 0, heats: HEATS, n: 0, step: 'intro', ids, alive: ids, out: [], speed: ctx.speed, _twists: twists };
  ctx.broadcast();
  ctx.after(6000, () => startHeat(ctx));
}

function startHeat(ctx) {
  const g = ctx.state.game;
  g.heat += 1;
  g.n = 0;
  g.twist = g._twists[g.heat - 1] ?? 'classic';
  g.max = g.twist === 'marathon' ? randStep(14, 16) : randStep(8, 12);
  g.ids = ctx.activePlayers().map((p) => p.id);
  g.alive = [...g.ids];
  g.out = [];
  g.fallGroups = [];
  g.winner = null;
  g.cmd = null;
  if (g.twist === 'classic') return command(ctx);
  // Preokret runde: kratka najava.
  g.step = 'ready';
  ctx.sound('count');
  ctx.broadcast();
  ctx.after(2600, () => command(ctx));
  return undefined;
}

// Rok za n-tu komandu runde.
function windowFor(g, n) {
  const shrink = g.twist === 'marathon' ? 230 : 170;
  const base = Math.max(g.twist === 'marathon' ? 1100 : 1300, 3300 - n * shrink);
  return Math.round(base * (g.twist === 'fast' ? 0.67 : 1));
}

// Šta zaista treba uraditi (posle 🪞 ogledala): lista poza redom, ili [] = ništa (MIRUJ / lažna komanda).
export function needed(cmd, twist) {
  if (cmd.fake || cmd.kind === 'still') return [];
  const flip = (k) => (twist === 'mirror' ? MIRROR[k] ?? k : k);
  return (cmd.kind === 'combo' ? cmd.steps : [cmd.kind]).map(flip);
}

function command(ctx) {
  const g = ctx.state.game;
  g.alive = g.alive.filter((id) => ctx.player(id)?.connected);
  if (g.alive.length <= 1 || g.n >= g.max) return end(ctx);
  g.round += 1; // redni broj komande u celoj igri (ključ za telefone)
  g.n += 1;     // redni broj komande u ovoj rundi
  let kind;
  if (g.twist === 'combo') kind = Math.random() < 0.2 ? 'still' : 'combo';
  else {
    const options = BASIC.filter((k) => k !== g.cmd?.kind && (k !== 'combo' || g.n > 2));
    kind = randPick(options);
  }
  const cmd = { kind, seq: g.round };
  if (kind === 'combo') {
    const a = randPick(['left', 'right', 'flip', 'flat', 'shake']);
    cmd.steps = [a, randPick(['left', 'right', 'flip', 'flat', 'shake'].filter((k) => k !== a))];
  }
  if (kind === 'shake' || cmd.steps?.includes('shake')) cmd.count = randStep(3, 6);
  // 🗣️ Simon kaže: ~40 % komandi je lažno (sive) — njih NE radiš.
  if (g.twist === 'simon' && kind !== 'still' && Math.random() < 0.4) cmd.fake = true;
  cmd.ms = kind === 'still' ? randStep(1500, 3200, 100) : cmd.fake ? randStep(1600, 2400, 100) : windowFor(g, g.n) * (kind === 'combo' ? 1.7 : 1);
  cmd.ms = Math.round(cmd.ms);
  g.cmd = cmd;
  g.done = {};
  g.fell = null;
  g.step = 'cmd';
  ctx.sound('go', { tvLate: true }); // sa TV-om: znak svira telefon (TV kasni)
  ctx.broadcast();
  const seq = g.round;
  // Telefon sam javi i pad (kad mu istekne rok); ovo je samo za one koji se ne jave (otišli, zaglavili).
  ctx.after(cmd.ms + GRACE / ctx.speed, () => settle(ctx, seq));
  return undefined;
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'rodeo' || !g || g.step !== 'cmd' || payload.nonce !== g.nonce || payload.seq !== g.cmd.seq || !g.alive.includes(from) || from in g.done) return;
  g.done[from] = !!payload.ok;
  ctx.sound(payload.ok ? 'pass' : 'out');
  // Svi su se izjasnili — ne čekamo istek.
  if (g.alive.every((id) => id in g.done || !ctx.player(id)?.connected)) settle(ctx, g.cmd.seq);
  else ctx.broadcast();
}

function settle(ctx, seq) {
  const g = ctx.state.game;
  if (g.step !== 'cmd' || g.cmd.seq !== seq) return;
  ctx.clearTimers();
  const ok = g.alive.filter((id) => g.done[id] === true);
  // Ako su svi pali na istoj komandi — niko ne ispada (bik je bio prejak 😄).
  const fell = ok.length ? g.alive.filter((id) => !ok.includes(id)) : [];
  g.alive = g.alive.filter((id) => !fell.includes(id));
  g.out = [...g.out, ...fell];
  if (fell.length) g.fallGroups = [...(g.fallGroups ?? []), fell];
  g.fell = fell;
  g.allFell = !ok.length;
  g.step = 'result';
  if (fell.length) ctx.sound('out');
  ctx.broadcast();
  ctx.after(fell.length || g.allFell ? 2200 : 900, () => command(ctx));
}

function end(ctx) {
  const g = ctx.state.game;
  g.winner = g.alive.length === 1 ? g.alive[0] : null;
  // Poeni runde po redosledu: ko je ostao na biku +3; ko je pao poslednji +2, pre njega +1.
  // Ako ih je više izdržalo do kraja, svi oni dobijaju +3.
  const award = (id, pts) => { const p = ctx.player(id); if (p && pts > 0) p.score += pts; };
  for (const id of g.alive) award(id, WIN_BONUS);
  const groups = g.fallGroups ?? [];
  // Ko je pao prvi (najgori) ne dobija ništa.
  groups.slice().reverse().forEach((ids, i) => { const first = i === groups.length - 1; for (const id of ids) award(id, first ? 0 : [2, 1][i] ?? 0); });
  g.step = 'winner';
  ctx.sound('end');
  ctx.broadcast();
  ctx.after(4000, () => (g.heat >= g.heats ? ctx.finish() : startHeat(ctx)));
}

// Tekst komande (TV i telefon).
function cmdText(cmd) {
  if (cmd.kind === 'combo') return cmd.steps.map((k) => `${label(k)}${k === 'shake' ? ` ×${cmd.count}` : ''}`).join(L(' PA ', ' THEN '));
  return `${label(cmd.kind)}${cmd.kind === 'shake' ? ` ×${cmd.count}` : ''}`;
}
const cmdIcon = (cmd) => (cmd.kind === 'combo' ? cmd.steps.map((k) => ICON[k]).join('➜') : ICON[cmd.kind]);
const simonTag = (g, cmd) => (g.twist !== 'simon' || cmd.kind === 'still' ? '' : cmd.fake ? `<small class="rodeo-simon fake">${L('(niko ništa nije rekao…)', '(nobody said anything…)')}</small>` : `<small class="rodeo-simon">🗣️ ${L('SIMON KAŽE:', 'SIMON SAYS:')}</small>`);

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return heroIntro(intro(meta, L('Stani, drži telefon ispred sebe — i drži se! 🐂 · svaka runda drugačija 🌀', 'Stand up, hold your phone in front of you — and hang on! 🐂 · every round is different 🌀')), bullArt());
  const chip = (id) => `<li class="player-chip ${g.alive.includes(id) ? (g.done?.[id] === true ? 'cashed' : '') : 'away'}"><span class="avatar">${P(players, id)?.avatar ?? ''}</span><span class="name">${esc(P(players, id)?.name ?? '')}</span><span>${g.alive.includes(id) ? (g.done?.[id] === true ? '✅' : '🤠') : '💫'}</span></li>`;
  const row = `<ul class="player-row">${g.ids.map(chip).join('')}</ul>`;
  const tw = twistOf(g);
  // Scena: bik sa jahačima na leđima; ko je pao sedi u prašini.
  const who = (id) => ({ id, avatar: P(players, id)?.avatar ?? '', ok: g.step === 'cmd' && g.done?.[id] === true });
  const fellNow = g.step === 'result' ? g.fell ?? [] : [];
  const scene = (extra = {}) => rodeoScene({ riders: g.alive.map(who), out: g.out.filter((id) => !fellNow.includes(id)).map(who), ...extra });
  if (g.step === 'ready') {
    return `<section class="talk-live rodeo-live" data-twist="${g.twist}"><div class="round-label">${L('Runda', 'Round')} ${g.heat}/${g.heats}</div>${twistBadge(tw, true)}<h1>${L('Spremi se…', 'Get ready…')}</h1>${scene({ mount: true })}${row}</section>`;
  }
  if (g.step === 'winner') {
    const w = P(players, g.winner);
    return `
      <section class="talk-live rodeo-live" data-twist="${g.twist}">
        <div class="round-label">${L('Runda', 'Round')} ${g.heat}/${g.heats}</div>
        ${scene({ mood: 'tamed', trophy: true })}
        <h1>${w ? `${w.avatar} ${esc(w.name)} ${L('je ukrotio/la bika!', 'tamed the bull!')}` : L(`Izdržali ste svih ${g.n} komandi!`, `You survived all ${g.n} commands!`)}</h1>
        ${w ? `<p class="rules"><span class="pts plus">+${WIN_BONUS}</span></p>` : ''}
        ${row}
      </section>`;
  }
  const head = `<div class="round-label">${L('Runda', 'Round')} ${g.heat}/${g.heats} · ${L('komanda', 'command')} ${g.n}/${g.max}</div>${twistBadge(tw)}`;
  if (g.step === 'result') {
    return `
      <section class="talk-live rodeo-live result ${g.fell.length ? 'fell' : ''}" data-twist="${g.twist}">${head}
        <h1 class="rodeo-cmd">${g.fell.length ? `💫 ${g.fell.map((id) => esc(P(players, id)?.name ?? '')).join(', ')} ${L('pada!', 'falls off!')}` : g.allFell ? L('Svi ste pali — niko ne ispada 😅', 'Everyone fell — nobody is out 😅') : L('Svi se drže! 👏', 'Everyone hangs on! 👏')}</h1>
        ${scene({ fell: g.fell.map(who), mood: g.fell.length ? 'smug' : '' })}
        ${row}
      </section>`;
  }
  // Bik zauzme pozu komande tek kad i TV sme da je pokaže (--late); lažnu komandu (Simon) ne radi ni on.
  return `
    <section class="talk-live rodeo-live cmd ${g.cmd.fake ? 'fake' : ''}" data-twist="${g.twist}">${head}
      <div class="rd-card tv-late ${g.cmd.kind === 'combo' ? 'combo' : ''}" data-seq="${g.cmd.seq}"><div class="rd-slam"><span class="rodeo-icon">${cmdIcon(g.cmd)}</span><h1 class="rodeo-cmd">${simonTag(g, g.cmd)}${cmdText(g.cmd)}</h1></div></div>
      <div class="countdown tv-late" data-seq="${g.cmd.seq}"><div style="animation-duration:${g.cmd.ms * g.speed}ms"></div></div>
      ${scene({ poses: g.cmd.fake ? [] : g.cmd.kind === 'combo' ? g.cmd.steps : [g.cmd.kind] })}
      ${row}
    </section>`;
}

// --- telefon ----------------------------------------------------------------
let cur = null;
let wired = false;
let loop = null;

function wire() {
  if (wired) return;
  wired = true;
  onMotion((kind) => {
    if (kind !== 'shake' || !cur) return;
    const { local } = cur;
    local.shakes = (local.shakes ?? 0) + 1;
  });
}

function answer(pc, ok) {
  const g = pc.state.game;
  const { local } = pc;
  if (local.sentSeq === g.cmd.seq) return;
  local.sentSeq = g.cmd.seq;
  local.sentOk = ok;
  navigator.vibrate?.(ok ? 30 : 300);
  pc.send('rodeo', { nonce: g.nonce, seq: g.cmd.seq, ok });
  pc.render();
}

// Da li telefon trenutno „drži“ pozu k (iz gravitacije; ako je nema — iz uglova).
function inPose(k) {
  if (motion.gravOk) {
    if (k === 'left') return motion.gx > 4.2;
    if (k === 'right') return motion.gx < -4.2;
    if (k === 'flip') return motion.gz < -6 || motion.gy < -6;
    if (k === 'flat') return motion.gz > 8.6 && Math.abs(motion.gy) < 4;
    return false;
  }
  if (k === 'left') return motion.gamma < -28;
  if (k === 'right') return motion.gamma > 28;
  if (k === 'flip') return Math.abs(motion.beta) > 135;
  if (k === 'flat') return Math.abs(motion.beta) < 25 && Math.abs(motion.gamma) < 25;
  return false;
}

function startLoop() {
  if (loop) return;
  loop = setInterval(() => {
    const pc = cur;
    const g = pc?.state?.game;
    if (!g || g.id !== 'rodeo' || g.step !== 'cmd' || !g.alive.includes(pc.id)) { clearInterval(loop); loop = null; return; }
    const { local } = pc;
    if (local.sentSeq === g.cmd.seq) return;
    const now = performance.now();
    const t = now - local.cmdAt;
    const ms = g.cmd.ms * (g.speed || 1);
    const need = needed(g.cmd, g.twist);
    // Najjači trzaj od prošlog čitanja (motion.peak) — da se ne propusti nijedan između dva čitanja.
    const peak = motion.peak;
    motion.peak = 0;
    if (g.cmd.kind === 'still') {
      // Prvih 450 ms je „kočenje“; posle toga svaki pokret = pad. Na kraju SVOG roka — uspeh.
      if (motion.ok && t > 450 && motion.lastMoveAt > local.cmdAt + 450) return answer(pc, false);
      if (t >= ms) return answer(pc, true);
      return undefined;
    }
    if (g.cmd.fake) {
      // 🗣️ Lažna komanda: ko je ipak uradi — pada; ko izdrži do kraja — prolazi.
      if (motion.ok && t > 300 && (inPose(poseOf(g, g.cmd)) || (g.cmd.kind === 'shake' && (local.shakes ?? 0) >= 2))) return answer(pc, false);
      if (t >= ms) return answer(pc, true);
      return undefined;
    }
    if (t >= ms) return answer(pc, false); // rok je istekao na ovom telefonu — pad
    if (!motion.ok) return undefined; // bez senzora: dugmad
    const k = need[local.stage ?? 0];
    if (k === 'shake') {
      if ((local.shakes ?? 0) >= (g.cmd.count ?? 3)) return advance(pc);
      return undefined;
    }
    // Važi tek kad je telefon prilično miran (bez jakih trzaja) i tako ga držiš HOLD_MS.
    if (!inPose(k) || peak >= CALM || motion.mag >= CALM) { local.holdAt = null; return undefined; }
    local.holdAt ??= now;
    if (now - local.holdAt >= HOLD_MS) return advance(pc);
    return undefined;
  }, 50);
}
// Poza koju lažna komanda „traži“ (da bi se videlo da ju je neko ipak uradio).
const poseOf = (g, cmd) => (cmd.kind === 'combo' ? cmd.steps[0] : cmd.kind);

// Jedan potez komande je urađen (kombinacija ima dva).
function advance(pc) {
  const g = pc.state.game;
  const { local } = pc;
  local.stage = (local.stage ?? 0) + 1;
  local.holdAt = null;
  local.shakes = 0;
  if (local.stage >= needed(g.cmd, g.twist).length) return answer(pc, true);
  navigator.vibrate?.(25);
  pc.render();
  return undefined;
}

export function renderPlayer(pc) {
  listenMotion();
  wire();
  cur = pc;
  const g = pc.state.game;
  const { local, id } = pc;
  if (g.step === 'intro') {
    return heroIntro(introPhone(meta, L('Drži telefon ispred sebe, ekran ka tebi.', 'Hold your phone in front of you, screen facing you.')), bullArt())
      .replace('</section>', `${permButton()}${sensorNote().replace(L('tapkaj po ekranu umesto mućkanja', 'tap the screen instead of shaking'), L('dobijaš dugmad umesto pokreta', 'you get buttons instead of moves'))}</section>`);
  }
  const tw = twistOf(g);
  const mine = P(pc.state.players, id)?.avatar ?? '🤠';
  if (g.step === 'ready') {
    return `<section class="tap-zone intro"><div class="round-label">${L('Runda', 'Round')} ${g.heat}/${g.heats}</div><div class="huge">${tw.emoji}</div>${twistBadge(tw, true)}<h2>${L('Spremi se…', 'Get ready…')}</h2>${permButton()}</section>`;
  }
  if (g.step === 'winner') {
    const me = g.winner === id;
    const more = g.heat < g.heats;
    return `<section class="tap-zone result"><div class="huge rd-ph">${me ? `${riderArt(mine)}<span class="rd-cup">🏆</span>` : '🐂'}</div><h2>${me ? L('Ukrotio/la si bika!', 'You tamed the bull!') : more ? L('Kraj runde — svi ponovo na bika!', 'Round over — everyone back on the bull!') : L('Kraj!', 'Game over!')}</h2>${me ? `<p class="pts-big">+${WIN_BONUS}</p>` : ''}</section>`;
  }
  if (!g.alive.includes(id)) {
    return `<section class="tap-zone done out"><div class="huge rd-ph">${g.ids.includes(id) ? dizzyArt(mine) : '🍿'}</div><h2>${g.ids.includes(id) ? L('Pao/la si sa bika!', 'You fell off the bull!') : L('Igraš od sledeće igre', "You're in from the next game")}</h2><p class="muted">${L('Gledaj ko će izdržati…', 'Watch who hangs on…')}</p>${reactBar(L('Navijaj:', 'Cheer:'))}</section>`;
  }
  if (g.step === 'result') {
    return `<section class="tap-zone done ok"><div class="huge rd-ph">${riderArt(mine)}</div><h2>${g.allFell ? L('Svi ste pali — ideš dalje!', 'Everyone fell — you stay in!') : L('Držiš se!', 'Hanging on!')}</h2></section>`;
  }
  // nova komanda
  if (local.seq !== g.cmd.seq || local.key !== g.nonce) {
    local.seq = g.cmd.seq; local.key = g.nonce;
    local.cmdAt = performance.now(); local.shakes = 0; local.holdAt = null; local.stage = 0;
    motion.peak = 0;
    navigator.vibrate?.(40);
  }
  phoneCue(pc, `rodeo:${g.nonce}:${g.cmd.seq}`, 'go');
  startLoop();
  if (local.sentSeq === g.cmd.seq) {
    return `<section class="tap-zone done ${local.sentOk ? 'ok' : 'out'}"><div class="huge rd-ph">${local.sentOk ? `${riderArt(mine)}<span class="rd-cup">✅</span>` : dizzyArt(mine)}</div><h2>${local.sentOk ? L('Bravo!', 'Nice!') : L('Uh!', 'Ouch!')}</h2></section>`;
  }
  const need = needed(g.cmd, g.twist);
  const buttons = motion.ok ? '' : `
    <div class="rodeo-buttons">
      ${BUTTONS.map((k) => `<button class="rodeo-btn" data-g="rodeo" data-v="${k}">${ICON[k]}</button>`).join('')}
    </div>`;
  const stage = g.cmd.kind === 'combo' && !g.cmd.fake ? `<p class="rodeo-stage">${need.map((k, i) => `<span class="${i < (local.stage ?? 0) ? 'done' : i === (local.stage ?? 0) ? 'now' : ''}">${ICON[k]}</span>`).join('➜')}</p>` : '';
  return `
    <section class="tap-zone rodeo-phone cmd-${g.cmd.kind} ${g.cmd.fake ? 'fake' : ''}" data-press="${need.slice(local.stage ?? 0).join(',')}">
      ${g.twist === 'classic' ? '' : `<p class="rodeo-tw">${tw.emoji} ${tw.name}</p>`}
      <div class="huge">${cmdIcon(g.cmd)}</div>
      ${simonTag(g, g.cmd)}
      <div class="tap-word rodeo-word">${cmdText(g.cmd)}</div>
      ${stage}
      <div class="rd-mini">${rodeoScene({ poses: g.cmd.fake ? [] : g.cmd.kind === 'combo' ? g.cmd.steps : [g.cmd.kind], riders: [{ id, avatar: mine }] })}</div>
      ${buttons}
    </section>`;
}

export function playerTap(pc, event) {
  const g = pc.state.game;
  if (g?.step !== 'cmd' || !g.alive.includes(pc.id) || motion.ok) return;
  const btn = event?.target?.closest?.('[data-g="rodeo"]');
  if (!btn) return;
  cur = pc;
  const { local } = pc;
  if (local.sentSeq === g.cmd.seq) return;
  const need = needed(g.cmd, g.twist);
  if (!need.length) { if (g.cmd.kind === 'still') fakeShake(); answer(pc, false); return; } // dirnuo na MIRUJ ili na lažnu komandu
  if (btn.dataset.v !== need[local.stage ?? 0]) { answer(pc, false); return; }
  advance(pc);
}

export function playerRelease(pc, event) { handlePerm(pc, event); }
