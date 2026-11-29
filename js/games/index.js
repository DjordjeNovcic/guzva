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
import * as maze from './maze.js';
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

export const GAMES = { reflex, bomb, chicken, clock, duel, statue, rope, sabotage, words, liar, sheep, draw, closest, who, imposter, memory, maze, stopper, rps, mole, straws, penalty, chairs, squirt, fizz, rodeo, fishing, potato };
export const GAME_ORDER = ['reflex', 'bomb', 'chicken', 'clock', 'duel', 'statue', 'rope', 'sabotage', 'words', 'liar', 'sheep', 'draw', 'closest', 'who', 'imposter', 'memory', 'maze', 'stopper', 'rps', 'mole', 'straws', 'penalty', 'chairs', 'squirt', 'fizz', 'rodeo', 'fishing', 'potato'];

export const metaOf = (id) => GAMES[id]?.meta ?? { id, name: id, emoji: '🎲', rules: '' };
