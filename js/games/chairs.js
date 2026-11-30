// 🪑 Muzičke stolice
// Muzika svira, svi „plešu“. Kad muzika stane i ekran pozeleni (SEDI!), svi tapnu — stolica ima
// jedna manje nego igrača, pa najsporiji ispada. Ponekad muzika stane LAŽNO (ekran ne pozeleni):
// ko tada tapne — ispada odmah. Igra se dok ne ostane jedan.
// Brzina se meri na samom telefonu (od trenutka kad je video SEDI!), da internet ne odlučuje.
// Sa TV-om: telefon sam svira znak i pozeleni prvi; TV pokaže SEDI! i utiša muziku ~0,7 s kasnije
// (inače bi se reagovalo na TV, a ne na telefon). Lažna pauza utiša muziku odmah, ali telefon ne pozeleni.
import { esc } from '../ui.js';
import { L } from '../i18n.js';
import { play } from '../sound.js';
import { P, intro, introPhone, phoneCue, reactBar } from './common.js';

export const meta = {
  id: 'chairs',
  emoji: '🪑',
  blitz: true,
  get name() { return L('Muzičke stolice', 'Musical Chairs'); },
  get rules() {
    return L(
      'Muzika svira — kad stane i ekran pozeleni <b>SEDI!</b>, tapni što brže. Stolica ima jedna manje: <b>najsporiji ispada</b>. Ako tapneš dok muzika svira ili na lažnu pauzu — <b>ispadaš</b>! Za svaku preživljenu rundu <b>+1</b>, pobednik još <b>+3</b>.',
      'The music plays — when it stops and the screen turns green <b>SIT!</b>, tap as fast as you can. There is one chair too few: <b>the slowest is out</b>. Tap while the music plays or on a fake pause — <b>you are out</b>! <b>+1</b> for every round you survive, the winner gets <b>+3</b> more.',
    );
  },
};

const MUSIC = [4000, 11000]; // koliko svira pre (lažne ili prave) pauze
const FAKE_CHANCE = 0.35;
const FAKE_MS = 1300;
const SIT_MS = 3500; // koliko se čeka na sedanje
const WIN_BONUS = 3;
const TV_LATE = 700; // isto kao u host.js: TV kasni sa znakom

const rand = (a, b) => a + Math.random() * (b - a);

// Melodija (MIDI) — vesela petlja, svira na glavnom ekranu (TV) ili na telefonima (online).
const TUNE = [72, 76, 79, 76, 77, 81, 79, 76, 72, 76, 79, 84, 83, 79, 76, 74];
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
let beat = null;
let lingerUntil = 0; // TV: posle prave pauze muzika svira još malo (telefon mora da bude prvi)
// `still()` kaže da li muzika još treba da svira (npr. igra preskočena usred muzike → stop).
function startBeat(still) {
  if (beat) return;
  let i = 0;
  beat = setInterval(() => {
    if (!still() && performance.now() >= lingerUntil) { stopBeat(); return; }
    play('blip', { freq: midi(TUNE[i % TUNE.length]) });
    if (i % 2 === 0) play('blip', { freq: midi(TUNE[i % TUNE.length] - 24) });
    i += 1;
  }, 190);
}
const musicOn = (state) => state?.phase !== 'final' && state?.phase !== 'lobby' && state?.game?.id === 'chairs' && state.game.step === 'music';
function stopBeat() { clearInterval(beat); beat = null; }

// ---------------------------------------------------------------------------
// Glavni ekran
// ---------------------------------------------------------------------------

