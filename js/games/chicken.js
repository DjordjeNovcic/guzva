// 🐔 Kukavica
// Balon na glavnom ekranu se naduvava, a poeni rastu sve brže. Svako na svom telefonu
// odlučuje kad izlazi i uzima trenutnu vrednost. Balon pukne u tajnom trenutku —
// ko je još unutra, dobija 0. Prvi koji izađe je 🐔 Kukavica runde, a ko je izašao
// poslednji pre pucanja je 🦁 Lav runde i dobija bonus.
import { esc } from '../ui.js';
import { L } from '../i18n.js';

export const meta = {
  id: 'chicken',
  get name() { return L('Kukavica', 'Chicken'); },
  emoji: '🐔',
  blitz: true,
  get rules() {
    return L(
      'Balon raste, poeni rastu. Tapni <b>IZLAZIM!</b> i uzmi koliko piše — ali ako balon pukne dok si unutra, <b>dobijaš 0</b>.',
      'The balloon grows, the points grow. Tap <b>I’M OUT!</b> to bank what’s shown — but if it pops while you’re still in, <b>you get 0</b>.',
    );
  },
};

const ROUNDS = 4;
const LION_BONUS = 1;

// Vrednost u zavisnosti od vremena igre (ms): sporo kreće, pa sve brže.
// 10 s ≈ 4, 15 s ≈ 9, 20 s ≈ 19 (utegnuto — ranije je nosilo i preko 100)
// Brzina rasta: veće = balon brže raste (i brže pukne). 10 s ≈ 10, 15 s ≈ 29.
const RATE = 0.2;
// Koliko balon „nosi“: runda obično donese 1–6 poena (ranije i preko 20).
const SCALE = 0.55;
export const valueAt = (ms) => Math.max(0, Math.floor(SCALE * (Math.exp(RATE * ms / 1000) - 1)));
const msFor = (value) => (Math.log(value / SCALE + 1) / RATE) * 1000;

// Gde balon puca: ponekad baš rano, uglavnom 3–16, retko preko 25.
function rollBust() {
  if (Math.random() < 0.12) return 1;
  return Math.min(12, 2 + Math.floor(-Math.log(1 - Math.random()) * 3));
}

// Tajne glavnog ekrana.
let secret = { bust: 0, startedAt: 0 };
let hostLoop = false;

const gameMs = (ctx) => (performance.now() - secret.startedAt) / ctx.speed;

// ---------------------------------------------------------------------------
// Glavni ekran
// ---------------------------------------------------------------------------

export function start(ctx) {
  ctx.state.game = {
    id: 'chicken',
    nonce: Math.random().toString(36).slice(2, 7),
    round: 0,
    rounds: ROUNDS,
    step: 'intro',
    speed: ctx.speed,
    ids: [],
    cashed: {},
    elapsed: 0,
  };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

// Svako slanje stanja nosi „koliko je igre prošlo“, da telefoni mogu sami da broje.
function sync(ctx) {
  const g = ctx.state.game;
  if (g.step === 'live') g.elapsed = gameMs(ctx);
  ctx.broadcast();
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  g.ids = ctx.activePlayers().map((p) => p.id);
  g.cashed = {};
  g.result = null;
  g.step = 'live';
  secret = { bust: rollBust(), startedAt: performance.now(), lastBlip: 0 };
  sync(ctx);
  ctx.after(msFor(secret.bust), () => pop(ctx, g.round));
  startHostLoop(ctx);
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'cash' || !g || g.step !== 'live') return;
  if (payload.nonce !== g.nonce || payload.round !== g.round) return;
  if (!g.ids.includes(from) || from in g.cashed) return;

  const value = valueAt(gameMs(ctx));
  if (value >= secret.bust) return pop(ctx, g.round);
  g.cashed[from] = value;
  // Bez zvuka i bez oznake na tabli — niko ne sme da zna da je neko izašao (inače svi odmah za njim).

  // Svi su izašli — nema svrhe čekati, otkrij gde bi puklo.
  if (g.ids.every((id) => id in g.cashed)) return pop(ctx, g.round, true);
  return sync(ctx);
}

