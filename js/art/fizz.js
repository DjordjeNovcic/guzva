// 🍾 Šampanjac — crteži: boca sa licem (pritisak joj se vidi na faci), pena, čep, manometar.
// Nivo pene ide preko CSS promenljive --p (0–1) na roditelju; raspoloženje je klasa na <svg>.
import { bits } from './c1fx.js';

const BODY = 'M56 52 L84 52 L84 112 C84 138 118 146 118 182 L118 300 Q118 316 102 316 L38 316 Q22 316 22 300 L22 182 C22 146 56 138 56 112 Z';

// mood: '' (mirna) → 'nervous' → 'panic' · 'happy' (čep izleteo) · 'sad' (izduvala se). blind: boca u kesi.
export function bottleArt({ avatar = '', mood = '', blind = false } = {}) {
  return `
    <svg class="c1-art fz-bottle ${mood} ${blind ? 'blind' : ''}" viewBox="0 0 140 330" aria-hidden="true">
      <defs><clipPath id="fz-clip"><path d="${BODY}"/></clipPath></defs>
      <path class="fz-glass" d="${BODY}"/>
      <g clip-path="url(#fz-clip)">
        <g class="fz-level">
          <rect x="18" y="62" width="104" height="264" fill="#ffe24a"/>
          <path d="M14 66 q9 -14 18 0 q9 -14 18 0 q9 -14 18 0 q9 -14 18 0 q9 -14 18 0 q9 -14 18 0 v10 h-108 Z" fill="#fff"/>
        </g>
        <g class="fz-bubs">
          <circle cx="40" cy="300" r="5"/><circle cx="66" cy="306" r="4"/><circle cx="92" cy="298" r="6"/>
          <circle cx="54" cy="304" r="3.5"/><circle cx="102" cy="308" r="4"/><circle cx="74" cy="300" r="3"/>
        </g>
        <path class="sh" d="M98 60 L130 60 L130 320 L92 320 C104 270 106 200 98 150 Z"/>
        <path class="hi" d="M34 190 q-4 50 2 96 l8 0 q-6 -48 -2 -96 Z"/>
      </g>
      <path class="k" fill="none" d="${BODY}"/>
      <g class="fz-paper">
        <path class="k" fill="#c9a36b" d="M12 150 L128 138 L132 322 L8 322 Z"/>
        <path class="kl thin" d="M30 170 L26 300 M70 160 L72 250 M108 164 L112 300"/>
        <text x="70" y="262" text-anchor="middle" font-size="80" font-weight="900" fill="#111118">?</text>
      </g>
      <g class="fz-label">
        <rect class="k" x="34" y="236" width="72" height="58" rx="8" fill="#fffbe8"/>
        <text x="70" y="279" text-anchor="middle" font-size="38">${avatar}</text>
      </g>
      <g class="fz-face f-calm">
        <circle cx="54" cy="196" r="5.5"/><circle cx="86" cy="196" r="5.5"/>
        <path class="kl" d="M58 212 Q70 222 82 212"/>
      </g>
      <g class="fz-face f-nervous">
        <circle class="w" cx="53" cy="194" r="10"/><circle class="w" cx="87" cy="194" r="10"/>
        <circle cx="55" cy="196" r="4"/><circle cx="85" cy="196" r="4"/>
        <path class="kl" d="M54 218 l6 -5 l6 5 l6 -5 l6 5 l6 -5 l4 4"/>
        <path class="fz-sweat" d="M106 166 q7 12 0 17 q-7 -5 0 -17 Z"/>
      </g>
      <g class="fz-face f-panic">
        <circle class="fz-cheek" cx="34" cy="212" r="13"/><circle class="fz-cheek" cx="106" cy="212" r="13"/>
        <circle class="w" cx="52" cy="190" r="13"/><circle class="w" cx="88" cy="190" r="13"/>
        <circle cx="52" cy="192" r="3.5"/><circle cx="88" cy="192" r="3.5"/>
        <path class="kl" d="M38 176 L60 170 M102 176 L80 170"/>
        <path class="k" fill="#111118" d="M62 216 q8 -7 16 0 q-8 6 -16 0 Z"/>
        <path class="fz-sweat" d="M108 160 q8 14 0 20 q-8 -6 0 -20 Z"/><path class="fz-sweat" d="M30 172 q6 11 0 16 q-6 -5 0 -16 Z"/>
      </g>
      <g class="fz-face f-happy">
        <path class="kl" d="M44 198 q9 -12 18 0 M78 198 q9 -12 18 0"/>
        <path class="k" fill="#7a1010" d="M54 208 Q70 232 86 208 Z"/>
      </g>
      <g class="fz-face f-sad">
        <circle cx="54" cy="198" r="5"/><circle cx="86" cy="198" r="5"/>
        <path class="kl" d="M44 191 L60 184 M96 191 L80 184 M58 220 Q70 210 82 220"/>
      </g>
      <path class="k fz-foil" d="M53 50 L87 50 L87 98 L80 108 L74 98 L68 108 L62 98 L56 108 L53 98 Z"/>
      <path class="hi" d="M59 58 l5 0 l0 34 l-5 0 Z"/>
      <g class="fz-drip">
        <path class="k" fill="#fff" d="M46 40 q-10 4 -6 16 q-10 14 2 24 q-2 22 12 12 q4 -12 0 -24 q14 10 24 -2 q8 14 20 2 q10 -12 0 -22 q4 -10 -6 -14 Z"/>
      </g>
      <g class="fz-cork">
        <path class="k" fill="#e3a868" d="M57 50 L57 40 Q44 38 46 24 Q50 8 70 8 Q90 8 94 24 Q96 38 83 40 L83 50 Z"/>
        <path class="kl thin" d="M57 40 L83 40"/>
        <ellipse class="hi" cx="60" cy="22" rx="5" ry="8" transform="rotate(25 60 22)"/>
      </g>
    </svg>`;
}

