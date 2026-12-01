// 💥 Zajednički „strip“ efekti za igre sa rečima i glasanjem (grupe b1 i b2):
// pečat, zvezda sa rečju, čestice, reflektor, glasačka kutija i špijun.
// Sve je čist HTML/SVG + CSS (css/games-b1.css, odeljak „ANIMACIJE“) — radi i na TV-u i na telefonu.

// Nazubljena zvezda (tačke za <polygon>), uvek ista za isti broj krakova.
export function starPts(n, w, h, inner = 0.7) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (Math.PI * i) / n - Math.PI / 2;
    const r = i % 2 ? inner + ((i * 7) % 5) / 70 : 1 - ((i * 13) % 7) / 45;
    pts.push(`${(w / 2 + Math.cos(a) * r * (w / 2 - 6)).toFixed(1)},${(h / 2 + Math.sin(a) * r * (h / 2 - 6)).toFixed(1)}`);
  }
  return pts.join(' ');
}

// Gumeni pečat koji „tresne“ („LAŽ“, „ISTINA“, „UHVAĆEN!“, „TAČNO!“). cls: red | gold | green | ink + mesto.
export const stamp = (text, cls = 'red') => `<span class="bx-stamp ${cls}" aria-hidden="true"><b>${text}</b></span>`;

// Strip-zvezda sa rečju („BEEE!“, „BUM!“).
export const burstWord = (word, cls = '') => `<span class="bx-burst ${cls}" aria-hidden="true"><svg viewBox="0 0 260 170" preserveAspectRatio="none"><polygon points="${starPts(11, 260, 170)}"/></svg><b>${word}</b></span>`;

// Zvezda bez reči (iza lika ili predmeta).
export const burstBack = (cls = '') => `<svg class="bx-back ${cls}" viewBox="0 0 200 200" aria-hidden="true"><polygon points="${starPts(14, 200, 200, 0.74)}"/></svg>`;

// Čestice (konfete / zvezdice) koje lete iz jedne tačke. --a ugao, --dist daljina (u em), --k redni broj; --d (na roditelju) = kašnjenje.
export function sparks(n = 10, cls = '', spread = [0, 360], dist = [1.2, 2.6]) {
  const out = Array.from({ length: n }, (_, i) => {
    const t = n === 1 ? 0.5 : i / (n - (spread[1] - spread[0] >= 360 ? 0 : 1));
    const a = spread[0] + (spread[1] - spread[0]) * t + (((i * 37) % 11) - 5);
    const d = dist[0] + (((i * 53) % 100) / 100) * (dist[1] - dist[0]);
    return `<i style="--a:${a.toFixed(0)}deg;--dist:${d.toFixed(2)}em;--r:${(i * 97) % 360}deg;--k:${i}"></i>`;
  }).join('');
  return `<span class="bx-sparks ${cls}" aria-hidden="true">${out}</span>`;
}

// Reflektor: kupa svetla odozgo (stoji iza onoga što osvetljava).
export const spot = (cls = '') => `<span class="bx-spot ${cls}" aria-hidden="true"><i></i></span>`;

// 🗳️ Glasačka kutija: svaki glas je listić koji upadne kroz prorez (n = koliko ih je glasalo).
// Listići su poslednji u nizu, pa novi listić = nov element = animacija samo za njega.
export function ballotBox(n = 0, cls = '') {
  const votes = Array.from({ length: Math.min(n, 12) }, (_, i) => `<i class="bx-vote" style="--x:${((i * 37) % 9) - 4}; --r:${((i * 53) % 21) - 10}deg"></i>`).join('');
  return `
    <span class="bx-box ${cls}" aria-hidden="true">
      <svg viewBox="0 0 200 190">
        <path class="x-lid" d="M22 78 L46 46 L154 46 L178 78 Z"/>
        <rect class="x-slot" x="70" y="56" width="60" height="10" rx="5"/>
        <rect class="x-body" x="16" y="76" width="168" height="104" rx="12"/>
        <path class="x-shade" d="M150 80 h30 v96 q0 4 -4 4 h-26 Z"/>
        <rect class="x-shine" x="28" y="88" width="10" height="46" rx="5"/>
        <circle class="x-seal" cx="100" cy="128" r="26"/>
        <path class="x-tick" d="M86 128 l10 11 l19 -22"/>
      </svg>
      <span class="bx-votes">${votes}</span>
    </span>`;
}

// 🕵️ Špijun (saboter / uljez): šešir, maska, okovratnik. mood: '' (šunja se) | 'caught' (uhvaćen) | 'smug' (izvukao se) | 'good' (običan igrač, bez maske).
export function spyArt(mood = '', cls = '') {
  return `
    <svg class="spy-art ${mood} ${cls}" viewBox="0 0 220 230" aria-hidden="true">
      <g class="s-body">
        <path class="s-coat" d="M40 228 C40 186 62 166 110 166 C158 166 180 186 180 228 Z"/>
        <path class="s-collar" d="M74 170 L110 204 L146 170 L138 160 L110 178 L82 160 Z"/>
        <path class="s-shade" d="M150 172 C170 182 180 200 180 228 L156 228 C158 204 156 186 150 172 Z"/>
      </g>
      <g class="s-head">
        <ellipse class="s-face" cx="110" cy="116" rx="56" ry="54"/>
        <path class="s-shade" d="M142 72 C168 92 172 142 136 164 C156 158 168 138 166 114 C165 96 156 82 142 72 Z"/>
        <g class="s-mask">
          <path class="s-band" d="M52 100 C70 88 150 88 168 100 L166 128 C150 138 126 136 110 126 C94 136 70 138 54 128 Z"/>
          <path class="s-tie" d="M166 104 L196 92 L190 112 L204 124 L168 122 Z"/>
        </g>
        <g class="s-eyes">
          <ellipse class="s-white" cx="86" cy="112" rx="15" ry="13"/><ellipse class="s-white" cx="134" cy="112" rx="15" ry="13"/>
          <g class="s-pupils"><circle cx="89" cy="113" r="6"/><circle cx="137" cy="113" r="6"/></g>
          <path class="s-lid" d="M68 104 L104 104 M116 104 L152 104"/>
          <path class="s-brow" d="M70 92 L100 99 M150 92 L120 99"/>
        </g>
        <path class="s-mouth m-sneak" d="M90 146 Q112 158 132 142"/>
        <path class="s-mouth m-smug" d="M86 142 Q104 160 136 138"/>
        <ellipse class="s-mouth m-caught" cx="110" cy="150" rx="13" ry="10"/>
        <path class="s-mouth m-good" d="M88 142 Q110 162 132 142"/>
        <g class="s-hat">
          <path class="s-brim" d="M22 78 C60 62 160 62 198 78 C196 92 24 92 22 78 Z"/>
          <path class="s-crown" d="M60 74 C56 30 78 14 110 20 C142 14 164 30 160 74 C130 66 90 66 60 74 Z"/>
          <path class="s-ribbon" d="M60 58 C90 50 130 50 160 58 L160 74 C130 66 90 66 60 74 Z"/>
          <path class="s-shine" d="M76 36 q10 -10 22 -10" />
        </g>
        <path class="s-sweat" d="M176 96 q9 15 0 22 q-9 -7 0 -22 Z"/>
      </g>
    </svg>`;
}
