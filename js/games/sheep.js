// 🐑 Crna ovca
// Pitanje na koje većina ljudi kaže isto („Najčešće ime za kravu?“). Svi tajno upišu odgovor,
// a cilj je da misliš KAO VEĆINA. Najpopularniji odgovor +3, ostali koji se poklope sa
// nekim +1. Ako je samo jedan igrač ostao sam sa svojim odgovorom — on je crna ovca (−1).
// Odgovori se porede „skoro isto“ (pljeskavica = pljeskavicu = пљескавица, jedna greška u kucanju).
// Odgovori su tajni (`_answers`) dok se ne otkriju.
import { esc } from '../ui.js';
import { L, byLang, getLang } from '../i18n.js';
import { P, intro, introPhone, normalize, pickFresh, reactBar, REVEAL_STEP, revealSound, sameAnswer, since, startTimer, stopTimer, takeDraft, textForm, timerHost, timerPhone } from './common.js';

export const meta = {
  id: 'sheep',
  get name() { return L('Crna ovca', 'Black Sheep'); },
  emoji: '🐑',
  min: 3,
  get rules() { return L('Odgovori <b>isto kao većina</b>. Najpopularniji odgovor <b>+3</b>, ostali poklopljeni <b>+1</b>. Ko jedini ostane sam sa svojim odgovorom — <b>crna ovca</b> 🐑 (−1).', 'Answer <b>the same as the majority</b>. The most popular answer scores <b>+3</b>, other matches <b>+1</b>. Whoever is the only one left alone with their answer is the <b>black sheep</b> 🐑 (−1).'); },
};

// Na engleskom se skida početni član (a / an / the), da „a dog“ i „dog“ budu isti odgovor.
const bare = (text) => {
  const n = normalize(text);
  return getLang() === 'en' ? n.replace(/^(the|an|a) (?=\S)/, '') : n;
};

