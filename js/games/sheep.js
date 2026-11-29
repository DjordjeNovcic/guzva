// 🐑 Crna ovca
// Pitanje bez tačnog odgovora („Najbolja hrana posle izlaska?“). Svi tajno upišu odgovor,
// a cilj je da misliš KAO VEĆINA. Najpopularniji odgovor +3, ostali koji se poklope sa
// nekim +1. Ako je samo jedan igrač ostao sam sa svojim odgovorom — on je crna ovca (−1).
import { esc, shuffle } from '../ui.js';
import { L, byLang, getLang } from '../i18n.js';
import { P, intro, introPhone, normalize as baseNormalize, startTimer, stopTimer, takeDraft, textForm, timerHost, timerPhone } from './common.js';

export const meta = {
  id: 'sheep',
  get name() { return L('Crna ovca', 'Black Sheep'); },
  emoji: '🐑',
  min: 3,
  get rules() { return L('Odgovori <b>isto kao većina</b>. Najpopularniji odgovor <b>+3</b>. Ko ostane sam sa svojim odgovorom — <b>crna ovca</b> 🐑.', 'Answer <b>the same as the majority</b>. The most popular answer scores <b>+3</b>. Whoever is left alone with their answer is the <b>black sheep</b> 🐑.'); },
};

// Poređenje odgovora. Na engleskom se još skida početni član (a / an / the),
// da „a dog“ i „dog“ budu isti odgovor.
const normalize = (text) => {
  const n = baseNormalize(text);
  return getLang() === 'en' ? n.replace(/^(the|an|a) (?=\S)/, '') : n;
};

const ROUNDS = 4;
const WRITE_MS = 35000;
const PROMPTS = () => byLang({ sr: [
  'Najbolja hrana posle izlaska?',
  'Prva stvar koju poneseš na pusto ostrvo?',
  'Najdosadniji predmet u školi?',
  'Životinja koju bi imao/la kao ljubimca da možeš bilo koju?',
  'Najbolje godišnje doba?',
  'Grad u Srbiji koji bi svakom preporučio/la?',
  'Najbolji film svih vremena?',
  'Boja automobila iz snova?',
  'Šta se uvek ponese na more?',
  'Najbolji preliv za palačinke?',
  'Najgori posao na svetu?',
  'Sport koji bi svako trebalo da proba?',
  'Najbolje piće uz roštilj?',
  'Superheroj kog bi izabrao/la?',
  'Šta je obavezno na slavi?',
  'Instrument koji bi voleo/la da sviraš?',
  'Najbolja zemlja za letovanje?',
  'Šta prvo uradiš kad se probudiš?',
], en: [
  'Best food after a night out?',
  'First thing you’d take to a desert island?',
  'Most boring subject at school?',
  'Pet you’d have if you could have any animal?',
  'Best season of the year?',
  'City everyone should visit at least once?',
  'Best film of all time?',
  'Colour of your dream car?',
  'Something you always pack for the beach?',
  'Best pancake topping?',
  'Worst job in the world?',
  'A sport everyone should try?',
  'Best drink at a barbecue?',
  'Superhero you would want to be?',
  'Must-have food at a birthday party?',
  'Instrument you wish you could play?',
  'Best country for a summer holiday?',
  'First thing you do when you wake up?',
  'Name a fruit that is red.',
  'Best pizza topping?',
  'Name an animal you would never want to meet in the dark.',
  'Most annoying household chore?',
] });

export function start(ctx) {
  ctx.state.game = { id: 'sheep', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: ROUNDS, step: 'intro', prompts: shuffle(PROMPTS()) };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  Object.assign(g, { prompt: g.prompts[g.round - 1], answers: {}, result: null, step: 'write' });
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
  if (!normalize(text)) return;
  g.answers[from] = text;
  ctx.sound('pass');
  if (g.ids.every((id) => id in g.answers || !ctx.player(id)?.connected)) reveal(ctx, g.round);
  else ctx.broadcast();
}

