// Zvuk: kratki efekti i muzika za sobu. Sve se pravi u browseru (Web Audio), bez fajlova.
// Browser pušta zvuk tek posle prvog dodira/klika na stranici — zato `unlock()` zovemo
// na svaki dodir. Na iPhone-u zvuk ne radi kad je uključen nečujni režim (prekidač sa strane).
import { store } from './ui.js';

let audio = null;
let everRan = false; // zvuk je bar jednom proradio na ovoj stranici
let broken = false; // zvuk „zaglavljen“ (npr. posle telefonskog poziva) — napravi se nov pri sledećem dodiru
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());
export const onSoundState = (fn) => listeners.add(fn);

export function unlock() {
  if (audio?.state === 'running') everRan = true;
  try {
    // Posle poziva (posebno na iPhone-u) stari zvuk ostane „prekinut“ i ne može da se vrati —
    // tada ga bacamo i pravimo nov.
    if (audio && (broken || audio.state === 'interrupted' || audio.state === 'closed')) {
      try { audio.close(); } catch { /* */ }
      audio = null;
      clearInterval(musicTimer);
      musicTimer = null;
      musicGain = null;
      broken = false;
    }
    if (!audio) {
      audio = new (window.AudioContext || window.webkitAudioContext)();
      // Zvuk ne proradi odmah (posebno na iPhone-u) — muzika kreće čim proradi.
      audio.onstatechange = () => { if (audio?.state === 'running') { everRan = true; if (musicWanted) startMusic(); } notify(); };
    }
    if (audio.state !== 'running') {
      const ctx = audio;
      ctx.resume?.().then(() => { if (ctx.state === 'running') everRan = true; if (musicWanted) startMusic(); }).catch(() => { broken = true; });
      // Ako ni posle dodira ne proradi — sledeći dodir pravi nov zvuk.
      setTimeout(() => { if (ctx === audio && ctx.state !== 'running') { broken = true; notify(); } }, 700);
      // iPhone: zvuk se „otključava“ tek kad se nešto pusti tokom dodira — tih, prazan zvuk.
      const silent = audio.createBufferSource();
      silent.buffer = audio.createBuffer(1, 1, 22050);
      silent.connect(audio.destination);
      silent.start(0);
    }
  } catch { audio = null; }
  if (musicWanted) startMusic();
  notify();
}

// Vratili smo se u aplikaciju (npr. posle poziva) — probaj da nastaviš zvuk i bez dodira.
export function wake() {
  if (audio && audio.state !== 'running') audio.resume?.().catch(() => { broken = true; });
}

// Da li treba pokazati „tapni za zvuk“: zvuk je bio uključen, a sad ne radi.
// (Samo ako je zvuk već radio — pri prvom otvaranju stranice to nije kvar, pa se ništa ne prikazuje.)
export const needsTap = () => everRan && !!audio && audio.state !== 'running';

export const isRunning = () => audio?.state === 'running';

// ---------------------------------------------------------------------------
// Efekti. Sve se pravi u browseru (oscilatori + šum), ali svaki zvuk ima svoju „boju“:
// zvono, novčić, zujalica, fijuk, doboš, fanfare… a ne isti „bip“.
// ---------------------------------------------------------------------------

let master = null;
function out() {
  if (master && master.context === audio) return master;
  const comp = audio.createDynamicsCompressor(); // da glasni zvuci ne „krče“
  comp.threshold.value = -14; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.2;
  master = audio.createGain();
  master.gain.value = 0.9;
  master.connect(comp).connect(audio.destination);
  return master;
}

// Ton: tip talasa, početna i krajnja frekvencija, trajanje, jačina.
function tone({ type = 'sine', f, f2, at = 0, dur = 0.15, vol = 0.2, attack = 0.005, cut }) {
  const t = audio.currentTime + at;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f, t);
  if (f2) osc.frequency.exponentialRampToValueAtTime(f2, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node = osc;
  if (cut) { const lp = audio.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cut; node = osc.connect(lp); }
  node.connect(gain).connect(out());
  osc.start(t);
  osc.stop(t + dur + 0.03);
}