const ROUNDS = 4;
const WRITE_MS = 35000;
// Pitanja na koja se odgovori skupljaju oko 2–3 ista (inače niko ne pogodi većinu).
const PROMPTS = () => byLang({ sr: [
  'Najčešće ime za psa?',
  'Najčešće ime za mačku?',
  'Ime za kravu?',
  'Ime za zlatnu ribicu?',
  'Ime za papagaja?',
  'Šta baka uvek kaže kad dođeš?',
  'Šta mama viče kad izlaziš iz kuće?',
  'Prva reč koju beba kaže?',
  'Šta se pije uz burek?',
  'Burek sa…?',
  'Šta ide na hleb sa mašću?',
  'Najbolji preliv za palačinke?',
  'Najbolja pica?',
  'Najbolja grickalica?',
  'Šta se jede u bioskopu?',
  'Šta se jede kad si bolestan?',
  'Šta se pije kad si bolestan?',
  'Najbolja stvar sa roštilja?',
  'Šta ide uz ćevape?',
  'Najbolja salata uz roštilj?',
  'Najbolji ukus sladoleda?',
  'Najbolja voćka leti?',
  'Žuto voće?',
  'Šta Srbin pije ujutru?',
  'Šta svako ima u frižideru?',
  'Šta je u kutiji od keksa kod bake?',
  'Gde Srbi idu na more?',
  'Najgori dan u nedelji?',
  'Najbolji dan u nedelji?',
  'Najdosadniji kućni posao?',
  'Šta uvek gubiš?',
  'Šta uvek zaboraviš kad ideš na put?',
  'Prva stvar koju pogledaš ujutru?',
  'Najčešći izgovor za kašnjenje?',
  'Najčešća lozinka?',
  'Najbolji poklon za rođendan?',
  'Najbolji film za Novu godinu?',
  'Najbolji praznik?',
  'Najstrašnija životinja?',
  'Najbrža životinja?',
  'Najveća životinja?',
  'Najbolji kućni ljubimac?',
  'Najpoznatiji srpski sportista?',
  'Najpoznatiji naučnik?',
  'Najpoznatiji čarobnjak?',
  'Najpoznatiji detektiv?',
  'Najpoznatiji gusar?',
  'Najpoznatiji pas iz crtaća ili filma?',
  'Najpoznatija mačka iz crtaća?',
  'Najpoznatiji superheroj?',
  'Najpoznatija bajka?',
  'Najpoznatiji vampir?',
  'Planeta koju bi posetio/la?',
  'Boja koja ide uz sve?',
  'Šta deda gleda na TV-u?',
  'Šta se ponese na plažu?',
  'Šta se nosi kad pada kiša?',
  'Šta radiš kad nestane struje?',
  'Najbolji sport za gledanje?',
  'Šta stavljaš u kafu?',
  'Najbolja stvar u Mekdonaldsu?',
  'Šta je obavezno na svadbi?',
], en: [
  'Most common name for a dog?',
  'Most common name for a cat?',
  'A name for a cow?',
  'A name for a goldfish?',
  'A name for a parrot?',
  'Something Grandma always says?',
  'What Mum shouts when you leave the house?',
  'A baby’s first word?',
  'Best pizza topping?',
  'Best pancake topping?',
  'Best crisp (chip) flavour?',
  'What do you eat at the cinema?',
  'What do you eat when you’re ill?',
  'What do you drink when you’re ill?',
  'Best ice cream flavour?',
  'Best fruit in summer?',
  'A yellow fruit?',
  'A red fruit?',
  'What goes with fish?',
  'What do you put in tea?',
  'What do you put on chips?',
  'Something everyone has in the fridge?',
  'Something you take on a picnic?',
  'What do you eat on Christmas Day?',
  'Best thing at McDonald’s?',
  'Worst day of the week?',
  'Best day of the week?',
  'Most annoying household chore?',
  'Something you always lose?',
  'Something you always forget to pack?',
  'First thing you check in the morning?',
  'Most common excuse for being late?',
  'Most common password?',
  'Best birthday present?',
  'Best Christmas film?',
  'Best holiday of the year?',
  'Scariest animal?',
  'Fastest animal?',
  'Biggest animal?',
  'Best pet?',
  'Most famous scientist?',
  'Most famous wizard?',
  'Most famous detective?',
  'Most famous pirate?',
  'Most famous cartoon dog?',
  'Most famous cartoon cat?',
  'Most famous superhero?',
  'Most famous fairy tale?',
  'Most famous vampire?',
  'A planet you would visit?',
  'A colour that goes with everything?',
  'Something you take to the beach?',
  'What do you need when it rains?',
  'What do you do when the power goes out?',
  'Best sport to watch?',
  'Best season of the year?',
  'Something you do on a lazy Sunday?',
  'Most famous footballer ever?',
  'A sound that drives you mad?',
  'Something you find at the bottom of your bag?',
] });

export function start(ctx) {
  ctx.state.game = {
    id: 'sheep', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: ROUNDS, step: 'intro',
    _prompts: pickFresh(`sheep:${getLang()}`, PROMPTS(), ROUNDS),
  };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  Object.assign(g, { prompt: g._prompts[(g.round - 1) % g._prompts.length], answered: [], _answers: {}, result: null, step: 'write' });
  g.ids = ctx.activePlayers().map((p) => p.id);
  startTimer(ctx, g, WRITE_MS);
  ctx.sound('go');
  ctx.broadcast();
  ctx.after(WRITE_MS, () => reveal(ctx, g.round));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'answer' || g.step !== 'write' || payload.nonce !== g.nonce || payload.round !== g.round || !g.ids.includes(from)) return;
  const text = String(payload.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
  // Emoji ili samo znakovi: ne može da se uporedi — telefon dobija poruku (a ne lažno „poslato“).
  if (!bare(text)) { ctx.sendTo(from, 'sheep-bad', { nonce: g.nonce, round: g.round }); return; }
  g._answers[from] = text;
  if (!g.answered.includes(from)) g.answered.push(from);
  ctx.sound('pass');
  if (g.ids.every((id) => g.answered.includes(id) || !ctx.player(id)?.connected)) reveal(ctx, g.round);
  else ctx.broadcast();
}

const cap = (t) => t.charAt(0).toLocaleUpperCase() + t.slice(1);