function reveal(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'write') return;
  ctx.clearTimers();
  stopTimer(g);
  const groups = new Map();
  for (const [id, text] of Object.entries(g.answers)) {
    const k = normalize(text);
    if (!groups.has(k)) groups.set(k, { text, ids: [] });
    groups.get(k).ids.push(id);
  }
  const list = [...groups.values()].sort((a, b) => b.ids.length - a.ids.length);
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
  g.result = { groups: list, sheep, gained };
  g.step = 'reveal';
  ctx.sound(sheep ? 'out' : 'end');
  ctx.broadcast();
  ctx.after(8000, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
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
        <p class="rules">${L('Upiši odgovor koji će dati <b>većina</b>', 'Write the answer <b>most people</b> will give')} · ${Object.keys(g.answers).length}/${g.ids.length}</p>
        ${timerHost(g)}
        <ul class="player-row">${g.ids.map((id) => `<li class="player-chip ${id in g.answers ? 'cashed' : ''}"><span class="avatar">${P(players, id)?.avatar}</span><span class="name">${esc(P(players, id)?.name ?? '')}</span><span>${id in g.answers ? '✅' : '🤔'}</span></li>`).join('')}</ul>
      </section>`;
  }
  const r = g.result;
  return `
    <section class="talk-live">${label}${q}
      <div class="groups">${r.groups.map((grp, i) => `
        <div class="group ${i === 0 && grp.ids.length > 1 ? 'top' : ''} ${grp.ids.includes(r.sheep) ? 'sheep' : ''}" style="--i:${i}">
          <span class="group-text">${esc(grp.text)}</span>
          <span class="group-who">${grp.ids.map((id) => P(players, id)?.avatar ?? '').join(' ')}</span>
          <b>${grp.ids.length}×</b>
        </div>`).join('')}</div>
      ${r.sheep ? `<h2 class="sheep-title">🐑 ${L('Crna ovca', 'Black sheep')}: ${P(players, r.sheep)?.avatar ?? ''} ${esc(P(players, r.sheep)?.name ?? '')} (−1)</h2>` : ''}
    </section>`;
}

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  if (g.step === 'intro') return introPhone(meta, L('Ne razmišljaj šta TI misliš — nego šta misle SVI 😉', 'Don’t think what YOU think — think what EVERYONE thinks 😉'));
  const key = `${g.nonce}:${g.round}`;
  if (local.key !== key) { local.key = key; local.draft = {}; local.sent = null; }
  if (g.step === 'write') {
    if (g.answers?.[id] || local.sent) {
      return `<section class="tap-zone intro"><div class="huge">🤞</div><h2>${esc(g.answers?.[id] ?? local.sent)}</h2><p class="muted">${L('Nadaš se da ste isto mislili…', 'Hoping you all thought the same…')}</p>${timerPhone(g, local)}</section>`;
    }
    return `
      <section class="tap-zone talk-phone">
        <h2>${esc(g.prompt)}</h2>
        ${timerPhone(g, local)}
        ${textForm(local, { name: 'g-answer', placeholder: L('Šta će reći većina?', 'What will most people say?'), button: L('Pošalji', 'Send'), max: 40 })}
      </section>`;
  }
  const pts = g.result?.gained?.[id] ?? 0;
  const sheep = g.result?.sheep === id;
  return `
    <section class="tap-zone result ${sheep ? 'boom-me' : ''}">
      <div class="huge">${sheep ? '🐑' : pts >= 3 ? '🐏' : pts ? '👍' : '🤷'}</div>
      <h2>${sheep ? L('Ti si crna ovca!', 'You’re the black sheep!') : pts >= 3 ? L('Misliš kao većina!', 'You think like the majority!') : pts ? L('Niste sami', 'You’re not alone') : L('Sam/a sa svojim odgovorom', 'Alone with your answer')}</h2>
      <p class="pts-big">${pts > 0 ? '+' : ''}${pts}</p>
    </section>`;
}

export function playerSubmit(pc, form) {
  const g = pc.state.game;
  if (form.dataset.form !== 'g-answer' || g.step !== 'write') return;
  const text = takeDraft(pc.local, 'g-answer').trim();
  if (!text) return;
  pc.local.sent = text;
  pc.send('answer', { nonce: g.nonce, round: g.round, text });
  pc.render();
}
