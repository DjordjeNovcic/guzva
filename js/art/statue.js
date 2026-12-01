// 🗿 Crteži za Statuu (strip stil): čaša sa vodom koja se talasa (i licem koje se plaši kad ponestaje),
// kamena glava, pukotina, pljusak, golub i list. Čist SVG + CSS (css/games-a.css, „ANIMACIJE“).
import { bits } from './a-fx.js';

const WAVE = (y, amp) => `M-130 ${y} ${Array.from({ length: 13 }, (_, i) => `q15 ${i % 2 ? amp : -amp} 30 0`).join(' ')} V190 H-130 Z`;

// Čaša: nivo vode je CSS promenljiva --lvl (0–100) na roditelju (.cup), nagib talasa --slosh (deg).
// Voda je isečena oblikom čaše; dva talasa klize različitom brzinom, pa se „ljuljaju“.
export function glassArt() {
  return `
    <svg class="wglass-art" viewBox="0 0 120 150" aria-hidden="true">
      <defs><clipPath id="wg-clip"><path d="M14 8 L27 131 Q28 139 37 139 L83 139 Q92 139 93 131 L106 8 Z"/></clipPath></defs>
      <path class="wg-back" d="M10 8 L24 132 Q25 143 36 143 L84 143 Q95 143 96 132 L110 8 Z"/>
      <g clip-path="url(#wg-clip)">
        <g class="wg-water"><g class="wg-tilt">
          <path class="wg-w2" d="${WAVE(15, 7)}"/>
          <path class="wg-w1" d="${WAVE(19, 6)}"/>
          <path class="wg-foam" d="${WAVE(19, 6).replace(/ V190 H-130 Z/, '')}"/>
        </g></g>
      </g>
      <path class="wg-glass" d="M10 8 L24 132 Q25 143 36 143 L84 143 Q95 143 96 132 L110 8"/>
      <path class="wg-shine" d="M24 22 L33 112"/><path class="wg-shine s2" d="M36 24 L39 54"/>
      <g class="wg-face f-calm">
        <ellipse cx="46" cy="88" rx="6" ry="8"/><ellipse cx="74" cy="88" rx="6" ry="8"/>
        <path class="f-line" d="M50 106 Q60 114 70 106"/>
      </g>
      <g class="wg-face f-mid">
        <ellipse class="f-white" cx="45" cy="86" rx="9" ry="10"/><ellipse class="f-white" cx="75" cy="86" rx="9" ry="10"/>
        <circle cx="46" cy="88" r="3.8"/><circle cx="76" cy="88" r="3.8"/>
        <path class="f-line" d="M49 110 l5 -5 l6 5 l6 -5 l5 5"/>
      </g>
      <g class="wg-face f-low">
        <circle class="f-white" cx="44" cy="84" r="12"/><circle class="f-white" cx="76" cy="84" r="12"/>
        <circle cx="44" cy="85" r="3.2"/><circle cx="76" cy="85" r="3.2"/>
        <path class="f-line" d="M30 70 L52 64"/><path class="f-line" d="M90 70 L68 64"/>
        <ellipse class="f-mouth" cx="60" cy="114" rx="9" ry="11"/>
      </g>
      <g class="wg-drops"><path d="M22 -2 q7 11 0 16 q-7 -5 0 -16 Z"/><path d="M98 -4 q7 11 0 16 q-7 -5 0 -16 Z"/><path d="M60 -12 q6 10 0 14 q-6 -4 0 -14 Z"/></g>
    </svg>`;
}

