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
import * as liar from './liar.js';
import * as sheep from './sheep.js';
import * as draw from './draw.js';
import * as closest from './closest.js';
import * as who from './who.js';
import * as imposter from './imposter.js';
import * as memory from './memory.js';
import * as stopper from './stopper.js';
import * as rps from './rps.js';
import * as mole from './mole.js';
import * as straws from './straws.js';
import * as penalty from './penalty.js';
import * as chairs from './chairs.js';
import * as squirt from './squirt.js';
import * as fizz from './fizz.js';
import * as rodeo from './rodeo.js';
import * as fishing from './fishing.js';
import * as potato from './potato.js';

export const GAMES = { reflex, bomb, chicken, clock, duel, statue, rope, sabotage, words, liar, sheep, draw, closest, who, imposter, memory, stopper, rps, mole, straws, penalty, chairs, squirt, fizz, rodeo, fishing, potato };
export const GAME_ORDER = ['reflex', 'bomb', 'chicken', 'clock', 'duel', 'statue', 'rope', 'sabotage', 'words', 'liar', 'sheep', 'draw', 'closest', 'who', 'imposter', 'memory', 'stopper', 'rps', 'mole', 'straws', 'penalty', 'chairs', 'squirt', 'fizz', 'rodeo', 'fishing', 'potato'];

// Vrsta igre — žurka smenjuje vrste (da ne padnu tri igre kucanja zaredom).
//   p = pokret (senzori) · b = brzina i pamćenje · r = rizik i blef · d = društvo i reči
export const KIND = {
  duel: 'p', statue: 'p', fizz: 'p', rodeo: 'p', fishing: 'p', potato: 'p',
  reflex: 'b', clock: 'b', rope: 'b', memory: 'b', stopper: 'b', mole: 'b', chairs: 'b',
  bomb: 'r', chicken: 'r', rps: 'r', straws: 'r', penalty: 'r', squirt: 'r',
  sabotage: 'd', words: 'd', liar: 'd', sheep: 'd', draw: 'd', closest: 'd', who: 'd', imposter: 'd',
};

// Okvirno trajanje igre u minutima sa 4 igrača (za „Žurka 20 min“).
export const MINUTES = {
  reflex: 0.9, bomb: 1.3, chicken: 0.8, clock: 1.7, duel: 0.9, statue: 2, rope: 1.6, sabotage: 3.3, words: 2, liar: 4.5,
  sheep: 2.5, draw: 4.2, closest: 2.5, who: 1.8, imposter: 3, memory: 1.9, stopper: 0.9, rps: 0.8, mole: 1,
  straws: 0.9, penalty: 1.6, chairs: 1, squirt: 0.9, fizz: 0.8, rodeo: 1.4, fishing: 1.1, potato: 0.8,
};

export const metaOf = (id) => GAMES[id]?.meta ?? { id, name: id, emoji: '🎲', rules: '' };

// Procena trajanja žurke u minutima: igra + čitanje pravila i pauza između igara.
export const GAME_GAP = 0.7;
export const estMinutes = (ids) => Math.round(ids.reduce((sum, g) => sum + (MINUTES[g] ?? 1.5) + GAME_GAP, 0));
