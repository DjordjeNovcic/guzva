// 💥 Zajednički stripovski efekti za igre grupe „a“ (Bomba, Refleks, Sat, Dvoboj, Statua, Konopac):
// „eksplozija“ sa rečju (BUM!, PUC!, KLIK!…) i komadići koji lete. Čist SVG + CSS (css/games-a.css, „ANIMACIJE“).

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Nazubljena zvezda (elipsa rx × ry), uvek ista za isti broj krakova — bez Math.random, da se pri crtanju ne menja.
function star(n, rx, ry, depth = 0.7, turn = 0) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (Math.PI * i) / n + turn;
    const k = i % 2 ? depth : 0.88 + ((i * 37) % 13) / 100;
    pts.push(`${(Math.cos(a) * rx * k).toFixed(1)},${(Math.sin(a) * ry * k).toFixed(1)}`);
  }
  return pts.join(' ');
}

// Stripovska eksplozija sa rečju. `cls` bira boje/animaciju (vidi CSS: .fxa-burst.*).
export function burst(word, { cls = '', points = 13, sub = '' } = {}) {
  const text = String(word ?? '');
  const size = Math.max(34, Math.min(84, Math.round(430 / Math.max(3, [...text].length))));
  return `
    <svg class="fxa-burst ${cls}" viewBox="-170 -120 340 240" aria-hidden="true">
      <polygon class="fb-out" points="${star(points, 165, 114, 0.66)}"/>
      <polygon class="fb-in" points="${star(points, 128, 86, 0.7, 0.12)}"/>
      ${text ? `<text class="fb-word" x="0" y="${sub ? -8 : 2}" font-size="${size}" text-anchor="middle" dominant-baseline="central">${esc(text)}</text>` : ''}
      ${sub ? `<text class="fb-sub" x="0" y="${size * 0.5 + 8}" font-size="26" text-anchor="middle" dominant-baseline="central">${esc(sub)}</text>` : ''}
    </svg>`;
}

// Komadići koji polete iz jedne tačke: svaki ima ugao (--a), domet (--d, u em), okret (--r), veličinu (--s) i redni broj (--k).
// `arc` = širina lepeze u stepenima, `from` = sredina lepeze (0 = desno, −90 = gore).
export function bits(n = 12, { cls = '', arc = 360, from = 0, near = 2.2, far = 5 } = {}) {
  const list = Array.from({ length: n }, (_, i) => {
    const a = from - arc / 2 + (arc / n) * (i + 0.5) + ((i * 53) % 17) - 8;
    const d = near + (((i * 71) % 100) / 100) * (far - near);
    return `<i style="--a:${a.toFixed(0)}deg;--d:${d.toFixed(2)}em;--r:${(i * 97) % 360}deg;--s:${(0.65 + ((i * 37) % 60) / 100).toFixed(2)};--k:${i}"></i>`;
  }).join('');
  return `<span class="fxa-bits ${cls}" aria-hidden="true">${list}</span>`;
}

// Zraci udara („speed lines“) oko tačke.
export function rays(n = 10, cls = '') {
  return `<span class="fxa-rays ${cls}" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i style="--a:${Math.round((360 / n) * i + ((i * 29) % 13))}deg;--k:${i}"></i>`).join('')}</span>`;
}
