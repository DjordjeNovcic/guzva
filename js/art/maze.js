// 🌀 Crteži za Lavirint (strip stil). Delovi lavirinta su u jedinicama polja (1 polje = 10),
// crtani oko (0, 0) — postavlja ih `transform` roditelja. Animacije su u css/games-c.css (deo „C2“).
import { starPath } from './c2-fx.js';

const INK = '#111118';

// 🏁 Izlaz: zelena ploča + zastavica koja se vijori. locked: žuta ploča + katanac (dok nema ključa).
export function exitProp(locked = false) {
  if (locked) {
    return `<g class="mz-exit locked">
      <rect class="mz-pad" x="-4.1" y="-4.1" width="8.2" height="8.2" rx="1.8" fill="#ffe600" stroke="${INK}" stroke-width=".7" stroke-dasharray="1.6 1.1"/>
      <g class="mz-lock"><path d="M-1.7 -.6V-2.1a1.7 1.7 0 0 1 3.4 0V-.6" fill="none" stroke="${INK}" stroke-width="1.1" stroke-linecap="round"/>
        <rect x="-2.7" y="-.9" width="5.4" height="4.3" rx="1" fill="#ff8a00" stroke="${INK}" stroke-width=".8"/>
        <circle cx="0" cy=".8" r=".7" fill="${INK}"/><path d="M0 .9V2.2" stroke="${INK}" stroke-width=".7" stroke-linecap="round"/></g>
    </g>`;
  }
  return `<g class="mz-exit">
      <rect class="mz-pad" x="-4.1" y="-4.1" width="8.2" height="8.2" rx="1.8" fill="#3dff9a" stroke="${INK}" stroke-width=".7"/>
      <rect class="mz-pad-ring" x="-4.1" y="-4.1" width="8.2" height="8.2" rx="1.8" fill="none" stroke="#3dff9a" stroke-width=".9"/>
      <g class="mz-flag"><path d="M-2.7 3.5V-3.9" stroke="${INK}" stroke-width="1" stroke-linecap="round"/>
        <g class="mz-cloth"><path d="M-2.6 -3.7Q-1 -4.7 .6 -3.7T3.8 -3.7V.1Q2.2 -.9 .6 .1T-2.6 .1Z" fill="#fff" stroke="${INK}" stroke-width=".7" stroke-linejoin="round"/>
          <path d="M-2.6 -3.7Q-1.8 -4.2 -1 -4.2V-2.3Q-1.8 -2.3 -2.6 -1.8ZM.6 -3.7Q1.4 -3.2 2.2 -3.2V-1.3Q1.4 -1.3 .6 -1.8ZM-1 -2.3Q-.2 -2.3 .6 -1.8V.1Q-.2 -.4 -1 -.4ZM2.2 -1.3Q3 -1.3 3.8 -1.8V.1Q3 -.4 2.2 -.4Z" fill="${INK}"/></g></g>
    </g>`;
}

// 🔑 Ključ (vrti se kao novčić i poskakuje).
export function keyProp() {
  return `<g class="mz-key"><ellipse class="mz-key-sh" cx="0" cy="3.6" rx="2.6" ry=".7" fill="${INK}" opacity=".22"/>
    <g class="mz-key-in"><path d="M-.3 -.75H3.7V1.7H2.7V.75H1.9V1.5H1V.75H-.3Z" fill="#ffd000" stroke="${INK}" stroke-width=".7" stroke-linejoin="round"/>
      <circle cx="-1.9" cy="0" r="2" fill="#ffd000" stroke="${INK}" stroke-width=".7"/><circle cx="-2.1" cy="0" r=".75" fill="${INK}"/>
      <path d="M-3.2 -.9A1.6 1.6 0 0 1 -1.6 -1.5" fill="none" stroke="#fff" stroke-width=".5" stroke-linecap="round"/></g>
    <path class="mz-twinkle" d="${starPath(3, -3, 1.3, 0.45)}" fill="#fff" stroke="${INK}" stroke-width=".3"/></g>`;
}

