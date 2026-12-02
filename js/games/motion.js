// 📳 Zajednički senzori za igre sa pokretom (Šampanjac, Rodeo, Pecanje, Vruć krompir).
// - shake: jedan „mućak“ (nagli pokret) — broji se pojedinačno
// - jerk:  jak trzaj
// - nagib: beta (napred/nazad) i gamma (levo/desno) iz deviceorientation
// Ako telefon nema senzore (ili je računar), igre daju dugmad/tapkanje kao zamenu.
import { L } from '../i18n.js';

export const motion = {
  ok: false,            // stigao je bar jedan pravi događaj sa senzora
  listening: false,
  needsPermission: false, // iPhone: mora dugme „Uključi senzore“
  granted: false,
  mag: 0,               // trenutna jačina pokreta (m/s², bez gravitacije)
  peak: 0,
  lastMoveAt: 0,        // kad je poslednji put bilo primetnog pokreta
  beta: 0,
  gamma: 0,
  tiltOk: false,
  // Gravitacija po osama telefona (m/s², isto na Androidu i iPhone-u): radi u svakom položaju,
  // i kad je telefon uspravan (tada beta/gamma „polude“).
  gx: 0, gy: 0, gz: 0, gravOk: false,
};
const IOS = typeof navigator !== 'undefined' && /iP(hone|ad|od)/.test(navigator.userAgent);

const SHAKE = 8;    // prag za jedan „mućak“ (m/s²)
const JERK = 13;    // prag za trzaj
const MOVE = 2.2;   // prag „pomerio se“
const GAP = 85;     // najmanji razmak između dva mućka (ms)

const handlers = new Set(); // fn(kind: 'shake' | 'jerk', strength)
export const onMotion = (fn) => { handlers.add(fn); return () => handlers.delete(fn); };
const emit = (kind, v) => handlers.forEach((fn) => { try { fn(kind, v); } catch { /* */ } });

let grav = null;
let lastShake = 0;
let above = false;

export function listenMotion() {
  if (motion.listening || typeof window === 'undefined') return;
  motion.listening = true;
  motion.needsPermission = typeof window.DeviceMotionEvent?.requestPermission === 'function';
  window.addEventListener('devicemotion', (event) => {
    const a = event.acceleration;
    const g = event.accelerationIncludingGravity;
    if (g && g.x != null) {
      // iPhone javlja suprotan znak od Androida.
      const k = IOS ? -1 : 1;
      const f = motion.gravOk ? 0.7 : 0;
      motion.gx = motion.gx * f + g.x * k * (1 - f);
      motion.gy = motion.gy * f + g.y * k * (1 - f);
      motion.gz = motion.gz * f + g.z * k * (1 - f);
      motion.gravOk = true;
    }
    let x; let y; let z;
    if (a && a.x != null) { x = a.x; y = a.y; z = a.z; } else if (g && g.x != null) {
      // Nema „čistog“ ubrzanja: gravitaciju procenimo sporim prosekom i oduzmemo je.
      grav = grav ? [grav[0] * 0.85 + g.x * 0.15, grav[1] * 0.85 + g.y * 0.15, grav[2] * 0.85 + g.z * 0.15] : [g.x, g.y, g.z];
      x = g.x - grav[0]; y = g.y - grav[1]; z = g.z - grav[2];
    } else return;
    motion.ok = true;
    const mag = Math.hypot(x, y, z);
    motion.mag = mag;
    if (mag > motion.peak) motion.peak = mag; // najjači pokret od poslednjeg čitanja (igra ga sama vraća na 0)
    const now = performance.now();
    if (mag > MOVE) motion.lastMoveAt = now;
    if (mag > SHAKE && !above && now - lastShake > GAP) {
      above = true;
      lastShake = now;
      emit('shake', mag);
      if (mag > JERK) emit('jerk', mag);
    } else if (mag < SHAKE * 0.6) above = false;
  });
  window.addEventListener('deviceorientation', (event) => {
    if (event.beta == null) return;
    motion.tiltOk = true;
    motion.beta = event.beta;
    motion.gamma = event.gamma ?? 0;
  });
}

// Zamena bez senzora: igra javi da je igrač „mućnuo“ (tap).
// Najviše ~7 tapova u sekundi — inače bi tapkanje sa dva palca bilo lakše od pravog mućkanja.
let lastFake = 0;
export const FAKE_GAP = 140;
export const fakeShake = (strength = 12) => {
  const now = performance.now();
  if (now - lastFake < FAKE_GAP) return;
  lastFake = now;
  motion.lastMoveAt = now;
  emit('shake', strength);
  emit('jerk', strength);
};

// iPhone traži dozvolu, i to baš tokom dodira (pointerup).
export const needsPerm = () => motion.needsPermission && !motion.granted;
export const permButton = () => (needsPerm()
  ? `<button class="btn primary big" data-motion="perm">🔓 ${L('Uključi senzore', 'Turn on motion sensors')}</button>` : '');
export const sensorNote = () => (needsPerm() ? ''
  : motion.ok ? '' : `<p class="muted small">${L('Bez senzora: tapkaj po ekranu umesto mućkanja.', 'No sensors: tap the screen instead of shaking.')}</p>`);

// Pozvati iz playerRelease svake igre; vraća true ako je to bio dodir na dugme za dozvolu.
export function handlePerm(pc, event) {
  if (!event?.target?.closest?.('[data-motion="perm"]')) return false;
  // Dugme nestaje samo ako je dozvola stvarno data (odbijeno/zatvoreno — može ponovo).
  const done = (res) => { motion.granted = Array.isArray(res) && res.includes('granted'); pc.render(); };
  Promise.all([
    window.DeviceMotionEvent?.requestPermission?.().catch(() => 'denied'),
    window.DeviceOrientationEvent?.requestPermission?.().catch(() => 'denied'),
  ]).then(done, () => done(null));
  return true;
}
