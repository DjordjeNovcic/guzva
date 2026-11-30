// 🎣 Pecanje
// Držiš telefon mirno kao štap. Plovak ponekad samo zaigra (lažno!), a kad riba stvarno zagrize —
// ekran pocrveni i piše VUCI!: trgni telefon naviše. Ko trgne prvi, dobija ribu.
// Ko trgne ranije (na lažni trzaj ili od nervoze) — ostaje bez mamca u toj rundi.
// Trzaj i brzinu meri sam telefon; tap po ekranu je uvek rezerva — ali SVAKI tap pre VUCI! je
// „prerano“ (i sa senzorom), inače bi tapkanje bez prestanka bilo najbolja taktika.
// Sa TV-om: VUCI! prvo pokažu (i odsviraju) telefoni, TV ~0,7 s kasnije. Lažni trzaj plovka
// vibrira isto kao pravi ugriz, da vibracija ne oda ribu.
import { esc, shuffle } from '../ui.js';
import { L } from '../i18n.js';
import { P, intro, introPhone, phoneCue, reactBar } from './common.js';
import { handlePerm, listenMotion, motion, permButton, sensorNote } from './motion.js';

export const meta = {
  id: 'fishing',
  emoji: '🎣',
  get name() { return L('Pecanje', 'Fishing'); },
  get rules() {
    return L(
      'Drži telefon <b>mirno kao štap</b>. Kad riba zagrize i piše <b>VUCI!</b> — <b>trgni telefon</b> naviše. Prvi dobija ribu <b>+2</b>, drugi <b>+1</b>. Ko trgne ranije (plovak ume da zavara!) — <b>−1</b>.',
      'Hold your phone <b>still like a rod</b>. When a fish bites and it says <b>PULL!</b> — <b>jerk your phone</b> up. First gets the fish <b>+2</b>, second <b>+1</b>. Jerk too early (the float can fool you!) — <b>−1</b>.',
    );
  },
};

const ROUNDS = 5;
const WAIT = [3500, 9000];
const BITE_MS = 2600;
const FISH = () => shuffle([
  { e: '🐟', sr: 'Šaran', en: 'Carp' }, { e: '🐠', sr: 'Zlatna ribica', en: 'Goldfish' }, { e: '🐡', sr: 'Riba naduvača', en: 'Pufferfish' },
  { e: '🦈', sr: 'Ajkula', en: 'Shark' }, { e: '🥾', sr: 'Stara čizma', en: 'Old boot' }, { e: '🐙', sr: 'Hobotnica', en: 'Octopus' },
  { e: '🦐', sr: 'Račić', en: 'Shrimp' }, { e: '🐳', sr: 'Kit (!)', en: 'A whale (!)' },
]);
const rand = (a, b) => a + Math.random() * (b - a);

export function start(ctx) {
  ctx.state.game = { id: 'fishing', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: ROUNDS, step: 'intro', fishes: FISH().slice(0, ROUNDS) };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  g.ids = ctx.activePlayers().map((p) => p.id);
  Object.assign(g, { step: 'wait', lost: {}, nib: 0, result: null, fish: g.fishes[g.round - 1], seq: (g.seq ?? 0) + 1, _caught: [] });
  ctx.broadcast();
  const biteAt = rand(...WAIT);
  // 0–2 lažna trzaja plovka pre pravog.
  const fakes = Math.floor(Math.random() * 3);
  for (let i = 0; i < fakes; i++) {
    const at = rand(1200, biteAt - 900);
    ctx.after(at, () => { if (g.step === 'wait') { g.nib += 1; ctx.sound('blip', { freq: 500 }); ctx.broadcast(); } });
  }
  const round = g.round;
  ctx.after(biteAt, () => bite(ctx, round));
}

function bite(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'wait') return;
  g.step = 'bite';
  ctx.sound('go', { tvLate: true }); // sa TV-om: telefon sam svira znak, TV kasni
  ctx.broadcast();
  ctx.after(BITE_MS, () => settle(ctx, round));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (!g || payload?.nonce !== g.nonce || payload.round !== g.round || !g.ids?.includes(from)) return;
  if (type === 'early' && g.step === 'wait' && !g.lost[from]) {
    g.lost[from] = true;
    ctx.sound('out');
    ctx.broadcast();
  } else if (type === 'catch' && g.step === 'bite' && !g.lost[from] && !g._caught.some((c) => c.id === from)) {
    g._caught.push({ id: from, rt: Math.max(0, Math.min(5000, Number(payload.rt) || 5000)) });
    if (g.ids.every((id) => g.lost[id] || g._caught.some((c) => c.id === id) || !ctx.player(id)?.connected)) settle(ctx, g.round);
  }
}

