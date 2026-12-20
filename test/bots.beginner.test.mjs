// Easy against a person who has never played before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IN } from '../src/sim/constants.js';
import { getMove } from '../src/sim/moves.js';
import { Rng } from '../src/sim/rng.js';
import { runHeadless } from '../src/core/headless.js';
import { CHARACTER_IDS, getCharacter } from '../src/data/characters.js';
import { STAGE_IDS } from '../src/data/stages/index.js';
import { createBot } from '../src/ai/index.js';
import { EASY, share } from './bots-lab.mjs';

test('Easy is a fair opponent for a beginner: both win their share', () => {
  const n = 36;
  let wins = 0;
  for (let i = 0; i < n; i++) {
    const slot = i % 2, k = i >> 1, charId = CHARACTER_IDS[k % 6], controllers = [];
    controllers[slot] = createBot({ level: EASY, slot, seed: i * 11 + 3 }); controllers[1 - slot] = beginner(1 - slot, i * 7 + 1);
    const { match } = runHeadless({ config: { seed: i + 1, stageId: STAGE_IDS[k % 4], stocks: 1, gadgets: false, countdown: false, slots: [{ charId }, { charId }] }, controllers });
    if (match.result.winners[0] === slot) wins++;
  }
  assert.ok(wins >= 0.15 * n && wins <= 0.85 * n, `Easy won ${share(wins, n)}`);
});

/**
 * A scripted beginner: sees 18 ticks late, runs at the opponent, mashes buttons and picks up what lies around. Off the stage he jumps when he
 * notices that he is falling, and prays.
 */
function beginner(slot, seed) {
  const rng = new Rng(seed), seen = [];
  const works = (f, what) => (what === 'echo' ? getCharacter(f.charId).weapons : [what]).some(w => getMove(`${w}.nlight`));
  let stick = 0, until = 0, button = 0, hold = 0, next = 30, climb = false;
  return { think(m) {
    const f = m.fighters[slot], foe = m.fighters[1 - slot];
    seen.push([foe.x, foe.y]);
    if (seen.length > 19) seen.shift();
    const [x, y] = seen[0], dx = x - f.x, dy = y - f.y, out = !f.grounded && !m.stage.platforms.some(p => p.active && f.x > p.x0 && f.x < p.x1 && p.y > f.y);
    if (m.tick >= until) { until = m.tick + rng.between(8, 30); stick = rng.chance(0.15) ? 0 : (rng.chance(0.12) ? -1 : 1) * Math.sign(dx); climb = dy < -120; }
    const gift = f.weapon === 'unarmed' ? m.items.find(it => it.kind === 'weapon' && it.state !== 'fly' && works(f, it.what) && Math.abs(it.x - f.x) < 420 && it.y > f.y - 260) : null;
    if (gift && Math.abs(gift.x - f.x) > 25) stick = Math.sign(gift.x - f.x);
    if (out) stick = f.x > 0 ? -1 : 1;
    if (hold > 0) hold--; else button = 0;
    if (m.tick >= next) {
      next = m.tick + (out ? rng.between(7, 16) : rng.between(14, 42)); hold = out ? 3 : rng.between(3, 7);
      if (gift && Math.abs(gift.x - f.x) < 55 && Math.abs(gift.y - f.y + 50) < 90) button = IN.PICKUP;
      else if (out) button = f.vy < 2 ? 0 : f.airJumps > 0 || f.wall !== 0 ? IN.JUMP : IN.HEAVY;
      else if (Math.abs(dx) < 170 && Math.abs(dy) < 170) button = rng.pick([IN.LIGHT, IN.LIGHT, IN.LIGHT, IN.HEAVY, IN.HEAVY, IN.JUMP, IN.DODGE]);
      else button = climb || rng.chance(0.25) ? IN.JUMP : rng.chance(0.2) ? IN.LIGHT : 0;
    }
    const low = button && Math.abs(dx) < 120 && dy > -20 && rng.chance(0.2) ? IN.DOWN : 0;
    return (stick < 0 ? IN.LEFT : stick > 0 ? IN.RIGHT : 0) | button | low;
  } };
}