let noiseBuf = null;
// Šum kroz filter: fijuk, doboš, aplauz, eksplozija.
function noise({ at = 0, dur = 0.2, vol = 0.2, type = 'bandpass', f = 1000, f2, q = 1, attack = 0.005 }) {
  const t = audio.currentTime + at;
  if (!noiseBuf || noiseBuf.sampleRate !== audio.sampleRate) {
    noiseBuf = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = audio.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const filter = audio.createBiquadFilter();
  filter.type = type; filter.Q.value = q;
  filter.frequency.setValueAtTime(f, t);
  if (f2) filter.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(gain).connect(out());
  src.start(t, Math.random());
  src.stop(t + dur + 0.03);
}

const N = { C4: 262, E4: 330, G4: 392, C5: 523, D5: 587, E5: 659, G5: 784, A5: 880, C6: 1047, E6: 1319, G6: 1568 };
const chord = (notes, o) => notes.forEach((f) => tone({ ...o, f }));

const SOUNDS = {
  // neko je ušao u sobu — „blup“
  join() { tone({ f: 420, f2: 980, dur: 0.13, vol: 0.34 }); tone({ f: 1320, at: 0.11, dur: 0.16, vol: 0.24 }); },
  // start runde / pravi signal — svetao akord
  go() {
    chord([N.E5, N.A5], { type: 'triangle', dur: 0.1, vol: 0.2 });
    chord([N.A5, N.E6, 1760], { type: 'triangle', at: 0.1, dur: 0.32, vol: 0.2 });
    noise({ type: 'highpass', f: 6000, dur: 0.06, vol: 0.08 });
  },
  // greška / ispadanje — „va-vaa“
  out() {
    tone({ type: 'sawtooth', f: 311, f2: 233, dur: 0.2, vol: 0.2, cut: 1100 });
    tone({ type: 'sawtooth', f: 233, f2: 104, at: 0.2, dur: 0.42, vol: 0.2, cut: 900 });
  },
  // lažni signal — zujalica
  fake() { tone({ type: 'square', f: 112, dur: 0.3, vol: 0.2, cut: 800 }); tone({ type: 'square', f: 119, dur: 0.3, vol: 0.2, cut: 800 }); },
  // kraj runde — kratke fanfare
  end() {
    [N.C5, N.E5, N.G5].forEach((f, i) => tone({ type: 'triangle', f, at: i * 0.1, dur: 0.14, vol: 0.2 }));
    chord([N.C5, N.E5, N.G5, N.C6], { type: 'triangle', at: 0.32, dur: 0.55, vol: 0.16 });
    tone({ f: N.C6 * 2, at: 0.32, dur: 0.5, vol: 0.06 });
  },
  // kraj žurke — velike fanfare + aplauz
  win() {
    [N.G4, N.C5, N.E5, N.G5, N.E5, N.G5].forEach((f, i) => tone({ type: 'sawtooth', f, at: i * 0.11, dur: 0.14, vol: 0.14, cut: 2600 }));
    chord([N.C5, N.E5, N.G5, N.C6, N.E6], { type: 'triangle', at: 0.7, dur: 1.3, vol: 0.14 });
    tone({ type: 'sawtooth', f: N.C4 / 2, at: 0.7, dur: 1.1, vol: 0.16, cut: 600 });
    noise({ type: 'highpass', f: 5000, at: 0.7, dur: 1.2, vol: 0.12, attack: 0.01 }); // činela
    for (let i = 0; i < 46; i++) noise({ type: 'bandpass', f: 1400 + Math.random() * 2400, q: 1.2, at: 0.9 + Math.random() * 2.4, dur: 0.05 + Math.random() * 0.05, vol: 0.05 + Math.random() * 0.07 });
  },
  // otkucaj — drveni „tok“
  tick() { tone({ f: 1250, f2: 760, dur: 0.035, vol: 0.3 }); noise({ type: 'bandpass', f: 2600, q: 3, dur: 0.02, vol: 0.2 }); },
  // odgovor poslat / bacanje — fijuk
  pass() { noise({ type: 'bandpass', f: 500, f2: 3200, q: 2.5, dur: 0.16, vol: 0.5 }); tone({ f: 620, f2: 1100, at: 0.02, dur: 0.1, vol: 0.18 }); },
  // poeni / ulov — novčić
  cash() { tone({ f: N.E6, dur: 0.09, vol: 0.28 }); tone({ f: 1976, at: 0.08, dur: 0.42, vol: 0.28 }); tone({ f: 3951, at: 0.08, dur: 0.3, vol: 0.05 }); },
  // dodir dugmeta
  tap() { tone({ f: 880, f2: 560, dur: 0.035, vol: 0.09 }); },
  // „Spreman“ — zvonce
  ready() { tone({ f: N.G6, dur: 0.25, vol: 0.22 }); tone({ f: 2093, at: 0.07, dur: 0.35, vol: 0.2 }); },
  // odbrojavanje 3-2-1
  count() { tone({ type: 'triangle', f: 660, dur: 0.14, vol: 0.34 }); tone({ f: 1320, dur: 0.1, vol: 0.1 }); },
  // najava nove igre — fijuk pa udar
  intro() {
    noise({ type: 'bandpass', f: 300, f2: 5000, q: 1.5, dur: 0.38, vol: 0.18, attack: 0.2 });
    chord([196, 294], { type: 'sawtooth', at: 0.36, dur: 0.5, vol: 0.2, cut: 1400 });
    chord([N.G5, N.D5 * 2], { type: 'triangle', at: 0.36, dur: 0.45, vol: 0.14 });
    noise({ type: 'lowpass', f: 900, f2: 120, at: 0.36, dur: 0.3, vol: 0.3 });
  },
  // doboš pred postolje
  drum() {
    for (let i = 0; i < 22; i++) noise({ type: 'bandpass', f: 320, q: 1.2, at: i * 0.045, dur: 0.05, vol: 0.6 + i * 0.03 });
    noise({ type: 'highpass', f: 4500, at: 1.0, dur: 0.9, vol: 0.16, attack: 0.01 });
    tone({ f: 82, f2: 50, at: 1.0, dur: 0.4, vol: 0.3 });
  },
};

// Eksplozija / pucanj: šum čija se „dubina“ spušta + dubok udar.
function boom(seconds) {
  noise({ type: 'lowpass', f: 5200, f2: 140, dur: seconds, vol: 0.6, attack: 0.002 });
  tone({ f: 150, f2: 32, dur: seconds * 0.8, vol: 0.5 });
  if (seconds > 1) for (let i = 0; i < 9; i++) noise({ type: 'bandpass', f: 600 + Math.random() * 1500, q: 2, at: 0.15 + Math.random() * 0.8, dur: 0.06, vol: 0.12 }); // krhotine
  else noise({ type: 'highpass', f: 3000, dur: 0.05, vol: 0.3 }); // prasak pucnja
}

export function play(kind, opts = {}) {
  if (!audio || audio.state !== 'running') return undefined;
  try {
    if (kind === 'boom' || kind === 'bang') boom(kind === 'bang' ? 0.5 : 1.3);
    else if (kind === 'blip') tone({ type: 'triangle', f: opts.freq ?? 600, dur: 0.06, vol: 0.16 });
    else SOUNDS[kind]?.();
  } catch { /* zvuk nije presudan */ }
  return undefined;
}

// ---------------------------------------------------------------------------
// Muzika za sobu: vesela petlja od 4 takta (melodija + bas + čin-čin), ~118 BPM.
// ---------------------------------------------------------------------------

const BPM = 118;
const STEP = 60 / BPM / 2; // osmina
// Melodija po osminama (MIDI broj, 0 = pauza), 4 takta × 8.
const MELODY = [
  72, 0, 76, 79, 76, 0, 74, 72, 74, 0, 77, 81, 79, 77, 76, 74,
  72, 0, 76, 79, 84, 0, 81, 79, 77, 76, 74, 72, 71, 0, 72, 0,
];
const BASS = [48, 48, 55, 55, 50, 50, 53, 53, 48, 48, 57, 57, 53, 55, 48, 43];
const midi = (n) => 440 * 2 ** ((n - 69) / 12);

let musicWanted = false;
let musicTimer = null;
let nextTime = 0;
let stepIndex = 0;
let musicGain = null;
let ducked = false;
const MUSIC_VOLUME = 0.05;
const DUCKED_VOLUME = 0.012; // kad je uključen glas — muzika tiho u pozadini

export const musicVolume = () => (musicGain ? musicGain.gain.value : 0);

// Utišaj muziku dok se razgovara (glas), pa je vrati kad se glas isključi.
export function setMusicDucked(on) {
  ducked = on;
  if (musicGain && audio) musicGain.gain.setTargetAtTime(on ? DUCKED_VOLUME : MUSIC_VOLUME, audio.currentTime, 0.3);
}

export const musicMuted = () => store.get('ludnica:music') === 'off';

export function setMusicMuted(muted) {
  store.set('ludnica:music', muted ? 'off' : 'on');
  if (muted) stopMusic(true);
  else if (musicWanted) startMusic();
}

export function startMusic() {
  musicWanted = true;
  if (musicMuted() || musicTimer || !audio || audio.state !== 'running') return;
  musicGain = audio.createGain();
  musicGain.gain.value = ducked ? DUCKED_VOLUME : MUSIC_VOLUME;
  musicGain.connect(audio.destination);
  nextTime = audio.currentTime + 0.05;
  stepIndex = 0;
  musicTimer = setInterval(schedule, 60);
}

export function stopMusic(keepWanted = false) {
  if (!keepWanted) musicWanted = false;
  clearInterval(musicTimer);
  musicTimer = null;
  if (musicGain && audio) {
    musicGain.gain.setTargetAtTime(0, audio.currentTime, 0.1);
    const old = musicGain;
    setTimeout(() => old.disconnect(), 600);
  }
  musicGain = null;
}

function note(freq, at, len, type, volume) {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + len);
  osc.connect(gain).connect(musicGain);
  osc.start(at);
  osc.stop(at + len + 0.02);
}

function hat(at) {
  const length = Math.floor(audio.sampleRate * 0.03);
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const src = audio.createBufferSource();
  const gain = audio.createGain();
  gain.gain.value = 0.35;
  src.buffer = buffer;
  src.connect(gain).connect(musicGain);
  src.start(at);
}

function schedule() {
  if (!musicGain) return;
  while (nextTime < audio.currentTime + 0.25) {
    const i = stepIndex % MELODY.length;
    if (MELODY[i]) note(midi(MELODY[i]), nextTime, STEP * 0.9, 'square', 0.5);
    if (i % 2 === 0) note(midi(BASS[(i / 2) % BASS.length]), nextTime, STEP * 1.8, 'triangle', 0.9);
    if (i % 2 === 1) hat(nextTime);
    nextTime += STEP;
    stepIndex += 1;
  }
}