// Pena koja šikne kad čep izleti (mlaz + kapljice). big = pobednik.
export function sprayFx(big = false) {
  return `<span class="fz-spray ${big ? 'big' : ''}" aria-hidden="true"><em></em>${bits(big ? 14 : 8, 'fz-drops arc', [-150, -30], big ? [90, 230] : [60, 140])}</span>`;
}

// „Pššš“ oblačić kad se boca izduva.
export const fizzleFx = () => '<span class="fz-puff" aria-hidden="true"><i></i><i></i><i></i></span>';

// Manometar za telefon: kazaljka ide sa --p (0–1).
export function gaugeArt(blind = false) {
  return `
    <svg class="c1-art fz-gauge ${blind ? 'blind' : ''}" viewBox="0 0 200 130" aria-hidden="true">
      <path d="M30 105 A70 70 0 0 1 170 105" fill="none" stroke="#111118" stroke-width="36" stroke-linecap="round"/>
      <path d="M30 105 A70 70 0 0 1 65 44.4" fill="none" stroke="#19d38a" stroke-width="24" stroke-linecap="round"/>
      <path d="M135 44.4 A70 70 0 0 1 170 105" fill="none" stroke="#ff2d2d" stroke-width="24" stroke-linecap="round"/>
      <path d="M65 44.4 A70 70 0 0 1 135 44.4" fill="none" stroke="#ffe600" stroke-width="24"/>
      <path class="kl thin" d="M100 22 L100 34 M52 57 L60 65 M148 57 L140 65"/>
      <g class="fz-needle"><path class="k" fill="#fff" d="M94 105 L100 34 L106 105 Z"/></g>
      <circle class="k" cx="100" cy="105" r="13" fill="#111118"/>
      <text class="fz-q" x="100" y="96" text-anchor="middle" font-size="64" font-weight="900" fill="#fff" stroke="#111118" stroke-width="5" paint-order="stroke">?</text>
    </svg>`;
}
