// 🔥 Crteži za Šibice (strip stil): plamen koji treperi i džoker-karta.
// Sama šibica (drvo + glava) je CSS (css/games-c.css, deo „C2“), jer joj se dužina menja.
const INK = '#111118';

// Plamen: tri sloja (narandžast, žut, beo), svaki treperi svojim taktom.
export function flameArt() {
  return `<svg class="flame-art" viewBox="0 0 100 140" aria-hidden="true">
    <path class="fl-out" d="M50 6C58 34 90 52 86 92C84 122 66 136 50 136C34 136 16 122 14 92C12 66 30 58 34 36C42 44 44 52 44 60C52 46 52 26 50 6Z" fill="#ff8a00" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
    <path class="fl-mid" d="M52 52C56 70 72 80 70 102C69 120 60 130 50 130C40 130 31 120 30 102C29 88 38 82 40 70C44 76 46 80 46 86C50 76 52 64 52 52Z" fill="#ffe600"/>
    <path class="fl-in" d="M50 92C54 100 60 106 59 114C58 124 54 128 50 128C46 128 42 124 41 114C40 108 46 100 50 92Z" fill="#fff"/>
  </svg>`;
}

// 🃏 Džoker-karta (okreće se oko svoje ose).
export function jokerArt() {
  return `<svg class="joker-art" viewBox="0 0 120 160" aria-hidden="true">
    <rect x="8" y="8" width="104" height="144" rx="14" fill="#fff" stroke="${INK}" stroke-width="7"/>
    <path d="M30 78L24 44L46 60L60 34L74 60L96 44L90 78Z" fill="#ff2d2d" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
    <circle cx="24" cy="42" r="6" fill="#ffe600" stroke="${INK}" stroke-width="4"/><circle cx="60" cy="32" r="6" fill="#ffe600" stroke="${INK}" stroke-width="4"/><circle cx="96" cy="42" r="6" fill="#ffe600" stroke="${INK}" stroke-width="4"/>
    <path d="M30 78H90Q92 122 60 126Q28 122 30 78Z" fill="#ffd23f" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
    <circle cx="48" cy="94" r="5" fill="${INK}"/><circle cx="72" cy="94" r="5" fill="${INK}"/><path d="M44 106Q60 120 76 106" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
    <text x="22" y="34" font-size="20" font-weight="900" text-anchor="middle" fill="${INK}" font-family="system-ui,sans-serif">J</text><text x="98" y="146" font-size="20" font-weight="900" text-anchor="middle" fill="${INK}" font-family="system-ui,sans-serif">J</text>
  </svg>`;
}
