// 🕵️ Saboter — crteži: sirena (uzbuna kad nekog sabotiraju), „zli TV“ (runda bez sabotera)
// i efekti sabotaže na telefonu (led, vrtlog, oblaci magle, med koji curi). Stilovi: css/games-b1.css.

// 🚨 Rotaciono svetlo: kupola sa snopom koji se vrti.
export function sirenArt(cls = '') {
  return `
    <svg class="siren-art ${cls}" viewBox="0 0 120 120" aria-hidden="true">
      <g class="si-rays"><path d="M60 8 V26 M14 30 L30 42 M106 30 L90 42 M4 74 H22 M116 74 H98"/></g>
      <path class="si-dome" d="M26 92 V64 C26 42 42 30 60 30 C78 30 94 42 94 64 V92 Z"/>
      <path class="si-beam" d="M40 90 L50 44 L70 44 L80 90 Z"/>
      <ellipse class="si-shine" cx="42" cy="56" rx="6" ry="12" transform="rotate(18 42 56)"/>
      <rect class="si-base" x="16" y="88" width="88" height="20" rx="7"/>
    </svg>`;
}

// 📺😈 Zli TV: „nije bilo sabotera — sve je kvario TV“.
export function evilTvArt(cls = '') {
  return `
    <svg class="eviltv-art ${cls}" viewBox="0 0 240 220" aria-hidden="true">
      <path class="tv-horn" d="M62 52 C40 40 34 20 44 6 C52 26 66 34 84 40 Z"/>
      <path class="tv-horn" d="M178 52 C200 40 206 20 196 6 C188 26 174 34 156 40 Z"/>
      <rect class="tv-box" x="22" y="40" width="196" height="146" rx="22"/>
      <path class="tv-shade" d="M190 44 q26 4 26 26 v92 q0 20 -22 22 q10 -8 10 -24 v-94 q0 -14 -14 -22 Z"/>
      <rect class="tv-screen" x="40" y="58" width="160" height="110" rx="14"/>
      <path class="tv-glare" d="M52 70 h34 l-24 30 h-10 Z"/>
      <g class="tv-face">
        <path class="tv-eye" d="M70 96 L112 108 L108 122 C92 128 76 120 70 96 Z"/>
        <path class="tv-eye" d="M170 96 L128 108 L132 122 C148 128 164 120 170 96 Z"/>
        <circle class="tv-pupil" cx="97" cy="114" r="5"/><circle class="tv-pupil" cx="143" cy="114" r="5"/>
        <path class="tv-grin" d="M78 138 Q120 168 162 138 Q120 150 78 138 Z"/>
      </g>
      <path class="tv-leg" d="M70 186 L58 210 M170 186 L182 210"/>
    </svg>`;
}

// 🧊 Led: kristali koji narastu sa ivica ekrana + kocka leda sa smrznutim licem.
export function frostArt() {
  const shard = (x, y, r, s) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path class="fr-shard" d="M0 0 L-16 -70 L-4 -58 L0 -104 L6 -60 L18 -72 Z"/><path class="fr-line" d="M0 -6 V-84"/></g>`;
  const edge = (cls, list) => `<svg class="frost ${cls}" viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true">${list.map((a) => shard(...a)).join('')}</svg>`;
  const row = [[20, 124, -8, 0.9], [70, 124, 6, 1.15], [120, 124, -4, 0.7], [170, 124, 10, 1.05], [215, 124, -12, 0.8], [262, 124, 4, 1.2], [312, 124, -6, 0.85], [360, 124, 9, 1.0], [396, 124, -3, 0.7]];
  return `<div class="frost-wrap" aria-hidden="true">${edge('f-bottom', row)}${edge('f-top', row)}</div>`;
}
export function iceCubeArt(cls = '') {
  return `
    <svg class="icecube-art ${cls}" viewBox="0 0 200 200" aria-hidden="true">
      <path class="ic-body" d="M30 62 L100 28 L170 62 L170 150 L100 184 L30 150 Z"/>
      <path class="ic-top" d="M30 62 L100 28 L170 62 L100 96 Z"/>
      <path class="ic-side" d="M100 96 L170 62 L170 150 L100 184 Z"/>
      <path class="ic-edge" d="M100 96 V184"/>
      <path class="ic-shine" d="M44 84 l14 7 v34 l-14 -7 Z"/>
      <g class="ic-face"><circle cx="58" cy="120" r="6"/><circle cx="84" cy="132" r="6"/><path d="M52 144 l7 -1 l5 7 l7 -3 l5 8 l8 -2"/></g>
      <path class="ic-crack" d="M124 96 l10 16 l-8 12 l12 18"/>
    </svg>`;
}

// 🌀 Vrtlog (izmešana dugmad): spirala koja se vrti iza dugmadi.
export function swirlArt(cls = '') {
  return `
    <svg class="swirl-art ${cls}" viewBox="-110 -110 220 220" aria-hidden="true">
      <path d="M0 0 C 14 -14 34 -4 30 16 C 24 44 -16 48 -36 26 C -62 -4 -44 -52 -4 -62 C 46 -74 92 -34 90 18 C 88 68 44 100 -8 96"/>
      <path class="sw-2" d="M0 0 C -14 14 -34 4 -30 -16 C -24 -44 16 -48 36 -26 C 62 4 44 52 4 62 C -46 74 -92 34 -90 -18"/>
    </svg>`;
}

// 🌫️ Oblak magle (više komada plovi preko dugmadi).
export function cloudArt(cls = '') {
  return `
    <svg class="cloud-art ${cls}" viewBox="0 0 240 120" aria-hidden="true">
      <path class="cl-body" d="M40 104 C10 104 6 68 34 62 C30 34 66 20 84 40 C96 10 150 10 158 44 C186 30 216 50 204 76 C232 80 226 104 204 104 Z"/>
      <path class="cl-shade" d="M60 104 C100 96 170 96 204 104 Z"/>
      <path class="cl-puff" d="M70 62 q14 -12 28 0 M128 52 q16 -12 30 2"/>
    </svg>`;
}

// 🍯 Med: curi odozgo preko dugmadi.
export function honeyArt(cls = '') {
  return `
    <svg class="honey-art ${cls}" viewBox="0 0 400 130" preserveAspectRatio="none" aria-hidden="true">
      <path class="ho-body" d="M0 0 H400 V34 C388 34 386 62 374 62 C362 62 362 30 346 30 C330 30 332 96 314 96 C296 96 300 36 282 36 C266 36 268 58 254 58 C240 58 242 28 226 28 C208 28 212 118 192 118 C172 118 178 34 160 34 C146 34 148 70 134 70 C120 70 122 30 106 30 C90 30 94 88 76 88 C58 88 62 32 46 32 C32 32 34 52 22 52 C10 52 10 34 0 34 Z"/>
      <path class="ho-shine" d="M14 12 H120 M150 12 H190 M230 12 H330"/>
    </svg>`;
}
