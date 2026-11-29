// Mrežni sloj. Svi u sobi šalju poruke kroz isti kanal; glavni ekran (host)
// je jedini koji odlučuje o stanju igre i šalje ga svima.
//
// Dva načina, isti interfejs (send / on / close):
//  - firebase: Firebase Realtime Database — pravi telefoni preko interneta
//  - local:    BroadcastChannel — kartice istog browsera, bez servera (za probu)
//
// Izbor: ?local  → lokalno
//        ?emu    → Firebase emulator na ovom računaru (port 9000), za automatske probe
//        inače   → Firebase ako je popunjen js/firebase-config.js, a ako nije — lokalno
import { firebaseConfig } from './firebase-config.js';

const params = new URLSearchParams(location.search);
export const NET_MODE = params.has('local') ? 'local'
  : params.has('emu') ? 'emu'
    : firebaseConfig ? 'firebase' : 'local';

export function connect(room, selfId) {
  return NET_MODE === 'local' ? localTransport(room, selfId) : firebaseTransport(room, selfId);
}

// Šifra za novu sobu koja nije zauzeta: ako u bazi već postoji živa soba sa istom šifrom,
// biramo drugu (inače bi nova soba obrisala tuđu igru). Soba starija od 12 sati se smatra napuštenom.
export async function freeRoomCode(makeCode) {
  if (NET_MODE === 'local') return makeCode();
  try {
    const { db, database } = await loadSdk();
    for (let i = 0; i < 8; i++) {
      const code = makeCode();
      const snap = await db.get(db.ref(database, `rooms/${code}/createdAt`));
      if (!snap.exists() || Date.now() - snap.val() > 12 * 3600 * 1000) return code;
    }
  } catch { /* bez mreže — probaćemo bilo koju */ }
  return makeCode();
}

// Zastavice koje treba da prate link za ulazak (npr. ?emu u probama).
export const netFlags = () => (NET_MODE === 'emu' ? '&emu' : params.has('local') ? '&local' : '');

// ---------------------------------------------------------------------------
// Lokalno: BroadcastChannel
// ---------------------------------------------------------------------------

function localTransport(room, selfId) {
  const channel = new BroadcastChannel(`ludnica:${room}`);
  const handlers = new Set();

  channel.onmessage = (event) => {
    const msg = event.data;
    if (!msg || msg.from === selfId) return;
    if (msg.to && msg.to !== selfId) return;
    handlers.forEach((handler) => handler(msg));
  };

  return {
    kind: 'local',
    send(type, payload = {}, to) {
      channel.postMessage({ type, payload, from: selfId, to });
    },
    // Poruka direktno drugom telefonu (glas preko baze), mimo glavnog ekrana.
    sendPeer(to, type, payload = {}) {
      channel.postMessage({ type, payload, from: selfId, to });
    },
    on(handler) {
      handlers.add(handler);
      return () => handlers.delete(handler);
    },
    close() {
      channel.close();
    },
  };
}

// ---------------------------------------------------------------------------
// Firebase Realtime Database
//
// rooms/{KOD}/state          stanje igre (JSON tekst) — piše samo glavni ekran, svi čitaju
// rooms/{KOD}/toHost/{id}    poruke telefona → glavnom ekranu (glavni ih briše čim pročita)
// rooms/{KOD}/inbox/{igrač}  privatne poruke glavnog ekrana jednom telefonu
// rooms/{KOD}/closed         glavni ekran je zatvoren
//
// Sve ide kao JSON tekst: baza inače briše prazne objekte ({}), a igre na njih računaju.
// ---------------------------------------------------------------------------

let sdk = null;
function loadSdk() {
  sdk ??= (async () => {
    const appMod = await import('../vendor/firebase/firebase-app.js');
    const db = await import('../vendor/firebase/firebase-database.js');
    const config = NET_MODE === 'emu'
      ? { projectId: 'demo-ludnica', databaseURL: `http://${location.hostname}:9000?ns=demo-ludnica-default-rtdb` }
      : firebaseConfig;
    const app = appMod.initializeApp(config);
    return { db, database: db.getDatabase(app) };
  })();
  return sdk;
}

function firebaseTransport(room, selfId) {
  const handlers = new Set();
  const deliver = (msg) => handlers.forEach((handler) => handler(msg));
  const pending = [];
  const unsubscribers = [];
  let api = null;

  loadSdk().then(({ db, database }) => {
    const at = (path) => db.ref(database, `rooms/${room}${path ? `/${path}` : ''}`);
    const take = (snap) => {
      db.remove(snap.ref);
      try { deliver(JSON.parse(snap.val())); } catch { /* pokvarena poruka — preskoči */ }
    };

    if (selfId === 'host') {
      // Nova soba: počisti eventualne ostatke sa istim kodom, i obriši sobu kad se glavni ekran ugasi.
      db.remove(at(''))
        .then(() => db.update(at(''), { createdAt: Date.now(), closed: false }))
        .then(() => {
          db.onDisconnect(at('')).remove();
          unsubscribers.push(db.onChildAdded(at('toHost'), take));
          api = { db, at };
          pending.splice(0).forEach((fn) => fn());
        });
      return;
    }

    let hadState = false;
    unsubscribers.push(db.onValue(at('state'), (snap) => {
      if (!snap.exists()) {
        if (hadState) deliver({ type: 'closed', from: 'host', payload: {} });
        return;
      }
      hadState = true;
      try { deliver({ type: 'state', from: 'host', payload: JSON.parse(snap.val()) }); } catch { /* */ }
    }));
    unsubscribers.push(db.onValue(at('closed'), (snap) => {
      if (snap.val() === true) deliver({ type: 'closed', from: 'host', payload: {} });
    }));
    unsubscribers.push(db.onChildAdded(at(`inbox/${selfId}`), take));
    api = { db, at };
    pending.splice(0).forEach((fn) => fn());
  });

  function send(type, payload = {}, to) {
    const run = () => {
      const { db, at } = api;
      if (selfId !== 'host') {
        db.push(at('toHost'), JSON.stringify({ type, payload, from: selfId }));
      } else if (to) {
        db.push(at(`inbox/${to}`), JSON.stringify({ type, payload, from: 'host', to }));
      } else if (type === 'state') {
        db.set(at('state'), JSON.stringify(payload));
      } else if (type === 'closed') {
        db.set(at('closed'), true);
      }
    };
    if (api) run();
    else pending.push(run);
  }

  // Poruka direktno u sanduče drugog telefona (glas preko baze), mimo glavnog ekrana.
  function sendPeer(to, type, payload = {}) {
    const run = () => api.db.push(api.at(`inbox/${to}`), JSON.stringify({ type, payload, from: selfId, to }));
    if (api) run();
    else pending.push(run);
  }

  return {
    kind: 'firebase',
    send,
    sendPeer,
    on(handler) {
      handlers.add(handler);
      return () => handlers.delete(handler);
    },
    close() {
      unsubscribers.forEach((off) => off());
    },
  };
}
