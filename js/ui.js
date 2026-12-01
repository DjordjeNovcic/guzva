import { SITE, isNative } from './native.js';

export const AVATARS = ['🦊', '🐸', '🐼', '🐙', '🦄', '🐯', '🐵', '🦉', '🐢', '🦖', '🐝', '🐧', '🦀', '🐷', '🐻', '🦩'];

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

// Bez slova koja se lako pomešaju (I/O) i bez cifara.
export function makeCode() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code = '';
  for (let i = 0; i < 4; i++) code += letters[Math.floor(Math.random() * letters.length)];
  return code;
}

// Id igrača: bira ga telefon, pa glavni ekran prima samo ovakav oblik (završava u HTML-u igara).
export const PID_RE = /^[A-Za-z0-9_-]{4,24}$/;

export function uid(length = 10) {
  const abc = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(length);
  if (globalThis.crypto?.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes, (b) => abc[b % abc.length]).join('');
}

// Filter ružnih reči za imena i kazne (igru igraju i deca, a TV vide svi): reč koja počinje
// nekim od ovih korena postaje ***. Namerno kratko — samo najgrublje reči, srpski i engleski.
const BAD = /^(kurac|kurc|kurv|pick[aeiou]$|pickama$|pizd|jeb|najeb|zajeb|odjeb|govn|peder|drkadz|supak|supci|fuck|motherf|shit|cunt|bitch|dick(s|head)?$|cock(s|sucker)?$|puss(y|ies)$|nigg|fag|whore|slut|retard|bastard|asshole)/;
const fold = (w) => w.toLowerCase().replace(/[čć]/g, 'c').replace(/š/g, 's').replace(/ž/g, 'z').replace(/đ/g, 'dj')
  .replace(/[0@]/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/\$/g, 's');
export function clean(text) {
  return String(text ?? '').replace(/[\p{L}\p{N}@$]+/gu, (w) => (BAD.test(fold(w)) ? '***' : w));
}

export function joinUrl(code, flags = '') {
  // U aplikaciji (capacitor://…) pozivnica mora da vodi na sajt, da je otvore i oni bez aplikacije.
  const url = new URL(isNative() ? SITE : location.href);
  url.search = `?room=${code}${flags}`;
  url.hash = '';
  return url.toString();
}

export function qrSvg(text) {
  if (typeof window.qrcode !== 'function') return '';
  const qr = window.qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  return qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true });
}

// Stari ključevi u localStorage-u ne smeju da se gomilaju: „živ sam“ signali kartica (stariji od sat
// vremena) i id-jevi za povratak u sobu (stariji od 2 dana, ili bez vremena — stari oblik).
export function pruneStore() {
  try {
    const now = Date.now();
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (!key) continue;
      const value = localStorage.getItem(key) ?? '';
      if (key.startsWith('ludnica:alive:') && !(now - Number(value) < 3600 * 1000)) localStorage.removeItem(key);
      if (key.startsWith('ludnica:pid:') && !(now - Number(value.split(' ')[2]) < 2 * 86400 * 1000)) localStorage.removeItem(key);
    }
  } catch { /* zabranjen storage */ }
}

// Skladište koje nikad ne baca grešku (privatni režim, blokirani podaci...).
export const store = {
  get(key, area = 'local') {
    try {
      const box = area === 'session' ? sessionStorage : localStorage;
      let value = box.getItem(key);
      // Igra se ranije zvala „Gužva“: prenesi stare podatke (ime, lik, muzika…) na nove ključeve.
      if (value == null && key.startsWith('ludnica:')) {
        const old = box.getItem(`guzva:${key.slice(8)}`);
        if (old != null) { box.setItem(key, old); box.removeItem(`guzva:${key.slice(8)}`); value = old; }
      }
      return value;
    } catch { return null; }
  },
  set(key, value, area = 'local') {
    try { (area === 'session' ? sessionStorage : localStorage).setItem(key, value); } catch { /* nema veze */ }
  },
};

