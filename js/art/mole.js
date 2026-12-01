// 🔨 Crteži za Krticu (strip stil): krtica, zlatna krtica, pacov, bomba, detelina, oči u mraku, čekić.
// Likovi vire iz rupe (donji deo seče ivica rupe). Animacije i rupe su u css/games-c.css (deo „C2“).
// Na TV-u (i tabli u online sobi) u rundi iskoči i po 100 likova — zato tamo crtež stoji JEDNOM
// (moleDefs), a svako iskakanje ga samo pozove (moleUse); na telefonu je crtež ceo (moleArt).
import { starPath } from './c2-fx.js';

const INK = '#111118';
const X = (cx, cy, r = 11, w = 7, c = INK) => `<path d="M${cx - r} ${cy - r}L${cx + r} ${cy + r}M${cx + r} ${cy - r}L${cx - r} ${cy + r}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
const STARS = `<g class="mo-stars"><path d="${starPath(38, 26, 15, 6)}" fill="#ffe600" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="${starPath(100, 4, 12, 5)}" fill="#fff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="${starPath(164, 26, 15, 6)}" fill="#ffe600" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/></g>`;

// Krtica / zlatna krtica / pacov — isti kroj, druge boje i lice.
function critter({ body, belly, snout, nose, ears = '', extra = '', rat = false, hit = false }) {
  const eyes = hit
    ? `${X(72, 84)}${X(128, 84)}`
    : `<circle cx="72" cy="84" r="10" fill="${INK}"/><circle cx="75" cy="80" r="3.5" fill="#fff"/><circle cx="128" cy="84" r="10" fill="${INK}"/><circle cx="131" cy="80" r="3.5" fill="#fff"/>${rat ? `<path d="M54 64L88 74M146 64L112 74" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>` : ''}`;
  const mouth = hit
    ? `<ellipse cx="100" cy="140" rx="12" ry="10" fill="#5a0c0c" stroke="${INK}" stroke-width="5"/><path d="M96 144q0 16 10 16q9 0 6 -16Z" fill="#ff6b5e" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`
    : `<path d="M92 135h16v15q-8 5 -16 0Z" fill="#fff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M100 136v15" stroke="${INK}" stroke-width="3"/>`;
  return `${ears}
    <path d="M28 206V112Q28 22 100 22Q172 22 172 112V206Z" fill="${body}" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>
    <path d="M148 42Q172 70 172 112V206H150Q162 120 148 42Z" fill="${INK}" opacity=".16"/>
    <ellipse cx="100" cy="192" rx="40" ry="40" fill="${belly}"/>
    <ellipse cx="58" cy="56" rx="8" ry="16" fill="#fff" opacity=".45" transform="rotate(35 58 56)"/>
    ${eyes}
    ${rat ? `<path d="M74 122L38 112M74 130L36 134M126 122L162 112M126 130L164 134" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>` : ''}
    <ellipse cx="100" cy="120" rx="${rat ? 28 : 34}" ry="24" fill="${snout}" stroke="${INK}" stroke-width="6"/>
    <ellipse cx="100" cy="106" rx="14" ry="10" fill="${nose}" stroke="${INK}" stroke-width="5"/>
    ${mouth}
    <ellipse cx="46" cy="192" rx="22" ry="13" fill="${snout}" stroke="${INK}" stroke-width="6"/><ellipse cx="154" cy="192" rx="22" ry="13" fill="${snout}" stroke="${INK}" stroke-width="6"/>
    ${extra}
    ${hit ? `<ellipse cx="128" cy="30" rx="17" ry="13" fill="#ff6b5e" stroke="${INK}" stroke-width="6"/>${STARS}` : ''}`;
}