// 🟣 Portal: ljubičasti vrtlog.
export function portalProp(i = 0) {
  return `<g class="mz-portal p${i}"><circle r="3.9" fill="#b44dff" stroke="${INK}" stroke-width=".8"/>
    <g class="mz-swirl"><path d="M0 0C1.4 -1.4 3 -.2 2.2 1.6C1.2 3.6 -2.6 3.2 -3 .2C-3.2 -2 -1.2 -3.4 .8 -3.1" fill="none" stroke="#f3e0ff" stroke-width=".9" stroke-linecap="round"/>
      <path d="M0 0C-1.2 1.2 -2.2 .2 -1.6 -1" fill="none" stroke="#f3e0ff" stroke-width=".7" stroke-linecap="round"/></g>
    <circle r="1" fill="#3a0d66"/><circle class="mz-portal-ring" r="3.9" fill="none" stroke="#e3c2ff" stroke-width=".6"/></g>`;
}

// Kuglica igrača na TV-u (i tuđe kuglice na telefonu): beli „balončić“ sa avatarom; medal: mesto na cilju (0 = prvi).
export function avatarBall(label, { medal = -1 } = {}) {
  const colors = ['#ffd000', '#d5dbe8', '#e9934a'];
  return `<g class="mz-ball-in"><ellipse cx=".3" cy="3.7" rx="3" ry=".8" fill="${INK}" opacity=".22"/>
    <circle r="4" fill="#fff" stroke="${INK}" stroke-width=".8"/><path d="M2.2 -3A3.9 3.9 0 0 1 2.2 3A5 5 0 0 0 2.2 -3Z" fill="${INK}" opacity=".13"/>
    <text y="2" font-size="5.6" text-anchor="middle">${label}</text>
    ${medal >= 0 ? `<g transform="translate(3.4 -3.4)"><g class="mz-medal"><circle r="2.4" fill="${colors[medal] ?? '#fff'}" stroke="${INK}" stroke-width=".6"/><text y="1" font-size="2.9" font-weight="900" text-anchor="middle" fill="${INK}" font-family="system-ui,sans-serif">${medal + 1}</text></g></g>` : ''}</g>`;
}

// Moja kuglica (telefon): žuti lik sa očima koje gledaju kuda ide.
export function meBall() {
  return `<g class="mz-me-in"><ellipse cx=".3" cy="3.6" rx="3" ry=".8" fill="${INK}" opacity=".25"/>
    <circle r="3.9" fill="#ffe600" stroke="${INK}" stroke-width=".9"/><path d="M2.1 -3A3.8 3.8 0 0 1 2.1 3A5 5 0 0 0 2.1 -3Z" fill="${INK}" opacity=".16"/>
    <ellipse cx="-1.9" cy="-2.1" rx=".9" ry=".5" fill="#fff" opacity=".8" transform="rotate(-35 -1.9 -2.1)"/>
    <g class="mz-eyes"><ellipse cx="-1.3" cy="-.4" rx="1.15" ry="1.4" fill="#fff" stroke="${INK}" stroke-width=".45"/><ellipse cx="1.3" cy="-.4" rx="1.15" ry="1.4" fill="#fff" stroke="${INK}" stroke-width=".45"/>
      <g class="mz-pup"><circle cx="-1.3" cy="-.4" r=".55" fill="${INK}"/><circle cx="1.3" cy="-.4" r=".55" fill="${INK}"/></g></g>
    <path d="M-1 1.8Q0 2.6 1 1.8" fill="none" stroke="${INK}" stroke-width=".5" stroke-linecap="round"/></g>`;
}

// 🎆 Vatromet na cilju (svaki novi stigli = nov prasak).
export function fireworks(n = 12) {
  const colors = ['#ffe600', '#ff2d2d', '#fff', '#3dff9a'];
  const bits = Array.from({ length: n }, (_, i) => `<circle r="${i % 3 ? 0.8 : 1.1}" fill="${colors[i % 4]}" stroke="${INK}" stroke-width=".3" style="--a:${Math.round((360 / n) * i + (i % 2 ? 8 : -6))}deg;--d:${9 + ((i * 7) % 6)}px"/>`).join('');
  return `<g class="mz-fw"><circle class="mz-fw-ring" r="5" fill="none" stroke="#fff" stroke-width="1"/><path class="mz-fw-star" d="${starPath(0, 0, 6.5, 3.4)}" fill="#ffe600" stroke="${INK}" stroke-width=".6" stroke-linejoin="round"/>${bits}</g>`;
}

// ---------------------------------------------------------------------------
// Samostalni crteži (telefon): zastava, medalja, tužna kuglica.
// ---------------------------------------------------------------------------

