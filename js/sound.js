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

const TONES = {
  join: [[660, 0.07], [990, 0.09]],
  fake: [[180, 0.18]],
  go: [[880, 0.12], [1320, 0.2]],
  out: [[140, 0.25]],
  end: [[523, 0.15], [659, 0.15], [784, 0.15], [1047, 0.35]],
  tick: [[1500, 0.03]],
  pass: [[420, 0.05], [760, 0.07]],
  cash: [[988, 0.06], [1319, 0.14]],
};

export function play(kind, opts = {}) {
  if (!audio || audio.state !== 'running') return;
  if (kind === 'boom' || kind === 'bang') return boom(kind === 'bang' ? 0.5 : 1.2);
  const tones = kind === 'blip' ? [[opts.freq ?? 600, 0.03]] : TONES[kind] ?? [];
  let t = audio.currentTime;
  for (const [freq, len] of tones) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'square';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(kind === 'tick' ? 0.12 : 0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + len);
    t += len * 0.9;
  }
  return undefined;
}

// Eksplozija / pucanj: šum koji se gasi + dubok ton koji pada.
function boom(seconds) {
  const t = audio.currentTime;
  const length = Math.floor(audio.sampleRate * seconds);
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  const noise = audio.createBufferSource();
  noise.buffer = buffer;
  const noiseGain = audio.createGain();
  noiseGain.gain.value = 0.5;
  noise.connect(noiseGain).connect(audio.destination);
  noise.start(t);
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.frequency.setValueAtTime(120, t);
  osc.frequency.exponentialRampToValueAtTime(30, t + seconds * 0.7);
  gain.gain.setValueAtTime(0.4, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds * 0.75);
  osc.connect(gain).connect(audio.destination);
  osc.start(t);
  osc.stop(t + seconds);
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
