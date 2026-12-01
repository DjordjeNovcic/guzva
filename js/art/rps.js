// ✊ Crteži za „Kamen, papir, makaze“ (strip stil): šake sa crvenom manžetnom, kruna, kockica.
// Veličina ide uz font-size (1em × 1em). Animacije su u css/games-c.css (deo „C2“).
const INK = '#111118';
const SKIN = '#ffd23f';
const S = `fill="${SKIN}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"`;
const CUFF = `<rect x="64" y="158" width="72" height="36" rx="9" fill="#ff2d2d" stroke="${INK}" stroke-width="7"/><path d="M64 172H136" stroke="${INK}" stroke-width="4" opacity=".35"/>`;
const SHADE = (d) => `<path d="${d}" fill="${INK}" opacity=".15"/>`;
const SHINE = (x, y, r = 24) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="13" fill="#fff" opacity=".7" transform="rotate(${r} ${x} ${y})"/>`;

const ART = {
  // ✊ Kamen: stisnuta pesnica
  rock: `${CUFF}
    <path d="M46 98Q42 62 68 60Q74 42 94 46Q106 36 122 46Q140 42 146 60Q166 64 160 98L156 138Q152 166 124 166H80Q52 166 48 138Z" ${S}/>
    <path d="M70 62V92M95 48V90M121 48V90M146 62V92" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
    ${SHADE('M146 60Q166 64 160 98L156 138Q152 166 124 166Q144 150 146 60Z')}
    <rect x="50" y="102" width="74" height="30" rx="15" transform="rotate(7 87 117)" ${S}/>
    ${SHINE(62, 82)}`,
  // ✋ Papir: otvorena šaka
  paper: `${CUFF}
    <rect x="16" y="90" width="27" height="66" rx="13.5" transform="rotate(-40 29 123)" ${S}/>
    <rect x="48" y="34" width="25" height="90" rx="12.5" ${S}/><rect x="75" y="18" width="25" height="104" rx="12.5" ${S}/><rect x="102" y="22" width="25" height="100" rx="12.5" ${S}/><rect x="129" y="42" width="25" height="84" rx="12.5" ${S}/>
    <rect x="46" y="94" width="110" height="74" rx="28" ${S}/>
    <rect x="52" y="90" width="98" height="26" fill="${SKIN}"/><path d="M73 100V112M100 100V112M127 100V112" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
    ${SHADE('M134 98Q156 100 156 124V140Q156 168 128 168Q146 150 134 98Z')}
    <path d="M70 134Q96 150 128 132" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round" opacity=".35"/>
    ${SHINE(60, 52, 0)}`,
  // ✌️ Makaze: dva prsta u „V“
  scissors: `${CUFF}
    <rect x="62" y="14" width="27" height="112" rx="13.5" transform="rotate(-15 76 120)" ${S}/><rect x="108" y="14" width="27" height="112" rx="13.5" transform="rotate(15 122 120)" ${S}/>
    <path d="M52 124Q52 94 82 94H120Q150 94 150 124V140Q150 166 122 166H80Q52 166 52 140Z" ${S}/>
    <path d="M76 100L88 118M124 100L112 118" stroke="${SKIN}" stroke-width="18" stroke-linecap="round"/>
    <path d="M100 104V118" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
    ${SHADE('M130 96Q150 100 150 124V140Q150 166 122 166Q140 150 130 96Z')}
    <rect x="58" y="120" width="66" height="28" rx="14" transform="rotate(-6 91 134)" ${S}/>
    <path d="M128 124Q138 132 128 142" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
    ${SHINE(58, 38, -15)}`,
  // 🎲 Kockica: neka sreća bira
  random: `<g transform="rotate(-12 100 104)"><rect x="34" y="38" width="132" height="132" rx="26" fill="#fff" stroke="${INK}" stroke-width="8"/>
    <path d="M140 42Q166 46 166 64V144Q166 166 140 170Q152 150 152 104Q152 60 140 42Z" fill="${INK}" opacity=".14"/>
    <circle cx="68" cy="72" r="11" fill="#ff2d2d" stroke="${INK}" stroke-width="4"/><circle cx="132" cy="72" r="11" fill="${INK}"/><circle cx="100" cy="104" r="11" fill="${INK}"/><circle cx="68" cy="136" r="11" fill="${INK}"/><circle cx="132" cy="136" r="11" fill="${INK}"/></g>`,
};

// Ruka (ili kockica) kao SVG. k: rock | paper | scissors | random.
export function handArt(k, cls = '') {
  return `<svg class="hand-art h-${k} ${cls}" viewBox="0 0 200 200" aria-hidden="true">${ART[k] ?? ART.rock}</svg>`;
}

// 👑 Kruna za pobednike runde.
export function crownArt() {
  return `<svg class="crown-art" viewBox="0 0 200 150" aria-hidden="true">
    <path d="M26 128L14 40L66 78L100 18L134 78L186 40L174 128Z" fill="#ffd000" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
    <path d="M150 62L186 40L174 128H146Z" fill="${INK}" opacity=".15"/>
    <rect x="24" y="112" width="152" height="26" rx="8" fill="#ff8a00" stroke="${INK}" stroke-width="8"/>
    <circle cx="100" cy="125" r="8" fill="#ff2d2d" stroke="${INK}" stroke-width="4"/><circle cx="58" cy="125" r="6" fill="#fff" stroke="${INK}" stroke-width="4"/><circle cx="142" cy="125" r="6" fill="#fff" stroke="${INK}" stroke-width="4"/>
    <circle cx="14" cy="38" r="9" fill="#fff" stroke="${INK}" stroke-width="5"/><circle cx="100" cy="16" r="10" fill="#ff2d2d" stroke="${INK}" stroke-width="5"/><circle cx="186" cy="38" r="9" fill="#fff" stroke="${INK}" stroke-width="5"/>
  </svg>`;
}
