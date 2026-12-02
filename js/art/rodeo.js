// 🤠 Rodeo — crteži: bik (rita se prema komandi), jahači sa šeširima na leđima, pad u prašinu sa zvezdicama.
// Poze bika su CSS klase (p-left, p-right, p-shake, p-still, p-flip).
import { esc } from '../ui.js';

const hat = () => '<svg class="c1-art rd-hat" viewBox="0 0 60 32" aria-hidden="true"><path class="k" stroke-width="5" fill="#c98a3c" d="M4 24 Q30 34 56 24 Q50 17 44 19 L40 7 Q30 1 20 7 L16 19 Q10 17 4 24 Z"/><path class="kl" stroke-width="4" style="stroke:#ff2d2d" d="M17 18 Q30 23 43 18"/></svg>';

// mood: '' (ljut, frkće) · 'smug' (zbacio nekog) · 'tamed' (ukroćen)
export function bullArt(mood = '') {
  return `
    <svg class="c1-art rd-bull-art ${mood}" viewBox="0 0 330 240" aria-hidden="true">
      <g class="rd-tail"><path class="kl" d="M74 92 C50 88 38 70 44 50"/><path class="k" fill="#111118" d="M44 50 q-10 -16 2 -26 q10 12 -2 26 Z"/></g>
      <g class="rd-leg b"><path class="k" fill="#7a4320" d="M112 150 h26 v52 h-26 Z"/><path class="k" fill="#111118" d="M110 202 h30 v14 h-30 Z"/></g>
      <g class="rd-leg f"><path class="k" fill="#7a4320" d="M204 150 h26 v52 h-26 Z"/><path class="k" fill="#111118" d="M202 202 h30 v14 h-30 Z"/></g>
      <path class="k" fill="#9b5a2e" d="M68 96 C66 62 104 50 160 52 C216 54 252 62 258 104 C262 144 240 172 190 172 L112 172 C82 172 70 140 68 96 Z"/>
      <path fill="#f3d9b1" d="M104 170 C120 150 200 150 216 170 Z"/>
      <path class="sh" d="M150 54 C210 56 250 66 256 104 C260 140 242 168 196 172 C226 150 232 92 150 54 Z"/>
      <ellipse class="hi" cx="100" cy="82" rx="10" ry="20" transform="rotate(40 100 82)"/>
      <path class="k" fill="none" d="M68 96 C66 62 104 50 160 52 C216 54 252 62 258 104 C262 144 240 172 190 172 L112 172 C82 172 70 140 68 96 Z"/>
      <g class="rd-leg b2"><path class="k" fill="#9b5a2e" d="M84 156 h28 v48 h-28 Z"/><path class="k" fill="#111118" d="M82 204 h32 v14 h-32 Z"/></g>
      <g class="rd-leg f2"><path class="k" fill="#9b5a2e" d="M176 156 h28 v48 h-28 Z"/><path class="k" fill="#111118" d="M174 204 h32 v14 h-32 Z"/></g>
      <path class="k" fill="#ff2d2d" d="M112 52 Q150 44 190 52 L194 84 Q150 94 108 84 Z"/>
      <path class="kl" style="stroke:#ffe600" stroke-width="5" d="M112 78 Q150 88 191 78"/>
      <g class="rd-head">
        <path class="k" fill="#fff" d="M238 54 C222 34 228 12 248 6 C242 22 250 36 258 44 Z"/>
        <path class="k" fill="#fff" d="M288 50 C306 38 320 30 322 10 C304 12 284 22 274 42 Z"/>
        <path class="k" fill="#7a4320" d="M232 66 q-20 -10 -24 6 q10 14 26 8 Z"/>
        <path class="k" fill="#9b5a2e" d="M228 78 C226 48 256 36 284 44 C306 52 314 78 308 104 C302 128 282 138 262 134 C240 130 230 108 228 78 Z"/>
        <path class="k" fill="#f3d9b1" d="M262 108 C262 92 310 88 314 106 C316 124 300 136 284 136 C270 136 262 124 262 108 Z"/>
        <circle cx="278" cy="110" r="4.500"/><circle cx="300" cy="108" r="4.500"/>
        <path fill="none" stroke="#111118" stroke-width="9" d="M278 130 q10 18 22 -2"/><path fill="none" stroke="#ffd000" stroke-width="4" d="M278 130 q10 18 22 -2"/>
        <g class="rd-face f-mad">
          <circle class="w" cx="254" cy="78" r="11"/><circle class="w" cx="284" cy="74" r="11"/>
          <circle cx="257" cy="80" r="4.500"/><circle cx="286" cy="76" r="4.500"/>
          <path class="kl" d="M240 62 L266 70 M298 58 L274 68"/>
        </g>
        <g class="rd-face f-smug">
          <path class="kl" d="M244 80 q10 -10 20 0 M274 76 q10 -10 20 0"/>
          <path class="kl" d="M240 64 L264 62 M298 58 L276 60"/>
        </g>
        <g class="rd-face f-tamed">
          <path class="kl" d="M244 76 q10 8 20 0 M274 72 q10 8 20 0"/>
          <path class="k" fill="#ff7b9c" d="M286 134 q2 18 12 16 q8 -4 2 -18 Z"/>
        </g>
        <g class="rd-snort"><circle class="k" stroke-width="4" cx="318" cy="112" r="8" fill="#fff"/><circle class="k" stroke-width="4" cx="330" cy="104" r="6" fill="#fff"/></g>
      </g>
    </svg>`;
}

