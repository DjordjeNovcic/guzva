// 🎙️ Glas u online sobi: svako sa svakim (WebRTC), zvuk ide direktno telefon ↔ telefon.
// „Upoznavanje“ telefona (signalizacija) ide preko glavnog ekrana kao obične poruke (`rtc`),
// iseckano na delove jer su opisi veze (SDP) dugački.
// Jedno dugme: glas uključen = mikrofon + zvuk drugih. Čujete se u sobi, dok se čitaju
// pravila (pre „Spreman“) i između igara; dok igra traje, sve je utišano.
import { L } from './i18n.js';
import { turnConfig } from './turn-config.js';
import { authToken } from './net.js';
import { createRelay } from './voice-relay.js';

// Za probe: ?relayonly — bez direktnih veza, sve preko baze.
const FORCE_RELAY = new URLSearchParams(location.search).has('relayonly');
// Ako direktna veza (ili veza preko TURN releja) ne proradi za ovoliko, pričamo rezervnim putem preko baze.
// Sa relejem čekamo duže: veza preko releja skoro uvek uspe, a zvuči mnogo bolje od rezervnog puta.
const RELAY_AFTER = 5000;
const RELAY_AFTER_TURN = 12000;

const STUN = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
let ICE = STUN;
let relayReady = null;

// Relej (TURN, Cloudflare) — kratkotrajne pristupne podatke daje naš Worker (turn-config.js).
// Pita se kad neko uključi glas; podaci važe 2 h, pa ih posle 1 h tražimo ponovo.
// Worker daje podatke samo prijavljenom igraču (Firebase token u zaglavlju).
let relayAt = 0;
function loadRelay() {
  const { url } = turnConfig;
  if (!url || new URLSearchParams(location.search).has('noturn')) return Promise.resolve(false);
  if (relayReady && Date.now() - relayAt > 3600 * 1000) relayReady = null;
  relayReady ??= Promise.race([
    authToken().then((token) => fetch(url, { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {} }))
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status)))),
    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 5000)),
  ])
    .then((data) => {
      const list = (Array.isArray(data?.iceServers) ? data.iceServers : [data?.iceServers]).filter((s) => s?.urls);
      if (!list.length) throw new Error('empty');
      ICE = [...STUN, ...list];
      relayAt = Date.now();
      return true;
    })
    .catch(() => { relayReady = null; return false; });
  return relayReady;
}
export const hasRelay = () => ICE !== STUN;
const CHUNK = 2800;

