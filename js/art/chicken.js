// 🐔 Crteži za Kukavicu (strip stil) — uz balon iz js/art.js: lav i kukavica (oznake i ekran telefona),
// pukotine na balonu („Lažno pucketanje“). Čist SVG + CSS (css/games-a.css, „ANIMACIJE“).

const MANE = Array.from({ length: 22 }, (_, i) => {
  const a = (Math.PI * 2 * i) / 22;
  const r = i % 2 ? 60 : 76;
  return `${(80 + Math.cos(a) * r).toFixed(1)},${(84 + Math.sin(a) * r).toFixed(1)}`;
}).join(' ');

// 🦁 Lav: ko je izašao poslednji pre pucanja.
export function lionArt() {
  return `
    <svg class="lion-art" viewBox="0 0 160 164" aria-hidden="true">
      <polygon class="li-mane" points="${MANE}"/>
      <circle class="li-ear" cx="42" cy="44" r="15"/><circle class="li-ear" cx="118" cy="44" r="15"/>
      <circle class="li-face" cx="80" cy="88" r="46"/>
      <path class="li-shade" d="M112 55 A46 46 0 0 1 60 130 Q108 122 112 55 Z"/>
      <ellipse class="li-eye" cx="64" cy="80" rx="6" ry="8"/><ellipse class="li-eye" cx="96" cy="80" rx="6" ry="8"/>
      <path class="li-brow" d="M52 64 L72 70 M108 64 L88 70"/>
      <ellipse class="li-muzzle" cx="80" cy="108" rx="23" ry="16"/>
      <path class="li-nose" d="M71 97 H89 L80 107 Z"/>
      <path class="li-mouth" d="M80 107 V113 M80 113 Q73 121 66 114 M80 113 Q87 121 94 114"/>
      <ellipse class="li-shine" cx="56" cy="60" rx="5" ry="9" transform="rotate(30 56 60)"/>
    </svg>`;
}

// 🐔 Kukavica: ko je prvi pobegao.
export function chickArt() {
  return `
    <svg class="chick-art" viewBox="0 0 160 164" aria-hidden="true">
      <path class="ch-comb" d="M56 50 Q50 22 68 32 Q72 8 86 28 Q100 12 102 36 Q116 34 106 54 Z"/>
      <circle class="ch-head" cx="80" cy="94" r="50"/>
      <path class="ch-shade" d="M115 58 A50 50 0 0 1 58 139 Q110 130 115 58 Z"/>
      <circle class="ch-white" cx="61" cy="86" r="14"/><circle class="ch-white" cx="99" cy="86" r="14"/>
      <g class="ch-pupils"><circle cx="63" cy="88" r="4"/><circle cx="97" cy="88" r="4"/></g>
      <path class="ch-brow" d="M44 70 L68 62 M116 70 L92 62"/>
      <path class="ch-wattle" d="M72 120 Q68 140 80 140 Q92 140 88 120 Z"/>
      <path class="ch-beak" d="M64 106 L80 98 L96 106 L80 114 Z"/><path class="ch-beak lo" d="M68 112 L80 126 L92 112 L80 116 Z"/>
      <path class="ch-sweat" d="M132 56 q8 13 0 19 q-8 -6 0 -19 Z"/><path class="ch-sweat" d="M24 96 q7 12 0 17 q-7 -5 0 -17 Z"/>
    </svg>`;
}

// Pukotine na balonu (isti okvir kao balon iz js/art.js): svako krckanje doda jednu.
const CRACKS = [
  'M150 62 L132 78 L146 92 L126 108', 'M40 150 L60 138 L52 122 L74 112', 'M96 30 L104 50 L90 62 L102 80', 'M158 150 L138 142 L144 124 L124 120',
];
export function cracksArt(n = 1) {
  return `<svg class="cracks-art" viewBox="0 0 200 312" aria-hidden="true">${CRACKS.slice(0, n).map((d, i) => `<path class="${i === n - 1 ? 'new' : ''}" pathLength="100" d="${d}"/>`).join('')}</svg>`;
}