const rider = (r, i) => `<span class="rd-rider ${r.ok ? 'ok' : ''}" data-key="r-${esc(r.id)}" style="--i:${i}">${hat()}<b>${r.avatar}</b></span>`;
// Ko je pao: sedi u prašini, zvezdice mu se vrte oko glave.
export const dizzyArt = (avatar) => `<span class="rd-dizzy"><b>${avatar}</b><i class="rd-stars"><u>✦</u><u>✦</u><u>✦</u></i></span>`;
export const riderArt = (avatar) => rider({ id: 'me', avatar }, 0);

// Scena: bik sa jahačima, pali u prašini, oni koji upravo lete sa bika.
//   poses: [] (miran) | ['left'] | ['flip', 'shake'] (kombinacija)   mood: lice bika
//   riders / out / fell: [{ id, avatar, ok? }]
export function rodeoScene({ poses = [], riders = [], out = [], fell = [], mood = '', trophy = false, mount = false } = {}) {
  const side = (i) => (i % 2 ? 1 : -1);
  const far = (i) => 0.86 + Math.floor(i / 2) * 0.3;
  const ground = out.map((p, i) => `<span class="rd-out" data-key="o-${esc(p.id)}" style="--x:${(side(i) * far(i)).toFixed(2)}">${dizzyArt(p.avatar)}</span>`).join('');
  const flying = fell.map((p, j) => { const i = out.length + j; return `<span class="rd-fall" data-key="f-${esc(p.id)}" style="--x:${(side(i) * far(i)).toFixed(2)};--j:${j}"><span>${dizzyArt(p.avatar)}</span><em></em></span>`; }).join('');
  const [a, b] = poses;
  return `
    <div class="rd-scene ${poses.length ? 'posed' : ''} ${mount ? 'mount' : ''} ${riders.length > 6 ? 'crowd' : ''}">
      <div class="rd-ground"></div>
      ${ground}
      <div class="rd-bull">
        <div class="rd-pose ${a ? `p-${a}` : ''} ${b ? 'seq' : ''}"><div class="rd-pose ${b ? `p-${b} seq second` : ''}"><div class="rd-life">
          ${bullArt(mood)}
          <span class="rd-riders">${riders.map(rider).join('')}</span>
          ${poses.includes('still') ? '<span class="rd-ice">❄️</span>' : ''}
        </div></div></div>
        ${trophy ? '<span class="rd-trophy">🏆</span>' : ''}
      </div>
      ${flying}
    </div>`;
}
