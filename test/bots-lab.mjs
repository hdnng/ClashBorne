// Shared by the bot tests: a small arena to set scenes up in, and series of whole matches.
// Every series has a test file of its own, so that tools/test-all.mjs plays them at the same time. `node tools/test-all.mjs bots` runs all of them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../src/sim/match.js';
import { ST } from '../src/sim/constants.js';
import { CHARACTER_IDS } from '../src/data/characters.js';
import { STAGE_IDS } from '../src/data/stages/index.js';
import { LEVEL_NAMES, createBot } from '../src/ai/index.js';
import { runHeadless } from '../src/core/headless.js';
import { playMatch, schedule, summarise } from '../tools/bot-lab.mjs';
import { practised } from './bots-player.mjs';

export const [EASY, MEDIUM, HARD, EXPERT] = [0, 1, 2, 3];

/** An endless match without countdown, items or time limit. */
export const arena = (stageId, seed, over = {}) => new Match({
  seed, stageId, mode: 'training', stocks: 0, timeLimit: 0, countdown: false, weapons: false, gadgets: false,
  slots: [{ charId: 'sorrel' }, { charId: 'oriane' }], ...over,
});
/** Put a fighter on its feet somewhere. */
export function stand(f, x, y = 0, ground = 0) { Object.assign(f, { x, px: x, y, py: y, vx: 0, vy: 0, grounded: true, ground, state: ST.IDLE, stateT: 0, lag: 0, hitstun: 0 }); }
/** Take a fighter out of the picture. */
export function remove(f) { Object.assign(f, { out: true, state: ST.KO, x: 0, y: 0, grounded: false, ground: -1 }); }
export const share = (part, whole) => `${part} of ${whole}`;

/** A series with everything the game has. */
const series = options => schedule({ mode: '1v1', weapons: true, gadgets: true, ...options });

const PAIRS = CHARACTER_IDS.flatMap((c, i) => CHARACTER_IDS.slice(i + 1).map(d => `${c}:${d}`));

/** The test of one stage: eight matches of Expert against itself, with four pairs of characters. The four stages cover all pairs. */
export function survival(stageId) {
  test(`Expert hardly ever throws a stock away on ${stageId}, and fights with weapons`, () => {
    const i = STAGE_IDS.indexOf(stageId), chars = [0, 4, 8, 12].map(k => PAIRS[(i + k) % PAIRS.length]).join(',');
    const { total: [a, b] } = summarise(series({ a: EXPERT, b: EXPERT, n: 8, stages: [stageId], seed: 500 + 50 * i, chars, stocks: 3 }).map(playMatch));
    const falls = a.falls + b.falls, own = a.selfDestructs + b.selfDestructs, avoidable = a.avoidable + b.avoidable;
    assert.ok(falls >= 30, `only ${falls} stocks were lost`);      // enough for a single one to count as 3%
    assert.ok(own / falls < 0.03, `${share(own, falls)} stocks thrown away`);
    // Whoever was hit a moment ago does not count as a self-destruct, even if he then jumps to his death. This does.
    assert.ok(avoidable <= 1, `${share(avoidable, falls)} stocks were lost although there was a way home`);
    const bare = (a.bare + b.bare) / (a.around + b.around);          // a game about six weapons
    assert.ok(bare < 0.28, `unarmed during ${(bare * 100).toFixed(0)}% of the time`);
  });
}

/**
 * The test of one rung of the ladder: 24 matches, every character against itself, with sides swapped, on all stages. Once the matches that are
 * left cannot change the verdict any more, they are not played.
 */
export function rung(better, worse) {
  test(`${LEVEL_NAMES[better]} beats ${LEVEL_NAMES[worse]} in at least 65% of 24 matches`, () => {
    const matches = series({ a: better, b: worse, n: 24, stages: STAGE_IDS, seed: 1, chars: 'all', stocks: 2 }), need = Math.ceil(0.65 * matches.length), results = [];
    let wins = 0;
    for (const match of matches) {
      results.push(playMatch(match));
      if (results[results.length - 1].winner === 0) wins++;
      if (wins >= need || results.length - wins > matches.length - need) break;
    }
    assert.ok(wins >= need, `${LEVEL_NAMES[better]} won only ${share(wins, results.length)}`);
    const { total: [, b] } = summarise(results);
    if (worse !== EASY) assert.ok(b.hits > 0.15 * b.attacks, `${LEVEL_NAMES[worse]} is not helpless`);
  });
}

/**
 * The test of one step of the stairs: somebody with a few evenings of practice (bots-player.mjs) wins between `least` and `most` of 24 short
 * matches against a level. In full matches he wins about 80% against Easy, 50% against Medium and 15% against Hard.
 */
export function stair(level, least, most) {
  test(`a practised player wins ${Math.round(least * 100)} to ${Math.round(most * 100)}% against ${LEVEL_NAMES[level]}`, () => {
    const wins = practice(level, 24, 1);
    assert.ok(wins >= least * 24 && wins <= most * 24, `he won ${share(wins, 24)}`);
  });
}

/** Matches of one stock between the practised player and a level. Returns how many of them he won. */
export function practice(level, n, seed) {
  let wins = 0;
  for (let i = 0; i < n; i++) {
    const slot = i % 2, k = i >> 1, round = Math.floor(k / 6), slots = [], controllers = [];
    slots[slot] = { charId: CHARACTER_IDS[k % 6] }; slots[1 - slot] = { charId: CHARACTER_IDS[(k + 1 + round) % 6] };
    controllers[slot] = practised(slot, seed + i); controllers[1 - slot] = createBot({ level, slot: 1 - slot, seed: seed * 7 + i });
    const { match } = runHeadless({ config: { seed: seed + i, stageId: STAGE_IDS[(k + round) % 4], stocks: 1, countdown: false, slots }, controllers });
    if (match.result.winners[0] === slot) wins++;
  }
  return wins;
}
