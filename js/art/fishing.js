// 🎣 Pecanje — crteži: jezerce sa talasima, plovak, senka ribe, pljusak, udica.
// Jezerce je HTML sa slojevima (talasi klize CSS-om), a sitni crteži su SVG. Isto crta TV i telefon.
import { esc } from '../ui.js';
import { bits } from './c1fx.js';

// Talasasta ivica vode (traka šira od jezerceta — klizi ulevo za tačno jednu talasnu dužinu).
function crest() {
  const top = `M0 16 q30 -18 60 0${' t60 0'.repeat(19)}`;
  return `<svg viewBox="0 0 1200 32" preserveAspectRatio="none" aria-hidden="true"><path class="fp-fill" d="${top} V34 H0 Z"/><path class="fp-line" d="${top}"/></svg>`;
}

export const floatArt = () => `
  <svg class="c1-art fp-bobber" viewBox="-30 -70 60 140" aria-hidden="true">
    <path class="kl fp-string" d="M0 -60 L330 -390"/>
    <path class="kl" d="M0 -58 L0 -28 M0 44 L0 60" stroke-width="5"/>
    <circle class="k" cx="0" cy="-60" r="6" fill="#ffe600" stroke-width="4"/>
    <path class="k" fill="#fff" d="M0 -30 C20 -30 26 -6 26 6 C26 30 12 44 0 44 C-12 44 -26 30 -26 6 C-26 -6 -20 -30 0 -30 Z"/>
    <path fill="#ff2d2d" d="M-25.600 4 C-25 -8 -20 -30 0 -30 C20 -30 25 -8 25.600 4 Z"/>
    <path class="sh" d="M10 -27 C22 -14 24 20 6 43 C16 40 26 26 26 6 C26 -8 20 -22 10 -27 Z"/>
    <path class="kl" d="M-25.600 4 L25.600 4" stroke-width="4"/>
    <path class="k" fill="none" d="M0 -30 C20 -30 26 -6 26 6 C26 30 12 44 0 44 C-12 44 -26 30 -26 6 C-26 -6 -20 -30 0 -30 Z"/>
    <ellipse class="hi" cx="-11" cy="-14" rx="4" ry="8" transform="rotate(20 -11 -14)"/>
  </svg>`;

const fishShadow = () => '<svg class="c1-art" viewBox="0 0 150 60" aria-hidden="true"><path d="M4 30 Q40 -6 96 22 L140 4 Q128 30 142 56 L96 38 Q40 66 4 30 Z"/></svg>';

const splashArt = () => '<svg class="c1-art" viewBox="0 0 120 70" aria-hidden="true"><path class="k" fill="#fff" d="M10 70 Q0 40 14 22 Q22 44 34 50 Q32 20 50 4 Q54 30 62 46 Q72 22 92 14 Q88 40 96 52 Q108 40 114 30 Q118 54 110 70 Z"/></svg>';

export const hookArt = () => `
  <svg class="c1-art fp-hook" viewBox="0 0 60 120" aria-hidden="true">
    <path class="kl thin" d="M30 0 L30 54"/>
    <circle class="k" cx="30" cy="58" r="6" fill="#fff" stroke-width="4"/>
    <path d="M30 64 L30 92 Q30 110 16 110 Q4 110 4 94 L12 100" fill="none" stroke="#111118" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M30 64 L30 92 Q30 110 16 110 Q4 110 4 94 L12 100" fill="none" stroke="#cfd6e0" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;

const sky = () => `
  <svg class="c1-art fp-sun" viewBox="0 0 80 80" aria-hidden="true"><g class="fp-rays"><path class="kl" stroke="#ffe600" d="M40 2 V14 M40 66 V78 M2 40 H14 M66 40 H78 M13 13 L22 22 M58 58 L67 67 M13 67 L22 58 M58 22 L67 13"/></g><circle class="k" cx="40" cy="40" r="19" fill="#ffe600"/></svg>
  <svg class="c1-art fp-cloud" viewBox="0 0 140 60" aria-hidden="true"><path class="k" fill="#fff" d="M24 52 Q4 52 6 36 Q8 22 26 24 Q30 6 54 8 Q72 8 78 22 Q98 12 110 28 Q134 26 134 42 Q134 52 116 52 Z"/></svg>`;

const reeds = () => `
  <svg class="c1-art fp-reeds" viewBox="0 0 90 150" aria-hidden="true">
    <path class="kl" d="M30 150 Q26 90 34 40 M56 150 Q62 100 54 64"/>
    <path class="k" fill="#19d38a" d="M40 150 Q52 110 80 96 Q64 124 52 150 Z M22 150 Q14 120 0 108 Q18 114 30 150 Z"/>
    <rect class="k" x="27" y="14" width="14" height="38" rx="7" fill="#8a4b1e"/><rect class="k" x="47" y="42" width="13" height="32" rx="6.500" fill="#8a4b1e"/>
  </svg>`;

// Jezerce.
//   state: 'wait' (plovak se ljulja) · 'bite' (plovak potone, pljusak) · 'reel' (izvlačenje) · 'catch' (riba iskače) · 'gone' (pobegla)
//   nib: { seq, kind, ago } — lažni trzaj (ago = pre koliko ms je bio; za telefon koji crta iznova)
//   lost: [{ key, avatar, fresh, x }] — prazne udice onih koji su trgli prerano
//   fish: emoji ribe (za 'catch')
export function pondArt({ state = 'wait', murky = false, phone = false, nib = null, lost = [], fish = '' } = {}) {
  const nibStyle = nib?.seq && state === 'wait' ? `style="animation-name:fp-nib${nib.kind};animation-delay:${nib.ago ?? 0}ms"` : '';
  const shadow = nib?.seq && state === 'wait' ? `<span class="fp-shadow ${nib.seq % 2 ? 'rev' : ''}" data-seq="s${nib.seq}" style="animation-delay:${nib.ago ?? 0}ms">${fishShadow()}</span>` : '';
  const hooks = lost.map((l) => `<span class="fp-lost ${l.fresh ? 'fresh' : ''}" data-key="lost-${esc(l.key)}" style="left:${l.x}%">${hookArt()}<b>${l.avatar}</b></span>`).join('');
  const wet = state === 'bite' || state === 'reel' || state === 'catch';
  return `
    <div class="fish-pond ${phone ? 'phone' : ''} ${murky ? 'murky' : ''} st-${state}">
      <div class="fp-sky">${sky()}</div>
      <i class="fp-w w1">${crest()}</i>
      ${reeds()}
      ${state === 'catch' || state === 'gone' ? '' : `<span class="fp-float"><span class="fp-bob"><span class="fp-nib" data-seq="n${nib?.seq ?? 0}" ${nibStyle}>${floatArt()}</span></span></span>`}
      <i class="fp-w w2">${crest()}</i>
      <span class="fp-rings"><i></i><i></i></span>
      ${shadow}${state === 'gone' ? `<span class="fp-shadow flee">${fishShadow()}</span>` : ''}
      <i class="fp-w w3">${crest()}</i>
      ${wet ? `<span class="fp-splash">${splashArt()}${bits(9, 'arc fp-drops', [-155, -25], [50, 120])}</span>` : ''}
      ${state === 'catch' ? `<span class="fp-catch"><span class="fp-fish">${fish}</span></span>` : ''}
      ${state === 'gone' ? `<span class="fp-lost fresh sad" style="left:50%">${hookArt()}</span>` : ''}
      ${hooks}
    </div>`;
}
