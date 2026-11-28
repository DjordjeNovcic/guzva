// Spisak igara. Nova igra = novi fajl u ovom folderu + jedan red ovde.
import * as reflex from './reflex.js';
import * as bomb from './bomb.js';
import * as chicken from './chicken.js';

export const GAMES = { reflex, bomb, chicken };
export const GAME_ORDER = ['reflex', 'bomb', 'chicken'];
