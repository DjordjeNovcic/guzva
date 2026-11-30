// 🔤 Najduža reč
// Svi dobiju istih 13 slova (u njima se krije bar jedna duga reč). Za 50 sekundi složi
// što dužu pravu reč — može više puta, računa se najduža. Reči proverava rečnik
// (srpski: latinica sa svim oblicima — kuća, kuće, kućama…; engleski).
// Poeni po rundi: najduža reč +3, druga po dužini +2, svaka druga ispravna +1 (iste dužine = isti poeni).
// Do otkrivanja se vidi samo DUŽINA tuđih reči — same reči zna samo glavni ekran.
import { esc, shuffle } from '../ui.js';
import { L, getLang } from '../i18n.js';
import { play } from '../sound.js';
import { reactBar, resultsAttrs, revealSound, since } from './common.js';

export const meta = {
  id: 'words',
  get name() { return L('Najduža reč', 'Longest Word'); },
  emoji: '🔤',
  get rules() {
    return L(
      `Od ponuđenih slova složi <b>što dužu pravu reč</b> za ${ROUND_MS / 1000} sekundi. Najduža reč u rundi <b>+3</b>, druga po dužini <b>+2</b>, svaka druga ispravna <b>+1</b>.`,
      `Use the letters to make <b>the longest real word</b> you can in ${ROUND_MS / 1000} seconds. Longest word of the round <b>+3</b>, second longest <b>+2</b>, any other valid word <b>+1</b>.`,
    );
  },
};

const ROUNDS = 2;
const ROUND_MS = 50000;
const HURRY_MS = 10000; // poslednjih 10 s: otkucaji i crven tajmer
const LETTERS = 13;
const LONGEST_BONUS = 3;
const LETTER_MS = 70; // otkrivanje reči slovo po slovo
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
  loadDict().catch(() => {}); // greška se hvata kad runda krene (getDict)
  ctx.state.game = {
    id: 'words',
    nonce: Math.random().toString(36).slice(2, 7),
    round: 0,
    rounds: ROUNDS,
    step: 'intro',
    letters: [],
    lens: {}, // javno: samo dužina najduže reči svakog igrača
    alert: null,
    result: null,
    hurry: false,
    // Tajne (samo glavni ekran): prave reči do otkrivanja.
    _best: {},
    _tries: {},
  };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

// Rečnik, uz jedan ponovni pokušaj ako učitavanje ne uspe (npr. pukla veza).
async function getDict() {
  try {
    return await loadDict();
  } catch (err) {
    console.warn('Rečnik: drugi pokušaj', err);
    delete dicts[gameLang];
    delete dicts.sr;
    return loadDict();
  }
}

async function nextRound(ctx) {
  const g = ctx.state.game;
  let d;
  try {
    d = await getDict();
  } catch {
    // Bez rečnika nema igre: poruka na ekranu, pa sledeća igra (bez bodova).
    if (ctx.state.game !== g || ctx.state.phase !== 'game') return;
    g.step = 'error';
    ctx.broadcast();
    ctx.after(5000, () => { if (ctx.state.game === g) ctx.finish(); });
    return;
  }
  if (ctx.state.game !== g || ctx.state.phase !== 'game') return;
  g.round += 1;
  g.letters = makeLetters(d);
  g._best = {};
  g._tries = {};
  g.lens = {};
  g.alert = null;
  g.result = null;
  g.hurry = false;
  g.step = 'play';
  g.total = ROUND_MS * ctx.speed;
  roundStartedAt = performance.now();
  sync(ctx);
  ctx.sound('go');
  const round = g.round;
  // Poslednjih 10 sekundi: tajmer pocrveni i kuca sat.
  ctx.after(ROUND_MS - HURRY_MS, () => {
    if (g.round !== round || g.step !== 'play') return;
    g.hurry = true;
    sync(ctx);
  });
  for (let s = 0; s < HURRY_MS / 1000; s++) {
    ctx.after(ROUND_MS - HURRY_MS + s * 1000, () => { if (g.round === round && g.step === 'play') ctx.sound(s >= 7 ? 'blip' : 'tick', s >= 7 ? { freq: 700 + s * 80 } : {}); });
  }
  ctx.after(ROUND_MS, () => finishRound(ctx, round));
}

// Svako slanje nosi koliko je vremena ostalo, da tajmer na telefonima ide tačno.
function sync(ctx) {
  const g = ctx.state.game;
  if (g.step === 'play') g.left = Math.max(0, g.total - (performance.now() - roundStartedAt));
  ctx.broadcast();
}

// Telefonu (samo njemu) ide šta je poslao i koja mu je najduža reč.
function tellPlayer(ctx, id, last = null) {
  const g = ctx.state.game;
  ctx.sendTo(id, 'word-res', { nonce: g.nonce, round: g.round, last, best: g._best[id] ?? null, n: g._tries[id] ?? 0 });
}

