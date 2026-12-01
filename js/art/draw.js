// 🎨 Nacrtaj! — crteži: olovka (prati poslednji potez na TV-u), selotejp za papir i paleta sa četkicom.
// Stilovi: css/games-b1.css („ANIMACIJE“).

// ✏️ Olovka: vrh je dole u sredini (tačka 30,200), pa se element okreće oko vrha.
export function pencilArt(cls = '') {
  return `
    <svg class="pencil-art ${cls}" viewBox="0 0 60 204" aria-hidden="true">
      <path class="pe-wood" d="M12 150 L30 198 L48 150 Z"/>
      <path class="pe-lead" d="M24 182 L30 198 L36 182 Z"/>
      <rect class="pe-body" x="12" y="40" width="36" height="112"/>
      <path class="pe-stripe" d="M24 40 V150 M36 40 V150"/>
      <rect class="pe-shade" x="38" y="40" width="10" height="112"/>
      <rect class="pe-ring" x="10" y="26" width="40" height="16" rx="2"/>
      <path class="pe-rubber" d="M12 26 V14 C12 6 48 6 48 14 V26 Z"/>
      <rect class="pe-shine" x="16" y="48" width="5" height="60" rx="2.5"/>
    </svg>`;
}

// Parčići selotejpa u uglovima papira.
export const tapes = () => '<i class="tape t1" aria-hidden="true"></i><i class="tape t2" aria-hidden="true"></i>';

// 🎨 Paleta sa četkicom (naslov „Crta: …“).
export function paletteArt(cls = '') {
  return `
    <svg class="palette-art ${cls}" viewBox="0 0 220 180" aria-hidden="true">
      <path class="pa-board" d="M108 14 C170 14 208 48 208 92 C208 124 182 132 160 124 C140 118 126 130 134 148 C142 166 126 172 104 170 C50 166 12 132 12 88 C12 44 54 14 108 14 Z"/>
      <path class="pa-shade" d="M150 26 C186 40 206 64 206 92 C206 122 182 130 160 122 C186 110 184 62 150 26 Z"/>
      <ellipse class="pa-hole" cx="150" cy="96" rx="14" ry="12"/>
      <circle class="pa-dot d1" cx="60" cy="66" r="15"/><circle class="pa-dot d2" cx="102" cy="46" r="15"/><circle class="pa-dot d3" cx="146" cy="54" r="13"/>
      <circle class="pa-dot d4" cx="50" cy="108" r="14"/><circle class="pa-dot d5" cx="86" cy="136" r="14"/>
      <g class="pa-brush"><path class="br-stick" d="M96 104 L196 14 L206 24 L108 116 Z"/><path class="br-tip" d="M80 132 C78 112 90 100 100 100 L112 112 C112 124 100 134 80 132 Z"/></g>
    </svg>`;
}
