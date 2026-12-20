// Bots at play: hands that could be human, and a defence that could be, too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IN, ST } from '../src/sim/constants.js';
import { Rng } from '../src/sim/rng.js';
import { runHeadless } from '../src/core/headless.js';
import { CHARACTER_IDS } from '../src/data/characters.js';
import { STAGE_IDS } from '../src/data/stages/index.js';
import { LEVEL_NAMES, createBot } from '../src/ai/index.js';
import { Pad } from '../src/ai/pad.js';
import { EASY, EXPERT, HARD, MEDIUM, arena } from './bots-lab.mjs';

test('the pad holds buttons and stick for at least two ticks, whatever it is told', () => {
  const rng = new Rng(8), pad = new Pad(new Rng(3), { lag: [0, 2], hold: [2, 4], drop: 0.05 }), frames = [];
  for (let t = 0; t < 20000; t++) {
    if (rng.chance(0.4)) pad.stick(rng.int(3) - 1, rng.int(3) - 1);
    if (rng.chance(0.3)) pad.press(1 << rng.between(4, 10), rng.chance(0.2) ? 1 : 0, ...(rng.chance(0.5) ? [rng.int(3) - 1, rng.int(3) - 1] : []));
    if (rng.chance(0.1)) pad.flick();
    if (rng.chance(0.1)) pad.release(1 << rng.between(4, 10));
    if (rng.chance(0.02)) pad.rest();
    frames.push(pad.frame());
  }
  assertHuman(frames, 'pad', 60);
});

test('a press that has lost its point by the time the finger gets there does not happen', () => {
  for (const lag of [0, 4]) {
    const pad = new Pad(new Rng(1), { lag: [lag, lag], hold: [3, 3], drop: 0 });
    let grounded = true;
    pad.stick(0); pad.frame(); pad.stick(-1); pad.frame();                        // the stick has just moved: it cannot go elsewhere at once
    pad.press(IN.HEAVY, 0, 1, 1, undefined, () => grounded);
    const before = pad.frame();
    grounded = false;
    const after = Array.from({ length: 8 }, () => pad.frame());
    assert.ok(!(before & IN.HEAVY) && after.every(bits => !(bits & IN.HEAVY)), 'the feet left the ground first, so it would be another attack');
    grounded = true;
    pad.press(IN.HEAVY, 0, 1, 1, undefined, () => grounded);
    assert.ok(Array.from({ length: 8 }, () => pad.frame()).some(bits => bits & IN.HEAVY), 'and nothing keeps the next one from happening');
  }
});

/** Presses and pauses of two ticks or more, no opposite directions, at most one new button per tick and `limit` per second. */
function assertHuman(frames, who, limit) {
  const since = new Array(11).fill(99), presses = [];
  let stick = -1, rested = 99;
  for (const [t, bits] of frames.entries()) {
    assert.ok((bits & 3) !== 3 && (bits & 12) !== 12, `${who}: opposite directions at tick ${t}`);
    const before = t > 0 ? frames[t - 1] : 0, now = bits & 15;
    if (now !== stick) { assert.ok(rested >= 2, `${who}: the stick moved twice in two ticks at ${t}`); stick = now; rested = 1; } else rested++;
    let fresh = 0;
    for (let k = 4; k < 11; k++) {
      const bit = 1 << k;
      if ((bits ^ before) & bit) {
        assert.ok(since[k] >= 2, `${who}: button ${k} ${bits & bit ? 'pressed again' : 'let go'} after ${since[k]} tick at ${t}`);
        since[k] = 0;
        if (bits & bit) { fresh++; presses.push(t); }
      }
      since[k]++;
    }
    assert.ok(fresh <= 1, `${who}: ${fresh} buttons in the same tick at ${t}`);
    while (presses.length && presses[0] <= t - 60) presses.shift();
    assert.ok(presses.length <= limit, `${who}: ${presses.length} presses within a second at ${t}`);
  }
}

test('every level plays with human hands, with items and on every stage', () => {
  for (let level = EASY; level <= EXPERT; level++) {
    for (const [i, stageId] of STAGE_IDS.entries()) {
      const frames = [[], []];
      runHeadless({
        config: { seed: 40 + i, stageId, weapons: true, gadgets: true, countdown: false, slots: [{ charId: CHARACTER_IDS[i] }, { charId: CHARACTER_IDS[i + 2] }] },
        controllers: [0, 1].map(slot => createBot({ level, slot, seed: 100 * i + slot })), maxTicks: 2700, onTick(_m, inputs) { frames.forEach((list, k) => list.push(inputs[k])); },
      });
      frames.forEach((list, k) => assertHuman(list, `${LEVEL_NAMES[level]} ${k} on ${stageId}`, 10));
    }
  }
});

test('fair defence: telegraphed heavies can be seen coming, jabs cannot', () => {
  /** Somebody walks up to the bot and throws one attack. How often does it connect, and how often does the bot simply strike first? */
  const duel = (level, button, reach, rounds = 14) => {
    let thrown = 0, landed = 0, beaten = 0;
    for (let seed = 1; seed <= rounds; seed++) {
      const m = arena('observatory', seed, { slots: [{ charId: 'veyra' }, { charId: 'oriane' }] }), [a, b] = m.fighters, bot = createBot({ level, slot: 1, seed: seed * 31 });
      let since = -1, before = 0, own = 0, rest = 0;
      for (let t = 0; t < 900; t++) {
        const toward = b.x > a.x ? IN.RIGHT : IN.LEFT;
        let bits = 0;
        if (since >= 0) { if (t - since > 2 && !a.move) { thrown++; if (b.stats.taken > before) landed++; else if (a.stats.taken > own) beaten++; since = -1; rest = t + 50; } } else if (t > rest) {
          if (Math.abs(b.x - a.x) > reach) bits = toward;
          else if (a.grounded && a.hitstun <= 0 && a.state !== ST.ATTACK && b.hitstun <= 0 && b.invuln <= 0 && Math.abs(a.y - b.y) < 40) { bits = button | toward; since = t; before = b.stats.taken; own = a.stats.taken; }
        }
        m.step([bits, bot.think(m)]);
        a.damage = b.damage = 0;
      }
    }
    return { thrown, landed, beaten };
  };
  const hitRate = (level, button, reach) => { const { thrown, landed } = duel(level, button, reach); return landed / thrown; };
  const heavy = [EASY, MEDIUM, HARD, EXPERT].map(level => hitRate(level, IN.HEAVY, 105)), jabs = duel(EXPERT, IN.LIGHT | IN.UP, 50, 30);
  assert.ok(heavy[EXPERT] < 0.2, `a 19 tick heavy hits Expert in ${(heavy[EXPERT] * 100).toFixed(0)}%`);
  assert.ok(heavy[EASY] > heavy[EXPERT] + 0.15 && heavy[EASY] > 0.25, `Easy: ${(heavy[EASY] * 100).toFixed(0)}%`);
  const real = jabs.thrown - jabs.beaten;                                        // the ones that Expert did not prevent by being quicker
  assert.ok(real >= 8 && jabs.landed > 0.3 * real, `a 5 tick jab leaves even Expert no time: ${jabs.landed} of ${real}`);
});
