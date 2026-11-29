// 🎙️ Glas u online sobi: svako sa svakim (WebRTC), zvuk ide direktno telefon ↔ telefon.
// „Upoznavanje“ telefona (signalizacija) ide preko glavnog ekrana kao obične poruke (`rtc`),
// iseckano na delove jer su opisi veze (SDP) dugački.
// Jedno dugme: glas uključen = mikrofon + zvuk drugih. Čujete se u sobi, dok se čitaju
// pravila (pre „Spreman“) i između igara; dok igra traje, sve je utišano.
import { turnConfig } from './turn-config.js';

const STUN = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
let ICE = STUN;
let relayReady = null;

// Relej (TURN) — ako je podešen u turn-config.js. Pita se jednom, kad neko uključi glas.
function loadRelay() {
  const { meteredApp, meteredKey } = turnConfig;
  if (!meteredApp || !meteredKey) return Promise.resolve(false);
  relayReady ??= fetch(`https://${meteredApp}.metered.live/api/v1/turn/credentials?apiKey=${encodeURIComponent(meteredKey)}`)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
    .then((servers) => { if (Array.isArray(servers) && servers.length) ICE = [...STUN, ...servers]; return true; })
    .catch(() => { relayReady = null; return false; });
  return relayReady;
}
export const hasRelay = () => ICE !== STUN;
const CHUNK = 2800;

