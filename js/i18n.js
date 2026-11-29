// 🌍 Jezici. Tekst se piše na mestu, u paru: L('srpski', 'English').
// Ceo sadržaj sobe je na jeziku sobe: bira ga onaj ko napravi sobu, a telefoni se prebace
// na taj jezik čim uđu (da pitanja, pravila i tabla budu na istom jeziku za sve).
// Sadržaj igara (pitanja, reči) ide po jeziku: { sr: [...], en: [...] } → byLang(...).
import { store } from './ui.js';

export const LANGS = { sr: { name: 'Srpski', flag: '🇷🇸', locale: 'sr-RS' }, en: { name: 'English', flag: '🇬🇧', locale: 'en-GB' } };

function detect() {
  const params = new URLSearchParams(location.search);
  const forced = params.get('lang');
  if (LANGS[forced]) return forced;
  const saved = store.get('ludnica:lang');
  if (LANGS[saved]) return saved;
  // Probe (?local / ?emu) su na srpskom, osim ako ne traže ?lang.
  if (params.has('local') || params.has('emu')) return 'sr';
  const nav = (navigator.languages?.[0] ?? navigator.language ?? '').toLowerCase();
  return /^(sr|hr|bs|me|sh|cnr)/.test(nav) ? 'sr' : 'en';
}

let lang = detect();
document.documentElement.lang = lang;

export const getLang = () => lang;

// remember=false: jezik sobe (privremeno, ne menja izbor na ovom uređaju)
export function setLang(next, remember = true) {
  if (!LANGS[next]) return false;
  const changed = next !== lang;
  lang = next;
  document.documentElement.lang = next;
  if (remember) store.set('ludnica:lang', next);
  return changed;
}

// Tekst na trenutnom jeziku. Ako prevod fali, ide srpski.
export const L = (sr, en) => (lang === 'en' && en != null ? en : sr);

// Sadržaj po jeziku: byLang({ sr: [...], en: [...] })
export const byLang = (map) => map[lang] ?? map.sr;

// Brojevi po jeziku (1.234 / 1,234)
export const fmtNum = (n) => Number(n).toLocaleString(LANGS[lang].locale);

// Redni broj: „1.“ / „1st“
export const ordinal = (n) => {
  if (lang !== 'en') return `${n}.`;
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] ?? 'th';
  return `${n}${s}`;
};

// Množina za „igra“: 1 igra, 3 igre, 5 igara · 1 game, 3 games
export const gamesWord = (n) => {
  if (lang === 'en') return n === 1 ? 'game' : 'games';
  return n % 10 === 1 && n % 100 !== 11 ? 'igra' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'igre' : 'igara';
};