export function start(ctx) {
  const ids = ctx.activePlayers().map((p) => p.id);
  ctx.state.game = { id: 'chairs', nonce: Math.random().toString(36).slice(2, 7), round: 0, step: 'intro', alive: ids, ids, out: [], result: null };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

let pending = {}; // id → vreme reakcije (ms) u ovoj pauzi

function hostBeat(ctx, on) {
  if (ctx.online) return; // online: muzika svira na telefonima
  if (on) startBeat(() => musicOn({ phase: 'game', ...ctx.state })); else stopBeat();
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.alive = g.alive.filter((id) => ctx.player(id)?.connected);
  if (g.alive.length <= 1) return end(ctx);
  g.round += 1;
  g.chairs = g.alive.length - 1;
  g.result = null;
  g.fakes = 0;
  music(ctx);
}

function music(ctx) {
  const g = ctx.state.game;
  g.step = 'music';
  g.seq = (g.seq ?? 0) + 1;
  pending = {};
  hostBeat(ctx, true);
  ctx.broadcast();
  const fake = g.fakes < 2 && Math.random() < FAKE_CHANCE;
  const seq = g.seq;
  ctx.after(rand(...MUSIC), () => (fake ? fakeStop(ctx, seq) : realStop(ctx, seq)));
}

function fakeStop(ctx, seq) {
  const g = ctx.state.game;
  if (g.seq !== seq || g.step !== 'music') return;
  g.fakes += 1;
  g.step = 'fake';
  hostBeat(ctx, false);
  ctx.broadcast();
  ctx.after(FAKE_MS, () => { if (g.seq === seq && g.step === 'fake') music(ctx); });
}

function realStop(ctx, seq) {
  const g = ctx.state.game;
  if (g.seq !== seq || g.step !== 'music') return;
  g.step = 'sit';
  g.seq += 1;
  pending = {};
  // TV: muzika staje ~0,7 s posle (telefoni već pozelene i sami odsviraju znak). Online: odmah.
  if (ctx.online) hostBeat(ctx, false); else lingerUntil = performance.now() + TV_LATE * ctx.speed;
  ctx.sound('go', { tvLate: true });
  ctx.broadcast();
  const sitSeq = g.seq;
  ctx.after(SIT_MS, () => settle(ctx, sitSeq));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (!g || payload?.nonce !== g.nonce || !g.alive.includes(from)) return;
  // Tapnuo dok muzika svira ili na lažnu pauzu — ispada odmah.
  if (type === 'early' && (g.step === 'music' || g.step === 'fake') && payload.seq === g.seq) {
    knockOut(ctx, from, 'early');
    return;
  }
  if (type === 'sit' && g.step === 'sit' && payload.seq === g.seq && !(from in pending)) {
    pending[from] = Math.max(0, Math.min(10000, Number(payload.rt) || 10000));
    ctx.sound('pass');
    if (g.alive.every((id) => id in pending || !ctx.player(id)?.connected)) settle(ctx, g.seq);
    else ctx.broadcast();
  }
}

function knockOut(ctx, id, why) {
  const g = ctx.state.game;
  g.alive = g.alive.filter((x) => x !== id);
  g.out = [...g.out, { id, why, round: g.round }];
  ctx.sound('out');
  // Ostao samo jedan (ili niko) — kraj.
  if (g.alive.length <= 1) { hostBeat(ctx, false); ctx.clearTimers(); return end(ctx); }
  g.chairs = Math.min(g.chairs, g.alive.length - 1);
  ctx.broadcast();
  return undefined;
}

function settle(ctx, seq) {
  const g = ctx.state.game;
  if (g.seq !== seq || g.step !== 'sit') return;
  ctx.clearTimers();
  const sat = g.alive.filter((id) => id in pending).sort((a, b) => pending[a] - pending[b]);
  const chairs = sat.slice(0, g.chairs);
  // Ako niko nije seo — niko ne ispada (svi su zaspali 😴), runda se ponavlja.
  const losers = chairs.length ? g.alive.filter((id) => !chairs.includes(id)) : [];
  for (const id of chairs) { const p = ctx.player(id); if (p) p.score += 1; }
  g.alive = g.alive.filter((id) => !losers.includes(id));
  g.out = [...g.out, ...losers.map((id) => ({ id, why: id in pending ? 'slow' : 'asleep', round: g.round }))];
  g.result = { chairs, losers, times: Object.fromEntries(sat.map((id) => [id, Math.round(pending[id])])) };
  g.step = 'result';
  ctx.sound(losers.length ? 'out' : 'end');
  ctx.broadcast();
  ctx.after(4000, () => (g.alive.length <= 1 ? end(ctx) : nextRound(ctx)));
}

function end(ctx) {
  const g = ctx.state.game;
  lingerUntil = 0;
  hostBeat(ctx, false);
  const winner = g.alive.length === 1 ? g.alive[0] : null;
  if (winner) { const p = ctx.player(winner); if (p) p.score += WIN_BONUS; }
  g.winner = winner;
  g.step = 'winner';
  ctx.sound('end');
  ctx.broadcast();
  ctx.after(4500, () => ctx.finish());
}

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, L('Slušaj muziku i gledaj ekran — lažne pauze su zamka 😈', 'Listen to the music and watch the screen — fake pauses are a trap 😈'));
  const label = `<div class="round-label">${L('Runda', 'Round')} ${g.round}</div>`;
  const chip = (id, extra = '') => `<li class="player-chip ${extra}"><span class="avatar">${P(players, id)?.avatar ?? ''}</span><span class="name">${esc(P(players, id)?.name ?? '')}</span></li>`;
  const outList = g.out.length ? `<p class="muted chairs-out">${L('Ispali', 'Out')}: ${g.out.map((o) => `${P(players, o.id)?.avatar ?? ''} ${esc(P(players, o.id)?.name ?? '')}${o.why === 'early' ? ' 🙊' : ''}`).join(' · ')}</p>` : '';

  if (g.step === 'winner') {
    const w = P(players, g.winner);
    return `
      <section class="talk-live chairs-live">
        <div class="huge">👑🪑</div>
        <h1>${w ? `${w.avatar} ${esc(w.name)}` : L('Niko', 'Nobody')} ${L('je poslednji na stolici!', 'has the last chair!')}</h1>
        ${w ? `<p class="rules"><span class="pts plus">+${WIN_BONUS}</span> ${L('bonus za pobedu', 'winner bonus')}</p>` : ''}
        ${outList}
      </section>`;
  }

  const chairs = Array.from({ length: g.chairs }, (_, i) => `<span class="chair" style="--i:${i}">🪑</span>`).join('');
  if (g.step === 'result') {
    const r = g.result;
    return `
      <section class="talk-live chairs-live">${label}
        <div class="chairs-row">${chairs}</div>
        ${r.losers.length
          ? `<h1 class="chairs-verdict">${r.losers.map((id) => `${P(players, id)?.avatar ?? ''} ${esc(P(players, id)?.name ?? '')}`).join(', ')} ${L('ostaje bez stolice!', 'has no chair!')}</h1>`
          : `<h1 class="chairs-verdict">${L('Niko nije seo — ponovo! 😴', 'Nobody sat — again! 😴')}</h1>`}
        <ul class="player-row">${r.chairs.map((id) => chip(id, 'cashed')).join('')}</ul>
        <p class="muted">${r.chairs.map((id) => `${esc(P(players, id)?.name ?? '')} ${(r.times[id] / 1000).toFixed(2).replace('.', L(',', '.'))} s`).join(' · ')}</p>
        ${outList}
      </section>`;
  }

  const sit = g.step === 'sit';
  return `
    <section class="talk-live chairs-live ${g.step}">${label}
      <div class="chairs-row">${chairs}</div>
      <h1 class="chairs-cue ${sit ? 'tv-late' : ''}" data-key="cue-${g.step}">${sit ? L('SEDI! 🪑', 'SIT! 🪑') : g.step === 'fake' ? '🤫 …' : L('🎵 Muzika svira… 💃', '🎵 Music playing… 💃')}</h1>
      <ul class="player-row">${g.alive.map((id) => chip(id, 'dancing')).join('')}</ul>
      <p class="muted">${L(`${g.alive.length} igrača · ${g.chairs} ${g.chairs === 1 ? 'stolica' : 'stolice'}`, `${g.alive.length} players · ${g.chairs} ${g.chairs === 1 ? 'chair' : 'chairs'}`)}</p>
      ${outList}
    </section>`;
}

