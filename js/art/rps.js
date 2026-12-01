// ✊ Crteži za „Kamen, papir, makaze“ (strip stil): šake sa crvenom manžetnom, gušter, bunar, kruna, kockica.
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
  // 🖖 Spok: prsti dva po dva
  spock: `${CUFF}
    <rect x="16" y="92" width="27" height="64" rx="13.5" transform="rotate(-40 29 123)" ${S}/>
    <g transform="rotate(-11 80 120)"><rect x="50" y="30" width="25" height="92" rx="12.5" ${S}/><rect x="75" y="18" width="25" height="104" rx="12.5" ${S}/></g>
    <g transform="rotate(11 120 120)"><rect x="100" y="22" width="25" height="100" rx="12.5" ${S}/><rect x="125" y="40" width="25" height="84" rx="12.5" ${S}/></g>
    <rect x="46" y="94" width="110" height="74" rx="28" ${S}/>
    <path d="M58 104L64 86H92L100 104L108 88H138L142 106Z" fill="${SKIN}"/><path d="M100 96V110" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
    ${SHADE('M134 98Q156 100 156 124V140Q156 168 128 168Q146 150 134 98Z')}
    ${SHINE(52, 50, -11)}`,
  // 🦎 Gušter: glava sa isplaženim jezikom
  lizard: `<path d="M58 196V150H112V196" fill="#27b556" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M150 118l26 -12M150 118l28 8" fill="none" stroke="${INK}" stroke-width="11" stroke-linecap="round"/><path d="M118 116L150 118l26 -12M150 118l28 8" fill="none" stroke="#ff2d2d" stroke-width="5" stroke-linecap="round"/>
    <path d="M34 136Q22 72 74 52Q124 34 168 66Q184 80 174 96L112 112L170 126Q170 148 144 156Q86 174 34 136Z" fill="#3ddc6b" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M40 140Q86 160 144 156Q100 176 40 140Z" fill="${INK}" opacity=".15"/>
    <path d="M112 112L96 104" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>
    <circle cx="104" cy="72" r="19" fill="#fff" stroke="${INK}" stroke-width="6"/><ellipse cx="109" cy="74" rx="5" ry="11" fill="${INK}"/>
    <circle cx="160" cy="76" r="3.5" fill="${INK}"/>
    <circle cx="56" cy="92" r="8" fill="#27b556"/><circle cx="74" cy="124" r="6" fill="#27b556"/><circle cx="52" cy="120" r="5" fill="#27b556"/>
    <ellipse cx="66" cy="68" rx="6" ry="12" fill="#fff" opacity=".6" transform="rotate(50 66 68)"/>`,
  // 🕳️ Bunar: kameni, sa krovićem i kofom
  well: `<path d="M46 96V40M154 96V40" stroke="${INK}" stroke-width="16" stroke-linecap="round"/><path d="M46 96V40M154 96V40" stroke="#b8632a" stroke-width="8" stroke-linecap="round"/>
    <path d="M24 44L100 10L176 44Z" fill="#ff2d2d" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M100 44V70" stroke="${INK}" stroke-width="5"/><path d="M88 70H112L108 92H92Z" fill="#7fd4ff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
    <path d="M36 104V162Q36 190 100 190Q164 190 164 162V104Z" fill="#c3cad9" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M140 110V184Q164 180 164 162V104Z" fill="${INK}" opacity=".16"/>
    <path d="M38 132Q100 150 162 132M38 160Q100 178 162 160M70 122V142M112 124V146M146 118V136M54 140V164M92 146V172M132 144V168" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round" opacity=".55"/>
    <ellipse cx="100" cy="104" rx="64" ry="22" fill="#e3e8f2" stroke="${INK}" stroke-width="7"/><ellipse cx="100" cy="104" rx="44" ry="13" fill="#1b1f33" stroke="${INK}" stroke-width="5"/>
    <path d="M70 106Q100 116 130 106" fill="none" stroke="#7fd4ff" stroke-width="4" stroke-linecap="round"/>`,
  // 🎲 Kockica: neka sreća bira
  random: `<g transform="rotate(-12 100 104)"><rect x="34" y="38" width="132" height="132" rx="26" fill="#fff" stroke="${INK}" stroke-width="8"/>
    <path d="M140 42Q166 46 166 64V144Q166 166 140 170Q152 150 152 104Q152 60 140 42Z" fill="${INK}" opacity=".14"/>
    <circle cx="68" cy="72" r="11" fill="#ff2d2d" stroke="${INK}" stroke-width="4"/><circle cx="132" cy="72" r="11" fill="${INK}"/><circle cx="100" cy="104" r="11" fill="${INK}"/><circle cx="68" cy="136" r="11" fill="${INK}"/><circle cx="132" cy="136" r="11" fill="${INK}"/></g>`,
};

// Ruka (ili gušter/bunar/kockica) kao SVG. k: rock | paper | scissors | lizard | spock | well | random.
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
