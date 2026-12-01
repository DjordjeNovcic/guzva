// 🎯 Crteži za „Zaustavi u okviru“: Kvadratić — žuti lik koji juri po stazi (strip stil).
// Animacije i izgled staze su u css/games-c.css (deo „C2“).
import { starPath } from './c2-fx.js';

const INK = '#111118';

const FACES = {
  // juri: odlučan pogled napred, stisnuti zubi
  run: `<ellipse cx="102" cy="88" rx="17" ry="21" fill="#fff" stroke="${INK}" stroke-width="6"/><ellipse cx="150" cy="88" rx="17" ry="21" fill="#fff" stroke="${INK}" stroke-width="6"/>
    <circle cx="109" cy="90" r="8" fill="${INK}"/><circle cx="157" cy="90" r="8" fill="${INK}"/>
    <path d="M80 62L122 70M176 60L134 70" stroke="${INK}" stroke-width="8" stroke-linecap="round"/>
    <rect x="98" y="126" width="62" height="24" rx="8" fill="#fff" stroke="${INK}" stroke-width="6"/><path d="M114 126V150M129 126V150M144 126V150" stroke="${INK}" stroke-width="4"/>`,
  // u okviru: zadovoljan
  happy: `<path d="M84 94Q102 70 120 94M132 94Q150 70 168 94" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"/>
    <path d="M92 122H160Q156 162 126 162Q96 162 92 122Z" fill="#5a0c0c" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M106 150Q126 138 146 150Q138 160 126 160Q114 160 106 150Z" fill="#ff6b5e"/>`,
  // u sredinu: zvezdice u očima
  star: `<path d="${starPath(102, 88, 24, 10)}" fill="#fff" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="${starPath(152, 88, 24, 10)}" fill="#fff" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
    <circle cx="102" cy="88" r="5" fill="${INK}"/><circle cx="152" cy="88" r="5" fill="${INK}"/>
    <path d="M90 124H164Q160 168 127 168Q94 168 90 124Z" fill="#5a0c0c" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M106 154Q127 140 148 154Q140 166 127 166Q114 166 106 154Z" fill="#ff6b5e"/>`,
  // promašaj: zavrtelo mu se
  dizzy: `<path d="M86 72L116 102M116 72L86 102M136 72L166 102M166 72L136 102" stroke="${INK}" stroke-width="9" stroke-linecap="round"/>
    <path d="M92 142q9 -12 18 0t18 0t18 0t18 0" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M132 146q2 22 14 22q12 0 10 -22Z" fill="#ff6b5e" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`,
};

// Kvadratić (gleda udesno; okretanje ulevo radi CSS). mood: 'run' | 'happy' | 'star' | 'dizzy'.
export function puckArt({ mood = 'run' } = {}) {
  return `<svg class="puck-art ${mood}" viewBox="0 0 200 200" aria-hidden="true">
    <ellipse cx="100" cy="190" rx="70" ry="8" fill="${INK}" opacity=".3"/>
    <rect x="20" y="20" width="160" height="160" rx="36" fill="#ffe600" stroke="${INK}" stroke-width="8"/>
    <path d="M150 24Q176 30 176 56V144Q176 170 150 176Q162 160 162 100Q162 40 150 24Z" fill="${INK}" opacity=".16"/>
    <ellipse cx="50" cy="52" rx="10" ry="20" fill="#fff" opacity=".7" transform="rotate(40 50 52)"/>
    ${FACES[mood] ?? FACES.run}
  </svg>`;
}
