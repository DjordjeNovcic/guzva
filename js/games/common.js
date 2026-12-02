// Zajedničko za igre sa kucanjem, glasanjem i odbrojavanjem.
import { esc } from '../ui.js';
import { play } from '../sound.js';
import { L } from '../i18n.js';

// Uporedi odgovore bez obzira na velika slova, kvačice i razmake (č=c, đ=dj…).
const CYR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', ђ: 'dj', е: 'e', ж: 'z', з: 'z', и: 'i', ј: 'j', к: 'k', л: 'l', љ: 'lj', м: 'm', н: 'n', њ: 'nj', о: 'o', п: 'p', р: 'r', с: 's', т: 't', ћ: 'c', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'c', џ: 'dz', ш: 's' };
// Ćirilica → latinica (da „пица“ i „pica“ budu isti odgovor).
export const toLatin = (text) => String(text ?? '').toLowerCase().replace(/[а-шђјљњћџ]/g, (c) => CYR[c] ?? c);

export function normalize(text) {
  return toLatin(text)
    .replace(/đ/g, 'dj')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// --- odbrojavanje: glavni ekran zna `until`, telefoni dobijaju `left` uz svako stanje ---
export function startTimer(ctx, g, ms) {
  g.total = ms * ctx.speed;
  g.until = performance.now() + g.total;
}

export function stopTimer(g) {
  g.until = null;
  g.left = null;
}

// Na TV-u (i na tabli u online sobi) ekran se ne crta iznova nego „morfuje“: isti element ostaje,
// pa traka mora da ima STALAN izgled za jedno odbrojavanje (promena animation-delay bi je ubrzala),
// a novo odbrojavanje dobija nov element (data-key), da krene ispočetka.
const hostBars = new Map();
export function timerHost(g) {
  if (!g.until) return '';
  const key = `${g.nonce ?? ''}:${Math.round(g.until)}`;
  if (!hostBars.has(key)) {
    if (hostBars.size > 50) hostBars.clear();
    hostBars.set(key, bar(g.total, Math.max(0, g.until - performance.now()), key));
  }
  return hostBars.get(key);
}

export function timerPhone(g, local) {
  if (g.left == null) return '';
  const key = `${g.nonce}:${g.step}:${g.round}:${g.left}`;
  if (local.timerKey !== key) { local.timerKey = key; local.timerAt = performance.now(); }
  return bar(g.total, Math.max(0, g.left - (performance.now() - local.timerAt)));
}

function bar(total, left, key = '') {
  return `<div class="word-timer"${key ? ` data-key="t${esc(key)}"` : ''}><div style="animation-duration:${total}ms; animation-delay:${-Math.round(total - left)}ms"></div></div>`;
}

// Polje za kucanje: vrednost se čuva u local.draft, pa preživi osvežavanje ekrana.
export function textForm(local, { name, placeholder, button, max = 40, mode = 'text' }) {
  const value = local.draft?.[name] ?? '';
  return `
    <form class="game-form" data-form="${name}" autocomplete="off">
      <input name="${name}" maxlength="${max}" placeholder="${esc(placeholder)}" value="${esc(value)}" inputmode="${mode}" enterkeyhint="send" autocapitalize="off" spellcheck="false">
      <button class="btn primary" type="submit">${button}</button>
    </form>`;
}

export function takeDraft(local, name) {
  const value = local.draft?.[name] ?? '';
  if (local.draft) local.draft[name] = '';
  return value;
}

export const P = (players, id) => players.find((p) => p.id === id);

// Svaka igra ima svoju boju „eksplozije“ iza ikonice (uvek ista za istu igru).
const BURSTS = ['#ff2d2d', '#ffe600', '#19d38a', '#ff8a00', '#b44dff', '#00c2ff', '#ff4fa3'];
export const burstOf = (id = '') => BURSTS[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % BURSTS.length];

// Veliko odbrojavanje 3-2-1 pre početka igre (samo CSS; traje koliko i pauza pred start).
export const count321 = (speed = 1, delay = '0ms') => `
  <div class="count321" style="--step:${Math.round(800 * speed)}ms; --since:${delay}" aria-hidden="true"><span>3</span><span>2</span><span>1</span></div>`;

export function intro(meta, extra) {
  return `
    <section class="game-intro">
      <div class="huge">${meta.emoji}</div>
      <h1>${meta.name}</h1>
      <p class="rules">${meta.rules}</p>
      ${extra ? `<p class="muted">${extra}</p>` : ''}
    </section>`;
}

export function introPhone(meta, extra) {
  return `
    <section class="tap-zone intro">
      <div class="huge">${meta.emoji}</div>
      <h2>${meta.name}</h2>
      <p>${meta.rules}</p>
      ${extra ? `<p class="muted">${extra}</p>` : ''}
    </section>`;
}

// Dugmad za glasanje za igrače (ili ponuđene odgovore).
export function choiceButtons(items, action) {
  return `<div class="choice-list">${items.map((it) => `
    <button class="choice" data-g="${action}" data-v="${esc(it.value)}">${it.label}</button>`).join('')}</div>`;
}

// Animacije na telefonu: ekran se stalno crta ispočetka, pa element dobija „sat“ —
// pre koliko ms je nastupilo stanje `key` (negativan broj, za animation-delay preko --since).
// Tako animacija krene jednom, kad se stanje promeni, a ne pri svakom osvežavanju.
export function since(local, name, key) {
  const now = performance.now();
  local.fxClock ??= {};
  if (local.fxClock[name]?.key !== key) local.fxClock[name] = { key, at: now };
  return `${Math.round(local.fxClock[name].at - now)}ms`;
}

// Skoro isti odgovori: jedna greška u kucanju, ili različit padež/množina (pljeskavica ≈ pljeskavicu ≈ pljeskavice).
export function sameAnswer(a, b) {
  const x = normalize(a);
  const y = normalize(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const stem = (w) => w.split(' ').map((t) => (t.length > 4 ? t.replace(/(ama|ima|om|em|u|e|a|i|o)$/, '') : t)).join(' ');
  if (stem(x) === stem(y)) return true;
  return Math.min(x.length, y.length) >= 4 && editDistance(x, y) <= 1;
}

export function editDistance(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

// 📣 Navijanje: ko trenutno ne igra (ispao, čeka red) šalje emoji koji proleti preko table.
export function reactBar(label = '') {
  const list = ['👏', '😂', '😱', '🔥', '🐔', '💩'];
  return `
    <div class="react-bar" aria-label="${L('navijanje', 'cheering')}">
      ${label ? `<span class="muted small">${label}</span>` : ''}
      <div>${list.map((e) => `<button type="button" class="react-btn" data-action="react" data-e="${e}">${e}</button>`).join('')}</div>
    </div>`;
}

// Znak za reakciju (SAD!, PUC!, VUCI!) svira SAM telefon, u trenutku kad ga iscrta —
// u sobi sa TV-om bi zvuk sa TV-a stigao pre telefona i ko ima sporiji internet bio bi u prednosti.
// key: jedinstven za taj znak (npr. `${g.nonce}:${g.round}`), da zvuk ne svira dvaput.
export function phoneCue(pc, key, kind = 'go', opts = {}) {
  if (pc.local.cueKey === key) return;
  pc.local.cueKey = key;
  if (!pc.state.online) play(kind, opts); // online soba: zvuk već stiže uz stanje, u isto vreme
}

// Otkrivanje rezultata red po red (od poslednjeg ka prvom): tik za svaki red, pa udarac za pobednika.
// Ide uz CSS: lista `.results` se sama otkriva odozdo (vidi style.css, „otkrivanje“).
export function revealSound(ctx, rows, step = REVEAL_STEP) {
  const n = Math.min(rows, 10);
  for (let i = 0; i < n - 1; i++) ctx.after(250 + i * step, () => ctx.sound('tick'));
  ctx.after(250 + Math.max(0, n - 1) * step, () => ctx.sound('cash'));
}
export const REVEAL_STEP = 380;

// Sadržaj bez ponavljanja: pamti šta je već bilo (na uređaju koji vodi igru) dok se ne prođe sve.
export function pickFresh(key, list, n, idOf = (x) => (typeof x === 'string' ? x : JSON.stringify(x))) {
  let seen = [];
  try { seen = JSON.parse(localStorage.getItem(`ludnica:seen:${key}`) ?? '[]'); } catch { /* */ }
  let pool = list.filter((x) => !seen.includes(idOf(x)));
  if (pool.length < n) { seen = []; pool = [...list]; }
  const out = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  try { localStorage.setItem(`ludnica:seen:${key}`, JSON.stringify([...seen, ...out.map(idOf)].slice(-2000))); } catch { /* */ }
  return out;
}

// Atributi za listu rezultata: otkriva se red po red (od poslednjeg), a sa više od 6 igrača ide u dve kolone na TV-u.
// Upotreba: `<ol ${resultsAttrs(rows.length)}>` — svaki red ima style="--i:${index}".
export const resultsAttrs = (n) => `class="results reveal ${n > 6 ? 'many' : ''}" style="--n:${n}"`;

// --- 🌀 Preokreti: raznolikost da se igra ne može naučiti napamet ---------------------------
// Svaka igra ima „bazen“ preokreta (drugačija pravila runde, brzine, mete…). Domaćin bira nasumično,
// ali pamti šta je već viđeno (na uređaju koji vodi igru), pa se isti preokret ne vraća dok se ne prođu svi.
// Preokret: { id, emoji, get name(), get hint(), weight? } — tekst preko gettera (L() ne sme na vrhu modula).
// Za probe: ?twist=id1,id2 u adresi domaćina nameće preokrete redom (pa „klasika“ ako ih nema dovoljno);
// ?twist=off isključuje sve preokrete (uvek prvi iz bazena, koji treba da bude „klasika“).
const forcedTwists = () => {
  try { return new URLSearchParams(location.search).get('twist'); } catch { return null; }
};
export function pickTwists(key, pool, n) {
  const forced = forcedTwists();
  if (forced === 'off') return Array.from({ length: n }, () => pool[0]);
  if (forced) {
    const ids = forced.split(',');
    return Array.from({ length: n }, (_, i) => pool.find((t) => t.id === ids[i]) ?? pool[0]);
  }
  // Težina: neki preokreti mogu da budu češći (npr. klasika) — ponavljamo ih u bazenu.
  // Kao viđeno se pamti samo ono što je stvarno izabrano, pa se bazen troši tačno onoliko koliko se igra.
  const weighted = pool.flatMap((t) => Array.from({ length: Math.max(1, t.weight ?? 1) }, (_, i) => `${t.id}#${i}`));
  const store = `ludnica:seen:twist:${key}`;
  let seen = [];
  try { seen = JSON.parse(localStorage.getItem(store) ?? '[]'); } catch { /* */ }
  const out = [];
  const used = [];
  for (let k = 0; k < n; k++) {
    let free = weighted.filter((w) => !seen.includes(w) && !used.includes(w));
    if (!free.length) { seen = []; free = weighted.filter((w) => !used.includes(w)); }
    if (!free.length) free = weighted;
    // Bez dva ista zaredom (ako može).
    const prev = out[out.length - 1]?.id;
    const varied = free.filter((w) => w.split('#')[0] !== prev);
    const pickW = randPick(varied.length ? varied : free);
    used.push(pickW);
    out.push(pool.find((t) => t.id === pickW.split('#')[0]));
  }
  try { localStorage.setItem(store, JSON.stringify([...seen, ...used].slice(-500))); } catch { /* */ }
  return out;
}
export const pickTwist = (key, pool) => pickTwists(key, pool, 1)[0];

// Natpis preokreta (TV i telefon): veliki, jasan, da niko ne kaže „nisam znao“.
export const twistBadge = (t, big = false) => (t && t.id !== 'classic'
  ? `<div class="twist-badge ${big ? 'big' : ''}" data-key="tw-${esc(t.id)}"><b>${t.emoji ?? '🌀'} ${t.name}</b>${t.hint ? `<small>${t.hint}</small>` : ''}</div>`
  : '');

// Nasumičan broj u opsegu (sa korakom), npr. randStep(3.2, 14.8, 0.05).
export const randStep = (min, max, step = 1) => Math.round((min + Math.random() * (max - min)) / step) * step;
export const randPick = (list) => list[Math.floor(Math.random() * list.length)];
