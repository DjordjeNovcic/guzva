// 📡 Glas preko baze — rezerva kad telefoni ne mogu direktno da se povežu (različite mreže,
// mobilni podaci). Zvuk sa mikrofona se seče na komade od ~0,4 s, sažme (8 kHz, IMA ADPCM —
// 4 KB u sekundi) i šalje kroz Firebase direktno u „sanduče“ drugog telefona.
// Šalje se samo dok neko priča. Dok se pušta tuđi glas, ne šaljemo (inače bi se zvuk iz
// zvučnika vraćao kao eho) — pa je pomalo kao voki-toki, sa ~0,5–1 s kašnjenja.

const RATE = 8000; // uzoraka u sekundi koje šaljemo
const CHUNK_SAMPLES = 3200; // 0,4 s
const PLAY_RATE = 24000; // neki telefoni ne puštaju 8 kHz — puštamo uvećano 3×
const SPEAK_LEVEL = 0.02; // jačina od koje smatramo da neko priča
const HANG_MS = 700; // još malo posle poslednje reči, da se ne odseče kraj

// --- IMA ADPCM (4 bita po uzorku) ------------------------------------------------
const STEPS = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767];
const INDEX = [-1, -1, -1, -1, 2, 4, 6, 8];
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

function step(code, pred, index) {
  const s = STEPS[index];
  let diff = s >> 3;
  if (code & 4) diff += s;
  if (code & 2) diff += s >> 1;
  if (code & 1) diff += s >> 2;
  pred = clamp(code & 8 ? pred - diff : pred + diff, -32768, 32767);
  return [pred, clamp(index + INDEX[code & 7], 0, 88)];
}

// Int16 uzorci → bajtovi: [pred lo, pred hi, index, 4-bitni kodovi...]
export function encode(samples) {
  const out = new Uint8Array(3 + Math.ceil(samples.length / 2));
  let pred = samples[0] ?? 0;
  let index = 20;
  out[0] = pred & 255; out[1] = (pred >> 8) & 255; out[2] = index;
  for (let i = 0; i < samples.length; i++) {
    const s = STEPS[index];
    let diff = samples[i] - pred;
    let code = 0;
    if (diff < 0) { code = 8; diff = -diff; }
    if (diff >= s) { code |= 4; diff -= s; }
    if (diff >= s >> 1) { code |= 2; diff -= s >> 1; }
    if (diff >= s >> 2) code |= 1;
    [pred, index] = step(code, pred, index);
    out[3 + (i >> 1)] |= i & 1 ? code << 4 : code;
  }
  return out;
}

export function decode(bytes, count) {
  const out = new Float32Array(count);
  let pred = (bytes[0] | (bytes[1] << 8)) << 16 >> 16;
  let index = clamp(bytes[2], 0, 88);
  for (let i = 0; i < count; i++) {
    const b = bytes[3 + (i >> 1)] ?? 0;
    [pred, index] = step(i & 1 ? b >> 4 : b & 15, pred, index);
    out[i] = pred / 32768;
  }
  return out;
}

const toB64 = (bytes) => btoa(String.fromCharCode(...bytes));
const fromB64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

// --- slanje i puštanje ------------------------------------------------------------
// getContext() → AudioContext (zajednički sa ostatkom glasa)
// targets() → kome treba slati preko baze (oni sa kojima nema direktne veze)
// send(to, data) → pošalji komad jednom telefonu
// canTalk() → da li je sad vreme za priču (i mikrofon uključen)
export function createRelay({ getContext, targets, send, canTalk, onHeard }) {
  let source = null;
  let proc = null;
  let mute = null;
  let pending = [];
  let pos = 0; // razlomljena pozicija pri smanjivanju na 8 kHz
  let acc = 0; let accN = 0;
  let lastLoud = 0;
  let playingUntil = 0; // do kad se pušta tuđi glas (tada ne šaljemo)
  let seq = 0;
  const lanes = new Map(); // od koga → vreme sledećeg komada
  const stats = { sent: 0, heard: 0 };

  function start(stream) {
    stop();
    const ctx = getContext();
    if (!ctx || !stream) return;
    source = ctx.createMediaStreamSource(stream);
    proc = ctx.createScriptProcessor(4096, 1, 1);
    mute = ctx.createGain();
    mute.gain.value = 0;
    source.connect(proc);
    proc.connect(mute).connect(ctx.destination); // bez ovoga neki browseri ne „vrte“ obradu
    const ratio = ctx.sampleRate / RATE;
    proc.onaudioprocess = (event) => {
      const input = event.inputBuffer.getChannelData(0);
      let loud = 0;
      for (let i = 0; i < input.length; i++) {
        const v = input[i];
        if (v > loud) loud = v; else if (-v > loud) loud = -v;
        // Smanjujemo na 8 kHz prosekom (usput i malo „ublaži“ visoke tonove).
        acc += v; accN += 1; pos += 1;
        if (pos >= ratio) { pos -= ratio; pending.push(clamp(Math.round((acc / accN) * 32767), -32768, 32767)); acc = 0; accN = 0; }
      }
      const now = performance.now();
      if (loud > SPEAK_LEVEL) lastLoud = now;
      const speaking = now - lastLoud < HANG_MS && now > playingUntil && canTalk();
      if (!speaking) { pending = []; return; }
      while (pending.length >= CHUNK_SAMPLES) flush(pending.splice(0, CHUNK_SAMPLES));
    };
  }

  function flush(samples) {
    const list = targets();
    if (!list.length) return;
    const data = { n: samples.length, s: ++seq, a: toB64(encode(Int16Array.from(samples))) };
    for (const to of list) send(to, data);
    stats.sent += 1;
  }

  function stop() {
    if (proc) { proc.onaudioprocess = null; try { source.disconnect(); proc.disconnect(); mute.disconnect(); } catch { /* */ } }
    source = proc = mute = null;
    pending = [];
  }

  // Stigao komad od nekoga — pusti ga odmah iza prethodnog (mali bafer protiv seckanja).
  function receive(from, data) {
    const ctx = getContext();
    if (!ctx || !canTalk() || !data?.a) return;
    let low;
    try { low = decode(fromB64(data.a), Math.min(data.n | 0, 8000)); } catch { return; }
    const up = new Float32Array(low.length * 3);
    for (let i = 0; i < low.length; i++) {
      const a = low[i]; const b = low[i + 1] ?? a;
      up[i * 3] = a; up[i * 3 + 1] = a + (b - a) / 3; up[i * 3 + 2] = a + (2 * (b - a)) / 3;
    }
    const buffer = ctx.createBuffer(1, up.length, PLAY_RATE);
    buffer.copyToChannel ? buffer.copyToChannel(up, 0) : buffer.getChannelData(0).set(up);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    const now = ctx.currentTime;
    let at = lanes.get(from) ?? 0;
    if (at < now + 0.05 || at > now + 2) at = now + 0.25; // prvi komad ili zaostali — mali bafer
    src.start(at);
    lanes.set(from, at + buffer.duration);
    playingUntil = performance.now() + (at + buffer.duration - now) * 1000 + 250;
    stats.heard += 1;
    onHeard?.(from);
  }

  return { start, stop, receive, stats };
}