function pop(ctx, round, allOut = false) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'live') return;
  ctx.clearTimers();

  const cashed = Object.entries(g.cashed).sort((a, b) => a[1] - b[1]);
  const lion = cashed.length ? cashed[cashed.length - 1][0] : null;
  const chicken = cashed.length > 1 ? cashed[0][0] : null;

  const rows = g.ids.map((id) => {
    const value = g.cashed[id];
    const caught = value == null;
    const bonus = id === lion ? LION_BONUS : 0;
    return { id, value: caught ? 0 : value, caught, bonus, pts: (caught ? 0 : value) + bonus };
  }).sort((a, b) => b.pts - a.pts);

  for (const r of rows) {
    const p = ctx.player(r.id);
    if (p) p.score += r.pts;
  }

  g.step = 'pop';
  g.result = { bust: secret.bust, allOut, lion, chicken, rows };
  ctx.sound(allOut ? 'end' : 'boom');
  ctx.broadcast();
  ctx.after(6500, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

// Glavni ekran sam animira broj i balon (bez slanja poruka svakih par ms).
function startHostLoop(ctx) {
  if (hostLoop) return;
  hostLoop = true;
  const frame = () => {
    const g = ctx.state.game;
    if (!g || g.id !== 'chicken' || g.step !== 'live' || ctx.state.phase !== 'game') {
      hostLoop = false;
      return;
    }
    const value = Math.min(valueAt(gameMs(ctx)), secret.bust - 1);
    paintBalloon(value);
    if (value >= secret.lastBlip + 1) {
      secret.lastBlip = value;
      ctx.sound('blip', { freq: 300 + Math.min(value, 12) * 110 });
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function balloonStyle(value) {
  const grow = Math.min(value, 12) / 12;
  return `transform: scale(${1 + grow * 1.6}); filter: hue-rotate(${-grow * 40}deg) saturate(${1 + grow});`;
}

function paintBalloon(value) {
  const number = document.getElementById('crash-value');
  const balloon = document.getElementById('crash-balloon');
  if (number) number.textContent = value;
  if (balloon) {
    balloon.style.cssText = balloonStyle(value);
    balloon.classList.toggle('nervous', value > 4);
  }
}

export function renderHost(ctx) {
  const { state } = ctx;
  const g = state.game;

  if (g.step === 'intro') {
    return `
      <section class="game-intro">
        <div class="huge">${meta.emoji}</div>
        <h1>${meta.name}</h1>
        <p class="rules">${meta.rules}</p>
        <p class="muted">${L(`${g.rounds} runde · prvi koji izađe je 🐔 · poslednji preživeli je 🦁 (+${LION_BONUS})`, `${g.rounds} rounds · first one out is the 🐔 · last survivor is the 🦁 (+${LION_BONUS})`)}</p>
      </section>`;
  }

  const roundLabel = `<div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>`;

  if (g.step === 'pop') {
    const r = g.result;
    const rows = r.rows.map((row, i) => {
      const p = ctx.player(row.id);
      const tags = [
        row.id === r.lion ? `<span class="tag-pill lion">🦁 ${L('Lav', 'Lion')} +${LION_BONUS}</span>` : '',
        row.id === r.chicken ? `<span class="tag-pill chick">🐔 ${L('Kukavica', 'Chicken')}</span>` : '',
      ].join('');
      return `
        <li class="result-row ${row.caught ? 'is-out' : ''}" style="--i:${i}">
          <span class="place">${row.caught ? '–' : i + 1}</span>
          <span class="avatar">${p?.avatar ?? '❔'}</span>
          <span class="name">${esc(p?.name ?? '?')} ${tags}</span>
          ${row.caught ? `<span class="bad">💥 ${L('bio/la unutra', 'still inside')}</span>` : `<span class="ms">${L(`izašao/la na ${row.value}`, `out at ${row.value}`)}</span>`}
          <span class="pts ${row.pts > 0 ? 'plus' : ''}">+${row.pts}</span>
        </li>`;
    }).join('');
    return `
      <section class="game-result">
        ${roundLabel}
        <h1 class="pop-title">${r.allOut ? L(`Svi napolju! Puklo bi tek na <b>${r.bust}</b> 😱`, `Everyone’s out! It would’ve popped at <b>${r.bust}</b> 😱`) : L(`💥 Puklo na <b>${r.bust}</b>!`, `💥 Popped at <b>${r.bust}</b>!`)}</h1>
        <ol class="results">${rows}</ol>
      </section>`;
  }

  // Ko je izašao je tajna do pucanja — svi izgledaju isto.
  const chips = g.ids.map((id) => {
    const p = ctx.player(id);
    return `
      <li class="player-chip inside">
        <span class="avatar">${p?.avatar ?? '❔'}</span>
        <span class="name">${esc(p?.name ?? '?')}</span>
        <span>❓</span>
      </li>`;
  }).join('');
  // Prikaz odmah sa trenutnom vrednošću, da balon ne „skoči“ nazad pri osvežavanju.
  const now = Math.min(valueAt(gameMs(ctx)), secret.bust - 1);

  return `
    <section class="chicken-live">
      ${roundLabel}
      <div class="balloon-stage"><div id="crash-balloon" class="balloon ${now > 4 ? 'nervous' : ''}" style="${balloonStyle(now)}">🎈</div></div>
      <div id="crash-value" class="crash-value">${now}</div>
      <p class="muted">${L('Ko je još unutra? 🤫', 'Who’s still in? 🤫')}</p>
      <ul class="player-row">${chips}</ul>
    </section>`;
}

// ---------------------------------------------------------------------------
// Telefon
// ---------------------------------------------------------------------------

function phoneValue(pc) {
  const g = pc.state.game;
  return valueAt(pc.local.elapsed + (performance.now() - pc.local.receivedAt) / (g.speed || 1));
}

function startPhoneLoop(pc) {
  if (pc.local.loop) return;
  pc.local.loop = true;
  const frame = () => {
    const g = pc.state?.game;
    const el = document.getElementById('p-value');
    if (!g || g.id !== 'chicken' || g.step !== 'live' || !el) {
      pc.local.loop = false;
      return;
    }
    el.textContent = phoneValue(pc);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;

  if (g.step === 'intro') {
    return `
      <section class="tap-zone intro">
        <div class="huge">${meta.emoji}</div>
        <h2>${meta.name}</h2>
        <p>${meta.rules}</p>
        <p class="muted">${L('Ceo ekran je dugme za izlaz. Koliko imaš živaca? 😏', 'The whole screen is your exit button. How strong are your nerves? 😏')}</p>
      </section>`;
  }

  if (g.step === 'pop') {
    const r = g.result;
    const row = r.rows.find((x) => x.id === id);
    let big = '👀'; let line = L('Gledao/la si ovu rundu', 'You watched this round');
    if (row?.caught) { big = '💥'; line = L(`Puklo na ${r.bust} — bio/la si unutra`, `Popped at ${r.bust} — you were still in`); }
    else if (row) { big = row.id === r.lion ? '🦁' : row.id === r.chicken ? '🐔' : '💰'; line = L(`Izašao/la na ${row.value}`, `You cashed out at ${row.value}`); }
    return `
      <section class="tap-zone result ${row?.caught ? 'boom-me' : ''}">
        <div class="huge">${big}</div>
        <h2>${line}</h2>
        ${row ? `<p class="pts-big">+${row.pts}${row.bonus ? ` <small>(🦁 +${row.bonus})</small>` : ''}</p>` : ''}
        ${r.allOut ? `<p class="muted">${L(`Moglo je do ${r.bust} 😅`, `Could’ve gone to ${r.bust} 😅`)}</p>` : ''}
      </section>`;
  }

  // --- balon se duva ---
  const syncKey = `${g.nonce}:${g.round}:${g.elapsed}`;
  if (local.syncKey !== syncKey) {
    local.syncKey = syncKey;
    local.elapsed = g.elapsed;
    local.receivedAt = performance.now();
  }
  const roundKey = `${g.nonce}:${g.round}`;
  if (local.roundKey !== roundKey) { local.roundKey = roundKey; local.sent = false; }

  if (!g.ids.includes(id)) {
    return `<section class="tap-zone intro"><div class="huge">🍿</div><h2>${L('Ulaziš od sledeće runde', 'You’re in from next round')}</h2></section>`;
  }

  const mine = g.cashed?.[id];
  if (mine != null) {
    return `
      <section class="tap-zone done ok">
        <div class="huge">💰</div>
        <h2>${L(`Uzeo/la si ${mine}`, `You banked ${mine}`)}</h2>
        <p>${L('Pssst 🤫 ne odaj nikome da si izašao/la!', 'Shhh 🤫 don’t tell anyone you’re out!')}</p>
      </section>`;
  }

  if (local.sent) {
    return `<section class="tap-zone done ok"><div class="huge">🏃</div><h2>${L('Izlaziš…', 'Getting out…')}</h2></section>`;
  }

  startPhoneLoop(pc);
  return `
    <section class="tap-zone chicken-phone">
      <div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>
      <div class="chicken-now"><span id="p-value">${phoneValue(pc)}</span><small>${L('poena', 'points')}</small></div>
      <div class="cash-btn">${L('IZLAZIM!', 'I’M OUT!')} 🏃</div>
      <p class="muted">${L('ili čekaj još malo… 😈', 'or hold on a bit longer… 😈')}</p>
    </section>`;
}

export function playerTap(pc) {
  const g = pc.state.game;
  if (!g || g.step !== 'live' || !g.ids.includes(pc.id)) return;
  if (pc.local.sent || pc.id in (g.cashed ?? {})) return;
  pc.local.sent = true;
  navigator.vibrate?.(40);
  pc.send('cash', { nonce: g.nonce, round: g.round });
  pc.render();
}
