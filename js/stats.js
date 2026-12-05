// 🏅 Medalje i lični rekordi. Čuvaju se samo na ovom uređaju (localStorage) — ništa ne ide na server.
//   medals[igra] = [zlato, srebro, bronza] · records[ključ] = { v, at } · parties / wins = žurke i pobede
//   tonight = medalje sa žurke koja traje (za ekran na kraju žurke)
//   last = poslednja završena žurka (da se „Još jedna runda“ ne broji kao nova žurka)
// Svaki događaj ima ključ (žurka + redni broj igre), pa se posle osvežavanja stranice ne broji dvaput.
import { L } from './i18n.js';

const KEY = 'ludnica:stats';
const empty = () => ({ parties: 0, wins: 0, games: 0, medals: {}, records: {}, tonight: null, last: null, done: [] });

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (s && typeof s === 'object') return { ...empty(), ...s, medals: s.medals ?? {}, records: s.records ?? {}, done: Array.isArray(s.done) ? s.done : [] };
  } catch { /* nema ili je pokvareno */ }
  return empty();
}
function save(s) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...s, done: s.done.slice(-80) })); } catch { /* pun ili zabranjen storage */ }
}
// true = ovaj događaj još nije upisan (i sad jeste).
function once(s, key) {
  if (s.done.includes(key)) return false;
  s.done.push(key);
  return true;
}

export const getStats = () => load();
export const medalTotals = (s = load()) => Object.values(s.medals).reduce((sum, m) => sum.map((n, i) => n + (m[i] ?? 0)), [0, 0, 0]);

// Kraj jedne igre: mesto 1–3 nosi medalju (place = 0 → bez medalje, npr. svi isti ili poslednji od dvoje).
export function recordGame(key, partyId, gameId, place) {
  const s = load();
  if (!once(s, key)) return;
  s.games += 1;
  if (s.tonight?.party !== partyId) s.tonight = { party: partyId, m: [0, 0, 0] };
  if (place >= 1 && place <= 3) {
    const m = s.medals[gameId] ?? [0, 0, 0];
    m[place - 1] += 1;
    s.medals[gameId] = m;
    s.tonight.m[place - 1] += 1;
  }
  save(s);
}

// Kraj žurke. Posle „Još jedne runde“ ista žurka se završava ponovo: broji se jednom, a važi poslednje postolje.
export function recordParty(key, partyId, won) {
  const s = load();
  if (!once(s, key)) return;
  const w = won ? 1 : 0;
  if (s.last?.party === partyId) s.wins = Math.max(0, s.wins + w - (s.last.won ?? 0));
  else { s.parties += 1; s.wins += w; }
  s.last = { party: partyId, won: w };
  save(s);
}

export function tonightMedals(partyId) {
  const s = load();
  return s.tonight?.party === partyId ? s.tonight.m : [0, 0, 0];
}

// Lični rekord: low = manje je bolje (vreme). Vraća true ako je oboren stari rekord (ili je ovo prvi).
export function recordBest(id, v, low) {
  if (!Number.isFinite(v)) return false;
  const s = load();
  const old = s.records[id]?.v;
  if (old != null && (low ? v >= old : v <= old)) return false;
  s.records[id] = { v, at: Date.now() };
  save(s);
  return true;
}

// Rekordi koje igre prijavljuju (export `record` u igri): kako se zovu i kako se ispisuju.
export const RECORDS = {
  reflex: { emoji: '⚡', name: () => L('Najbrži refleks', 'Fastest reflex'), show: (v) => `${v} ms` },
  duel: { emoji: '🤠', name: () => L('Najbrže potezanje', 'Fastest draw'), show: (v) => `${v} ms` },
  clock: { emoji: '⏱️', name: () => L('Najtačniji sat', 'Most precise clock'), show: (v) => L(`${(v / 1000).toFixed(2).replace('.', ',')} s pored`, `${(v / 1000).toFixed(2)} s off`) },
  memory: { emoji: '🧠', name: () => L('Najduži niz u Memoriji', 'Longest Memory row'), show: (v) => L(`${v} znakova`, `${v} symbols`) },
};
