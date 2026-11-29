// 🎯 Najbliži
// Pitanje čiji je odgovor broj. Svako upiše procenu, a TV ih postavi na brojevnu liniju
// oko tačnog odgovora. Najbliži +3, drugi +2, treći +1.
import { esc, shuffle } from '../ui.js';
import { P, intro, introPhone, startTimer, stopTimer, takeDraft, textForm, timerHost, timerPhone } from './common.js';

export const meta = {
  id: 'closest',
  name: 'Najbliži',
  emoji: '🎯',
  rules: 'Pitanje — odgovor je <b>broj</b>. Upiši procenu. Najbliži tačnom <b>+3</b>, drugi <b>+2</b>, treći <b>+1</b>.',
};

const ROUNDS = 5;
const GUESS_MS = 30000;
const POINTS = [3, 2, 1];
// Samo proverene vrednosti.
const QUESTIONS = [
  ['Koliko kostiju ima odrastao čovek?', 206],
  ['Koliko država ima Evropska unija?', 27],
  ['Koliko sekundi ima jedan dan?', 86400],
  ['Koliko kilometara je obim Zemlje oko ekvatora?', 40075],
  ['Koliko metara je visok Mont Everest?', 8849],
  ['Koliko tipki ima klavir?', 88],
  ['Koje godine je čovek prvi put stao na Mesec?', 1969],
  ['Koliko polja ima šahovska tabla?', 64],
  ['Koliko kilometara je u proseku Mesec udaljen od Zemlje?', 384400],
  ['Koliko metara je visok Burdž Kalifa?', 828],
  ['Koliko država ima Afrika?', 54],
  ['Koliko godina je imao Nikola Tesla kad je umro?', 86],
  ['Koliko metara je dug maraton?', 42195],
  ['Koje godine je potonuo Titanik?', 1912],
  ['Koliko godina je trajao Stogodišnji rat?', 116],
  ['Koliko stanovnika ima Srbija po popisu iz 2022?', 6647003],
  ['Koliko zuba ima odrastao čovek (sa umnjacima)?', 32],
  ['Koliko metara u sekundi prelazi zvuk u vazduhu na 20 °C?', 343],
  ['Koje godine je Bel patentirao telefon?', 1876],
  ['Koliko zvezdica ima na zastavi SAD?', 50],
  ['Koliko metara je visok Ajfelov toranj?', 330],
  ['Koliko stepenika vodi do vrha Ajfelovog tornja?', 1665],
  ['Koliko metara je visok Rtanj?', 1565],
  ['Koliko metara je visok Pančićev vrh na Kopaoniku?', 2017],
  ['Koliko metara je visok Midžor na Staroj planini?', 2169],
  ['Koliko kilometara je duga Drina?', 346],
  ['Koliko kilometara Dunava teče kroz Srbiju?', 588],
  ['Koliko kilometara je duga Velika Morava?', 185],
  ['Koliko metara je visoka Beograđanka?', 101],
  ['Koliko metara je visok Avala toranj?', 205],
  ['Koliko stanovnika ima grad Beograd po popisu iz 2022?', 1681405],
  ['Koje godine je počeo Prvi srpski ustanak?', 1804],
  ['Koje godine je bila Kosovska bitka?', 1389],
  ['Koje godine je pao Berlinski zid?', 1989],
  ['Koje godine je Srbija pobedila na Evroviziji?', 2007],
  ['Koje godine je Novak Đoković prvi put osvojio Vimbldon?', 2011],
  ['Koliko grend slem titula je Novak Đoković osvojio zaključno sa 2024?', 24],
  ['Koliko je minuta trajao najduži teniski meč u istoriji (Isner – Mahut)?', 665],
  ['Koliko metara je visok Kilimandžaro?', 5895],
  ['Koliko metara je visok vodopad Anđeo, najviši na svetu?', 979],
  ['Koliko metara je bila visoka Keopsova piramida kad je izgrađena?', 147],
  ['Koliko metara je visoka Statua slobode zajedno sa postoljem?', 93],
  ['Koliko metara je visoka statua Hrista u Riju (bez postolja)?', 30],
  ['Koliko metara je visok Big Ben (Elizabetina kula)?', 96],
  ['Koliko kilometara je dug Panamski kanal?', 82],
  ['Koliko kilometara je dug tunel ispod Lamanša?', 50],
  ['Koliko kilometara je dug Nil?', 6650],
  ['Koliko kilometara u sekundi prelazi svetlost?', 299792],
  ['Koliko miliona kilometara je Zemlja u proseku udaljena od Sunca?', 150],
  ['Koliko sekundi putuje svetlost od Sunca do Zemlje?', 499],
  ['Koliko ljudi je hodalo po Mesecu?', 12],
  ['Koliko država su članice Ujedinjenih nacija?', 193],
  ['Koliko kostiju ima u ljudskoj šaci (sa ručnim zglobom)?', 27],
  ['Koliko sekundi ima jedna nedelja?', 604800],
];

const fmt = (n) => Number(n).toLocaleString('sr-RS');

