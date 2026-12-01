// 🥔 Vruć krompir — crtež: krompir sa licem koje ide od opuštenog do ugljenisanog.
// Toplota je CSS promenljiva --h (0–1) na roditelju (.pt-stand), a raspoloženje klasa na njemu:
// '' (opušten) → 'warm' (znoji se) → 'hot' (usijan, para) → 'burn' (gori!) · 'dead' (izgoreo) · 'cool' (pobednik, naočare).
const BODY = 'M100 18 C148 12 186 52 182 100 C180 146 142 174 98 172 C52 172 16 144 18 96 C18 52 54 20 100 18 Z';

export const potatoMood = (h, dead = false) => (dead ? 'dead' : h >= 0.85 ? 'burn' : h >= 0.6 ? 'hot' : h >= 0.3 ? 'warm' : '');

export function potatoArt() {
  return `
    <svg class="c1-art pt" viewBox="0 0 200 200" aria-hidden="true">
      <g class="pt-steam"><path class="kl thin" d="M70 12 q-8 -10 0 -20 q8 -10 0 -20"/><path class="kl thin" d="M100 6 q-8 -10 0 -20 q8 -10 0 -20"/><path class="kl thin" d="M130 12 q-8 -10 0 -20 q8 -10 0 -20"/></g>
      <g class="pt-smoke"><circle class="k" cx="86" cy="6" r="13" fill="#9aa0a8"/><circle class="k" cx="116" cy="0" r="10" fill="#c5cad1"/><circle class="k" cx="100" cy="-6" r="8" fill="#9aa0a8"/></g>
      <g class="pt-flames">
        <path class="k" fill="#ff8a00" d="M62 34 q-10 -22 6 -34 q0 14 12 20 q6 10 -4 18 Z"/>
        <path class="k" fill="#ffd000" d="M92 24 q-12 -26 8 -42 q-2 18 14 24 q8 12 -6 20 Z"/>
        <path class="k" fill="#ff8a00" d="M126 32 q-8 -20 8 -30 q0 12 10 18 q4 10 -6 16 Z"/>
      </g>
      <path class="kl pt-leg" d="M78 166 L74 190 M122 166 L126 190"/>
      <path class="k" fill="#111118" d="M58 190 q8 -10 20 0 Z M122 190 q12 -10 20 0 Z"/>
      <g class="pt-arm l"><path class="kl" d="M24 108 Q6 104 4 84"/></g>
      <g class="pt-arm r"><path class="kl" d="M176 108 Q194 104 196 84"/></g>
      <path class="pt-body" d="${BODY}"/>
      <path class="pt-heat" d="${BODY}"/>
      <path class="pt-frost" d="${BODY}"/>
      <path class="pt-char" d="${BODY}"/>
      <path class="sh" d="M150 34 C176 62 178 128 116 168 C150 162 180 134 182 100 C184 72 172 48 150 34 Z"/>
      <ellipse class="hi" cx="58" cy="56" rx="12" ry="22" transform="rotate(35 58 56)"/>
      <g class="pt-spots"><ellipse cx="146" cy="70" rx="6" ry="4"/><ellipse cx="44" cy="120" rx="5" ry="3.5"/><ellipse cx="132" cy="150" rx="6" ry="3.5"/><ellipse cx="80" cy="38" rx="4" ry="3"/></g>
      <path class="pt-crack" d="M40 70 l14 10 l-6 12 l14 8 M150 120 l-12 8 l8 12 l-14 10 M96 30 l6 12 l-8 8"/>
      <path class="k" fill="none" d="${BODY}"/>
      <path class="k pt-sprout" fill="#19d38a" d="M100 18 q-4 -18 -22 -18 q2 16 22 18 q4 -14 20 -12 q-4 12 -20 12 Z"/>
      <g class="pt-face f-chill">
        <path class="kl" d="M62 96 q10 -12 20 0 M118 96 q10 -12 20 0"/>
        <path class="kl" d="M84 122 Q100 136 116 122"/>
      </g>
      <g class="pt-face f-warm">
        <circle class="w" cx="72" cy="94" r="12"/><circle class="w" cx="128" cy="94" r="12"/>
        <circle cx="74" cy="96" r="5"/><circle cx="126" cy="96" r="5"/>
        <path class="kl" d="M84 128 q8 -6 16 0 q8 6 16 0"/>
        <path class="pt-sweat" d="M160 60 q9 15 0 22 q-9 -7 0 -22 Z"/>
      </g>
      <g class="pt-face f-hot">
        <circle class="w" cx="70" cy="90" r="15"/><circle class="w" cx="130" cy="90" r="15"/>
        <circle cx="70" cy="93" r="5"/><circle cx="130" cy="93" r="5"/>
        <path class="k" fill="#7a1010" d="M78 120 Q100 112 122 120 Q118 148 100 148 Q82 148 78 120 Z"/>
        <path class="k" fill="#ff7b9c" d="M90 134 q10 -8 20 0 q0 16 -10 18 q-10 -2 -10 -18 Z"/>
        <path class="pt-sweat" d="M162 52 q9 15 0 22 q-9 -7 0 -22 Z"/><path class="pt-sweat" d="M34 62 q8 13 0 19 q-8 -6 0 -19 Z"/><path class="pt-sweat" d="M150 124 q7 12 0 18 q-7 -6 0 -18 Z"/>
      </g>
      <g class="pt-face f-burn">
        <circle class="w" cx="68" cy="88" r="18"/><circle class="w" cx="132" cy="88" r="18"/>
        <circle cx="68" cy="88" r="4"/><circle cx="132" cy="88" r="4"/>
        <path class="kl" d="M46 66 L84 58 M154 66 L116 58"/>
        <ellipse class="k" cx="100" cy="134" rx="18" ry="22" fill="#7a1010"/>
        <path class="pt-sweat" d="M164 48 q9 15 0 22 q-9 -7 0 -22 Z"/><path class="pt-sweat" d="M32 58 q8 13 0 19 q-8 -6 0 -19 Z"/>
      </g>
      <g class="pt-face f-dead">
        <path class="kl lite" d="M58 80 l22 22 M80 80 l-22 22 M120 80 l22 22 M142 80 l-22 22"/>
        <path class="kl lite" d="M78 136 q7 -8 14 0 q7 8 14 0 q7 -8 14 0"/>
      </g>
      <g class="pt-face f-cool">
        <path class="k" fill="#111118" d="M42 78 L158 78 L156 96 Q150 114 130 112 Q112 110 108 92 L92 92 Q88 110 70 112 Q50 114 44 96 Z"/>
        <path class="hi" d="M56 84 l14 0 l-8 16 l-10 0 Z M118 84 l14 0 l-8 16 l-10 0 Z"/>
        <path class="kl" d="M80 132 Q104 146 122 126"/>
      </g>
      <g class="pt-ice">
        <path d="M28 30 v28 M16 37 l24 14 M40 37 l-24 14"/><path d="M178 150 v24 M168 156 l20 12 M188 156 l-20 12"/><path d="M172 22 v18 M164 26.500 l16 9 M180 26.500 l-16 9"/>
      </g>
    </svg>`;
}
