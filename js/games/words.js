// 🔤 Najduža reč
// Svi dobiju istih 13 slova (u njima se krije bar jedna duga reč). Za 60 sekundi složi
// što dužu pravu reč — može više puta, računa se najduža. Reči proverava rečnik srpske
// latinice (sa svim oblicima: kuća, kuće, kućama…).
// Poeni: koliko slova ima tvoja najduža reč. Najduža u rundi: još +3.
import { esc, shuffle } from '../ui.js';
import { L, getLang } from '../i18n.js';
import { since } from './common.js';

export const meta = {
  id: 'words',
  get name() { return L('Najduža reč', 'Longest Word'); },
  emoji: '🔤',
  get rules() {
    return L(
      'Od ponuđenih slova složi <b>što dužu pravu reč</b> za 60 sekundi. Najduža reč u rundi <b>+3</b>, druga po dužini <b>+2</b>, svaka druga ispravna <b>+1</b>.',
      'Use the letters to make <b>the longest real word</b> you can in 60 seconds. Longest word of the round <b>+3</b>, second longest <b>+2</b>, any other valid word <b>+1</b>.',
    );
  },
};

const ROUNDS = 3;
const ROUND_MS = 60000;
const LETTERS = 13;
const LONGEST_BONUS = 3;
// Dopunska slova, otprilike po učestalosti u jeziku (srpski / engleski).
const BAGS = {
  sr: 'aaaaaaeeeeeiiiiioooooouuunnnnrrrrssssttttjjjkkklllmmmdddvvvpppgggzzbbcčćšž',
  en: 'eeeeeeeaaaaaiiiiiooooouuttttnnnnnsssssrrrrrllllddddccchhhmmmpppggbbyywfkv',
};

const pick = (list) => list[Math.floor(Math.random() * list.length)];

// --- rečnik (učitava ga samo glavni ekran, kad igra počne) -----------------
// Rečnik po jeziku sobe (vendor/words-<lang>.txt). Ako fali — srpski.
const dicts = {};
let gameLang = 'sr'; // jezik rečnika za igru koja traje
function loadDict(lang = gameLang) {
  if (!BAGS[lang]) lang = 'sr';
  dicts[lang] ??= fetch(new URL(`../../vendor/words-${lang}.txt`, import.meta.url))
    .then((r) => {
      if (!r.ok) throw new Error(`words-${lang}.txt: ${r.status}`);
      return r.text();
    })
    .then((text) => {
      const list = text.split('\n').map((w) => w.trim()).filter(Boolean);
      const seeds = list.filter((w) => w.length >= 9 && w.length <= 11);
      if (!seeds.length) throw new Error(`words-${lang}.txt: empty`);
      return { lang, set: new Set(list), list, seeds };
    })
    .catch((err) => {
      if (lang === 'sr') { delete dicts.sr; throw err; }
      console.warn('Rečnik nije učitan, ide srpski:', err);
      return loadDict('sr');
    });
  return dicts[lang];
}

const countLetters = (letters) => {
  const c = {};
  for (const l of letters) c[l] = (c[l] ?? 0) + 1;
  return c;
};

function fits(word, counts) {
  const used = {};
  for (const l of word) {
    used[l] = (used[l] ?? 0) + 1;
    if (used[l] > (counts[l] ?? 0)) return false;
  }
  return true;
}

function makeLetters(d) {
  const seed = pick(d.seeds);
  const letters = [...seed];
  const bag = BAGS[d.lang] ?? BAGS.sr;
  while (letters.length < LETTERS) letters.push(pick(bag));
  return shuffle(letters);
}

// Najduže reči koje mogu da se slože od ovih slova (za otkrivanje na kraju runde).
function longestPossible(d, letters) {
  const counts = countLetters(letters);
  let best = [];
  for (const w of d.list) {
    if (w.length < (best[0]?.length ?? 2)) continue;
    if (!fits(w, counts)) continue;
    if (w.length > (best[0]?.length ?? 0)) best = [w];
    else if (best.length < 3) best.push(w);
  }
  return best;
}

// ---------------------------------------------------------------------------
// Glavni ekran
// ---------------------------------------------------------------------------

let roundStartedAt = 0;

