// 🔤 Najduža reč — sitni crteži: zvezdica-sjaj (zlatno slovo, najduža reč) i pehar za pobednika runde.
// Pločice su čist CSS (css/games-b1.css, „ANIMACIJE“).

// ✨ Četvorokraka zvezdica koja zatreperi.
export const glint = (cls = '') => `<svg class="glint-art ${cls}" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 2 Q22 16 38 20 Q22 24 20 38 Q18 24 2 20 Q18 16 20 2 Z"/></svg>`;

// 🏆 Pehar (telefon pobednika runde).
export function cupArt(cls = '') {
  return `
    <svg class="cup-art ${cls}" viewBox="0 0 200 200" aria-hidden="true">
      <path class="cu-ear" d="M52 48 C16 44 16 96 60 102 M148 48 C184 44 184 96 140 102"/>
      <path class="cu-body" d="M48 26 H152 C152 84 138 124 100 126 C62 124 48 84 48 26 Z"/>
      <path class="cu-shade" d="M126 30 H150 C150 80 138 118 106 124 C128 108 128 60 126 30 Z"/>
      <rect class="cu-shine" x="62" y="38" width="12" height="46" rx="6"/>
      <path class="cu-stem" d="M88 124 H112 V150 H88 Z"/>
      <rect class="cu-base" x="62" y="148" width="76" height="26" rx="8"/>
      <path class="cu-star" d="M100 50 L107 68 L126 69 L111 81 L116 100 L100 89 L84 100 L89 81 L74 69 L93 68 Z"/>
    </svg>`;
}