// Grupe „skoro istih“ odgovora. Tekst grupe je oblik koji je najviše njih napisalo.
function groupAnswers(answers) {
  const groups = [];
  for (const [id, text] of Object.entries(answers)) {
    const k = bare(text);
    const grp = groups.find((x) => x.keys.some((y) => y === k || sameAnswer(y, k)));
    if (grp) { grp.ids.push(id); grp.keys.push(k); grp.texts.push(text); } else groups.push({ ids: [id], keys: [k], texts: [text] });
  }
  return groups.map((x) => {
    const count = (t) => x.texts.filter((y) => bare(y) === bare(t)).length;
    const best = [...x.texts].sort((a, b) => count(b) - count(a))[0];
    return { text: cap(best.replace(/[.!?]+$/, '')), ids: x.ids };
  });
}

// Koliko traje otkrivanje grupa (pa crna ovca) — da i telefoni pokažu rezultat tek tada.
const revealMs = (n) => 250 + n * REVEAL_STEP + 300;

function reveal(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'write') return;
  ctx.clearTimers();
  stopTimer(g);
  const list = groupAnswers(g._answers).sort((a, b) => b.ids.length - a.ids.length);
  const top = list[0]?.ids.length ?? 0;
  const loners = list.filter((x) => x.ids.length === 1).flatMap((x) => x.ids);
  const sheep = loners.length === 1 && top > 1 ? loners[0] : null;
  const gained = {};
  for (const grp of list) {
    const pts = grp.ids.length === top && top > 1 ? 3 : grp.ids.length > 1 ? 1 : 0;
    for (const id of grp.ids) gained[id] = pts;
  }
  if (sheep) gained[sheep] = -1;
  for (const [id, pts] of Object.entries(gained)) {
    const p = ctx.player(id);
    if (p) p.score += pts;
  }
  g.result = { groups: list, sheep, gained, ms: revealMs(list.length) };
  g.step = 'reveal';
  ctx.broadcast();
  // Grupe se otkrivaju od najmanje ka najvećoj (tik po grupi), pa — BEEE — crna ovca.
  revealSound(ctx, list.length);
  if (sheep) ctx.after(revealMs(list.length) - 100, () => baa(ctx));
  ctx.after(7000 + list.length * REVEAL_STEP, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

// „Beeee“: kratki tonovi koji drhte gore-dole (online: zvuk ide preko stanja, pa jedan zvuk).
function baa(ctx) {
  if (ctx.online) { ctx.sound('out'); return; }
  for (let i = 0; i < 9; i++) ctx.after(i * 50, () => ctx.sound('blip', { freq: (i % 2 ? 410 : 470) - i * 8 }));
}

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, L(`${g.rounds} pitanja · nema tačnog odgovora, samo — šta misli većina?`, `${g.rounds} questions · there is no right answer, only — what does the majority think?`));
  const label = `<div class="round-label">${L('Runda', 'Round')} ${g.round}/${g.rounds}</div>`;
  const q = `<h1 class="big-question">${esc(g.prompt)}</h1>`;
  if (g.step === 'write') {
    return `
      <section class="talk-live">${label}${q}
        <p class="rules">${L('Upiši odgovor koji će dati <b>većina</b>', 'Write the answer <b>most people</b> will give')} · ${g.answered.length}/${g.ids.length}</p>
        ${timerHost(g)}
        <ul class="player-row">${g.ids.map((id) => `<li class="player-chip ${g.answered.includes(id) ? 'cashed' : ''}"><span class="avatar">${P(players, id)?.avatar}</span><span class="name">${esc(P(players, id)?.name ?? '')}</span><span>${g.answered.includes(id) ? '✅' : '🤔'}</span></li>`).join('')}</ul>
      </section>`;
  }
  const r = g.result;
  const n = r.groups.length;
  const top = r.groups[0]?.ids.length ?? 0;
  return `
    <section class="talk-live sheep-reveal">${label}${q}
      ${n ? '' : `<p class="rules">${L('Niko nije odgovorio 🦗', 'Nobody answered 🦗')}</p>`}
      <div class="groups" style="--n:${n}">${r.groups.map((grp, i) => `
        <div class="group ${grp.ids.length === top && top > 1 ? 'top' : ''} ${grp.ids.includes(r.sheep) ? 'sheep' : ''}" style="--i:${i}">
          <span class="group-text">${esc(grp.text)}</span>
          <span class="group-who">${grp.ids.map((id) => P(players, id)?.avatar ?? '').join(' ')}</span>
          <b>${grp.ids.length}×</b>
        </div>`).join('')}</div>
      ${r.sheep ? `<h2 class="sheep-title" style="--late:${r.ms}ms"><span class="baa">${L('BEEE!', 'BAAA!')}</span> 🐑 ${L('Crna ovca', 'Black sheep')}: ${P(players, r.sheep)?.avatar ?? ''} ${esc(P(players, r.sheep)?.name ?? '')} (−1)</h2>` : ''}
    </section>`;
}

