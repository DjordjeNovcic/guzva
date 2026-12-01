// 📸 Slika rezultata žurke za deljenje (Viber, WhatsApp, Instagram…). Crta se na telefonu, ništa ne ide na server.
import { L } from './i18n.js';
import { SITE, isNative } from './native.js';

const HOST = SITE.replace(/^https?:\/\//, '').replace(/\/$/, '');

// Slika se crta unapred (kad se pojavi završni ekran), da deljenje krene odmah na dodir:
// Safari dozvoljava meni za deljenje samo dok traje „dodir“, a crtanje slike to prekine.
let ready = null; // { key, blob }
export function prepareCard(state, myId) {
  const key = JSON.stringify([myId, state.players.map((p) => [p.id, p.name, p.avatar, p.total])]);
  if (ready?.key === key) return;
  ready = { key, blob: null };
  const mine = ready;
  drawCard(state, myId).then((blob) => { mine.blob = blob; }).catch(() => {});
}

export async function shareCard(state, myId) {
  const text = L('Ludnica! — igre za žurku', 'Ludnica! — party games');
  // U aplikaciji meni za deljenje ne prima slike — šaljemo tekst i link.
  if (isNative()) {
    if (navigator.share) await navigator.share({ title: 'Ludnica!', text, url: SITE });
    return;
  }
  const blob = ready?.blob ?? await drawCard(state, myId);
  const file = new File([blob], 'ludnica.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], text: `${text} · ${SITE}` });
    return;
  }
  // Računar ili browser bez deljenja slika: preuzmi sliku.
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: 'ludnica.png' });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function drawCard(state, myId) {
  const W = 1080;
  const H = 1350;
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const x = c.getContext('2d');
  const ink = '#111118';
  // Plava pozadina sa „strip“ tačkicama.
  x.fillStyle = '#1746d1';
  x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(255,255,255,.08)';
  for (let yy = 0; yy < H; yy += 28) for (let xx = (yy / 28) % 2 ? 14 : 0; xx < W; xx += 28) { x.beginPath(); x.arc(xx, yy, 4, 0, Math.PI * 2); x.fill(); }

  const font = (w, s) => `${w} ${s}px ui-rounded, "SF Pro Rounded", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  const outlined = (text, cx, cy, size, fill, rot = 0) => {
    x.save();
    x.translate(cx, cy);
    x.rotate(rot);
    x.font = font(900, size);
    x.textAlign = 'center';
    x.lineJoin = 'round';
    x.lineWidth = size / 6;
    x.strokeStyle = ink;
    x.fillStyle = ink;
    x.fillText(text, size / 14, size / 14);
    x.strokeText(text, 0, 0);
    x.fillStyle = fill;
    x.fillText(text, 0, 0);
    x.restore();
  };
  outlined('LUDNICA!', W / 2, 170, 150, '#ffe600', -0.05);
  x.font = font(800, 46);
  x.fillStyle = '#fff';
  x.textAlign = 'center';
  x.fillText(L('🎉 Kraj žurke!', '🎉 Party over!'), W / 2, 270);

  const ranked = [...state.players].sort((a, b) => (b.total ?? 0) - (a.total ?? 0));
  const placeOf = (p) => ranked.filter((o) => (o.total ?? 0) > (p.total ?? 0)).length + 1;
  // Postolje: 2 · 1 · 3
  const spots = [[ranked[1], 230, 260, '#ffffff'], [ranked[0], W / 2, 360, '#ffe600'], [ranked[2], W - 230, 200, '#ff2d2d']];
  const base = 900;
  for (const [p, cx, h, color] of spots) {
    if (!p) continue;
    const place = placeOf(p);
    x.fillStyle = ink;
    x.fillRect(cx - 150 + 10, base - h + 10, 300, h);
    x.fillStyle = color;
    x.fillRect(cx - 150, base - h, 300, h);
    x.lineWidth = 8;
    x.strokeStyle = ink;
    x.strokeRect(cx - 150, base - h, 300, h);
    x.font = font(900, 110);
    x.fillStyle = color === '#ff2d2d' ? '#fff' : ink;
    x.fillText(String(place), cx, base - h / 2 + 40);
    x.font = font(400, 120);
    x.fillText(p.avatar, cx, base - h - 100);
    x.font = font(800, 44);
    x.fillStyle = '#fff';
    x.fillText(trim(x, p.name, 280), cx, base - h - 14);
    x.font = font(700, 34);
    x.fillStyle = '#ffe600';
    x.fillText(`${p.total ?? 0} ${L('bod.', 'pts')}`, cx, base - h - 240);
  }
  // Ostali, i ko je napravio sliku.
  const rest = ranked.slice(3, 8);
  x.textAlign = 'left';
  rest.forEach((p, i) => {
    const yy = 980 + i * 58;
    x.font = font(700, 38);
    x.fillStyle = p.id === myId ? '#ffe600' : '#fff';
    x.fillText(`${placeOf(p)}. ${p.avatar} ${trim(x, p.name, 560)}`, 200, yy);
    x.textAlign = 'right';
    x.fillText(`${p.total ?? 0}`, W - 200, yy);
    x.textAlign = 'left';
  });
  x.textAlign = 'center';
  x.font = font(800, 38);
  x.fillStyle = '#fff';
  x.fillText(HOST, W / 2, H - 60);
  return new Promise((resolve) => c.toBlob(resolve, 'image/png'));
}

function trim(x, text, max) {
  let t = String(text ?? '');
  while (t.length > 1 && x.measureText(t).width > max) t = t.slice(0, -1);
  return t === String(text ?? '') ? t : `${t}…`;
}
