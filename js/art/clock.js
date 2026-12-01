// ⏱️ Crteži za Unutrašnji sat (strip stil): štoperica sa licem (kazaljka, dugme koje se pritisne,
// povez preko očiju kad sat „nestane“), meta i pera strelice. Čist SVG + CSS (css/games-a.css, „ANIMACIJE“).

const TICKS = Array.from({ length: 12 }, (_, i) => {
  const a = (Math.PI * 2 * i) / 12;
  const r1 = i % 3 ? 58 : 52;
  return `M${(100 + Math.sin(a) * r1).toFixed(1)} ${(140 - Math.cos(a) * r1).toFixed(1)} L${(100 + Math.sin(a) * 64).toFixed(1)} ${(140 - Math.cos(a) * 64).toFixed(1)}`;
}).join(' ');

// Štoperica. Klase (cls): 'pressed' (dugme pritisnuto, iznenađeno lice), 'blind' (povez — vreme se ne vidi).
// Kazaljku vrti CSS (.stw-hand), povez se pojavljuje preko .stw-blind — vidi CSS za svaki ekran.
export function stopwatchArt({ cls = '' } = {}) {
  return `
    <svg class="stw-art ${cls}" viewBox="0 0 200 240" aria-hidden="true">
      <g transform="rotate(42 100 140)"><rect class="stw-knob" x="88" y="34" width="24" height="26" rx="6"/></g>
      <rect class="stw-stem" x="86" y="34" width="28" height="26" rx="4"/>
      <g class="stw-btn"><rect class="stw-cap" x="72" y="10" width="56" height="30" rx="10"/><rect class="stw-capshine" x="80" y="16" width="22" height="7" rx="3.5"/></g>
      <circle class="stw-body" cx="100" cy="140" r="90"/>
      <path class="stw-shade" d="M163.6 76.4 A90 90 0 0 1 36.4 203.6 Q150 200 163.6 76.4 Z"/>
      <circle class="stw-dial" cx="100" cy="140" r="70"/>
      <path class="stw-ticks" d="${TICKS}"/>
      <ellipse class="stw-shine" cx="42" cy="92" rx="8" ry="20" transform="rotate(36 42 92)"/>
      <g class="stw-face">
        <ellipse class="stw-eye" cx="78" cy="150" rx="7" ry="9"/><ellipse class="stw-eye" cx="122" cy="150" rx="7" ry="9"/>
        <path class="stw-smile" d="M84 172 Q100 184 116 172"/>
        <ellipse class="stw-oh" cx="100" cy="176" rx="8" ry="10"/>
      </g>
      <g class="stw-hand"><path class="stw-needle" d="M100 152 L94 140 L100 80 L106 140 Z"/></g>
      <circle class="stw-pin" cx="100" cy="140" r="8"/>
      <g class="stw-blind">
        <path class="stw-band" d="M32 126 Q100 112 168 126 L166 160 Q100 146 34 160 Z"/>
        <path class="stw-tie" d="M166 132 l22 -12 l-4 18 l8 14 l-26 -8 Z"/>
        <text class="stw-q" x="100" y="204" text-anchor="middle">? ?</text>
      </g>
    </svg>`;
}

// 🎯 Meta na sredini vremenske linije.
export function bullseyeArt() {
  return `
    <svg class="bull-art" viewBox="0 0 100 100" aria-hidden="true">
      <circle class="bu-r1" cx="50" cy="50" r="45"/><circle class="bu-r2" cx="50" cy="50" r="32"/><circle class="bu-r1" cx="50" cy="50" r="19"/><circle class="bu-r3" cx="50" cy="50" r="7"/>
    </svg>`;
}

// Pera strelice (iza avatara na vremenskoj liniji).
export function dartArt() {
  return `
    <svg class="clkd-art" viewBox="0 0 80 60" aria-hidden="true">
      <path class="clkd-fin" d="M40 56 L8 30 L14 6 L40 30 Z"/><path class="clkd-fin f2" d="M40 56 L72 30 L66 6 L40 30 Z"/><path class="clkd-fin f3" d="M34 4 H46 L44 56 H36 Z"/>
    </svg>`;
}
