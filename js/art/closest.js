// 🎯 Najbliži — crteži: meta sa licem (u nju se zabadaju strelice dok stižu procene), strelica i zastavica za tačan odgovor.
// Stilovi: css/games-b2.css („ANIMACIJE“).

// 🎯 Meta: prstenovi + lice (centar je nos). mood: '' | 'ouch' (žmuri — pogođena u centar).
export function targetArt(cls = '') {
  return `
    <svg class="target-art ${cls}" viewBox="0 0 200 236" aria-hidden="true">
      <path class="ta-leg" d="M62 176 L40 230 M138 176 L160 230 M100 190 V232"/>
      <circle class="ta-r1" cx="100" cy="100" r="92"/>
      <circle class="ta-r2" cx="100" cy="100" r="68"/>
      <circle class="ta-r3" cx="100" cy="100" r="44"/>
      <path class="ta-shade" d="M150 24 C186 52 202 110 172 156 C150 188 110 198 78 188 C140 184 186 110 150 24 Z"/>
      <path class="ta-shine" d="M34 70 Q46 40 72 26"/>
      <g class="ta-eyes"><ellipse class="ta-white" cx="76" cy="84" rx="12" ry="14"/><ellipse class="ta-white" cx="124" cy="84" rx="12" ry="14"/><circle class="ta-pupil" cx="78" cy="88" r="5"/><circle class="ta-pupil" cx="126" cy="88" r="5"/></g>
      <path class="ta-shut" d="M64 86 l12 -8 l12 8 M112 86 l12 -8 l12 8"/>
      <circle class="ta-bull" cx="100" cy="106" r="15"/>
      <path class="ta-mouth" d="M82 136 q9 -8 18 0 t18 0"/>
    </svg>`;
}

// Strelica (pikado): vrh je dole levo (tačka 0,100), pera gore desno.
export function dartArt(cls = '') {
  return `
    <svg class="dart-art ${cls}" viewBox="0 0 100 100" aria-hidden="true">
      <path class="da-tip" d="M2 98 L30 70"/>
      <path class="da-body" d="M24 66 L34 76 L62 48 L52 38 Z"/>
      <path class="da-wing" d="M56 44 L60 14 L74 26 L86 40 Z"/>
      <path class="da-wing w2" d="M56 44 L86 40 L74 26 Z"/>
    </svg>`;
}

// 🚩 Zastavica sa tačnim odgovorom (koplje je sama linija na brojevnoj pravoj).
export const flagArt = (text, cls = '') => `
  <span class="flag-art ${cls}"><svg viewBox="0 0 200 90" preserveAspectRatio="none" aria-hidden="true"><path d="M4 6 C50 -6 90 20 136 8 C160 2 180 4 196 10 L176 44 L196 80 C170 70 150 74 128 80 C86 92 50 66 4 78 Z"/></svg><b>${text}</b></span>`;
