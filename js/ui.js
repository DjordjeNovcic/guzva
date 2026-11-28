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