export function createVoice({ myId, send, sendPeer, onChange }) {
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
  let micAnalyser = null;
  let meTalking = false;
  // Zvučnici drugih — u stranici (sakriveni), jer neki telefoni ne puštaju „lebdeći“ <audio>.
  const firstSeen = new Map(); // id → kad smo ga prvi put videli sa uključenim glasom
  const heardAt = new Map(); // id → kad je poslednji put stigao njegov glas preko baze
  const direct = (id) => peers.get(id)?.state === 'connected';
  const viaRelay = (id) => !direct(id) && (FORCE_RELAY || Date.now() - (firstSeen.get(id) ?? Date.now()) > (hasRelay() ? RELAY_AFTER_TURN : RELAY_AFTER));
  const relay = createRelay({
    getContext: () => actx,
    targets: () => wanted.filter((id) => id !== myId && viaRelay(id)),
    send: (to, data) => sendPeer?.(to, data),
    canTalk: () => enabled && talkTime,
    onHeard: (id) => {
      const fresh = Date.now() - (heardAt.get(id) ?? 0) > 1500;
      heardAt.set(id, Date.now());
      if (fresh) onChange();
    },
  });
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
    // Veza koja se u međuvremenu zatvorila (npr. glas isključen) baca InvalidStateError — nije kvar igre.
    handle(from, data).catch(() => {});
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

  function call(id) {
    const tries = (peers.get(id)?.tries ?? 0) + 1;
    const peer = makePeer(id);
    peer.tries = tries;
    (async () => {
      await peer.pc.setLocalDescription(await peer.pc.createOffer());
      await iceDone(peer.pc);
      if (peers.get(id) === peer) signal(id, { kind: 'offer', sdp: peer.pc.localDescription.sdp });
    })().catch(() => { /* veza zatvorena usput — čuvar veze će pozvati ponovo */ });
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
    for (const id of others) if (!firstSeen.has(id)) firstSeen.set(id, Date.now());
    for (const id of [...firstSeen.keys()]) if (!others.includes(id)) firstSeen.delete(id);
    if (FORCE_RELAY) return;
    for (const id of [...peers.keys()]) if (!others.includes(id)) closePeer(id);
    // Vezu otvara onaj sa „manjim“ id-jem, da se dve strane ne zovu istovremeno.
    for (const id of others) if (!peers.has(id) && myId < id) call(id);
  }

  // Čuvar veze: ako se veza ne uspostavi ili pukne, onaj sa „manjim“ id-jem zove ponovo
  // (sve ređe), pa se sami ponovo povežete kad mreža proradi.
  let wanted = [];
  function checkPeers() {
    if (FORCE_RELAY) return;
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
    revive();
  }

  // Posle telefonskog poziva mikrofon se ugasi (iPhone), a zvuk ostane „prekinut“.
  // Ponovo uzmemo mikrofon, ubacimo ga u postojeće veze i napravimo nov zvuk ako treba.
  let reviving = false;
  async function revive() {
    if (!enabled || reviving) return;
    const deadMic = !stream || stream.getAudioTracks().every((t) => t.readyState === 'ended');
    const deadCtx = !actx || ['closed', 'interrupted'].includes(actx.state);
    if (!deadMic && !deadCtx) return;
    reviving = true;
    try {
      if (deadMic) {
        const fresh = await getMic();
        stream?.getTracks().forEach((t) => t.stop());
        stream = fresh;
        const track = stream.getAudioTracks()[0];
        await Promise.all([...peers.values()].map((p) => {
          const sender = p.pc.getSenders().find((x) => !x.track || x.track.kind === 'audio');
          return sender ? sender.replaceTrack(track).catch(() => {}) : null;
        }));
      }
      if (deadCtx) {
        try { actx?.close(); } catch { /* */ }
        actx = new (window.AudioContext || window.webkitAudioContext)();
        actx.resume?.().catch(() => {});
      }
      relay.start(stream);
      apply();
      onChange();
    } catch { /* bez mikrofona — pokušaćemo pri sledećem dodiru */ }
    reviving = false;
  }

  async function getMic() {
    // iPhone: bez ovoga, čim se uključi mikrofon, zvuk igre se utiša ili pređe na slušalicu za uho.
    try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch { /* */ }
    const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    s.getAudioTracks().forEach((t) => { t.onended = () => revive(); });
    return s;
  }

  // Dupli dodir na „Glas“ ne sme da otvori mikrofon dvaput — drugi poziv čeka prvi.
  let enabling = null;
  function enable() {
    if (enabled) return Promise.resolve(true);
    enabling ??= start().finally(() => { enabling = null; });
    return enabling;
  }

  async function start() {
    error = '';
    let mic;
    try {
      mic = await getMic();
    } catch {
      try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch { /* */ }
      error = L('Mikrofon nije dozvoljen — dozvoli ga u podešavanjima (browsera ili aplikacije).', 'Microphone not allowed — allow it in your browser or app settings.');
      onChange();
      return false;
    }
    // Relej sačekamo najviše 1,5 s (dugme ne sme da „visi“); ako stigne kasnije, sledeće veze ga koriste.
    await Promise.race([loadRelay(), new Promise((r) => setTimeout(r, 1500))]);
    stream?.getTracks().forEach((t) => t.stop());
    stream = mic;
    enabled = true;
    apply();
    try { actx ??= new (window.AudioContext || window.webkitAudioContext)(); actx.resume?.(); } catch { /* */ }
    relay.start(stream);
    try { micAnalyser = actx.createAnalyser(); micAnalyser.fftSize = 256; actx.createMediaStreamSource(stream).connect(micAnalyser); } catch { micAnalyser = null; }
    clearInterval(watchdog);
    clearInterval(levelTimer);
    watchdog = setInterval(() => { checkPeers(); onChangeIfRelayChanged(); }, 2000);
    levelTimer = setInterval(() => {
      let changed = false;
      const buf = new Uint8Array(128);
      for (const [id, at] of heardAt) {
        const talking = Date.now() - at < 700;
        if (talking !== (relayTalking.get(id) ?? false)) { relayTalking.set(id, talking); changed = true; }
      }
      // Moj mikrofon: da i ja vidim da me telefon čuje.
      if (micAnalyser) {
        micAnalyser.getByteTimeDomainData(buf);
        const meNow = Math.max(...buf.map((v) => Math.abs(v - 128))) > 12;
        if (meNow !== meTalking) { meTalking = meNow; changed = true; }
      }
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

  // Kad neko pređe na „preko baze“, osveži prikaz (✅ / 📡).
  let lastModes = '';
  function onChangeIfRelayChanged() {
    const modes = wanted.map((id) => `${id}:${stateOf(id)}`).join(',');
    if (modes !== lastModes) { lastModes = modes; onChange(); }
  }
  const relayTalking = new Map();
  function stateOf(id) {
    if (direct(id)) return 'connected';
    if (Date.now() - (heardAt.get(id) ?? 0) < 8000 || (enabled && viaRelay(id))) return 'relay';
    return peers.get(id)?.state ?? 'new';
  }

  function disable() {
    enabled = false;
    relay.stop();
    heardAt.clear();
    micAnalyser = null;
    meTalking = false;
    clearInterval(levelTimer);
    clearInterval(watchdog);
    for (const id of [...peers.keys()]) closePeer(id);
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch { /* */ }
    onChange();
  }

  return {
    onSignal,
    onRelay: (from, data) => { if (enabled) relay.receive(from, data); },
    revive,
    sync,
    enable,
    disable,
    resume,
    get enabled() { return enabled; },
    get talkTime() { return talkTime; },
    state: stateOf,
    get relay() { return hasRelay(); },
    get error() { return error; },
    talking: (id) => (id === myId ? enabled && talkTime && meTalking : !!peers.get(id)?.talking || !!relayTalking.get(id)),
    connected: (id) => ['connected', 'relay'].includes(stateOf(id)),
    // Za automatske probe.
    debug: () => ({
      enabled, talkTime, relay: hasRelay(), relaySent: relay.stats.sent, relayHeard: relay.stats.heard,
      micLive: !!stream?.getAudioTracks().some((t) => t.enabled),
      hearing: [...peers.values()].some((p) => p.audio && !p.audio.muted),
      peers: Object.fromEntries([...peers].map(([id, p]) => [id, { state: p.state, audio: !!p.audio, tries: p.tries ?? 0 }])),
    }),
  };
}
