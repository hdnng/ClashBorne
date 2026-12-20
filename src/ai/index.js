// Computer players. Both kinds press buttons on the same InputFrame as everybody else: think(match) → bits, exactly once per tick.
import { Bot } from './bot.js';
import { BEHAVIORS, Dummy, INFLUENCES } from './dummy.js';
import { LEVELS } from './levels.js';

/** Names of the levels, weakest first: Easy, Medium, Hard, Expert. */
export const LEVEL_NAMES = LEVELS.map(l => l.name);

/** What a dummy can be told to do, and which way it can lean while it flies. For menus. */
export { BEHAVIORS as DUMMY_BEHAVIORS, INFLUENCES as DUMMY_INFLUENCES };

/** @param {{ level?: number, slot: number, seed?: number }} options  level 0..3, slot: fighter index. The same seed plays the same game */
export const createBot = options => new Bot(options);

/** @param {{ slot: number, behavior?: import('./dummy.js').Behavior, di?: import('./dummy.js').Influence }} options  Both can be changed later */
export const createDummy = options => new Dummy(options);
