// A signature is a commitment: no weapon's down light may guarantee one, for any character, against any victim, at any damage.
// The attacker presses Heavy on the first tick on which it is possible; the victim stands still and holds nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHARACTER_IDS, getCharacter } from '../src/data/characters.js';
import { IN, SIG_SLOTS } from '../src/sim/constants.js';
import { EV } from '../src/sim/events.js';
import { canAct } from '../src/sim/fighter.js';
import { Match } from '../src/sim/match.js';

const DAMAGES = [0, 30, 60, 100, 140], GAPS = [40, 60, 80], PATIENCE = 90;

/** Down light, then the signature at once. True if the first blow of the signature lands before the victim could act. */
function follows(charId, weapon, slot, victim, damage, gap) {
  const m = new Match({
    mode: 'training', stocks: 0, timeLimit: 0, countdown: false, weapons: false, gadgets: false, stageId: 'observatory', slots: [{ charId, weapon }, { charId: victim }],
  });
  const [a, b] = m.fighters;
  a.x = a.px = 0; b.x = b.px = gap; b.face = -1; b.damage = damage;
  let bits = IN.DOWN | IN.LIGHT, launched = false;
  for (let t = 0; t < PATIENCE; t++) {
    m.step([bits, 0]);
    for (const ev of m.events) {
      if (ev.type !== EV.HIT || ev.attacker !== 0) continue;
      if (launched) return ev.slot === slot && ev.combo === 2 && ev.trueCombo; // later arrows of a volley, or a new string, prove nothing
      launched = true;
    }
    const aim = slot === 'dsig' ? IN.DOWN : slot === 'ssig' ? (b.x > a.x ? IN.RIGHT : IN.LEFT) : 0;
    bits = launched && canAct(a) ? IN.HEAVY | aim : 0;
  }
  return false;
}

for (const charId of CHARACTER_IDS) {
  test(`${charId}: no signature comes free after a down light`, () => {
    const free = [];
    for (const weapon of getCharacter(charId).weapons) for (const slot of SIG_SLOTS) for (const victim of CHARACTER_IDS) {
      const at = DAMAGES.filter(d => GAPS.some(gap => follows(charId, weapon, slot, victim, d, gap)));
      if (at.length) free.push(`${weapon} ${slot} on ${victim} at ${at.join(', ')}%`);
    }
    assert.deepEqual(free, []);
  });
}
