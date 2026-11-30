// 👀 Ko bi pre?
// Pitanje o društvu („Ko bi prvi preživeo zombi apokalipsu?“). Svi anonimno glasaju za
// nekoga iz sobe (može i za sebe). Poene dobijaju oni koji su glasali kao većina (+2).
// Ko je za koga glasao ostaje tajna (`_votes`) — na otkrivanju se vidi samo koliko je ko dobio glasova.
import { esc } from '../ui.js';
import { L, byLang, getLang } from '../i18n.js';
import { P, intro, introPhone, pickFresh, reactBar, REVEAL_STEP, revealSound, since, startTimer, stopTimer, timerHost, timerPhone } from './common.js';

export const meta = {
  id: 'who',
  get name() { return L('Ko bi pre?', 'Most Likely To'); },
  emoji: '👀',
  min: 3,
  get rules() { return L('Pitanje o vama — svi <b>anonimno glasaju</b> za nekog iz sobe. Ko glasa <b>kao većina</b> dobija <b>+2</b>.', 'A question about you lot — everyone <b>votes anonymously</b> for someone in the room. Vote <b>with the majority</b> to get <b>+2</b>.'); },
};

const ROUNDS = 5;
const VOTE_MS = 20000;
const MAJORITY = 2;
const PROMPTS = () => byLang({ sr: [
  'Ko bi preživeo zombi apokalipsu?',
  'Ko bi potrošio dobitak na lotu za mesec dana?',
  'Ko bi zaspao na sopstvenoj žurci?',
  'Ko bi se izgubio sa GPS-om u ruci?',
  'Ko bi postao slavan na internetu — iz pogrešnog razloga?',
  'Ko bi zaboravio sopstveni rođendan?',
  'Ko bi pojeo nešto što je palo na pod?',
  'Ko bi prvi rekao „Jesam li vam rekao?!“',
  'Ko bi otišao na more bez kupaćeg?',
  'Ko bi se rasplakao na crtanom filmu?',
  'Ko bi ostao poslednji na žurci?',
  'Ko bi se cenkao čak i u Ikei?',
  'Ko bi zakasnio na sopstveno venčanje?',
  'Ko bi vrištao zbog pauka?',
  'Ko bi greškom poslao poruku pogrešnoj osobi?',
  'Ko bi tetovirao nešto zbog opklade?',
  'Ko bi se izvukao od kazne za parking samo pričom?',
  'Ko bi odgledao celu seriju za jednu noć?',
  'Ko bi dao otkaz i otišao da putuje po svetu?',
  'Ko bi u 3 ujutru pisao bivšoj/bivšem?',
  'Ko bi bio izbačen iz muzeja?',
  'Ko bi najduže preživeo na pustom ostrvu?',
  'Ko bi pojeo poslednje parče pice bez pitanja?',
  'Ko bi izguglao simptome i zaključio da umire?',
  'Ko bi se svađao sa navigacijom u kolima?',
  'Ko bi napravio Instagram profil svom ljubimcu?',
  'Ko bi pobedio u plesnom duelu?',
  'Ko bi započeo razgovor sa strancem u liftu?',
  'Ko bi slagao da je pročitao knjigu?',
  'Ko bi otkazao dogovor pet minuta pre?',
  'Ko ima najviše nepročitanih poruka?',
  'Ko bi učestvovao u rijaliti programu?',
  'Ko bi postao milioner?',
  'Ko bi pevao karaoke a da ga niko nije pitao?',
  'Ko bi plakao na tuđoj svadbi?',
  'Ko bi u restoranu naručio najčudnije jelo?',
  'Ko šalje glasovne poruke od pet minuta?',
  'Ko bi napravio 200 selfija da dobije jedan dobar?',
  'Ko najgore čuva tajnu?',
  'Ko ima najveći nered u sobi?',
  'Ko bi doručkovao hladnu picu?',
  'Ko bi udomio deset mačaka?',
  'Ko bi prvi nastradao u horor filmu?',
  'Ko bi aktivirao požarni alarm dok kuva?',
  'Ko bi ukrao bade-mantil iz hotela?',
  'Ko bi se smejao u najozbiljnijem trenutku?',
  'Ko bi izgubio telefon dok ga drži u ruci?',
  'Ko bi radije hodao sat vremena nego pitao za put?',
  'Ko bi pokušao da pomazi medveda?',
  'Ko bi pobedio u buljenju?',
  'Ko bi zaboravio gde je parkirao?',
  'Ko bi pričao sa biljkama?',
  'Ko bi se vratio sa letovanja sa novim naglaskom?',
  'Ko bi prespavao požarni alarm?',
  'Ko bi se sprijateljio sa obezbeđenjem u klubu?',
  'Ko bi posle izlaska jeo burek u četiri ujutru?',
  'Ko bi doneo rakiju na poslovni sastanak?',
  'Ko bi zapevao sa trubačima na svadbi?',
  'Ko bi se posvađao sa taksistom?',
  'Ko bi rekao „samo još jedno piće“ i ostao do jutra?',
  'Ko bi se najduže spremao za izlazak?',
  'Ko bi prvi pobegao iz kuće strave?',
  'Ko bi pojeo nešto ljuto samo da dokaže da može?',
  'Ko bi slučajno lajkovao staru sliku dok „špijunira“ nekoga?',
  'Ko bi pozvao bivšeg/bivšu na svadbu?',
], en: [
  'Who would survive a zombie apocalypse?',
  'Who would blow a lottery win in a month?',
  'Who would fall asleep at their own party?',
  'Who would get lost even with Google Maps open?',
  'Who would go viral for all the wrong reasons?',
  'Who would forget their own birthday?',
  'Who would eat something off the floor?',
  'Who would be first to say “I told you so”?',
  'Who would go on a beach holiday and forget their swimsuit?',
  'Who would cry at a cartoon?',
  'Who would be the last one standing at a party?',
  'Who would try to haggle at IKEA?',
  'Who would be late to their own wedding?',
  'Who would run screaming from a spider?',
  'Who would reply-all to the whole company by mistake?',
  'Who would get a tattoo on a dare?',
  'Who would talk their way out of a parking ticket?',
  'Who would binge an entire series in one night?',
  'Who would quit their job to travel the world?',
  'Who would text their ex at 3 a.m.?',
  'Who would get kicked out of a museum?',
  'Who would last longest on a desert island?',
  'Who would eat the last slice of pizza without asking?',
  'Who would google their symptoms and decide they’re dying?',
  'Who would argue with the satnav?',
  'Who would make an Instagram account for their pet?',
  'Who would win a dance battle?',
  'Who would start chatting to a stranger in a lift?',
  'Who would pretend to have read the book?',
  'Who would cancel plans five minutes before?',
  'Who has the most unread messages?',
  'Who would go on a reality TV show?',
  'Who would become a millionaire?',
  'Who would grab the karaoke mic without being asked?',
  'Who would cry at someone else’s wedding?',
  'Who would order the weirdest thing on the menu?',
  'Who sends five-minute voice messages?',
  'Who would take 200 selfies to get one good one?',
  'Who is worst at keeping a secret?',
  'Who has the messiest room?',
  'Who would eat cold pizza for breakfast?',
  'Who would adopt ten cats?',
  'Who would die first in a horror film?',
  'Who would set off the smoke alarm while cooking?',
  'Who would steal the hotel bathrobe?',
  'Who would get the giggles at the worst possible moment?',
  'Who would lose their phone while holding it?',
  'Who would rather walk for an hour than ask for directions?',
  'Who would try to pet a bear?',
  'Who would win a staring contest?',
  'Who would forget where they parked?',
  'Who talks to their plants?',
  'Who would come back from holiday with a new accent?',
  'Who would sleep through a fire alarm?',
  'Who would make friends with the bouncer?',
  'Who would eat a kebab at 4 a.m. after a night out?',
  'Who would say “just one more drink” and stay until sunrise?',
  'Who takes the longest to get ready to go out?',
  'Who would be first to run out of a haunted house?',
  'Who would eat something far too spicy just to prove a point?',
  'Who would accidentally like an old photo while stalking someone?',
  'Who would invite their ex to their wedding?',
  'Who would start a conga line at a wedding?',
  'Who would get into an argument with a taxi driver?',
  'Who would fight a seagull for their chips?',
] });