export function start(ctx) {
  gameLang = BAGS[getLang()] ? getLang() : 'sr';
  loadDict();
  ctx.state.game = {
    id: 'words',
    nonce: Math.random().toString(36).slice(2, 7),
    round: 0,
    rounds: ROUNDS,
    step: 'intro',
    letters: [],
    best: {},
    last: {},
    alert: null,
    result: null,
  };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

async function nextRound(ctx) {
  const g = ctx.state.game;
  const d = await loadDict();
  if (ctx.state.game !== g || ctx.state.phase !== 'game') return;
  g.round += 1;
  g.letters = makeLetters(d);
  g.best = {};
  g.last = {};
  g.alert = null;
  g.result = null;
  g.step = 'play';
  g.total = ROUND_MS * ctx.speed;
  roundStartedAt = performance.now();
  sync(ctx);
  ctx.sound('go');
  ctx.after(ROUND_MS, () => finishRound(ctx, g.round));
}

// Svako slanje nosi koliko je vremena ostalo, da tajmer na telefonima ide tačno.
function sync(ctx) {
  const g = ctx.state.game;
  if (g.step === 'play') g.left = Math.max(0, g.total - (performance.now() - roundStartedAt));
  ctx.broadcast();
}

export async function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'word' || !g || g.step !== 'play' || payload.nonce !== g.nonce || payload.round !== g.round) return;
  const word = String(payload.word ?? '').toLowerCase().slice(0, LETTERS);
  if (word.length < 2) return;
  const d = await loadDict();
  if (g.step !== 'play' || payload.round !== g.round) return;

  const hasLetters = fits(word, countLetters(g.letters));
  const ok = hasLetters && d.set.has(word);
  const reason = ok ? null : hasLetters ? 'rečnik' : 'slova';
  g.last[from] = { word, ok, reason, n: (g.last[from]?.n ?? 0) + 1 };
  if (ok && word.length > (g.best[from]?.length ?? 0)) {
    g.best[from] = word;
    const p = ctx.player(from);
    g.alert = { text: L(`${p?.avatar ?? ''} ${p?.name ?? '?'}: reč od ${word.length} slova!`, `${p?.avatar ?? ''} ${p?.name ?? '?'}: a ${word.length}-letter word!`), seq: (g.alert?.seq ?? 0) + 1 };
    ctx.sound('cash');
  } else if (!ok) {
    ctx.sound('out');
  }
  sync(ctx);
}

