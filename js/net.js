// Mrežni sloj. Svi u sobi šalju poruke kroz isti kanal; glavni ekran (host)
// je jedini koji odlučuje o stanju igre i šalje ga svima.
//
// Za sada: lokalni transport preko BroadcastChannel-a — radi između kartica
// istog browsera, idealno za isprobavanje bez servera.
// Sledeći korak: Firebase Realtime Database sa istim interfejsom
// (send / on / close), pa ostatak koda ne mora da se menja.

export function connect(room, selfId) {
  const channel = new BroadcastChannel(`guzva:${room}`);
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
    on(handler) {
      handlers.add(handler);
      return () => handlers.delete(handler);
    },
    close() {
      channel.close();
    },
  };
}