// ---------------------------------------------------------------------------
// Telefon
// ---------------------------------------------------------------------------

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  // Online: muzika svira na svakom telefonu.
  if (pc.state.online && g.step === 'music') startBeat(() => musicOn(pc.state)); else stopBeat();
  if (g.step === 'intro') return introPhone(meta, L('Ceo ekran je dugme. Čekaj zeleno!', 'The whole screen is the button. Wait for green!'));

  const playing = g.alive.includes(id);
  if (g.step === 'winner') {
    const me = g.winner === id;
    return `<section class="tap-zone result"><div class="huge">${me ? '👑' : '🪑'}</div><h2>${me ? L('Poslednja stolica je tvoja!', 'The last chair is yours!') : L('Kraj!', 'Game over!')}</h2>${me ? `<p class="pts-big">+${WIN_BONUS}</p>` : ''}</section>`;
  }
  if (!playing) {
    const o = g.out.find((x) => x.id === id);
    const why = !o ? L('Igraš od sledeće igre', "You're in from the next game")
      : o.why === 'early' ? L('Tapnuo/la si pre vremena 🙊', 'You tapped too early 🙊')
        : o.why === 'asleep' ? L('Nisi seo/la na vreme 😴', "You didn't sit in time 😴")
          : L('Ostao/la si bez stolice', 'You were left without a chair');
    return `<section class="tap-zone done out"><div class="huge">🍿</div><h2>${why}</h2><p class="muted">${L('Gledaj ko će poslednji sesti', 'Watch who gets the last chair')}</p>${reactBar(L('Navijaj:', 'Cheer:'))}</section>`;
  }

  if (g.step === 'result') {
    const r = g.result;
    const safe = r.chairs.includes(id);
    return `
      <section class="tap-zone done ${safe ? 'ok' : 'out'}">
        <div class="huge">${safe ? '🪑' : '😵'}</div>
        <h2>${safe ? L('Sedeo/la si!', 'You got a chair!') : L('Bez stolice — ispadaš!', 'No chair — you are out!')}</h2>
        ${safe && r.times[id] != null ? `<p class="muted">${(r.times[id] / 1000).toFixed(2).replace('.', L(',', '.'))} s</p><p class="pts-big">+1</p>` : ''}
      </section>`;
  }

  const key = `${g.nonce}:${g.seq}`;
  if (g.step === 'sit') {
    if (local.sitKey !== key) { local.sitKey = key; local.sitAt = performance.now(); local.sat = false; navigator.vibrate?.(60); }
    phoneCue(pc, `sit:${key}`, 'go'); // sa TV-om: znak svira sam telefon, kad pozeleni
    if (local.sat) return `<section class="tap-zone done ok"><div class="huge">🪑</div><h2>${L('Sedi! Čekamo ostale…', 'Seated! Waiting for the others…')}</h2></section>`;
    return `<section class="tap-zone chairs-phone sit"><div class="tap-word">${L('SEDI!', 'SIT!')}</div><p>${L('TAPNI!', 'TAP!')}</p></section>`;
  }
  // Muzika ili lažna pauza: ne diraj! (Lažna pauza vibrira isto kao prava — vibracija ne sme da oda.)
  if (g.step === 'fake' && local.fakeKey !== key) { local.fakeKey = key; navigator.vibrate?.(60); }
  return `
    <section class="tap-zone chairs-phone ${g.step}">
      <div class="round-label">${L('Runda', 'Round')} ${g.round} · ${g.chairs} 🪑</div>
      <div class="huge dance">${g.step === 'fake' ? '🤫' : '💃'}</div>
      <h2>${g.step === 'fake' ? L('Psst… ne diraj!', "Shh… don't touch!") : L('Pleši… i ne diraj ekran!', "Dance… and don't touch the screen!")}</h2>
      <p class="muted">${L('Kad pozeleni SEDI! — tapni', 'When it turns green SIT! — tap')}</p>
    </section>`;
}

export function playerTap(pc) {
  const g = pc.state.game;
  const { local } = pc;
  if (!g || !g.alive?.includes(pc.id)) return;
  if (g.step === 'sit') {
    if (local.sat || local.sitKey !== `${g.nonce}:${g.seq}`) return;
    local.sat = true;
    navigator.vibrate?.(30);
    pc.send('sit', { nonce: g.nonce, seq: g.seq, rt: Math.round(performance.now() - local.sitAt) });
    pc.render();
  } else if (g.step === 'music' || g.step === 'fake') {
    navigator.vibrate?.(300);
    pc.send('early', { nonce: g.nonce, seq: g.seq });
  }
}
