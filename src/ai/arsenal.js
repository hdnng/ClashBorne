// What a fighter can do with what it holds, read from the move data and nothing else. New moves and weapons work at once, and a weapon
// without data is simply worth nothing.
import { getCharacter } from '../data/characters.js';
import { IN, SLOTS } from '../sim/constants.js';
import { applyMotion, effectiveLengths, getMove, keyedValue, moveIdFor, moveReach } from '../sim/moves.js';
import { T } from '../data/tuning.js';

/**
 * One attack in the hands of one fighter. Also serves as the `strike` that src/ai/body.js takes.
 * @typedef {Object} Strike
 * @property {string} id
 * @property {string} slot
 * @property {Object} move      Compiled move data
 * @property {number} s         Startup, active and recovery after a whiff, in ticks, for the DEX of this fighter
 * @property {number} a
 * @property {number} r
 * @property {number} rh        Recovery after a hit
 * @property {boolean} air
 * @property {boolean} heavy
 * @property {number} button    IN.LIGHT or IN.HEAVY
 * @property {-1|0|1} aim       Stick that selects it: -1 neutral, 0 sideways, 1 down
 * @property {{x0: number, y0: number, x1: number, y1: number}} box  Everything it can reach, from where the button goes down
 * @property {Object[]} blows   The hits of the move, one per group, in the order in which they land
 * @property {number} dmg       Sum of the blows
 * @property {Object} last      The blow that launches
 * @property {number} lift      How high it carries its owner
 */

const AIM = { n: -1, s: 0, d: 1, r: -1, g: 1 }; // by first letter: nlight, slight, dlight, recovery, gpound ...

function compile(charId, weapon, slot, dex) {
  const move = getMove(moveIdFor(charId, weapon, slot));
  if (!move) return null;
  const [s, a, r] = effectiveLengths(move, dex), rh = effectiveLengths(move, dex, true)[2];
  const groups = new Map();
  for (const hit of [...move.hits, ...move.projectiles.map((p, i) => ({ ...p.hit, group: `shot${i}`, from: 0 }))]) if (!groups.has(hit.group)) groups.set(hit.group, hit);
  const box = moveReach(move.id);
  if (groups.size === 0 || !(box.x1 > box.x0)) return null; // nothing to hit with, or hitboxes that nobody has baked yet
  const blows = [...groups.values()].sort((p, q) => p.from - q.from), heavy = slot.endsWith('sig') || slot === 'recovery' || slot === 'gpound';
  return {
    id: move.id, slot, move, s, a, r, rh, air: move.air, heavy, button: heavy ? IN.HEAVY : IN.LIGHT, aim: AIM[slot[0]], box,
    blows, dmg: blows.reduce((sum, hit) => sum + hit.dmg, 0), last: blows[blows.length - 1], lift: liftOf(move, s, a),
  };
}

/** Height gained by a move that starts at rest in the air. */
function liftOf(move, s, a) {
  const body = { vx: 0, vy: 0, face: 1 };
  let y = 0, top = 0;
  for (let tick = 0, next = 0; tick < s + Math.min(a, 40) + 25; tick++) {
    const t = tick < s ? tick / s : Math.min(2, 1 + (tick - s) / a);
    body.vy = Math.min(body.vy + T.move.gravity * (keyedValue(move, 'grav', t) ?? 1), T.move.maxFall);
    next = applyMotion(move, next, t, body);
    y += body.vy;
    top = Math.min(top, y);
  }
  return -top;
}

const BODY_TOP = -125, BODY_LOW = 0, FAR = 420;

/** Ground lights decide at which distance a fighter feels at home. */
function measure(all) {
  const pokes = all.filter(x => !x.air && !x.heavy && x.box.y1 > BODY_TOP && x.box.y0 < BODY_LOW);
  const reach = pokes.reduce((far, x) => Math.max(far, Math.min(x.box.x1, FAR)), 0);
  // Damage per tick of commitment, with a bonus for reach: enough to rank weapons against each other and against bare hands.
  const basics = all.filter(x => !x.heavy);
  const worth = basics.reduce((sum, x) => sum + x.dmg * (1 + Math.min(x.box.x1, 300) / 150) / (x.s + x.a + x.r), 0) / Math.max(1, basics.length);
  return { reach, worth, quick: basics.reduce((least, x) => Math.min(least, x.s), 99) };
}

const cache = {};

/**
 * Everything a character can do with a weapon.
 * @returns {{ all: Strike[], ground: Strike[], air: Strike[], recovery: ?Strike, reach: number, worth: number, quick: number, stamp: Object }}
 *   `reach`: how far the ground lights go. `worth`: how good the weapon is, 0 without data. `quick`: startup of the fastest light
 */
export function arsenalOf(charId, weapon) {
  const own = cache[charId] ??= {}, stamp = getMove('unarmed.nlight'); // a reload replaces every move object
  let found = own[weapon];
  if (!found || found.stamp !== stamp) {
    const { dex } = getCharacter(charId).stats, all = SLOTS.map(slot => compile(charId, weapon, slot, dex)).filter(Boolean);
    found = {
      all, ground: all.filter(x => !x.air), air: all.filter(x => x.air && x.slot !== 'recovery'), recovery: all.find(x => x.slot === 'recovery') ?? null,
      ...measure(all), stamp,
    };
    own[weapon] = found;
  }
  return found;
}