export async function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (!g || g.step !== 'play' || payload.nonce !== g.nonce || payload.round !== g.round) return;
  // Telefon posle osvežavanja pita za svoju najdužu reč.
  if (type === 'word-hello') return tellPlayer(ctx, from);
  if (type !== 'word') return;
  const word = String(payload.word ?? '').toLowerCase().slice(0, LETTERS);
  if (word.length < 2) return;
  let d;
  try { d = await getDict(); } catch { return; }
  if (g.step !== 'play' || payload.round !== g.round) return;

  const hasLetters = fits(word, countLetters(g.letters));
  const ok = hasLetters && d.set.has(word);
  const reason = ok ? null : hasLetters ? 'rečnik' : 'slova';
  g._tries[from] = (g._tries[from] ?? 0) + 1;
  if (ok && word.length > (g._best[from]?.length ?? 0)) {
    g._best[from] = word;
    g.lens[from] = word.length;
    const p = ctx.player(from);
    g.alert = { text: L(`${p?.avatar ?? ''} ${p?.name ?? '?'}: reč od ${word.length} slova!`, `${p?.avatar ?? ''} ${p?.name ?? '?'}: a ${word.length}-letter word!`), seq: (g.alert?.seq ?? 0) + 1 };
    ctx.sound('cash');
    sync(ctx);
  }
  // Pogrešna reč se ne oglašava na TV-u — samo telefon onoga ko ju je poslao.
  tellPlayer(ctx, from, { word, ok, reason });
}