export function shuffle(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Osveži ekran bez treskanja: umesto da se sve iscrta ispočetka (pa animacije i imena
// kreću iz početka), menja samo ono što se stvarno promenilo.
// Element sa drugačijim `data-seq`/`data-key` se pravi nov (tako se namerno pokrene animacija).
export function morph(root, html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  patchChildren(root, tpl.content);
}

function sameNode(a, b) {
  if (a.nodeType !== b.nodeType) return false;
  if (a.nodeType !== 1) return true;
  return a.tagName === b.tagName && a.dataset.seq === b.dataset.seq && a.dataset.key === b.dataset.key && a.id === b.id;
}

function patchChildren(to, from) {
  const next = [...from.childNodes];
  let cur = to.firstChild;
  for (const node of next) {
    if (cur && sameNode(cur, node)) {
      patchNode(cur, node);
      cur = cur.nextSibling;
    } else {
      to.insertBefore(node, cur);
    }
  }
  while (cur) { const n = cur.nextSibling; cur.remove(); cur = n; }
}

function patchNode(el, src) {
  if (el.nodeType === 3 || el.nodeType === 8) {
    if (el.data !== src.data) el.data = src.data;
    return;
  }
  for (const { name, value } of [...src.attributes]) if (el.getAttribute(name) !== value) el.setAttribute(name, value);
  // `style` koji je JS sam postavio (npr. okretanje točka) ostaje ako ga novi HTML nema.
  for (const { name } of [...el.attributes]) if (!src.hasAttribute(name) && name !== 'style') el.removeAttribute(name);
  if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return; // ne diraj ono što se kuca
  patchChildren(el, src);
}

// --- sitnice za „živost“ -----------------------------------------------------

// Konfete: čist CSS (bez JS animacije), pa rade i na tabli koja se šalje telefonima.
// Raspored je uvek isti (bez Math.random), da ponovno crtanje ne pomera komadiće.
const CONFETTI_COLORS = ['#ffcf3f', '#ff4f8b', '#33d17a', '#3b82f6', '#a855f7', '#f97316', '#ffffff'];
export function confetti(count = 32) {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const bits = Array.from({ length: count }, (_, i) => {
    const x = Math.round(rnd() * 100);
    const drift = Math.round((rnd() - 0.5) * 30);
    const delay = Math.round(rnd() * 900);
    const dur = 2200 + Math.round(rnd() * 1600);
    const spin = (rnd() > 0.5 ? 1 : -1) * (360 + Math.round(rnd() * 720));
    const shape = i % 3 === 0 ? 'dot' : i % 3 === 1 ? 'strip' : '';
    return `<i class="${shape}" style="--x:${x}%;--dx:${drift}vw;--d:${delay}ms;--dur:${dur}ms;--spin:${spin}deg;--c:${CONFETTI_COLORS[i % CONFETTI_COLORS.length]}"></i>`;
  }).join('');
  return `<div class="confetti" aria-hidden="true">${bits}</div>`;
}

// Dodir/klik ostavlja mali talas na mestu dodira. Živi van #app, pa preživi ponovno crtanje ekrana.
export function enableTapFx() {
  if (document.querySelector('.fx-layer')) return;
  const layer = document.createElement('div');
  layer.className = 'fx-layer';
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  document.addEventListener('pointerdown', (event) => {
    if (!event.target?.closest?.('button, a, .btn, .tap-zone, [data-action], summary')) return;
    if (event.target.closest('input, textarea, canvas, svg.maze')) return;
    while (layer.childElementCount > 5) layer.firstElementChild.remove();
    const dot = document.createElement('i');
    dot.className = 'tap-ripple';
    dot.style.left = `${event.clientX}px`;
    dot.style.top = `${event.clientY}px`;
    layer.append(dot);
    setTimeout(() => dot.remove(), 600);
  }, { capture: true, passive: true });
}
