// 🕵️‍♂️ Uljez — crteži: lupa (prelazi preko igrača pa stane na uljezu), mikrofon (tvoj red) i oblačić govora.
// Stilovi: css/games-b1.css („ANIMACIJE“). Špijun i glasačka kutija su u js/art/bfx.js.

// 🔍 Lupa: staklo je krug oko (70,70), drška ide dole desno.
export function magnifierArt(cls = '') {
  return `
    <svg class="glass-art ${cls}" viewBox="0 0 200 200" aria-hidden="true">
      <path class="gl-handle" d="M112 118 L176 182 C184 190 196 178 188 170 L124 106 Z"/>
      <circle class="gl-lens" cx="70" cy="70" r="52"/>
      <circle class="gl-rim" cx="70" cy="70" r="55"/>
      <circle class="gl-ring" cx="70" cy="70" r="55"/>
      <path class="gl-shine" d="M40 62 C42 44 56 36 68 36"/>
      <circle class="gl-shine dot" cx="38" cy="78" r="4"/>
    </svg>`;
}

// 🎤 Mikrofon sa licem (telefon: „ti si na redu“).
export function micArt(cls = '') {
  return `
    <svg class="mic-art ${cls}" viewBox="0 0 160 220" aria-hidden="true">
      <g class="mi-waves"><path d="M22 60 Q8 86 22 112"/><path d="M138 60 Q152 86 138 112"/></g>
      <path class="mi-arm" d="M36 96 C36 142 124 142 124 96"/>
      <path class="mi-stand" d="M80 132 V180 M50 190 H110"/>
      <rect class="mi-head" x="50" y="14" width="60" height="104" rx="30"/>
      <path class="mi-shade" d="M92 20 C106 28 110 40 110 52 V88 C110 100 104 112 92 116 C100 104 100 34 92 20 Z"/>
      <path class="mi-grill" d="M52 44 H108 M52 60 H108"/>
      <rect class="mi-shine" x="60" y="24" width="8" height="14" rx="4"/>
      <g class="mi-face"><circle cx="68" cy="80" r="5"/><circle cx="92" cy="80" r="5"/><ellipse class="mi-mouth" cx="80" cy="98" rx="9" ry="7"/></g>
    </svg>`;
}

// 💬 Oblačić govora sa tri tačke (ili znakom, npr. 🤐).
export const bubble = (inner = '<i></i><i></i><i></i>', cls = '') => `<span class="imp-bubble ${cls}" aria-hidden="true">${inner}</span>`;
