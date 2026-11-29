// 🎙️ Glas u online sobi: svako sa svakim (WebRTC), zvuk ide direktno telefon ↔ telefon.
// „Upoznavanje“ telefona (signalizacija) ide preko glavnog ekrana kao obične poruke (`rtc`),
// iseckano na delove jer su opisi veze (SDP) dugački.
// Tokom igre mikrofoni su utišani; u sobi i između igara se čujete.
const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
const CHUNK = 2800;

export function createVoice({ myId, send, onChange }) {
  const peers = new Map(); // id → { pc, audio, analyser, level, state }
  const inbox = new Map(); // delovi poruka u prijemu
  let stream = null;
  let enabled = false;
  let micOn = true;
  let soundOn = true;
  let inGame = false;
  let error = '';
  let actx = null;
  let levelTimer = null;
  let msgSeq = 0;

  const applyMic = () => stream?.getAudioTracks().forEach((t) => { t.enabled = enabled && micOn && !inGame; });
  const applySound = () => peers.forEach((p) => { if (p.audio) p.audio.muted = !soundOn; });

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
      setTimeout(resolve, 2500);
    });
  }

  function makePeer(id) {
    closePeer(id);
    const pc = new RTCPeerConnection({ iceServers: ICE });
    const peer = { pc, audio: null, analyser: null, level: 0, state: 'connecting' };
    peers.set(id, peer);
    stream?.getTracks().forEach((t) => pc.addTrack(t, stream));
    pc.ontrack = (event) => {
      const audio = new Audio();
      audio.autoplay = true;
      audio.playsInline = true;
      audio.srcObject = event.streams[0];
      audio.muted = !soundOn;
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
    pc.onconnectionstatechange = () => {
      peer.state = pc.connectionState;
      if (pc.connectionState === 'failed') {
        // Jedan novi pokušaj (počinje onaj sa „manjim“ id-jem).
        setTimeout(() => { if (peers.get(id) === peer && myId < id) call(id); }, 3000);
      }
      onChange();
    };
    return peer;
  }

  async function call(id) {
    const peer = makePeer(id);
    await peer.pc.setLocalDescription(await peer.pc.createOffer());
    await iceDone(peer.pc);
    signal(id, { kind: 'offer', sdp: peer.pc.localDescription.sdp });
  }

  function closePeer(id) {
    const peer = peers.get(id);
    if (!peer) return;
    try { peer.pc.close(); } catch { /* */ }
    if (peer.audio) { peer.audio.srcObject = null; }
    peers.delete(id);
  }

  // --- spolja ---------------------------------------------------------------
  // Pozove se sa svakim novim stanjem: ko je sve uključio glas i da li igra traje.
  function sync(voiceIds, phase) {
    inGame = phase === 'game';
    applyMic();
    if (!enabled) return;
    const others = (voiceIds ?? []).filter((id) => id !== myId);
    for (const id of [...peers.keys()]) if (!others.includes(id)) closePeer(id);
    // Vezu otvara onaj sa „manjim“ id-jem, da se dve strane ne zovu istovremeno.
    for (const id of others) if (!peers.has(id) && myId < id) call(id);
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
    enabled = true;
    micOn = true;
    applyMic();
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
    toggleMic() { micOn = !micOn; applyMic(); onChange(); },
    toggleSound() { soundOn = !soundOn; applySound(); onChange(); },
    get enabled() { return enabled; },
    get micOn() { return micOn; },
    get soundOn() { return soundOn; },
    get inGame() { return inGame; },
    get error() { return error; },
    talking: (id) => !!peers.get(id)?.talking,
    connected: (id) => peers.get(id)?.state === 'connected',
    // Za automatske probe.
    debug: () => ({
      enabled, micOn, soundOn, inGame,
      micLive: !!stream?.getAudioTracks().some((t) => t.enabled),
      peers: Object.fromEntries([...peers].map(([id, p]) => [id, { state: p.state, audio: !!p.audio }])),
    }),
  };
}