// 🏁 Velika zastava koja se vijori.
export function flagArt() {
  return `<svg class="maze-art flag-art" viewBox="0 0 200 200" aria-hidden="true">
    <ellipse cx="62" cy="186" rx="34" ry="8" fill="${INK}" opacity=".25"/>
    <path d="M56 186V22" stroke="${INK}" stroke-width="13" stroke-linecap="round"/><path d="M56 186V22" stroke="#d5dbe8" stroke-width="5" stroke-linecap="round"/>
    <circle cx="56" cy="20" r="11" fill="#ffd000" stroke="${INK}" stroke-width="6"/>
    <g class="fa-cloth"><path d="M60 34Q92 14 124 34T188 34V110Q156 90 124 110T60 110Z" fill="#fff" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
      <path d="M60 34Q76 24 92 24V62Q76 62 60 72ZM124 34Q140 44 156 44V82Q140 82 124 72ZM92 62Q108 62 124 72V110Q108 100 92 100ZM156 82Q172 82 188 72V110Q172 100 156 100Z" fill="${INK}"/>
      <path d="M150 28Q170 40 186 30V52Q170 60 150 48Z" fill="${INK}" opacity=".12"/></g>
  </svg>`;
}

// 🥇 Medalja sa mestom (0 = zlato, 1 = srebro, 2 = bronza, ostalo plava).
export function medalArt(place = 0) {
  const [c, d] = [['#ffd000', '#e09a00'], ['#dfe5f0', '#9aa6bd'], ['#f0a35c', '#b8632a']][place] ?? ['#7fb2ff', '#2f6bff'];
  return `<svg class="maze-art medal-art" viewBox="0 0 200 220" aria-hidden="true">
    <path d="M58 8H98L118 78H78Z" fill="#ff2d2d" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M142 8H102L82 78H122Z" fill="#1746d1" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
    <g class="md-disc"><circle cx="100" cy="134" r="72" fill="${c}" stroke="${INK}" stroke-width="8"/><circle cx="100" cy="134" r="52" fill="none" stroke="${d}" stroke-width="7"/>
      <path d="M146 80A72 72 0 0 1 146 188A90 90 0 0 0 146 80Z" fill="${INK}" opacity=".16"/><ellipse cx="62" cy="96" rx="9" ry="18" fill="#fff" opacity=".7" transform="rotate(38 62 96)"/>
      <text x="100" y="162" font-size="78" font-weight="900" text-anchor="middle" fill="${INK}" font-family="system-ui,sans-serif">${place + 1}</text></g>
    <path class="md-twinkle" d="${starPath(170, 58, 26, 10)}" fill="#fff" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
  </svg>`;
}

// Kuglica sa licem (mood: '' vesela, 'sad' nije stigla, 'dizzy' zavrtelo joj se).
export function ballArt({ mood = '' } = {}) {
  const face = mood === 'sad'
    ? `<ellipse cx="72" cy="96" rx="15" ry="18" fill="#fff" stroke="${INK}" stroke-width="6"/><ellipse cx="128" cy="96" rx="15" ry="18" fill="#fff" stroke="${INK}" stroke-width="6"/><circle cx="74" cy="104" r="7" fill="${INK}"/><circle cx="126" cy="104" r="7" fill="${INK}"/>
       <path d="M52 76L88 66M148 76L112 66" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M76 150Q100 130 124 150" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
       <path class="ba-tear" d="M150 112q9 16 0 23q-9 -7 0 -23Z" fill="#7fd4ff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`
    : `<ellipse cx="72" cy="94" rx="15" ry="19" fill="#fff" stroke="${INK}" stroke-width="6"/><ellipse cx="128" cy="94" rx="15" ry="19" fill="#fff" stroke="${INK}" stroke-width="6"/><circle cx="76" cy="96" r="8" fill="${INK}"/><circle cx="132" cy="96" r="8" fill="${INK}"/>
       <path d="M70 136Q100 166 130 136Z" fill="#5a0c0c" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>`;
  return `<svg class="maze-art ball-art ${mood}" viewBox="0 0 200 200" aria-hidden="true">
    <ellipse cx="104" cy="188" rx="58" ry="9" fill="${INK}" opacity=".25"/>
    <circle cx="100" cy="100" r="84" fill="#ffe600" stroke="${INK}" stroke-width="8"/><path d="M150 34A84 84 0 0 1 150 166A108 108 0 0 0 150 34Z" fill="${INK}" opacity=".16"/>
    <ellipse cx="54" cy="52" rx="11" ry="22" fill="#fff" opacity=".7" transform="rotate(40 54 52)"/>${face}
  </svg>`;
}