function settle(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'bite') return;
  ctx.clearTimers();
  const caught = g._caught.sort((a, b) => a.rt - b.rt);
  const gained = {};
  caught.forEach((c, i) => { gained[c.id] = i === 0 ? 2 : i === 1 ? 1 : 0; });
  for (const id of Object.keys(g.lost)) gained[id] = -1;
  for (const [id, pts] of Object.entries(gained)) { const p = ctx.player(id); if (p) p.score += pts; }
  g.result = { order: caught.map((c) => ({ id: c.id, rt: Math.round(c.rt) })), gained };
  g.step = 'result';
  ctx.sound(caught.length ? 'cash' : 'end');
  ctx.broadcast();
  ctx.after(4500, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

const fishName = (f) => L(f.sr, f.en);
const sec = (ms) => (ms / 1000).toFixed(2).replace('.', L(',', '.'));

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, L(`${g.rounds} riba · telefon mirno ispred sebe · plovak ume da prevari 😈`, `${g.rounds} fish · phone still in front of you · the float can trick you 😈`));
  const label = `<div class="round-label">${L('Riba', 'Fish')} ${g.round}/${g.rounds}</div>`;
  const row = `<ul class="player-row">${g.ids.map((id) => `<li class="player-chip ${g.lost?.[id] ? 'away' : ''}"><span class="avatar">${P(players, id)?.avatar ?? ''}</span><span class="name">${esc(P(players, id)?.name ?? '')}</span><span>${g.lost?.[id] ? '🪝❌' : '🎣'}</span></li>`).join('')}</ul>`;
  if (g.step === 'result') {
    const first = g.result.order[0];
    const w = first && P(players, first.id);
    return `
      <section class="talk-live fish-live result">${label}
        <div class="huge">${w ? g.fish.e : '🌊'}</div>
        <h1>${w ? `${w.avatar} ${esc(w.name)} ${L('je upecao/la:', 'caught:')} ${fishName(g.fish)}!` : L('Riba je pobegla! 🌊', 'The fish got away! 🌊')}</h1>
        <p class="rules">${g.result.order.map((c, i) => `${esc(P(players, c.id)?.name ?? '')} ${sec(c.rt)} s <span class="pts ${i < 2 ? 'plus' : ''}">+${g.result.gained[c.id]}</span>`).join(' · ')}</p>
        ${Object.keys(g.lost).length ? `<p class="muted">${L('Bez mamca', 'Lost their bait')}: ${Object.keys(g.lost).map((id) => `${P(players, id)?.avatar ?? ''} ${esc(P(players, id)?.name ?? '')}`).join(', ')} <span class="pts minus">−1</span></p>` : ''}
      </section>`;
  }
  const biting = g.step === 'bite';
  return `
    <section class="talk-live fish-live ${g.step}">${label}
      <div class="fish-pond"><span class="fish-float ${biting ? 'under tv-late' : ''}" data-seq="${g.round}-${g.nib}-${g.step}">${biting ? '💦' : '🔴'}</span></div>
      <h1 class="fish-cue ${biting ? 'tv-late' : ''}" data-key="fish-cue-${g.step}">${biting ? L('VUCI! 🎣', 'PULL! 🎣') : L('Ššš… mirno…', 'Shh… hold still…')}</h1>
      ${row}
    </section>`;
}

// --- telefon ----------------------------------------------------------------
let cur = null;
let loop = null;

// Prerano: tek ozbiljan trzaj (da te ne kazni drhtanje ruke). Ulov: dovoljno je i glatko
// podizanje „štapa“ — malo ubrzanje ILI promena nagiba telefona za ~20°.
const EARLY_PEAK = 10;
const CATCH_PEAK = 4;
const CATCH_TILT = 3.4; // m/s² promene gravitacije po osama ≈ 20°

function early(pc) {
  const g = pc.state.game; const { local } = pc;
  local.actedKey = `${g.nonce}:${g.round}`; local.lost = true;
  navigator.vibrate?.(250);
  pc.send('early', { nonce: g.nonce, round: g.round });
  pc.render();
}
function pull(pc) {
  const g = pc.state.game; const { local } = pc;
  local.actedKey = `${g.nonce}:${g.round}`; local.pulled = true;
  navigator.vibrate?.(40);
  pc.send('catch', { nonce: g.nonce, round: g.round, rt: Math.round(performance.now() - local.biteAt) });
  pc.render();
}

function startLoop() {
  if (loop) return;
  loop = setInterval(() => {
    const pc = cur; const g = pc?.state?.game;
    if (!g || g.id !== 'fishing' || !['wait', 'bite'].includes(g.step) || !g.ids?.includes(pc.id)) { clearInterval(loop); loop = null; return; }
    if (!motion.ok) return;
    const { local } = pc;
    const peak = motion.peak; motion.peak = 0;
    if (local.actedKey === `${g.nonce}:${g.round}`) return;
    const now = performance.now();
    if (g.step === 'wait') {
      // Prvih 0,8 s runde se ne računa (dok se telefon smiri u ruci).
      if (now - (local.roundAt ?? 0) > 800 && peak > EARLY_PEAK) early(pc);
      return;
    }
    if (!local.biteAt) return;
    local.base ??= [motion.gx, motion.gy, motion.gz];
    const tilt = motion.gravOk ? Math.hypot(motion.gx - local.base[0], motion.gy - local.base[1], motion.gz - local.base[2]) : 0;
    if (peak > CATCH_PEAK || tilt > CATCH_TILT) pull(pc);
  }, 30);
}

