// 👀 Ko bi pre? — kruna koja padne na pobednika (isti crtež krune kao za pobednika žurke, js/art.js).
// Stilovi: css/games-b2.css („ANIMACIJE“).
import { crownArt } from '../art.js';

// 👑 Kruna u omotu `.who-crown` (veličina i pad su u CSS-u igre, da se ne mešaju sa krunom na postolju).
export const kingCrown = (cls = '') => `<i class="who-crown ${cls}" aria-hidden="true">${crownArt()}</i>`;
