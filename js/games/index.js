// Spisak igara. Nova igra = novi fajl u ovom folderu + jedan red ovde.
import * as reflex from './reflex.js';
import * as bomb from './bomb.js';
import * as chicken from './chicken.js';
import * as clock from './clock.js';
import * as duel from './duel.js';
import * as statue from './statue.js';
import * as rope from './rope.js';
import * as sabotage from './sabotage.js';
import * as words from './words.js';

export const GAMES = { reflex, bomb, chicken, clock, duel, statue, rope, sabotage, words };
export const GAME_ORDER = ['reflex', 'bomb', 'chicken', 'clock', 'duel', 'statue', 'rope', 'sabotage', 'words'];

// U sobi se bira „prva igra“; podrazumevano je 🎲 — sve igre nasumičnim redom.
export const RANDOM = { id: 'random', name: 'Nasumično', emoji: '🎲', rules: 'Sve igre, <b>svaki put drugim redom</b>.' };
export const PICKS = ['random', ...GAME_ORDER];
export const metaOf = (id) => GAMES[id]?.meta ?? RANDOM;