export function start(ctx) {
  ctx.state.game = { id: 'closest', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: ROUNDS, step: 'intro', qs: shuffle(QUESTIONS).slice(0, ROUNDS) };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

let answer = 0;

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  const [question, value] = g.qs[g.round - 1];
  answer = value;
  Object.assign(g, { question, answer: null, guesses: {}, result: null, step: 'guess' });
  g.ids = ctx.activePlayers().map((p) => p.id);
  startTimer(ctx, g, GUESS_MS);
  ctx.sound('go');
  ctx.broadcast();
  ctx.after(GUESS_MS, () => reveal(ctx, g.round));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'guess' || g.step !== 'guess' || payload.nonce !== g.nonce || payload.round !== g.round || !g.ids.includes(from)) return;
  const n = Number(String(payload.value ?? '').replace(/\s|\./g, '').replace(',', '.'));
  if (!Number.isFinite(n)) return;
  g.guesses[from] = n;
  ctx.sound('pass');
  if (g.ids.every((id) => id in g.guesses || !ctx.player(id)?.connected)) reveal(ctx, g.round);
  else ctx.broadcast();
}

function reveal(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'guess') return;
  ctx.clearTimers();
  stopTimer(g);
  const rows = Object.entries(g.guesses).map(([id, v]) => ({ id, v, diff: Math.abs(v - answer) })).sort((a, b) => a.diff - b.diff);
  // Isti razmak = isti poeni.
  let place = 0;
  rows.forEach((r, i) => {
    if (i > 0 && r.diff !== rows[i - 1].diff) place = i;
    r.pts = POINTS[place] ?? 0;
  });
  for (const r of rows) {
    const p = ctx.player(r.id);
    if (p) p.score += r.pts;
  }
  g.answer = answer;
  g.result = rows;
  g.step = 'reveal';
  ctx.sound('end');
  ctx.broadcast();
  ctx.after(8000, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, `${g.rounds} pitanja · samo brojevi · nema guglanja 😄`);
  const label = `<div class="round-label">Runda ${g.round}/${g.rounds}</div>`;
  const q = `<h1 class="big-question">${esc(g.question)}</h1>`;
  if (g.step === 'guess') {
    return `
      <section class="talk-live">${label}${q}
        <p class="rules">Upiši procenu na telefonu · ${Object.keys(g.guesses).length}/${g.ids.length}</p>
        ${timerHost(g)}
      </section>`;
  }
  // Brojevna linija: tačan odgovor u sredini, procene relativno (±100% od odgovora).
  const pos = (v) => 50 + Math.max(-1, Math.min(1, (v - g.answer) / (Math.abs(g.answer) || 1))) * 45;
  return `
    <section class="talk-live">${label}${q}
      <div class="answer-big">Tačno: <b>${fmt(g.answer)}</b></div>
      <div class="timeline num-line">
        <div class="axis"></div>
        <div class="target-line"><span>🎯</span></div>
        ${g.result.map((r, i) => `<div class="mark ${i === 0 ? 'best' : ''}" style="left:${pos(r.v)}%; --row:${i % 3}"><span class="avatar">${P(players, r.id)?.avatar ?? ''}</span><span class="t">${fmt(r.v)}</span></div>`).join('')}
      </div>
      <ol class="results">${g.result.map((r, i) => `
        <li class="result-row" style="--i:${i}">
          <span class="place">${i + 1}</span><span class="avatar">${P(players, r.id)?.avatar ?? ''}</span>
          <span class="name">${esc(P(players, r.id)?.name ?? '')}</span>
          <span class="ms">${fmt(r.v)} <small class="muted">(±${fmt(r.diff)})</small></span>
          <span class="pts ${r.pts ? 'plus' : ''}">+${r.pts}</span>
        </li>`).join('')}</ol>
    </section>`;
}

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  if (g.step === 'intro') return introPhone(meta, 'Kucaš samo broj. Ne mora tačno — samo bliže od ostalih!');
  const key = `${g.nonce}:${g.round}`;
  if (local.key !== key) { local.key = key; local.draft = {}; local.sent = null; }
  if (g.step === 'guess') {
    const mine = g.guesses?.[id] ?? local.sent;
    if (mine != null) return `<section class="tap-zone intro"><div class="huge">🤞</div><h2>${fmt(mine)}</h2><p class="muted">Čekamo ostale…</p>${timerPhone(g, local)}</section>`;
    return `
      <section class="tap-zone talk-phone">
        <h2>${esc(g.question)}</h2>
        ${timerPhone(g, local)}
        ${textForm(local, { name: 'g-num', placeholder: 'Tvoja procena (broj)', button: 'Pošalji', max: 12, mode: 'numeric' })}
      </section>`;
  }
  const r = g.result.find((x) => x.id === id);
  return `
    <section class="tap-zone result">
      <div class="huge">${r?.pts === 3 ? '🎯' : r?.pts ? '👌' : '🙈'}</div>
      <h2>Tačno: ${fmt(g.answer)}</h2>
      <p>${r ? `Ti: ${fmt(r.v)}` : 'Nisi poslao/la procenu'}</p>
      <p class="pts-big">+${r?.pts ?? 0}</p>
    </section>`;
}

export function playerSubmit(pc, form) {
  const g = pc.state.game;
  if (form.dataset.form !== 'g-num' || g.step !== 'guess') return;
  const raw = takeDraft(pc.local, 'g-num').trim();
  const n = Number(raw.replace(/\s|\./g, '').replace(',', '.'));
  if (!raw || !Number.isFinite(n)) return;
  pc.local.sent = n;
  pc.send('guess', { nonce: g.nonce, round: g.round, value: raw });
  pc.render();
}
