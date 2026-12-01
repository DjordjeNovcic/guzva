// ⚡ Crteži za Refleks (strip stil): munja (sa licem za uvod, bez lica kad udara u pobednika),
// talas od prsta i naprslo staklo za „prerano“. Čist SVG + CSS (css/games-a.css, „ANIMACIJE“).

// Munja. `face`: mala munja-lik za uvodni ekran.
export function boltArt({ face = false, cls = '' } = {}) {
  return `
    <svg class="bolt-art ${cls}" viewBox="0 0 110 200" aria-hidden="true">
      <polygon class="bo-out" points="66,4 14,106 48,106 30,196 98,80 60,80 86,4"/>
      <polygon class="bo-in" points="64,22 34,96 60,96 48,150 80,90 50,90 72,22"/>
      ${face ? `<g class="bo-face"><ellipse class="bo-white" cx="46" cy="66" rx="8" ry="9"/><ellipse class="bo-white" cx="68" cy="62" rx="8" ry="9"/>
        <circle cx="48" cy="67" r="3.6"/><circle cx="70" cy="63" r="3.6"/><path class="bo-smile" d="M50 82 Q60 90 70 80"/></g>` : ''}
    </svg>`;
}

// Talas od mesta dodira (posle tapa): tri prstena koji se šire. x, y su koordinate prsta na ekranu.
export function shockArt(xy, cls = '') {
  const [x, y] = xy ?? [];
  const at = x == null ? '' : `style="left:${x}px; top:${y}px"`;
  return `<div class="rfx-shock ${cls}" ${at} aria-hidden="true"><i></i><i></i><i></i></div>`;
}

// Naprslo staklo od mesta dodira („prerano“ / pao na lažnjak): pukotine se razlete, par krhotina otpadne.
export function shatterArt(xy) {
  const [x, y] = xy ?? [];
  const at = x == null ? '' : `style="left:${x}px; top:${y}px"`;
  const lines = Array.from({ length: 9 }, (_, i) => {
    const a = (Math.PI * 2 * i) / 9 + ((i * 37) % 10) / 20;
    let d = 'M0 0';
    for (let k = 1; k <= 4; k++) {
      const r = k * 26 + ((i * 13 + k * 7) % 9);
      const b = a + (((i + k) % 2 ? 1 : -1) * (6 + ((i * 5 + k * 3) % 7))) / 60;
      d += ` L${(Math.cos(b) * r).toFixed(1)} ${(Math.sin(b) * r).toFixed(1)}`;
    }
    return `<path pathLength="100" d="${d}"/>`;
  }).join('');
  const ring = (r, o) => Array.from({ length: 9 }, (_, i) => { const a = (Math.PI * 2 * (i + o)) / 9; return `${(Math.cos(a) * r * (0.9 + ((i * 7) % 5) / 20)).toFixed(1)},${(Math.sin(a) * r * (0.9 + ((i * 3) % 5) / 20)).toFixed(1)}`; }).join(' ');
  return `
    <div class="rfx-shatter" ${at} aria-hidden="true">
      <svg viewBox="-110 -110 220 220">${lines}<polygon class="sh-ring" pathLength="100" points="${ring(30, 0.3)}"/><polygon class="sh-ring r2" pathLength="100" points="${ring(64, 0.1)}"/></svg>
      <span class="sh-bits">${Array.from({ length: 7 }, (_, i) => `<i style="--a:${i * 51 + 20}deg;--d:${(1.6 + (i % 3) * 0.7).toFixed(1)}em;--r:${i * 77}deg;--s:${(0.7 + (i % 4) * 0.15).toFixed(2)};--k:${i}"></i>`).join('')}</span>
    </div>`;
}
