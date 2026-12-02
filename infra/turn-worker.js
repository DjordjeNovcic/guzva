// 🛰️ Cloudflare Worker: izdaje kratkotrajne pristupne podatke za TURN (relej za glas u Ludnici).
// Tajna (TURN_KEY_API_TOKEN) je samo ovde, u Cloudflare-u — nikad u igri.
//
// Podešavanje (jednom, u Cloudflare dashboard-u) — vidi infra/README.md:
//   Variables and Secrets:  TURN_KEY_ID (Text)  ·  TURN_KEY_API_TOKEN (Secret)
//   Domain: turn.ludnica.app
//
// Odgovor: { "iceServers": [ { "urls": [...], "username": "...", "credential": "..." } ] }

// Ko sme da traži relej: naš sajt, aplikacija (Capacitor) i lokalne probe.
const ALLOWED = [
  'https://ludnica.app',
  'https://www.ludnica.app',
  'https://djordjenovcic.github.io',
  'capacitor://localhost',
  'http://localhost',
  'https://localhost',
];
const TTL = 86400; // pristupni podaci važe 24 h

function cors(origin) {
  const ok = origin && (ALLOWED.includes(origin) || /^http:\/\/localhost:\d+$/.test(origin));
  return {
    'Access-Control-Allow-Origin': ok ? origin : ALLOWED[0],
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const headers = { ...cors(origin), 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    // Samo sa našeg sajta / iz aplikacije (browser uvek šalje Origin uz POST).
    const allowed = ALLOWED.includes(origin) || /^http:\/\/localhost:\d+$/.test(origin);
    if (!allowed) return new Response(JSON.stringify({ error: 'forbidden' }), { status: 403, headers });
    if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) return new Response(JSON.stringify({ error: 'not configured' }), { status: 500, headers });

    const api = `https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials`;
    const auth = { Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, 'Content-Type': 'application/json' };
    const body = JSON.stringify({ ttl: TTL });
    // Noviji oblik vraća spremnu listu servera; stariji jedan objekat — podržimo oba.
    let res = await fetch(`${api}/generate-ice-servers`, { method: 'POST', headers: auth, body });
    if (res.status === 404) res = await fetch(`${api}/generate`, { method: 'POST', headers: auth, body });
    if (!res.ok) return new Response(JSON.stringify({ error: 'turn', status: res.status }), { status: 502, headers });
    const data = await res.json();
    const iceServers = Array.isArray(data.iceServers) ? data.iceServers : [data.iceServers];
    return new Response(JSON.stringify({ iceServers }), { status: 200, headers });
  },
};
