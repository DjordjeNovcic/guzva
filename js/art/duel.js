// 🤠 Crteži za Dvoboj (strip stil): kaubojski šešir, kaktus koji gleda levo-desno, kotrljan, revolver.
// Čist SVG + CSS (css/games-a.css, „ANIMACIJE“).

// Šešir koji stoji na avataru revolveraša (i poleti kad izgubi).
export function hatArt() {
  return `
    <svg class="hat-art" viewBox="0 0 170 96" aria-hidden="true">
      <path class="ht-brim" d="M6 66 Q30 50 50 62 Q85 80 120 62 Q140 50 164 66 Q150 92 85 92 Q20 92 6 66 Z"/>
      <path class="ht-crown" d="M46 64 Q44 20 58 10 Q72 2 85 14 Q98 2 112 10 Q126 20 124 64 Q85 80 46 64 Z"/>
      <path class="ht-shade" d="M100 8 Q112 6 118 16 Q126 30 124 64 Q112 70 100 72 Q112 44 100 8 Z"/>
      <path class="ht-band" d="M46 52 Q85 68 124 52 L124 64 Q85 80 46 64 Z"/>
      <ellipse class="ht-shine" cx="64" cy="26" rx="6" ry="12" transform="rotate(16 64 26)"/>
    </svg>`;
}

// 🌵 Kaktus u sredini: oči šetaju od jednog do drugog revolveraša, pa se oznoji.
export function cactusArt({ hat = false } = {}) {
  return `
    <svg class="cactus-art" viewBox="0 0 150 200" aria-hidden="true">
      <ellipse class="ca-ground" cx="75" cy="188" rx="58" ry="9"/>
      <path class="ca-arm" d="M52 122 H34 Q20 122 20 108 V84 Q20 74 30 74 Q40 74 40 84 V102 H52 Z"/>
      <path class="ca-arm" d="M98 104 H114 Q130 104 130 90 V62 Q130 52 120 52 Q110 52 110 62 V84 H98 Z"/>
      <path class="ca-body" d="M50 188 V52 Q50 24 75 24 Q100 24 100 52 V188 Z"/>
      <path class="ca-shade" d="M84 26 Q100 30 100 52 V188 H86 V52 Q86 36 84 26 Z"/>
      <path class="ca-rib" d="M62 44 V176 M75 34 V180"/>
      <path class="ca-spike" d="M50 70 l-8 -4 M50 150 l-8 4 M100 80 l8 -4 M100 140 l8 4 M20 92 l-7 -3 M130 70 l7 -3"/>
      <g class="ca-eyes"><ellipse class="ca-white" cx="64" cy="84" rx="9" ry="10"/><ellipse class="ca-white" cx="88" cy="84" rx="9" ry="10"/>
        <g class="ca-look"><circle cx="64" cy="85" r="4"/><circle cx="88" cy="85" r="4"/></g></g>
      <path class="ca-mouth" d="M68 106 Q76 102 84 106"/>
      <path class="ca-sweat" d="M108 30 q7 12 0 17 q-7 -5 0 -17 Z"/>
      ${hat ? `<g class="ca-hat" transform="translate(24 -12) scale(.6)">
        <path class="ht-brim" d="M6 66 Q30 50 50 62 Q85 80 120 62 Q140 50 164 66 Q150 92 85 92 Q20 92 6 66 Z"/>
        <path class="ht-crown" d="M46 64 Q44 20 58 10 Q72 2 85 14 Q98 2 112 10 Q126 20 124 64 Q85 80 46 64 Z"/>
        <path class="ht-band" d="M46 52 Q85 68 124 52 L124 64 Q85 80 46 64 Z"/></g>` : ''}
    </svg>`;
}

// Kotrljan (suvi žbun) koji se otkotrlja preko scene dok traje čekanje.
export function tumbleArt() {
  return `
    <div class="tmb-track" aria-hidden="true"><div class="tmb-hop"><svg class="tumble-art" viewBox="0 0 100 100">
      <circle class="tmb-fill" cx="50" cy="50" r="40"/>
      <path d="M12 52 Q30 10 62 14 Q92 22 88 56 Q82 90 48 88 Q16 84 12 52 Z M24 40 Q50 22 76 44 Q84 70 54 78 Q26 74 24 40 Z M36 28 Q30 60 56 84 M70 22 Q46 46 22 66 M18 34 Q52 52 84 40 M40 86 Q64 58 86 68 M50 12 Q58 50 34 80"/>
    </svg></div></div>
    <span class="tmb-dust" aria-hidden="true"><i></i><i></i><i></i></span>`;
}

// 🔫 Revolver (telefon revolveraša). `smoke`: dimi se iz cevi (upravo je pucao).
export function revolverArt({ smoke = false } = {}) {
  return `
    <svg class="gun-art ${smoke ? 'smoke' : ''}" viewBox="0 0 220 150" aria-hidden="true">
      <g class="gn-smoke"><circle cx="204" cy="34" r="9"/><circle cx="210" cy="22" r="12"/><circle cx="200" cy="8" r="8"/></g>
      <path class="gn-grip" d="M40 66 Q30 70 28 84 L16 126 Q12 142 28 144 L48 146 Q60 146 62 134 L74 84 Z"/>
      <path class="gn-shade" d="M56 84 L44 140 Q52 146 58 138 L72 86 Z"/>
      <path class="gn-guard" d="M74 84 Q76 112 100 110 Q116 108 114 84"/>
      <path class="gn-trig" d="M92 84 Q94 98 86 102"/>
      <path class="gn-metal" d="M34 40 H194 Q200 40 200 46 V58 Q200 64 194 64 H128 V84 H50 Q34 84 34 66 Z"/>
      <rect class="gn-cyl" x="72" y="34" width="50" height="50" rx="12"/>
      <path class="gn-line" d="M72 50 H122 M72 68 H122"/>
      <path class="gn-metal" d="M36 40 L22 26 Q18 22 24 20 L40 22 L52 40 Z"/>
      <rect class="gn-sight" x="182" y="30" width="10" height="12" rx="3"/>
      <path class="gn-shine" d="M134 47 H186"/>
    </svg>`;
}
