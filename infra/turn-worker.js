// 🛰️ Cloudflare Worker: izdaje kratkotrajne pristupne podatke za TURN (relej za glas u Ludnici).
// Tajna (TURN_KEY_API_TOKEN) je samo ovde, u Cloudflare-u — nikad u igri.
//
// Podešavanje (jednom, u Cloudflare dashboard-u) — vidi infra/README.md:
//   Variables and Secrets:  TURN_KEY_ID (Text)  ·  TURN_KEY_API_TOKEN (Secret)
//   Domain: turn.ludnica.app
//
// Zahtev: POST sa zaglavljem `Authorization: Bearer <Firebase ID token>` — dokaz da je to pravi igrač
// (svaki igrač ima anonimni nalog u igri). Bez ispravnog tokena → 401. Proveru potpisa radimo sami,
// Google-ovim javnim ključevima, bez ikakve tajne.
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
const TTL = 7200; // pristupni podaci važe 2 h (igra traži nove posle 1 h)
const PROJECT = 'guzva-a515a'; // Firebase projekat igre (js/firebase-config.js)
const JWKS = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

// Google-ovi javni ključevi za Firebase tokene — čuvamo ih sat vremena.
let keys = null;
let keysAt = 0;
async function googleKeys() {
  if (keys && Date.now() - keysAt < 3600_000) return keys;
  const res = await fetch(JWKS);
  if (!res.ok) throw new Error('jwks');
  keys = (await res.json()).keys;
  keysAt = Date.now();
  return keys;
}

const b64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0));
const json = (s) => JSON.parse(new TextDecoder().decode(b64(s)));

// Vraća uid igrača ako je token pravi Firebase token naše igre, inače null.
async function verify(token) {
  const parts = (token || '').split('.');
  if (parts.length !== 3) return null;
  let head; let body;
  try { head = json(parts[0]); body = json(parts[1]); } catch { return null; }
  if (head.alg !== 'RS256' || !head.kid) return null;
  const now = Math.floor(Date.now() / 1000);
  if (body.aud !== PROJECT || body.iss !== `https://securetoken.google.com/${PROJECT}`) return null;
  if (!(body.exp > now) || !(body.iat <= now + 60) || !body.sub) return null;
  let jwk = (await googleKeys()).find((k) => k.kid === head.kid);
  if (!jwk) { keys = null; jwk = (await googleKeys()).find((k) => k.kid === head.kid); } // ključevi su se promenili
  if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  return ok ? body.sub : null;
}

function cors(origin) {
  const ok = origin && (ALLOWED.includes(origin) || /^http:\/\/localhost:\d+$/.test(origin));
  return {
    'Access-Control-Allow-Origin': ok ? origin : ALLOWED[0],
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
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
    // Samo prijavljeni igrači (Origin se van browsera lako lažira, token ne može).
    const token = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    let uid = null;
    try { uid = await verify(token); } catch { return new Response(JSON.stringify({ error: 'auth unavailable' }), { status: 503, headers }); }
    if (!uid) return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401, headers });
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
