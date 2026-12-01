// 🔫 Vodeni pištolj — crteži: pištolj sa burencetom (komore se okreću), okidač, mlaz, pokvašena meta.
// Burence: --rot (ugao do komore na redu) i --step (ugao jedne komore) na <svg>; stanje je klasa na omotaču.
import { bits, burstWord } from './c1fx.js';

// chambers: broj komora · pulls: koliko je već okinuto · wet: [indeksi sa vodom] (tek kad se otkrije)
export function pistolArt({ chambers = 6, pulls = 0, wet = null } = {}) {
  const step = 360 / chambers;
  const holes = Array.from({ length: chambers }, (_, i) => {
    const a = ((-90 + i * step) * Math.PI) / 180;
    const cls = wet?.includes(i) ? (i === pulls ? 'wet' : 'wet2') : i < pulls ? 'used' : '';
    return `<circle class="sq-hole ${cls}" cx="${(150 + Math.cos(a) * 29).toFixed(1)}" cy="${(96 + Math.sin(a) * 29).toFixed(1)}" r="${chambers > 6 ? 8 : 9.5}"/>`;
  }).join('');
  return `
    <svg class="c1-art sq-gun" viewBox="0 0 340 220" style="--rot:${(-pulls * step).toFixed(1)}deg;--step:${step.toFixed(1)}deg" aria-hidden="true">
      <g class="sq-jet"><path class="k" fill="#5cc8ff" d="M318 70 L500 30 Q548 82 500 134 L318 96 Z"/><path fill="#fff" opacity=".7" d="M330 78 L490 52 L492 64 L330 84 Z"/></g>
      <path class="k" fill="#e06a00" d="M82 128 L134 128 L122 206 Q120 214 110 214 L74 214 Q64 214 66 204 Z"/>
      <path class="kl thin" d="M84 150 L126 150 M81 170 L123 170 M78 190 L120 190"/>
      <path class="kl" d="M134 130 Q140 170 182 164 Q200 160 196 132"/>
      <g class="sq-trigger"><path class="k" fill="#ff2d2d" d="M150 128 L164 128 Q166 148 154 156 Q148 150 150 128 Z"/></g>
      <path class="k" fill="#8fd0ff" d="M76 24 Q76 12 90 12 L150 12 Q164 12 164 26 L164 56 L76 56 Z"/>
      <path class="sq-water" fill="#3b82f6" d="M79 34 q10 -6 20 0 t20 0 t20 0 t22 0 V56 H79 Z"/>
      <path class="k" fill="none" d="M76 24 Q76 12 90 12 L150 12 Q164 12 164 26 L164 56 L76 56 Z"/>
      <path class="k" fill="#ffe600" d="M104 2 h32 v12 h-32 Z"/>
      <path class="k" fill="#ff8a00" d="M56 70 Q56 52 74 52 L290 56 Q302 56 302 68 L302 100 Q302 110 290 110 L214 112 Q204 134 180 134 L78 134 Q56 134 56 112 Z"/>
      <path class="sh" d="M60 108 Q62 130 80 131 L180 131 Q200 130 210 110 L290 107 Q300 106 300 96 L300 86 Q250 100 160 100 Q100 100 60 108 Z"/>
      <path class="hi" d="M212 62 L286 64 L286 70 L212 68 Z"/>
      <path class="k" fill="#ffe600" d="M300 60 h20 q8 0 8 8 v30 q0 8 -8 8 h-20 Z"/>
      <circle class="k" cx="150" cy="96" r="50" fill="#111118"/>
      <g class="sq-drum">
        <circle class="k" cx="150" cy="96" r="44" fill="#fff"/>
        ${holes}
        <circle cx="150" cy="96" r="6" fill="#111118"/>
      </g>
      <path class="k" fill="#ff2d2d" d="M142 38 L158 38 L150 54 Z"/>
    </svg>`;
}

// Scena: pištolj nišani u igrača. state: 'turn' | 'click' | 'splash' · last: 'pull' (suvo — KLIK!) | 'pass' (dodato) | ''
export function squirtScene({ gun, target = '', name = '', state = 'turn', last = '', key = '', click = 'KLIK!', splash = 'PLJAS!' } = {}) {
  const drips = '<span class="sq-drips"><i></i><i></i><i></i><i></i></span>';
  return `
    <div class="sq-scene st-${state} ${last ? `was-${last}` : ''}">
      <div class="sq-gunbox" data-key="gun-${key}">${pistolArt(gun)}${state === 'turn' && last === 'pull' ? burstWord(click, 'sq-word') : ''}</div>
      <div class="sq-target" data-key="tg-${key}">
        <b>${target}</b>${name ? `<small>${name}</small>` : ''}
        ${state === 'splash' ? `${drips}${bits(10, 'arc sq-spray', [-170, -10], [50, 130])}${burstWord(splash, 'sq-word')}` : ''}
        ${state === 'click' ? '<i class="sq-fear">💧</i><i class="sq-fear">💧</i>' : ''}
      </div>
    </div>`;
}