async function finishRound(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'play') return;
  ctx.clearTimers();
  g.step = 'result';
  g.hurry = false;
  let longest = [];
  try { longest = longestPossible(await getDict(), g.letters); } catch { /* bez predloga */ }
  const best = g._best;
  const top = Math.max(0, ...Object.values(best).map((w) => w.length));
  // Poeni po dužini u odnosu na ostale: najduža 3, druga po dužini 2, svaka druga ispravna reč 1.
  const lengths = [...new Set(Object.values(best).map((w) => w.length))].sort((a, b) => b - a);
  const rows = ctx.activePlayers().map((p) => {
    const word = best[p.id] ?? null;
    const rank = word ? lengths.indexOf(word.length) : -1;
    const pts = word ? [LONGEST_BONUS, 2][rank] ?? 1 : 0;
    return { id: p.id, word, pts, top: !!word && word.length === top };
  }).sort((a, b) => b.pts - a.pts || (b.word?.length ?? 0) - (a.word?.length ?? 0));
  for (const r of rows) {
    const p = ctx.player(r.id);
    if (p) p.score += r.pts;
  }
  g.result = { rows, longest };
  revealSound(ctx, rows.length);
  ctx.broadcast();
  ctx.after(8000 + rows.length * 300, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

function tiles(letters, cls = '') {
  return `<div class="letter-row ${cls}">${letters.map((l) => `<span class="tile">${esc(l.toUpperCase())}</span>`).join('')}</div>`;
}

// Reč koja se otkriva slovo po slovo (posle reda u listi rezultata).
function spelled(word, rowDelay) {
  return [...word.toUpperCase()].map((ch, k) => `<i style="--d:${rowDelay + 200 + k * LETTER_MS}ms">${esc(ch)}</i>`).join('');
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

  if (g.step === 'error') {
    return `
      <section class="game-intro">
        <div class="huge">📕💥</div>
        <h1>${L('Rečnik nije stigao', 'The dictionary didn\'t load')}</h1>
        <p class="rules">${L('Proveri internet — preskačemo ovu igru (bez bodova).', 'Check the internet — skipping this game (no points).')}</p>
      </section>`;
  }

  const label = `<div class="round-label">${L(`Runda ${g.round}/${g.rounds}`, `Round ${g.round}/${g.rounds}`)}</div>`;

  if (g.step === 'result') {
    const { rows, longest } = g.result;
    const n = rows.length;
    return `
      <section class="game-result words-result">
        ${label}
        ${tiles(g.letters, 'small')}
        <ol ${resultsAttrs(n)}>
          ${rows.map((r, i) => {
            const p = ctx.player(r.id);
            const rowDelay = 250 + (Math.min(n, 10) - i - 1) * 380;
            return `
              <li class="result-row ${r.word ? '' : 'is-out'}" style="--i:${i}">
                <span class="place">${r.word ? r.word.length : '–'}</span>
                <span class="avatar">${p?.avatar ?? '❔'}</span>
                <span class="name">${esc(p?.name ?? '?')} ${r.top ? `<span class="tag-pill lion">🏆 +${LONGEST_BONUS}</span>` : ''}</span>
                <span class="${r.word ? 'ms word-found spell' : 'bad'}">${r.word ? spelled(r.word, rowDelay) : L('bez reči', 'no word')}</span>
                <span class="pts ${r.pts ? 'plus' : ''}">+${r.pts}</span>
              </li>`;
          }).join('')}
        </ol>
        ${longest.length ? `<p class="muted longest" style="--d:${250 + n * 380 + 400}ms">${L('Najduže moguće', 'Longest possible')}: <b>${longest.map((w) => esc(w.toUpperCase())).join(', ')}</b> (${longest[0].length} ${L('slova', 'letters')})</p>` : ''}
      </section>`;
  }

  // Tajmer: nov element svake runde, stalan stil (promena animation-delay pri osvežavanju bi ga ubrzala).
  const chips = ctx.activePlayers().map((p) => {
    const n = g.lens?.[p.id];
    return `<li class="player-chip ${n ? 'cashed' : ''}"><span class="avatar">${p.avatar}</span><span class="name">${esc(p.name)}</span><b>${n ? `${n} ✅` : '…'}</b></li>`;
  }).join('');
  return `
    <section class="words-live ${g.hurry ? 'hurry' : ''}">
      ${label}
      ${tiles(g.letters)}
      <div class="word-timer" data-key="wt-${g.round}"><div style="animation-duration:${Math.round(g.total)}ms"></div></div>
      <div class="sab-alert ${g.alert ? '' : 'empty'}" data-seq="${g.alert?.seq ?? 0}">${g.alert ? esc(g.alert.text) : ''}</div>
      <ul class="player-row">${chips}</ul>
    </section>`;
}

// ---------------------------------------------------------------------------
// Telefon
// ---------------------------------------------------------------------------

export function onPrivate(pc, type, payload) {
  if (type !== 'word-res') return;
  const { local } = pc;
  const key = `${payload.nonce}:${payload.round}`;
  local.mine = { key, best: payload.best, last: payload.last ? { ...payload.last, n: payload.n } : local.mine?.key === key ? local.mine.last : null };
  // Pogrešna reč: zvuk i drhtaj samo na tom telefonu.
  if (payload.last && !payload.last.ok) { play('out'); navigator.vibrate?.([40, 30, 40]); }
  if (pc.state?.game?.id === 'words') pc.render();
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
        <p class="muted">${L('Tapkaj slova redom, pa „Pošalji“. Probaj više puta!', 'Tap the letters in order, then “Send”. Try as often as you like!')}</p>
      </section>`;
  }

  if (g.step === 'error') {
    return `<section class="tap-zone intro"><div class="huge">📕💥</div><h2>${L('Rečnik nije stigao — preskačemo igru', 'The dictionary didn\'t load — skipping the game')}</h2></section>`;
  }

  if (g.step === 'result') {
    const rows = g.result.rows;
    const i = rows.findIndex((x) => x.id === id);
    const r = rows[i];
    // Telefon otkriva tvoj rezultat kad i TV dođe do tvog reda.
    const at = 250 + (Math.min(rows.length, 10) - Math.max(0, i) - 1) * 380;
    return `
      <section class="tap-zone result words-phone-result" style="--late:${at}ms">
        <div class="huge">${r?.top ? '🏆' : r?.word ? '📖' : '🤐'}</div>
        <h2>${r?.word ? esc(r.word.toUpperCase()) : L('Bez reči', 'No word')}</h2>
        <p class="pts-big">+${r?.pts ?? 0}</p>
        ${g.result.longest.length ? `<p class="muted">${L('Najduže moguće', 'Longest possible')}: <b>${esc(g.result.longest[0].toUpperCase())}</b></p>` : ''}
        ${reactBar(L('Navijaj:', 'Cheer:'))}
      </section>`;
  }

  const key = `${g.nonce}:${g.round}`;
  if (local.key !== key) { local.key = key; local.pick = []; }
  const mine = local.mine?.key === key ? local.mine : null;
  // Osvežen telefon ne zna svoju najdužu reč — pita (najviše jednom u 3 s).
  if (!mine && g.lens?.[id] && performance.now() - (local.helloAt ?? -1e9) > 3000) {
    local.helloAt = performance.now();
    pc.send('word-hello', { nonce: g.nonce, round: g.round });
  }
  if (local.leftKey !== `${key}:${g.left}`) { local.leftKey = `${key}:${g.left}`; local.leftAt = performance.now(); }
  const left = Math.max(0, g.left - (performance.now() - local.leftAt));
  // Crven tajmer i na telefonu kad ostane 10 s (bez čekanja na novo stanje).
  const hurry = g.hurry || left < HURRY_MS * (g.total / ROUND_MS);
  if (!hurry && left > 0 && local.hurryKey !== key) {
    local.hurryKey = key;
    setTimeout(() => { if (pc.state.game?.step === 'play') pc.render(); }, left - HURRY_MS * (g.total / ROUND_MS) + 20);
  }
  const word = local.pick.map((i) => g.letters[i]).join('');
  const best = mine?.best;
  const last = mine?.last;
  const feedback = last
    ? last.ok
      ? `✅ ${esc(last.word.toUpperCase())} — ${last.word.length} ${L('slova', 'letters')}`
      : `❌ ${esc(last.word.toUpperCase())} — ${last.reason === 'slova' ? L('nema tih slova', 'letters not there') : L('nije u rečniku', 'not in the dictionary')}`
    : L('Složi reč i pošalji', 'Make a word and send it');
  return `
    <section class="tap-zone words-phone ${hurry ? 'hurry' : ''}">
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