export function start(ctx) {
  ctx.state.game = {
    id: 'who', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: ROUNDS, step: 'intro',
    _prompts: pickFresh(`who:${getLang()}`, PROMPTS(), ROUNDS),
  };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  Object.assign(g, { prompt: g._prompts[(g.round - 1) % g._prompts.length], voted: [], _votes: {}, result: null, step: 'vote' });
  g.ids = ctx.activePlayers().map((p) => p.id);
  startTimer(ctx, g, VOTE_MS);
  ctx.sound('go');
  ctx.broadcast();
  ctx.after(VOTE_MS, () => reveal(ctx, g.round));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'vote' || g.step !== 'vote' || payload.nonce !== g.nonce || payload.round !== g.round) return;
  if (!g.ids.includes(from) || !g.ids.includes(payload.on) || from in g._votes) return;
  g._votes[from] = payload.on;
  g.voted.push(from);
  ctx.sound('pass');
  if (g.ids.every((id) => id in g._votes || !ctx.player(id)?.connected)) reveal(ctx, g.round);
  else ctx.broadcast();
}

// Stubići rastu jedan po jedan (od najmanjeg), pa kruna — tek tada telefoni pokažu poene.
const revealMs = (n) => 250 + n * REVEAL_STEP + 300;

function reveal(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'vote') return;
  ctx.clearTimers();
  stopTimer(g);
  const tally = {};
  for (const on of Object.values(g._votes)) tally[on] = (tally[on] ?? 0) + 1;
  const top = Math.max(0, ...Object.values(tally));
  const winners = top > 0 ? Object.keys(tally).filter((id) => tally[id] === top) : [];
  for (const [voter, on] of Object.entries(g._votes)) {
    if (winners.includes(on) && top > 1) {
      const p = ctx.player(voter);
      if (p) p.score += MAJORITY;
    }
  }
  const rows = Object.keys(tally).length;
  // Javno je samo koliko je ko dobio glasova — ne i ko je za koga glasao.
  g.result = { tally, winners, top, ms: revealMs(rows) };
  g.step = 'reveal';
  ctx.broadcast();
  revealSound(ctx, rows);
  ctx.after(6500 + rows * REVEAL_STEP, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, L(`${g.rounds} pitanja · glasanje je tajno 🤫`, `${g.rounds} questions · the vote is secret 🤫`));
  const label = `<div class="round-label">${L('Runda', 'Round')} ${g.round}/${g.rounds}</div>`;
  const q = `<h1 class="big-question">${esc(g.prompt)}</h1>`;
  if (g.step === 'vote') {
    return `
      <section class="talk-live">${label}${q}
        <p class="rules">${L('Glasajte na telefonu', 'Vote on your phones')} · ${g.voted.length}/${g.ids.length}</p>
        ${timerHost(g)}
        <ul class="player-row">${g.ids.map((id) => `<li class="player-chip ${g.voted.includes(id) ? 'cashed' : ''}"><span class="avatar">${P(players, id)?.avatar}</span><span class="name">${esc(P(players, id)?.name ?? '')}</span><span>${g.voted.includes(id) ? '🤫' : '🤔'}</span></li>`).join('')}</ul>
      </section>`;
  }
  const r = g.result;
  const max = Math.max(1, ...Object.values(r.tally));
  const rows = Object.keys(r.tally).sort((a, b) => r.tally[b] - r.tally[a]);
  const none = g.ids.filter((id) => !r.tally[id]);
  const split = r.top === 1 && rows.length > 1;
  const verdict = r.top > 1 && r.winners.length === 1
    ? `👑 ${P(players, r.winners[0])?.avatar ?? ''} ${esc(P(players, r.winners[0])?.name ?? '')}!`
    : r.top > 1 ? `🤝 ${L('Nerešeno', 'It’s a tie')}: ${r.winners.map((id) => P(players, id)?.avatar ?? '').join(' ')}`
      : split ? `🙃 ${L('Svako na svoju stranu — nema poena', 'Everyone voted differently — no points')}` : '';
  return `
    <section class="talk-live who-reveal">${label}${q}
      <div class="bars" style="--n:${rows.length}">${rows.map((id, i) => `
        <div class="bar-row ${r.top > 1 && r.winners.includes(id) ? 'win' : ''}" style="--i:${i}">
          <span class="avatar">${P(players, id)?.avatar ?? ''}</span>
          <span class="name">${esc(P(players, id)?.name ?? '')}</span>
          <span class="bar"><span style="width:${(r.tally[id] / max) * 100}%"></span></span>
          <b>${r.tally[id]}</b>
        </div>`).join('')}</div>
      ${none.length ? `<p class="muted who-none" style="--late:${r.ms - 300}ms">${L('Bez glasova', 'No votes')}: ${none.map((id) => P(players, id)?.avatar ?? '').join(' ')}</p>` : ''}
      ${verdict ? `<h2 class="who-title" style="--late:${r.ms}ms">${verdict}</h2>` : ''}
    </section>`;
}

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  const players = pc.state.players;
  if (g.step === 'intro') return introPhone(meta, L('Niko ne vidi za koga si glasao/la 😇', 'Nobody can see who you voted for 😇'));
  const key = `${g.nonce}:${g.round}`;
  const cheer = reactBar(L('Navijaj:', 'Cheer:'));
  if (!g.ids?.includes(id)) return `<section class="tap-zone intro"><div class="huge">👀</div><h2>${L('Gledaš ovu rundu', 'You’re watching this round')}</h2><p class="muted">${esc(g.prompt ?? '')}</p>${cheer}</section>`;
  if (g.step === 'vote') {
    if (g.voted?.includes(id) || local.vote?.key === key) {
      return `<section class="tap-zone intro"><div class="huge">🤫</div><h2>${L('Glasao/la si', 'You voted')}</h2><p class="muted">${L('Čekamo ostale…', 'Waiting for the others…')}</p>${timerPhone(g, local)}${cheer}</section>`;
    }
    return `
      <section class="tap-zone talk-phone">
        <h2>${esc(g.prompt)}</h2>
        ${timerPhone(g, local)}
        <div class="throw-grid">${g.ids.map((pid) => `
          <button class="throw-target" data-g="vote" data-v="${pid}"><span class="avatar">${P(players, pid)?.avatar ?? ''}</span><span class="name">${esc(P(players, pid)?.name ?? '')}${pid === id ? L(' (ja)', ' (me)') : ''}</span></button>`).join('')}</div>
      </section>`;
  }
  const r = g.result;
  // Svoj glas zna samo telefon (domaćin ga ne objavljuje); posle osvežavanja ga više nema.
  const mine = local.vote?.key === key ? local.vote.on : null;
  const pts = mine && r.top > 1 && r.winners.includes(mine) ? MAJORITY : 0;
  const me = r.top > 1 && r.winners.includes(id);
  return `
    <section class="tap-zone result">
      <div class="b2-late" style="--late:${r.ms}ms; --since:${since(local, 'who-res', key)}">
        <div class="huge">${me ? '😳' : pts ? '🎯' : '🤷'}</div>
        <h2>${me ? L('To si TI, po mišljenju većine!', 'It’s YOU, says the majority!') : pts ? L('Glasao/la si kao većina', 'You voted with the majority') : r.top > 1 ? L('Drugačije si mislio/la', 'You thought differently') : L('Nije bilo većine', 'There was no majority')}</h2>
        ${mine ? `<p class="pts-big">+${pts}</p>` : ''}
      </div>
    </section>`;
}

export function playerTap(pc, event) {
  const btn = event?.target?.closest?.('[data-g="vote"]');
  const g = pc.state.game;
  if (!btn || g.step !== 'vote') return;
  pc.local.vote = { key: `${g.nonce}:${g.round}`, on: btn.dataset.v };
  pc.send('vote', { nonce: g.nonce, round: g.round, on: btn.dataset.v });
  pc.render();
}
