// ⚽ Penali — crteži: lopta, golman (sa rukavicama i licem), velika rukavica, publika, zastavica za vetar.
import { bits, burstWord } from './c1fx.js';

export const ballArt = () => `
  <svg class="c1-art pk-ball" viewBox="0 0 100 100" aria-hidden="true">
    <circle class="k" cx="50" cy="50" r="45" fill="#fff"/>
    <path fill="#111118" d="M50 30 L69 44 L62 66 L38 66 L31 44 Z"/>
    <path class="kl thin" d="M50 30 L50 6 M69 44 L92 36 M62 66 L76 86 M38 66 L24 86 M31 44 L8 36"/>
    <path fill="#111118" d="M34 8 Q50 2 66 8 L50 16 Z M93 40 Q96 56 88 70 L80 54 Z M70 90 Q54 97 40 93 L50 80 Z M12 70 Q4 56 7 40 L20 54 Z"/>
    <path class="sh" d="M72 12 C92 30 94 66 70 88 C86 80 95 66 95 50 C95 34 86 20 72 12 Z"/>
    <circle class="k" cx="50" cy="50" r="45" fill="none"/>
  </svg>`;

// Golman. mood: '' (spreman) · 'happy' (odbranio) · 'sad' (primio gol)
export const keeperArt = (mood = '') => `
  <svg class="c1-art pk-keeper ${mood}" viewBox="0 0 200 196" aria-hidden="true">
    <path class="k" fill="#111118" d="M70 142 L98 146 L94 180 L70 180 Z M102 146 L130 142 L130 180 L106 180 Z"/>
    <path class="k" fill="#fff" d="M62 176 h34 v14 h-40 Z M104 176 h34 l6 14 h-40 Z"/>
    <g class="pk-arm l"><path class="k" fill="#ffe600" d="M70 96 L36 60 L52 46 L84 86 Z"/><path class="k" fill="#ff2d2d" d="M22 62 Q8 44 20 28 Q28 18 38 26 Q46 14 56 24 Q66 34 56 48 L42 64 Q32 72 22 62 Z"/><path class="kl thin" d="M30 30 L36 42 M42 26 L46 38"/></g>
    <g class="pk-arm r"><path class="k" fill="#ffe600" d="M130 96 L164 60 L148 46 L116 86 Z"/><path class="k" fill="#ff2d2d" d="M178 62 Q192 44 180 28 Q172 18 162 26 Q154 14 144 24 Q134 34 144 48 L158 64 Q168 72 178 62 Z"/><path class="kl thin" d="M170 30 L164 42 M158 26 L154 38"/></g>
    <path class="k" fill="#ffe600" d="M66 94 Q100 80 134 94 L138 146 Q100 158 62 146 Z"/>
    <path class="sh" d="M112 86 Q128 88 134 94 L138 146 Q124 152 108 153 Q122 124 112 86 Z"/>
    <text x="100" y="138" text-anchor="middle" font-size="40" font-weight="900" fill="#111118">1</text>
    <circle class="k" cx="100" cy="58" r="30" fill="#ffcf9e"/>
    <path class="k" fill="#111118" d="M70 54 Q70 24 100 24 Q130 24 130 54 Q118 38 100 40 Q82 38 70 54 Z"/>
    <g class="pk-face f-ready"><circle cx="89" cy="62" r="4.500"/><circle cx="111" cy="62" r="4.500"/><path class="kl thin" d="M80 52 L94 56 M120 52 L106 56"/><path class="kl thin" d="M92 76 Q100 72 108 76"/></g>
    <g class="pk-face f-happy"><path class="kl thin" d="M83 62 q6 -8 12 0 M105 62 q6 -8 12 0"/><path class="k" stroke-width="4" fill="#7a1010" d="M88 72 Q100 88 112 72 Z"/></g>
    <g class="pk-face f-sad"><circle cx="89" cy="64" r="4"/><circle cx="111" cy="64" r="4"/><path class="kl thin" d="M80 58 L94 53 M120 58 L106 53 M92 80 Q100 72 108 80"/><path fill="#7fd4ff" stroke="#111118" stroke-width="3" d="M122 62 q6 10 0 14 q-6 -4 0 -14 Z"/></g>
  </svg>`;

export const gloveArt = () => `
  <svg class="c1-art pk-glove" viewBox="0 0 130 150" aria-hidden="true">
    <path class="k" fill="#fff" d="M36 112 h62 v28 q0 6 -6 6 h-50 q-6 0 -6 -6 Z"/>
    <path class="k" fill="#ff2d2d" d="M30 112 L26 52 Q26 40 36 40 Q44 40 44 50 L46 24 Q46 12 56 12 Q66 12 66 24 L66 20 Q68 8 78 10 Q86 12 86 24 L86 34 Q90 24 98 28 Q106 32 104 44 L100 84 Q118 64 124 74 Q128 84 118 96 L100 114 Z"/>
    <path class="kl thin" d="M46 50 L46 78 M66 24 L66 76 M86 34 L84 78"/>
    <path class="sh" d="M92 110 L100 84 Q118 64 124 74 Q128 84 118 96 L100 114 Z"/>
    <path class="hi" d="M34 56 q2 -8 6 -6 l0 40 l-5 0 Z"/>
  </svg>`;

// Publika iza gola: talas (svaka glava skoči u svoje vreme).
export const crowdArt = (n = 16) => `<div class="pk-crowd" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i style="--k:${i}" class="c${i % 4}"></i>`).join('')}</div>`;

// Zastavica na uglu gola: vijori se niz vetar (dir: 1 = udesno, −1 = ulevo).
export const flagArt = (dir = 1) => `
  <svg class="c1-art pk-flag ${dir < 0 ? 'left' : ''}" viewBox="0 0 80 90" aria-hidden="true">
    <path class="kl" d="M10 88 L10 8"/>
    <g class="pk-cloth"><path class="k" fill="#ffe600" d="M10 10 Q30 2 44 12 Q58 22 74 14 L70 40 Q56 48 42 38 Q28 28 10 38 Z"/></g>
  </svg>`;

// Efekat kad lopta stigne: gol = iskre iz mreže, odbrana = zvezda „PAF!“.
export const hitFx = (goal, word = 'PAF!') => (goal ? bits(10, 'pk-sparks', [0, 360], [40, 110]) : `${bits(7, 'pk-sparks save', [0, 360], [30, 80])}${burstWord(word, 'pk-word')}`);
