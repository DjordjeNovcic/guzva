// 💣 Crteži za Bombu (strip stil): bomba sa licem koje se sve više plaši, fitilj koji gori i varnice.
// Čist SVG + CSS (css/games-a.css, „ANIMACIJE“) — radi na TV-u, telefonu i tabli online sobe.
import { bits, burst } from './a-fx.js';

const FUSE = 'M171 70 C 172 44, 210 58, 208 30 C 207 6, 168 16, 174 -8 C 178 -22, 198 -24, 206 -12';

// Bomba: `heat` 0–3 bira lice (opušteno → zabrinuto → uplašeno → panika), dužinu fitilja i usijanje.
// Fitilj se skraćuje SAMO sa „vrućinom“ (koja je ionako javna) — pravu dužinu fitilja ne odaje.
export function bombArt({ heat = 0, cls = '' } = {}) {
  const h = Math.max(0, Math.min(3, Number(heat) || 0));
  return `
    <svg class="bomb-art h${h} ${cls}" viewBox="0 -30 240 280" aria-hidden="true">
      <path class="bm-fuse-ink" d="${FUSE}" pathLength="100"/>
      <path class="bm-fuse" d="${FUSE}" pathLength="100"/>
      <g transform="translate(160 86) rotate(40)">
        <rect class="bm-cap" x="-23" y="-16" width="46" height="32" rx="7"/>
        <rect class="bm-shade" x="7" y="-13" width="13" height="26" rx="5"/>
      </g>
      <circle class="bm-body" cx="108" cy="152" r="84"/>
      <circle class="bm-hot" cx="108" cy="152" r="80.5"/>
      <path class="bm-shade" d="M159.7 90.3 A80.5 80.5 0 0 1 56.3 213.7 Q176 214 159.7 90.3 Z"/>
      <ellipse class="bm-shine" cx="64" cy="104" rx="13" ry="26" transform="rotate(38 64 104)"/>
      <circle class="bm-shine" cx="44" cy="138" r="5.5"/>
      <g class="bm-face f0">
        <ellipse class="f-white" cx="80" cy="148" rx="15" ry="16"/><ellipse class="f-white" cx="132" cy="148" rx="15" ry="16"/>
        <circle class="f-pupil" cx="86" cy="150" r="6.5"/><circle class="f-pupil" cx="138" cy="150" r="6.5"/>
        <path class="f-lid" d="M62 147 A18 19 0 0 1 98 147 Z"/><path class="f-lid" d="M114 147 A18 19 0 0 1 150 147 Z"/>
        <path class="f-line" d="M88 184 Q110 198 128 178"/>
      </g>
      <g class="bm-face f1">
        <ellipse class="f-white" cx="80" cy="146" rx="16" ry="18"/><ellipse class="f-white" cx="132" cy="146" rx="16" ry="18"/>
        <circle class="f-pupil" cx="86" cy="139" r="5.5"/><circle class="f-pupil" cx="138" cy="139" r="5.5"/>
        <path class="f-line" d="M62 124 L94 115"/><path class="f-line" d="M118 115 L150 124"/>
        <path class="f-line" d="M82 190 l8 -7 l8 7 l8 -7 l8 7 l8 -7 l8 7"/>
        <path class="f-sweat" d="M38 96 q9 15 0 22 q-9 -7 0 -22 Z"/>
      </g>
      <g class="bm-face f2">
        <circle class="f-white" cx="78" cy="144" r="19"/><circle class="f-white" cx="134" cy="144" r="19"/>
        <circle class="f-pupil" cx="81" cy="141" r="4.8"/><circle class="f-pupil" cx="137" cy="141" r="4.8"/>
        <path class="f-line" d="M56 122 L92 108"/><path class="f-line" d="M120 108 L156 122"/>
        <rect class="f-teeth" x="82" y="176" width="50" height="24" rx="8"/>
        <path class="f-tline" d="M82 188 H132 M95 177 V199 M107 177 V199 M119 177 V199"/>
        <path class="f-sweat" d="M36 92 q9 15 0 22 q-9 -7 0 -22 Z"/><path class="f-sweat" d="M182 150 q8 13 0 19 q-8 -6 0 -19 Z"/>
      </g>
      <g class="bm-face f3">
        <circle class="f-white" cx="76" cy="140" r="22"/><circle class="f-white" cx="138" cy="140" r="22"/>
        <g class="f-shiver"><circle class="f-pupil" cx="78" cy="138" r="4.2"/><circle class="f-pupil" cx="140" cy="138" r="4.2"/></g>
        <path class="f-line" d="M50 116 L92 100"/><path class="f-line" d="M122 100 L164 116"/>
        <ellipse class="f-mouth" cx="107" cy="193" rx="19" ry="23"/>
        <ellipse class="f-tongue" cx="107" cy="205" rx="10" ry="8"/>
        <path class="f-sweat" d="M34 90 q9 15 0 22 q-9 -7 0 -22 Z"/><path class="f-sweat" d="M184 146 q8 13 0 19 q-8 -6 0 -19 Z"/><path class="f-sweat" d="M22 150 q7 12 0 18 q-7 -6 0 -18 Z"/>
      </g>
      <g class="bm-spark">
        <g class="bm-fly">${[20, 75, 130, 200, 250, 315].map((a, i) => `<circle r="${i % 2 ? 4.5 : 6}" style="--a:${a}deg;--k:${i}"/>`).join('')}</g>
        <g class="bm-flick">
          <polygon class="sp-out" points="0,-24 6,-8 22,-12 11,1 20,16 4,11 -2,26 -8,10 -24,12 -13,-1 -19,-17 -5,-9"/>
          <polygon class="sp-in" points="0,-13 4,-4 12,-6 6,1 10,9 2,6 -1,14 -5,5 -13,6 -7,-1 -10,-9 -3,-5"/>
          <circle class="sp-core" r="4"/>
        </g>
      </g>
    </svg>`;
}

// 💥 „BUM!“: stripovska eksplozija sa rečju, krhotine bombe, dim.
export function boomArt(word = 'BUM!') {
  return `
    <div class="boom-art" aria-hidden="true">
      <span class="boom-smoke">${[0, 1, 2, 3, 4, 5, 6, 7].map((k) => `<i style="--k:${k}"></i>`).join('')}</span>
      ${bits(16, { cls: 'boom-bits', near: 3, far: 7 })}
      <span class="boom-word">${burst(word, { cls: 'boom' })}</span>
    </div>`;
}

// Čađavo lice žrtve: avatar pocrneo, kosa se dimi.
export function sootFace(avatar) {
  return `<span class="soot-face"><span class="sf-av">${avatar}</span><span class="sf-smoke" aria-hidden="true"><i></i><i></i><i></i></span></span>`;
}

// Mali „klik“ kad se zadatak reši (telefon).
export function snapArt(word) {
  return `<div class="bomb-snap" aria-hidden="true">${bits(8, { cls: 'snap-bits', near: 2, far: 4 })}${burst(word, { cls: 'snap', points: 11 })}</div>`;
}