export function renderPlayer(pc) {
  listenMotion();
  cur = pc;
  const g = pc.state.game;
  const { local, id } = pc;
  if (g.step === 'intro') {
    return introPhone(meta, L('Drži telefon kao štap za pecanje i gledaj plovak.', 'Hold your phone like a fishing rod and watch the float.'))
      .replace('</section>', `${permButton()}${sensorNote()}</section>`);
  }
  if (!g.ids.includes(id)) return `<section class="tap-zone intro"><div class="huge">🍿</div><h2>${L('Igraš od sledeće runde', "You're in from the next round")}</h2>${reactBar(L('Navijaj:', 'Cheer:'))}</section>`;
  const key = `${g.nonce}:${g.round}`;
  if (local.key !== key) { local.key = key; local.lost = false; local.pulled = false; local.biteAt = 0; local.base = null; local.roundAt = performance.now(); motion.peak = 0; }
  if (g.step === 'result') {
    const pts = g.result.gained[id] ?? 0;
    const place = g.result.order.findIndex((c) => c.id === id);
    return `
      <section class="tap-zone done ${pts > 0 ? 'ok' : 'out'}">
        <div class="huge">${place === 0 ? g.fish.e : g.lost[id] ? '🪝' : '🌊'}</div>
        <h2>${place === 0 ? L(`Upecao/la si: ${fishName(g.fish)}!`, `You caught: ${fishName(g.fish)}!`) : g.lost[id] ? L('Trgao/la si prerano', 'You pulled too early') : place > 0 ? L('Neko je bio brži', 'Someone was faster') : L('Riba je pobegla', 'The fish got away')}</h2>
        <p class="pts-big">${pts > 0 ? '+' : ''}${pts}</p>
      </section>`;
  }
  if (g.lost?.[id] || local.lost) return `<section class="tap-zone done out"><div class="huge">🪝❌</div><h2>${L('Prerano! Ostao/la si bez mamca', 'Too early! You lost your bait')}</h2><p class="pts-big">−1</p>${reactBar(L('Navijaj:', 'Cheer:'))}</section>`;
  if (g.step === 'bite') {
    if (!local.biteAt) { local.biteAt = performance.now(); local.base = motion.gravOk ? [motion.gx, motion.gy, motion.gz] : null; motion.peak = 0; navigator.vibrate?.([200, 60, 200]); }
    phoneCue(pc, `bite:${key}`, 'go');
    startLoop();
    if (local.pulled) return `<section class="tap-zone done ok"><div class="huge">🎣</div><h2>${L('Vučeš…', 'Reeling in…')}</h2></section>`;
    return `<section class="tap-zone fish-phone bite"><div class="tap-word">${L('VUCI!', 'PULL!')}</div><p>${motion.ok ? L('Podigni telefon — ili tapni!', 'Lift your phone — or tap!') : L('TAPNI!', 'TAP!')}</p></section>`;
  }
  startLoop();
  // Lažni trzaj plovka vibrira isto kao pravi ugriz.
  if (g.nib && local.nibSeen !== `${key}:${g.nib}`) { local.nibSeen = `${key}:${g.nib}`; navigator.vibrate?.([200, 60, 200]); }
  return `
    <section class="tap-zone fish-phone wait">
      <div class="round-label">${L('Riba', 'Fish')} ${g.round}/${g.rounds}</div>
      <div class="fish-pond phone"><span class="fish-float" data-seq="${g.nib}" style="animation-name:${g.nib ? `fish-nib${g.nib % 2}` : 'fish-bob'}">🔴</span></div>
      <h2>${L('Ššš… mirno…', 'Shh… hold still…')}</h2>
      <p class="muted">${motion.ok ? L('Ne mrdaj dok ne piše VUCI!', "Don't move until it says PULL!") : L('Ne diraj ekran dok ne piše VUCI!', "Don't touch the screen until it says PULL!")}</p>
      ${permButton()}
    </section>`;
}

export function playerTap(pc, event) {
  const g = pc.state.game;
  if (event?.target?.closest?.('[data-motion], [data-action]')) return;
  cur = pc;
  const { local } = pc;
  if (!g?.ids?.includes(pc.id) || local.actedKey === `${g.nonce}:${g.round}` || g.lost?.[pc.id]) return;
  // Na VUCI! tap važi uvek (i kad senzor radi) — rezerva ako telefon ne oseti pokret.
  if (g.step === 'bite' && local.biteAt) pull(pc);
  // Pre VUCI! svaki tap je prerano — za sve (prvih 0,6 s runde se ne računa: tap sa prošlog ekrana).
  else if (g.step === 'wait' && performance.now() - (local.roundAt ?? 0) > 600) early(pc);
}

export function playerRelease(pc, event) { handlePerm(pc, event); }
