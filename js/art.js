// 🎨 Crteži za igre (SVG u „strip“ stilu: debela crna linija, pune boje, sjaj) — umesto običnih emotikona.
// Sve je čist SVG + CSS (css/art.css), pa radi isto na TV-u, na telefonu i na tabli u online sobi.

// 🎈 Balon sa licem: što je veći, to se više plaši (mood: '' → 'nervous' → 'panic').
export function balloonArt({ mood = '', gold = false } = {}) {
  return `
    <svg class="balloon-art ${mood} ${gold ? 'gold' : ''}" viewBox="0 0 200 312" aria-hidden="true">
      <path class="b-string" d="M100 222 C 86 244, 114 262, 100 284 S 94 300, 102 308"/>
      <path class="b-knot" d="M89 207 L111 207 L118 225 L82 225 Z"/>
      <path class="b-body" d="M100 8 C152 8 188 52 188 106 C188 160 142 204 100 210 C58 204 12 160 12 106 C12 52 48 8 100 8 Z"/>
      <path class="b-shade" d="M146 30 C176 62 182 138 122 202 C156 186 186 152 186 106 C186 74 170 46 146 30 Z"/>
      <ellipse class="b-shine" cx="60" cy="58" rx="17" ry="30" transform="rotate(30 60 58)"/>
      <circle class="b-shine" cx="42" cy="104" r="6"/>
      <g class="b-stretch">
        <path d="M30 84 Q24 106 30 128"/><path d="M170 84 Q176 106 170 128"/><path d="M84 22 Q100 17 116 22"/>
      </g>
      <g class="b-face f-calm">
        <ellipse cx="76" cy="112" rx="8" ry="11"/><ellipse cx="124" cy="112" rx="8" ry="11"/>
        <circle class="f-glint" cx="79" cy="108" r="3"/><circle class="f-glint" cx="127" cy="108" r="3"/>
        <path class="f-line" d="M82 142 Q100 158 118 142"/>
      </g>
      <g class="b-face f-nervous">
        <ellipse class="f-white" cx="76" cy="110" rx="12" ry="14"/><ellipse class="f-white" cx="124" cy="110" rx="12" ry="14"/>
        <circle cx="78" cy="113" r="5"/><circle cx="122" cy="113" r="5"/>
        <path class="f-line" d="M70 148 l10 -7 l10 7 l10 -7 l10 7 l10 -7 l10 7"/>
        <path class="f-sweat" d="M150 70 q8 14 0 20 q-8 -6 0 -20 Z"/>
      </g>
      <g class="b-face f-panic">
        <circle class="f-white" cx="74" cy="106" r="17"/><circle class="f-white" cx="126" cy="106" r="17"/>
        <circle cx="74" cy="108" r="4"/><circle cx="126" cy="108" r="4"/>
        <path class="f-line" d="M54 90 L86 79"/><path class="f-line" d="M146 90 L114 79"/>
        <ellipse class="f-mouth" cx="100" cy="158" rx="15" ry="20"/>
        <path class="f-sweat" d="M152 62 q9 16 0 23 q-9 -7 0 -23 Z"/><path class="f-sweat" d="M40 140 q7 12 0 18 q-7 -6 0 -18 Z"/>
      </g>
    </svg>`;
}

// 💥 Pucanje: krpice balona lete na sve strane (uz naslov „PUF!“).
export function popBurst({ gold = false, n = 14 } = {}) {
  const bits = Array.from({ length: n }, (_, i) => {
    const a = (360 / n) * i + (i % 2 ? 9 : -7);
    const d = 150 + ((i * 53) % 110);
    return `<i style="--a:${a}deg; --d:${d}px; --r:${(i * 97) % 360}deg; --s:${0.7 + ((i * 37) % 60) / 100}"></i>`;
  }).join('');
  return `<div class="pop-burst ${gold ? 'gold' : ''}" aria-hidden="true">${bits}<b></b></div>`;
}

// 👑 Kruna za pobednika (pada na glavu na postolju).
export function crownArt() {
  return `
    <svg class="crown-art" viewBox="0 0 120 84" aria-hidden="true">
      <path class="c-body" d="M10 70 L6 22 L36 44 L60 8 L84 44 L114 22 L110 70 Z"/>
      <path class="c-band" d="M10 58 H110 V74 H10 Z"/>
      <circle class="c-gem r" cx="60" cy="66" r="6"/><circle class="c-gem b" cx="34" cy="66" r="4.5"/><circle class="c-gem b" cx="86" cy="66" r="4.5"/>
      <circle class="c-tip" cx="6" cy="22" r="6"/><circle class="c-tip" cx="60" cy="8" r="7"/><circle class="c-tip" cx="114" cy="22" r="6"/>
      <path class="c-shine" d="M22 40 L30 46 L26 56 Z"/>
    </svg>`;
}

// 🎆 Vatromet (kraj žurke): nekoliko rasprskavanja na raznim mestima; svako je krug čestica koje lete napolje.
export function fireworks(n = 5) {
  const COL = ['#ffe600', '#ff2d2d', '#ffffff', '#19d38a', '#ff8a00'];
  return `<div class="fireworks" aria-hidden="true">${Array.from({ length: n }, (_, k) => {
    const x = 8 + ((k * 23 + 11) % 84);
    const y = 8 + ((k * 37 + 5) % 42);
    const bits = Array.from({ length: 12 }, (_, i) => `<i style="--a:${i * 30 + (k % 2 ? 15 : 0)}deg"></i>`).join('');
    return `<span style="--x:${x}%; --y:${y}%; --c:${COL[k % COL.length]}; --w:${(0.4 + k * 0.6).toFixed(2)}s">${bits}</span>`;
  }).join('')}</div>`;
}