// 🗿 Kamena glava. `mood`: '' (ozbiljan) | 'proud' (izdržao) | 'cracked' (pukao).
export function moaiArt({ mood = '' } = {}) {
  return `
    <svg class="moai-art ${mood}" viewBox="0 0 160 200" aria-hidden="true">
      <path class="moa-ear" d="M30 84 Q16 86 20 116 Q22 134 34 132 Z"/><path class="moa-ear" d="M130 84 Q144 86 140 116 Q138 134 126 132 Z"/>
      <path class="moa-head" d="M42 18 Q80 2 118 18 Q126 44 126 66 Q134 74 131 104 L127 152 Q124 182 98 186 L62 186 Q36 182 33 152 L29 104 Q26 74 34 66 Q34 44 42 18 Z"/>
      <path class="moa-shade" d="M118 18 Q126 44 126 66 Q134 74 131 104 L127 152 Q124 182 98 186 L84 186 Q112 170 112 120 Q114 60 104 14 Z"/>
      <path class="moa-brow" d="M33 70 Q80 54 127 70 L125 102 Q104 110 93 98 L89 84 L71 84 L67 98 Q56 110 35 102 Z"/>
      <ellipse class="moa-shine" cx="56" cy="34" rx="12" ry="6" transform="rotate(-16 56 34)"/>
      <g class="moa-eyes"><ellipse class="moa-white" cx="54" cy="90" rx="10" ry="8"/><ellipse class="moa-white" cx="106" cy="90" rx="10" ry="8"/>
        <circle class="moa-pupil" cx="54" cy="91" r="4.2"/><circle class="moa-pupil" cx="106" cy="91" r="4.2"/></g>
      <g class="moa-x"><path d="M46 83 l16 14 M62 83 l-16 14 M98 83 l16 14 M114 83 l-16 14"/></g>
      <path class="moa-nose" d="M71 80 L62 134 Q80 146 98 134 L89 80 Z"/>
      <path class="moa-lip" d="M56 156 Q80 148 104 156 Q104 168 80 168 Q56 168 56 156 Z"/><path class="moa-mouth" d="M60 160 H100"/>
      <path class="moa-smile" d="M58 156 Q80 172 102 156"/>
      <path class="moa-crack" d="M92 6 L84 34 L98 52 L80 78 L92 104 L74 134 L86 160 L78 188"/>
      <path class="moa-crack c2" d="M98 52 L120 62 M80 78 L52 70 M74 134 L46 146"/>
      <g class="moa-spark"><path d="M134 18 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 l10 -4 Z"/><path d="M16 46 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3 Z"/></g>
    </svg>`;
}

// Pukotina preko kartice igrača koji je ispao.
export function crackArt() {
  return `<svg class="stcrack-art" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <path pathLength="100" d="M58 0 L44 18 L60 34 L38 52 L56 68 L40 84 L50 100"/><path class="c2" pathLength="100" d="M60 34 L84 40 M38 52 L12 46 M56 68 L80 78"/></svg>`;
}

// 💦 Pljusak (natpis kad neko prospe) + kapljice koje lete.
export function splashArt() {
  return `
    <span class="stsplash-art" aria-hidden="true">
      ${bits(10, { cls: 'water-bits', arc: 200, from: -90, near: 2.4, far: 5 })}
      <svg viewBox="0 0 170 120">
        <path class="sp-water" d="M18 104 Q2 64 30 72 Q22 26 54 58 Q60 6 84 50 Q104 8 112 58 Q142 28 138 74 Q166 62 152 104 Q86 122 18 104 Z"/>
        <path class="sp-shade" d="M18 104 Q86 122 152 104 Q150 92 142 88 Q86 104 28 88 Q20 94 18 104 Z"/>
        <ellipse class="sp-shine" cx="50" cy="76" rx="6" ry="11" transform="rotate(-14 50 76)"/><ellipse class="sp-shine" cx="88" cy="62" rx="5" ry="10"/>
      </svg>
    </span>`;
}

// Prosuta čaša (telefon onoga ko je ispao): čaša leži, bara, kapljice.
export function spilledArt() {
  return `
    <span class="spilled-art" aria-hidden="true">
      <i class="sp-puddle"></i>
      ${bits(9, { cls: 'water-bits', arc: 150, from: -40, near: 2, far: 4.5 })}
      <span class="cup glass low" style="--lvl:6">${glassArt()}</span>
    </span>`;
}

// 🐦 Golub koji sleti na natpis i kljuca (da scena ne bude mrtva dok svi stoje).
export function pigeonArt() {
  return `
    <svg class="pigeon-art" viewBox="0 0 90 80" aria-hidden="true">
      <path class="pg-leg" d="M40 60 V74 M34 74 H46 M52 60 V74 M46 74 H58"/>
      <path class="pg-tail" d="M16 44 L2 34 L4 50 L18 54 Z"/>
      <ellipse class="pg-body" cx="42" cy="46" rx="27" ry="18"/>
      <path class="pg-wing" d="M26 42 Q44 30 60 46 Q44 58 26 52 Z"/>
      <g class="pg-head"><circle class="pg-body" cx="66" cy="26" r="13"/><path class="pg-beak" d="M77 24 L90 29 L77 33 Z"/><circle class="pg-eye" cx="69" cy="23" r="3.2"/><path class="pg-neck" d="M56 34 Q62 40 70 38"/></g>
    </svg>`;
}

// 🍃 Listovi koje nosi vetar preko ekrana.
export function leavesArt() {
  return `<span class="st-leaves" aria-hidden="true">${[0, 1, 2].map((k) => `<i style="--k:${k}"><svg viewBox="0 0 40 24"><path d="M2 12 Q14 -4 38 12 Q14 28 2 12 Z"/><path class="lf-vein" d="M4 12 H34"/></svg></i>`).join('')}</span>`;
}
