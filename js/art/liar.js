// 🤥 Lažov — crteži: lažljivko kome nos raste sa svakom napisanom laži, i zlatni pečat-rozeta za istinu.
// Stilovi: css/games-b2.css („ANIMACIJE“). Pečati „LAŽ“ / „ISTINA“ su u js/art/bfx.js.

// Lažljivko: grow 0–1 = dužina nosa (0 = tek počinje, 1 = svi su slagali). from = prethodna dužina (za animaciju rasta).
export function liarArt({ grow = 0, from = grow, cls = '' } = {}) {
  const len = (t) => 18 + Math.max(0, Math.min(1, t)) * 100;
  const L = len(grow);
  return `
    <svg class="liar-art ${grow > 0.99 ? 'full' : ''} ${cls}" viewBox="0 0 300 200" aria-hidden="true" style="--from:${(len(from) / L).toFixed(3)}">
      <path class="li-hat" d="M52 62 L92 8 L138 54 Z"/>
      <path class="li-band" d="M52 62 C80 46 112 44 138 54 L140 66 C112 56 80 58 54 74 Z"/>
      <circle class="li-pom" cx="92" cy="10" r="9"/>
      <circle class="li-head" cx="98" cy="118" r="66"/>
      <path class="li-shade" d="M134 64 C166 90 168 148 126 178 C150 168 164 146 164 118 C164 96 152 76 134 64 Z"/>
      <ellipse class="li-cheek" cx="62" cy="140" rx="12" ry="8"/>
      <g class="li-eyes">
        <ellipse class="li-white" cx="76" cy="104" rx="14" ry="16"/><ellipse class="li-white" cx="118" cy="104" rx="14" ry="16"/>
        <g class="li-pupils"><circle cx="80" cy="106" r="6"/><circle cx="122" cy="106" r="6"/></g>
        <path class="li-brow" d="M60 84 Q76 74 90 84 M106 80 Q120 72 134 84"/>
      </g>
      <path class="li-mouth" d="M70 150 Q92 168 116 150"/>
      <g class="li-nose">
        <path class="li-nose-out" d="M134 124 h${L.toFixed(0)}"/>
        <path class="li-nose-in" d="M134 124 h${L.toFixed(0)}"/>
        <g transform="translate(${(134 + L).toFixed(0)} 124)">${grow > 0.45 ? '<path class="li-twig" d="M-14 -10 L-6 -30 M-6 -30 C6 -44 22 -38 20 -24 C8 -20 0 -24 -6 -30 Z"/>' : ''}${grow > 0.99 ? '<g class="li-bird"><path class="li-bird-b" d="M-52 -14 C-52 -34 -22 -36 -22 -16 L-10 -20 L-22 -8 C-28 0 -52 0 -52 -14 Z"/><circle cx="-34" cy="-22" r="3"/></g>' : ''}</g>
      </g>
    </svg>`;
}

// 🏅 Zlatna rozeta sa kvačicom (istina).
export function sealArt(cls = '') {
  const pts = Array.from({ length: 24 }, (_, i) => {
    const a = (Math.PI * 2 * i) / 24;
    const r = i % 2 ? 46 : 56;
    return `${(60 + Math.cos(a) * r).toFixed(1)},${(60 + Math.sin(a) * r).toFixed(1)}`;
  }).join(' ');
  return `
    <svg class="seal-art ${cls}" viewBox="0 0 120 150" aria-hidden="true">
      <path class="se-ribbon" d="M34 92 L22 146 L46 132 L58 150 L62 100 Z M86 92 L98 146 L74 132 L62 150 L58 100 Z"/>
      <polygon class="se-edge" points="${pts}"/>
      <circle class="se-face" cx="60" cy="60" r="36"/>
      <path class="se-tick" d="M44 60 L56 73 L78 47"/>
      <path class="se-shine" d="M36 44 Q44 30 58 28"/>
    </svg>`;
}
