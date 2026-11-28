// Kratki zvuci na telefonu (u online režimu nema TV-a koji pušta zvuk).
// Browser dozvoljava zvuk tek posle prvog dodira, pa `unlock()` zovemo na svaki dodir.
let audio = null;

export function unlock() {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch { audio = null; }
}

const TONES = {
  fake: [[180, 0.18]],
  go: [[880, 0.12], [1320, 0.2]],
  bang: [[160, 0.08], [90, 0.25]],
  tick: [[1500, 0.025]],
};

export function beep(kind) {
  if (!audio || audio.state !== 'running') return;
  let t = audio.currentTime;
  for (const [freq, len] of TONES[kind] ?? []) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'square';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + len);
    t += len * 0.9;
  }
}
