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

export function uid() {
  return Math.random().toString(36).slice(2, 10);
}

export function joinUrl(code, flags = '') {
  const url = new URL(location.href);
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

// Skladište koje nikad ne baca grešku (privatni režim, blokirani podaci...).
export const store = {
  get(key, area = 'local') {
    try { return (area === 'session' ? sessionStorage : localStorage).getItem(key); } catch { return null; }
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