export function onPrivate(pc, type, payload) {
  const g = pc.state.game;
  if (type !== 'sheep-bad' || !g || payload.nonce !== g.nonce || payload.round !== g.round) return;
  pc.local.bad = `${payload.nonce}:${payload.round}`;
  pc.local.sent = null;
  pc.render();
}

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  if (g.step === 'intro') return introPhone(meta, L('Ne razmišljaj šta TI misliš — nego šta misle SVI 😉', 'Don’t think what YOU think — think what EVERYONE thinks 😉'));
  const key = `${g.nonce}:${g.round}`;
  if (local.key !== key) { local.key = key; local.draft = {}; local.sent = null; }
  const cheer = reactBar(L('Navijaj:', 'Cheer:'));
  if (!g.ids?.includes(id)) return `<section class="tap-zone intro"><div class="huge">👀</div><h2>${L('Gledaš ovu rundu', 'You’re watching this round')}</h2><p class="muted">${esc(g.prompt ?? '')}</p>${cheer}</section>`;
  if (g.step === 'write') {
    if (g.answered?.includes(id) || local.sent) {
      return `<section class="tap-zone intro"><div class="huge">🤞</div><h2>${esc(local.sent ?? '✅')}</h2><p class="muted">${L('Nadaš se da ste isto mislili…', 'Hoping you all thought the same…')}</p>${timerPhone(g, local)}${cheer}</section>`;
    }
    return `
      <section class="tap-zone talk-phone">
        <h2>${esc(g.prompt)}</h2>
        ${timerPhone(g, local)}
        ${local.bad === key ? `<p class="error">${L('Napiši odgovor rečima (emoji i znakovi ne mogu da se uporede) 🙂', 'Write your answer in words (emoji and symbols can’t be compared) 🙂')}</p>` : ''}
        ${textForm(local, { name: 'g-answer', placeholder: L('Šta će reći većina?', 'What will most people say?'), button: L('Pošalji', 'Send'), max: 40 })}
      </section>`;
  }
  const r = g.result;
  const pts = r?.gained?.[id] ?? 0;
  const sheep = r?.sheep === id;
  // Rezultat na telefonu stiže tek kad ga TV otkrije.
  return `
    <section class="tap-zone result">
      <div class="b2-late" style="--late:${r?.ms ?? 0}ms; --since:${since(local, 'sheep-res', key)}">
        <div class="huge">${sheep ? '🐑' : pts >= 3 ? '🐏' : pts ? '👍' : '🤷'}</div>
        <h2>${sheep ? L('Ti si crna ovca!', 'You’re the black sheep!') : pts >= 3 ? L('Misliš kao većina!', 'You think like the majority!') : pts ? L('Niste sami', 'You’re not alone') : L('Sam/a sa svojim odgovorom', 'Alone with your answer')}</h2>
        <p class="pts-big">${pts > 0 ? '+' : ''}${pts}</p>
      </div>
    </section>`;
}

export function playerSubmit(pc, form) {
  const g = pc.state.game;
  if (form.dataset.form !== 'g-answer' || g.step !== 'write') return;
  const text = takeDraft(pc.local, 'g-answer').trim();
  if (!text) return;
  if (!bare(text)) { pc.local.bad = `${g.nonce}:${g.round}`; pc.render(); return; }
  pc.local.sent = text;
  pc.send('answer', { nonce: g.nonce, round: g.round, text });
  pc.render();
}