async function finishRound(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'play') return;
  ctx.clearTimers();
  g.step = 'result';
  const d = await loadDict();
  const longest = longestPossible(d, g.letters);
  const top = Math.max(0, ...Object.values(g.best).map((w) => w.length));
  // Poeni po dužini u odnosu na ostale: najduža 3, druga po dužini 2, svaka druga ispravna reč 1.
  const lengths = [...new Set(Object.values(g.best).map((w) => w.length))].sort((a, b) => b - a);
  const rows = ctx.activePlayers().map((p) => {
    const word = g.best[p.id] ?? null;
    const rank = word ? lengths.indexOf(word.length) : -1;
    const pts = word ? [LONGEST_BONUS, 2][rank] ?? 1 : 0;
    return { id: p.id, word, pts, top: !!word && word.length === top };
  }).sort((a, b) => b.pts - a.pts || (b.word?.length ?? 0) - (a.word?.length ?? 0));
  for (const r of rows) {
    const p = ctx.player(r.id);
    if (p) p.score += r.pts;
  }
  g.result = { rows, longest };
  ctx.sound('end');
  ctx.broadcast();
  ctx.after(8000, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

function tiles(letters, cls = '') {
  return `<div class="letter-row ${cls}">${letters.map((l) => `<span class="tile">${esc(l.toUpperCase())}</span>`).join('')}</div>`;
}

function timer(total, left) {
  return `<div class="word-timer"><div style="animation-duration:${total}ms; animation-delay:${-(total - left)}ms"></div></div>`;
}

export function renderHost(ctx) {
  const g = ctx.state.game;

  if (g.step === 'intro') {
    return `
      <section class="game-intro">
        <div class="huge">${meta.emoji}</div>
        <h1>${meta.name}</h1>
        <p class="rules">${meta.rules}</p>
        <p class="muted">${L(`${g.rounds} runde · ${LETTERS} slova · ${ROUND_MS / 1000} s · reč možeš da pošalješ više puta — računa se najduža`, `${g.rounds} rounds · ${LETTERS} letters · ${ROUND_MS / 1000} s · send as many words as you like — your longest counts`)}</p>
      </section>`;
  }

  const label = `<div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>`;

  if (g.step === 'result') {
    const { rows, longest } = g.result;
    return `
      <section class="game-result">
        ${label}
        ${tiles(g.letters, 'small')}
        <ol class="results">
          ${rows.map((r, i) => {
            const p = ctx.player(r.id);
            return `
              <li class="result-row ${r.word ? '' : 'is-out'}" style="--i:${i}">
                <span class="place">${r.word ? i + 1 : '–'}</span>
                <span class="avatar">${p?.avatar ?? '❔'}</span>
                <span class="name">${esc(p?.name ?? '?')} ${r.top ? `<span class="tag-pill lion">🏆 +${LONGEST_BONUS}</span>` : ''}</span>
                <span class="${r.word ? 'ms word-found' : 'bad'}">${r.word ? esc(r.word.toUpperCase()) : L('bez reči', 'no word')}</span>
                <span class="pts ${r.pts ? 'plus' : ''}">+${r.pts}</span>
              </li>`;
          }).join('')}
        </ol>
        ${longest.length ? `<p class="muted longest">${L('Najduže moguće', 'Longest possible')}: <b>${longest.map((w) => esc(w.toUpperCase())).join(', ')}</b> (${longest[0].length} ${L('slova', 'letters')})</p>` : ''}
      </section>`;
  }

  const left = Math.max(0, g.total - (performance.now() - roundStartedAt));
  const chips = ctx.activePlayers().map((p) => {
    const w = g.best[p.id];
    return `<li class="player-chip ${w ? 'cashed' : ''}"><span class="avatar">${p.avatar}</span><span class="name">${esc(p.name)}</span><b>${w ? `${w.length} ✅` : '…'}</b></li>`;
  }).join('');
  return `
    <section class="words-live">
      ${label}
      ${tiles(g.letters)}
      ${timer(g.total, left)}
      <div class="sab-alert ${g.alert ? '' : 'empty'}" data-seq="${g.alert?.seq ?? 0}">${g.alert ? esc(g.alert.text) : ''}</div>
      <ul class="player-row">${chips}</ul>
    </section>`;
}

// ---------------------------------------------------------------------------
// Telefon
// ---------------------------------------------------------------------------

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;

  if (g.step === 'intro') {
    return `
      <section class="tap-zone intro">
        <div class="huge">${meta.emoji}</div>
        <h2>${meta.name}</h2>
        <p>${meta.rules}</p>
        <p class="muted">${L('Tapkaj slova redom, pa „Pošalji“. Probaj više puta!', 'Tap the letters in order, then “Send”. Try as often as you like!')}</p>
      </section>`;
  }

  if (g.step === 'result') {
    const r = g.result.rows.find((x) => x.id === id);
    return `
      <section class="tap-zone result">
        <div class="huge">${r?.top ? '🏆' : r?.word ? '📖' : '🤐'}</div>
        <h2>${r?.word ? esc(r.word.toUpperCase()) : L('Bez reči', 'No word')}</h2>
        <p class="pts-big">+${r?.pts ?? 0}</p>
        ${g.result.longest.length ? `<p class="muted">${L('Najduže moguće', 'Longest possible')}: <b>${esc(g.result.longest[0].toUpperCase())}</b></p>` : ''}
      </section>`;
  }

  const key = `${g.nonce}:${g.round}`;
  if (local.key !== key) { local.key = key; local.pick = []; }
  if (local.leftKey !== `${key}:${g.left}`) { local.leftKey = `${key}:${g.left}`; local.leftAt = performance.now(); }
  const left = Math.max(0, g.left - (performance.now() - local.leftAt));
  const word = local.pick.map((i) => g.letters[i]).join('');
  const best = g.best?.[id];
  const last = g.last?.[id];
  const feedback = last
    ? last.ok
      ? `✅ ${esc(last.word.toUpperCase())} — ${last.word.length} ${L('slova', 'letters')}`
      : `❌ ${esc(last.word.toUpperCase())} — ${last.reason === 'slova' ? L('nema tih slova', 'letters not there') : L('nije u rečniku', 'not in the dictionary')}`
    : L('Složi reč i pošalji', 'Make a word and send it');
  return `
    <section class="tap-zone words-phone">
      <div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>
      ${timer(g.total, left)}
      <div class="word-now">${word ? esc(word.toUpperCase()) : '<span class="muted">…</span>'}</div>
      <div class="phone-tiles">
        ${g.letters.map((l, i) => `<button class="tile ${local.pick.includes(i) ? 'used' : ''}" data-w="tile" data-v="${i}">${esc(l.toUpperCase())}</button>`).join('')}
      </div>
      <div class="word-actions">
        <button class="btn" data-w="back">⌫</button>
        <button class="btn" data-w="clear">✖</button>
        <button class="btn primary" data-w="send" ${word.length < 2 ? 'disabled' : ''}>${L('Pošalji', 'Send')}</button>
      </div>
      <p class="word-feedback ${last ? (last.ok ? 'ok' : 'bad') : ''}" style="--since:${since(local, 'word-feedback', `${key}:${last ? `${last.word}:${last.ok}:${last.n ?? ''}` : ''}`)}">${feedback}</p>
      <p class="muted">${L('Tvoja najduža', 'Your longest')}: <b>${best ? `${esc(best.toUpperCase())} (${best.length})` : '—'}</b></p>
    </section>`;
}

export function playerTap(pc, event) {
  const btn = event?.target?.closest?.('[data-w]');
  const g = pc.state.game;
  if (!btn || !g || g.step !== 'play') return;
  const { local } = pc;
  const what = btn.dataset.w;
  if (what === 'tile') {
    const i = Number(btn.dataset.v);
    if (!local.pick.includes(i)) local.pick.push(i);
  } else if (what === 'back') {
    local.pick.pop();
  } else if (what === 'clear') {
    local.pick = [];
  } else if (what === 'send') {
    const word = local.pick.map((i) => g.letters[i]).join('');
    if (word.length < 2) return;
    pc.send('word', { nonce: g.nonce, round: g.round, word });
    local.pick = [];
    navigator.vibrate?.(20);
  }
  pc.render();
}
