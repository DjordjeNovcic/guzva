// Spisak igara. Nova igra = novi fajl u ovom folderu + jedan red ovde.
import * as reflex from './reflex.js';
import * as bomb from './bomb.js';
import * as chicken from './chicken.js';
import * as clock from './clock.js';
import * as duel from './duel.js';
import * as statue from './statue.js';

export const GAMES = { reflex, bomb, chicken, clock, duel, statue };
export const GAME_ORDER = ['reflex', 'bomb', 'chicken', 'clock', 'duel', 'statue'];
