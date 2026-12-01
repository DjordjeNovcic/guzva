// 🪢 Crteži za Konopac (strip stil): vukač sa licem igrača, mašna na konopcu, blato, zastavice.
// Čist SVG + CSS (css/games-a.css, „ANIMACIJE“).

// Vukač: telo je nacrtano (nagnuto unazad, noge uprte), glava je avatar igrača.
// Gleda udesno (crveni tim, levo od čvora); plavi se okreću u ogledalu (CSS). `pose`: idle | pull | win | lose.
export function pullerArt(avatar, { team = 'red', pose = 'pull' } = {}) {
  return `
    <span class="rp ${team} ${pose}">
      <span class="rp-dust" aria-hidden="true"><i></i><i></i><i></i></span>
      <span class="rp-lean">
        <svg class="rp-body" viewBox="0 0 110 120" aria-hidden="true">
          <path class="rp-ink" d="M46 76 L31 94 L27 110"/><path class="rp-limb dark" d="M46 76 L31 94 L27 110"/>
          <path class="rp-ink" d="M48 76 L75 110"/><path class="rp-limb dark" d="M48 76 L75 110"/>
          <path class="rp-shoe" d="M14 106 h17 a5 5 0 0 1 5 5 v3 h-25 a3 3 0 0 1 -3 -3 a6 6 0 0 1 6 -5 Z"/>
          <path class="rp-shoe" d="M66 106 h17 a8 8 0 0 1 8 8 h-28 v-5 a3 3 0 0 1 3 -3 Z"/>
          <path class="rp-ink fat" d="M46 74 L37 46"/><path class="rp-limb fat" d="M46 74 L37 46"/>
          <path class="rp-ink" d="M38 53 L73 66"/><path class="rp-limb" d="M38 53 L73 66"/>
          <path class="rp-ink" d="M37 47 L75 59"/><path class="rp-limb" d="M37 47 L75 59"/>
          <circle class="rp-hand" cx="76" cy="60" r="7"/><circle class="rp-hand" cx="73" cy="67" r="7"/>
        </svg>
        <span class="rp-head">${avatar}</span>
        <span class="rp-sweat" aria-hidden="true"><i></i><i></i></span>
        <span class="rp-stars" aria-hidden="true">⭐💫</span>
      </span>
    </span>`;
}

// 🎀 Mašna na sredini konopca.
export function bowArt() {
  return `
    <svg class="bow-art" viewBox="0 0 120 110" aria-hidden="true">
      <path class="bw-tail" d="M54 52 L34 100 L48 94 L56 106 L64 56 Z"/>
      <path class="bw-tail" d="M66 52 L86 100 L72 94 L64 106 L58 56 Z"/>
      <path class="bw-loop" d="M56 46 C 30 6, 2 14, 6 44 C 9 70, 36 66, 56 54 Z"/>
      <path class="bw-loop" d="M64 46 C 90 6, 118 14, 114 44 C 111 70, 84 66, 64 54 Z"/>
      <path class="bw-shade" d="M56 54 C 36 66, 12 68, 7 48 C 22 62, 40 58, 56 48 Z"/>
      <path class="bw-shade" d="M64 54 C 84 66, 108 68, 113 48 C 98 62, 80 58, 64 48 Z"/>
      <ellipse class="bw-shine" cx="26" cy="28" rx="9" ry="5" transform="rotate(-30 26 28)"/>
      <ellipse class="bw-shine" cx="88" cy="24" rx="9" ry="5" transform="rotate(20 88 24)"/>
      <rect class="bw-knot" x="48" y="36" width="24" height="28" rx="9"/>
    </svg>`;
}

// Blato u sredini: ko izgubi, završi u njemu.
export function mudArt() {
  return `
    <svg class="mud-art" viewBox="0 0 220 64" aria-hidden="true">
      <path class="mud-out" d="M14 40 C 4 22, 40 12, 62 18 C 80 4, 122 6, 140 16 C 170 8, 214 22, 206 42 C 200 60, 150 60, 110 60 C 70 60, 22 60, 14 40 Z"/>
      <path class="mud-in" d="M40 40 C 36 28, 64 26, 80 30 C 100 20, 136 24, 150 30 C 172 28, 188 36, 180 44 C 170 52, 130 50, 110 50 C 84 50, 46 52, 40 40 Z"/>
      <ellipse class="mud-shine" cx="76" cy="36" rx="14" ry="4"/>
      <circle class="mud-bub" cx="120" cy="38" r="7"/><circle class="mud-bub b2" cx="150" cy="42" r="5"/>
    </svg>`;
}

// Blato koje prsne kad gubitnici upadnu (uz rezultat).
export function mudSplash() {
  return `<span class="mud-splash" aria-hidden="true">${Array.from({ length: 9 }, (_, i) => `<i style="--a:${-160 + i * 17 + ((i * 31) % 9)}deg;--d:${(1.1 + ((i * 47) % 10) / 10).toFixed(2)}em;--k:${i}"></i>`).join('')}</span>`;
}
