// 💥 Zajednički „strip“ efekti za crteže (grupa c1): zvezda sa rečju, čestice, blesak.
// Sve je čist HTML/SVG + CSS (css/games-c.css, odeljak ANIMACIJE C1) — radi i na TV-u i na telefonu.

// Nazubljena zvezda (tačke za <polygon>), uvek ista za isti broj krakova.
function star(n, w, h, inner = 0.68) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (Math.PI * i) / n - Math.PI / 2;
    const r = i % 2 ? inner + ((i * 7) % 5) / 60 : 1 - ((i * 13) % 7) / 40;
    pts.push(`${(w / 2 + Math.cos(a) * r * (w / 2 - 6)).toFixed(1)},${(h / 2 + Math.sin(a) * r * (h / 2 - 6)).toFixed(1)}`);
  }
  return pts.join(' ');
}

// Strip-oblačić sa rečju („PUF!“, „BUM!“, „GOOOL!“). cls: dodatne klase (boja, mesto).
export function burstWord(word, cls = '') {
  return `<span class="c1-burst ${cls}" aria-hidden="true"><svg viewBox="0 0 260 170" preserveAspectRatio="none"><polygon points="${star(11, 260, 170)}"/></svg><b>${word}</b></span>`;
}

// Čestice koje lete iz jedne tačke: --a ugao, --d daljina, --s veličina, --r okret, --k redni broj.
// spread: [odUgla, doUgla] u stepenima (0 = desno, −90 = gore).
export function bits(n, cls = '', spread = [0, 360], dist = [60, 150]) {
  const out = Array.from({ length: n }, (_, i) => {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const a = spread[0] + (spread[1] - spread[0]) * t + (((i * 37) % 11) - 5);
    const d = dist[0] + ((i * 53) % 100) / 100 * (dist[1] - dist[0]);
    return `<i style="--a:${a.toFixed(0)}deg;--d:${d.toFixed(0)};--s:${(0.6 + ((i * 29) % 70) / 100).toFixed(2)};--r:${(i * 97) % 360}deg;--k:${i};--x:${(Math.cos(a * Math.PI / 180) * d).toFixed(0)};--y:${(Math.sin(a * Math.PI / 180) * d).toFixed(0)}"></i>`;
  }).join('');
  return `<span class="c1-bits ${cls}" aria-hidden="true">${out}</span>`;
}

// Beli blesak preko cele scene (udar).
export const flash = (cls = '') => `<span class="c1-flash ${cls}" aria-hidden="true"></span>`;

// Uvodni ekran igre (intro/introPhone iz common.js): veliki emotikon zameni crtežom.
export const heroIntro = (html, art) => html.replace(/<div class="huge">[^<]*<\/div>/, () => `<div class="huge c1-hero">${art}</div>`);