export function createVoice({ myId, send, onChange }) {
  const peers = new Map(); // id → { pc, audio, analyser, level, state }
  const inbox = new Map(); // delovi poruka u prijemu
  let stream = null;
  let enabled = false;
  let talkTime = true; // da li je sad vreme za priču (soba, pravila, između igara)
  let error = '';
  let actx = null;
  let levelTimer = null;
  let msgSeq = 0;
  let watchdog = null;
  // Zvučnici drugih — u stranici (sakriveni), jer neki telefoni ne puštaju „lebdeći“ <audio>.
  const speakers = document.createElement('div');
  speakers.hidden = true;
  document.body.append(speakers);

  const apply = () => {
    stream?.getAudioTracks().forEach((t) => { t.enabled = enabled && talkTime; });
    peers.forEach((p) => { if (p.audio) p.audio.muted = !talkTime; });
  };

  // --- signalizacija -------------------------------------------------------
  function signal(to, data) {
    const text = JSON.stringify(data);
    const id = `${myId}.${++msgSeq}`;
    const n = Math.ceil(text.length / CHUNK);
    for (let i = 0; i < n; i++) send({ to, id, i, n, part: text.slice(i * CHUNK, (i + 1) * CHUNK) });
  }

  function onSignal(msg) {
    const { from, id, i, n, part } = msg;
    if (!from || from === myId) return;
    const parts = inbox.get(id) ?? [];
    parts[i] = part;
    inbox.set(id, parts);
    if (parts.filter((x) => x != null).length < n) return;
    inbox.delete(id);
    let data;
    try { data = JSON.parse(parts.join('')); } catch { return; }
    handle(from, data);
  }

  async function handle(from, data) {
    if (!enabled) return;
    if (data.kind === 'offer') {
      const peer = makePeer(from);
      await peer.pc.setRemoteDescription({ type: 'offer', sdp: data.sdp });
      await peer.pc.setLocalDescription(await peer.pc.createAnswer());
      await iceDone(peer.pc);
      signal(from, { kind: 'answer', sdp: peer.pc.localDescription.sdp });
    } else if (data.kind === 'answer') {
      const peer = peers.get(from);
      if (peer && peer.pc.signalingState === 'have-local-offer') await peer.pc.setRemoteDescription({ type: 'answer', sdp: data.sdp });
    }
  }

  // Bez „trickle ICE“: sačekamo da se skupe svi kandidati pa šaljemo jednu poruku.
  function iceDone(pc) {
    if (pc.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => { if (pc.iceGatheringState === 'complete') { pc.removeEventListener('icegatheringstatechange', done); resolve(); } };
      pc.addEventListener('icegatheringstatechange', done);
      setTimeout(resolve, 4000);
    });
  }

  function makePeer(id) {
    closePeer(id);
    const pc = new RTCPeerConnection({ iceServers: ICE });
    const peer = { pc, audio: null, analyser: null, level: 0, state: 'connecting' };
    peers.set(id, peer);
    stream?.getTracks().forEach((t) => pc.addTrack(t, stream));
    pc.ontrack = (event) => {
      if (peer.audio) peer.audio.remove();
      const audio = document.createElement('audio');
      audio.autoplay = true;
      audio.playsInline = true;
      audio.setAttribute('playsinline', '');
      audio.srcObject = event.streams[0];
      audio.muted = !talkTime;
      speakers.append(audio);
      audio.play().catch(() => {});
      peer.audio = audio;
      try {
        actx ??= new (window.AudioContext || window.webkitAudioContext)();
        const src = actx.createMediaStreamSource(event.streams[0]);
        peer.analyser = actx.createAnalyser();
        peer.analyser.fftSize = 256;
        src.connect(peer.analyser);
      } catch { /* bez pokazivača ko priča */ }
      onChange();
    };
    peer.since = Date.now();
    pc.onconnectionstatechange = () => {
      peer.state = pc.connectionState;
      if (pc.connectionState === 'connected') peer.tries = 0;
      onChange();
    };
    return peer;
  }

  async function call(id) {
    const tries = (peers.get(id)?.tries ?? 0) + 1;
    const peer = makePeer(id);
    peer.tries = tries;
    await peer.pc.setLocalDescription(await peer.pc.createOffer());
    await iceDone(peer.pc);
    signal(id, { kind: 'offer', sdp: peer.pc.localDescription.sdp });
  }

  function closePeer(id) {
    const peer = peers.get(id);
    if (!peer) return;
    try { peer.pc.close(); } catch { /* */ }
    if (peer.audio) { peer.audio.srcObject = null; peer.audio.remove(); }
    peers.delete(id);
  }

  // --- spolja ---------------------------------------------------------------
  // Pozove se sa svakim novim stanjem: ko je sve uključio glas i da li igra traje.
  // `talk` = da li je sad vreme za priču.
  function sync(voiceIds, talk) {
    talkTime = !!talk;
    apply();
    if (!enabled) return;
    wanted = voiceIds ?? [];
    const others = wanted.filter((id) => id !== myId);
    for (const id of [...peers.keys()]) if (!others.includes(id)) closePeer(id);
    // Vezu otvara onaj sa „manjim“ id-jem, da se dve strane ne zovu istovremeno.
    for (const id of others) if (!peers.has(id) && myId < id) call(id);
  }

  // Čuvar veze: ako se veza ne uspostavi ili pukne, onaj sa „manjim“ id-jem zove ponovo
  // (sve ređe), pa se sami ponovo povežete kad mreža proradi.
  let wanted = [];
  function checkPeers() {
    const now = Date.now();
    for (const id of wanted) {
      if (id === myId || myId > id) continue;
      const peer = peers.get(id);
      if (!peer) { call(id); continue; }
      const bad = ['failed', 'closed', 'disconnected'].includes(peer.state) || (peer.state !== 'connected' && now - peer.since > 10000);
      const wait = Math.min(30000, 4000 * 2 ** Math.min(peer.tries ?? 0, 3));
      if (bad && now - peer.since > wait) call(id);
    }
  }

  // Telefon ponekad ne pusti zvuk bez dodira — pokušamo ponovo na svaki dodir.
  function resume() {
    actx?.resume?.().catch(() => {});
    peers.forEach((p) => { if (p.audio?.paused) p.audio.play().catch(() => {}); });
  }

  async function enable() {
    if (enabled) return true;
    error = '';
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch {
      error = 'Mikrofon nije dozvoljen — dozvoli ga u podešavanjima browsera.';
      onChange();
      return false;
    }
    await loadRelay();
    enabled = true;
    apply();
    try { actx ??= new (window.AudioContext || window.webkitAudioContext)(); actx.resume?.(); } catch { /* */ }
    clearInterval(watchdog);
    watchdog = setInterval(checkPeers, 2000);
    levelTimer = setInterval(() => {
      let changed = false;
      const buf = new Uint8Array(128);
      peers.forEach((p) => {
        if (!p.analyser) return;
        p.analyser.getByteTimeDomainData(buf);
        const level = Math.max(...buf.map((v) => Math.abs(v - 128)));
        const talking = level > 10;
        if (talking !== p.talking) { p.talking = talking; changed = true; }
      });
      if (changed) onChange();
    }, 250);
    onChange();
    return true;
  }

  function disable() {
    enabled = false;
    clearInterval(levelTimer);
    clearInterval(watchdog);
    for (const id of [...peers.keys()]) closePeer(id);
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    onChange();
  }

  return {
    onSignal,
    sync,
    enable,
    disable,
    resume,
    get enabled() { return enabled; },
    get talkTime() { return talkTime; },
    state: (id) => peers.get(id)?.state ?? 'new',
    get relay() { return hasRelay(); },
    get error() { return error; },
    talking: (id) => !!peers.get(id)?.talking,
    connected: (id) => peers.get(id)?.state === 'connected',
    // Za automatske probe.
    debug: () => ({
      enabled, talkTime, relay: hasRelay(),
      micLive: !!stream?.getAudioTracks().some((t) => t.enabled),
      hearing: [...peers.values()].some((p) => p.audio && !p.audio.muted),
      peers: Object.fromEntries([...peers].map(([id, p]) => [id, { state: p.state, audio: !!p.audio, tries: p.tries ?? 0 }])),
    }),
  };
}