const BODY = {
  mole: (hit) => critter({ body: '#a8683a', belly: '#e3b083', snout: '#f6cfa3', nose: '#ff5a7a', hit }),
  gold: (hit) => critter({
    body: '#ffd000', belly: '#fff3a0', snout: '#ffeaa0', nose: '#ff8a00', hit,
    extra: `<path d="${starPath(100, 50, 17, 7)}" fill="#fff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
      <path class="mo-twinkle" d="${starPath(30, 40, 13, 4)}" fill="#fff" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path class="mo-twinkle t2" d="${starPath(176, 70, 11, 3.5)}" fill="#fff" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`,
  }),
  rat: (hit) => critter({
    body: '#9aa3b5', belly: '#d3d9e6', snout: '#d3d9e6', nose: '#ff9db0', rat: true, hit,
    ears: `<circle cx="42" cy="46" r="29" fill="#9aa3b5" stroke="${INK}" stroke-width="8"/><circle cx="42" cy="46" r="14" fill="#ff9db0"/><circle cx="158" cy="46" r="29" fill="#9aa3b5" stroke="${INK}" stroke-width="8"/><circle cx="158" cy="46" r="14" fill="#ff9db0"/>`,
  }),
  bomb: (hit) => `<path d="M112 50Q116 20 146 22" fill="none" stroke="${INK}" stroke-width="12" stroke-linecap="round"/><path d="M112 50Q116 20 146 22" fill="none" stroke="#b8632a" stroke-width="5" stroke-linecap="round"/>
    ${hit ? '' : `<g class="mo-spark"><path d="${starPath(150, 20, 19, 8)}" fill="#ffe600" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><circle cx="150" cy="20" r="6" fill="#ff2d2d"/></g>`}
    <rect x="80" y="42" width="44" height="28" rx="7" fill="#6a7088" stroke="${INK}" stroke-width="7"/>
    <circle cx="100" cy="132" r="70" fill="#2b2f45" stroke="${INK}" stroke-width="8"/>
    <path d="M148 82A70 70 0 0 1 148 182A88 88 0 0 0 148 82Z" fill="#000" opacity=".3"/>
    <ellipse cx="60" cy="96" rx="9" ry="19" fill="#fff" opacity=".55" transform="rotate(38 60 96)"/>
    ${hit ? `${X(76, 128, 11, 7, '#fff')}${X(124, 128, 11, 7, '#fff')}<path d="M80 164q10 -10 20 0t20 0" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`
    : `<ellipse cx="76" cy="130" rx="15" ry="17" fill="#fff" stroke="${INK}" stroke-width="5"/><ellipse cx="124" cy="130" rx="15" ry="17" fill="#fff" stroke="${INK}" stroke-width="5"/><circle cx="80" cy="133" r="6" fill="${INK}"/><circle cx="120" cy="133" r="6" fill="${INK}"/>
      <path d="M54 104L94 118M146 104L106 118" stroke="#ff2d2d" stroke-width="10" stroke-linecap="round"/>
      <rect x="76" y="156" width="48" height="20" rx="6" fill="#fff" stroke="${INK}" stroke-width="5"/><path d="M88 156v20M100 156v20M112 156v20" stroke="${INK}" stroke-width="3"/>`}`,
  clover: () => {
    const leaf = 'M100 104C62 84 50 46 76 34C90 28 100 40 100 50C100 40 110 28 124 34C150 46 138 84 100 104Z';
    return `<path d="M100 204V120" stroke="${INK}" stroke-width="16" stroke-linecap="round"/><path d="M100 204V120" stroke="#27b556" stroke-width="7" stroke-linecap="round"/>
      ${[0, 90, 180, 270].map((a) => `<path d="${leaf}" transform="rotate(${a + 45} 100 104)" fill="#3ddc6b" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>`).join('')}
      <path d="M100 104L128 76M100 104L72 76M100 104L128 132M100 104L72 132" stroke="#27b556" stroke-width="5" stroke-linecap="round"/>
      <circle cx="100" cy="104" r="27" fill="#3ddc6b"/>
      <circle cx="90" cy="98" r="6" fill="${INK}"/><circle cx="110" cy="98" r="6" fill="${INK}"/><path d="M88 110Q100 122 112 110" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
      <path class="mo-twinkle" d="${starPath(30, 44, 14, 5)}" fill="#fff" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path class="mo-twinkle t2" d="${starPath(172, 60, 12, 4)}" fill="#fff" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
  },
  // 🌑 Mrak: vide se samo oči
  eyes: () => `<path d="M30 206V130Q30 60 100 60Q170 60 170 130V206Z" fill="#05070d" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>
    <g class="mo-blink"><ellipse cx="74" cy="118" rx="18" ry="22" fill="#fff"/><ellipse cx="126" cy="118" rx="18" ry="22" fill="#fff"/><circle cx="78" cy="122" r="8" fill="${INK}"/><circle cx="130" cy="122" r="8" fill="${INK}"/></g>`,
};

export const MOLE_KINDS = ['mole', 'gold', 'bomb', 'rat', 'clover', 'eyes'];

// Ceo crtež (telefon). kind: mole | gold | bomb | rat | clover | eyes; hit: udaren (zvezdice oko glave).
export function moleArt(kind = 'mole', { hit = false, cls = '' } = {}) {
  return `<svg class="mole-art k-${kind} ${hit ? 'hit' : ''} ${cls}" viewBox="0 0 200 200" aria-hidden="true">${(BODY[kind] ?? BODY.mole)(hit)}</svg>`;
}

// TV: crteži jednom (kao <symbol>), pa se pozivaju sa moleUse.
export function moleDefs(kinds = MOLE_KINDS) {
  return `<svg class="mole-defs" width="0" height="0" aria-hidden="true"><defs>${kinds.map((k) => `<symbol id="mo-${k}" viewBox="0 0 200 200">${BODY[k](false)}</symbol>`).join('')}</defs></svg>`;
}
export const moleUse = (kind, cls = '') => `<svg class="mole-art k-${kind} ${cls}" viewBox="0 0 200 200" aria-hidden="true"><use href="#mo-${kind}"/></svg>`;

// 🔨 Drveni čekić (zamah radi CSS).
export function hammerArt() {
  return `<svg class="hammer-art" viewBox="0 0 200 200" aria-hidden="true">
    <path d="M156 188L100 100" stroke="${INK}" stroke-width="24" stroke-linecap="round"/><path d="M156 188L100 100" stroke="#e3a55a" stroke-width="12" stroke-linecap="round"/>
    <g transform="rotate(-32 84 74)"><rect x="22" y="40" width="124" height="68" rx="16" fill="#ff2d2d" stroke="${INK}" stroke-width="8"/>
      <path d="M48 40V108M120 40V108" stroke="${INK}" stroke-width="6"/><rect x="22" y="40" width="26" height="68" rx="12" fill="#ffe600" stroke="${INK}" stroke-width="8"/><rect x="120" y="40" width="26" height="68" rx="12" fill="#ffe600" stroke="${INK}" stroke-width="8"/>
      <path d="M56 52H112" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".6"/></g>
  </svg>`;
}
