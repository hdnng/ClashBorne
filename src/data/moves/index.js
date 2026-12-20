// The move registry: every attack in the game, by id. Weapon files hold the basic slots of one weapon, `sig-<char>.js` files
// hold { <weapon>: { nsig, ssig, dsig } }. This module names the moves, fills in defaults, attaches the capsules they hit
// with, and checks them. The rest of the game reads moves through `src/sim/moves.js`.
//
// For whoever writes moves:
//
// Killing. `ks` with which a move meets the KO targets of DESIGN section 8, by launch angle. Fine-tune with tools/ko-table.mjs.
// Flat launches kill early at the edge and late from the centre, steep ones at the same damage everywhere.
//                                        -20    -30    -45    -60    -75    -90
//     signature       (dmg 20, kb 14)   0.18   0.20   0.26   0.32   0.33   0.32
//     Warhammer light (dmg 14, kb 10)   0.18   0.19   0.24   0.29   0.31   0.29
//     other light     (dmg 10, kb 8)    0.15   0.16   0.20   0.24   0.25   0.24   or less
//
// Strings. A follow-up is guaranteed when
//     (active - from) + recoveryHit + (4 to get into the air) + its startup  <=  hitstun = floor((9 + 1.15 * KB) * stun)
// Hitstun grows with knockback, so a starter with a high `ks` guarantees slower and slower moves as damage rises, up to a free
// signature. Keep the `ks` of a starter below 0.03 and set the length of its strings with `stun`. Spikes are a trap: the floor
// stops the victim but not the stun, so without a low `stun` they repeat forever.
import { AIR_SLOTS, BASIC_SLOTS, SIG_SLOTS, SLOTS, WEAPONS } from '../../sim/constants.js';
import { CHARACTERS } from '../characters.js';
import baked from '../hitboxes.baked.js';
import unarmed from './unarmed.js';
import blade from './blade.js';
import hammer from './hammer.js';
import lance from './lance.js';
import fists from './fists.js';
import bow from './bow.js';
import scythe from './scythe.js';
import brannoc from './sig-brannoc.js';
import sorrel from './sig-sorrel.js';
import maelis from './sig-maelis.js';
import veyra from './sig-veyra.js';
import tavi from './sig-tavi.js';
import oriane from './sig-oriane.js';

/**
 * Frame data of one attack, as written in the move files. Lengths are ticks before DEX. Angles are degrees, facing right:
 * 0 forward, -90 up. `t` is always phase time: 0-1 startup, 1-2 active, 2-3 recovery.
 *
 * @typedef {Object} MoveData
 * @property {string} name
 * @property {number} startup            3 or more
 * @property {number} active             For `untilLand` moves: the longest fall, 90 at most
 * @property {number} recovery           After a whiff
 * @property {number} recoveryHit        Once the move has connected
 * @property {HitData[]} hits            May be empty when the move shoots
 * @property {MotionKey[]} [motion]      Sorted by t
 * @property {ShotData[]} [projectiles]  Sorted by t
 * @property {number} [chargeAt]         Grounded heavies: the pose holds at this t (0..1) while Heavy stays down
 * @property {number} [landLag]          Air moves: landing ends the move and costs this many ticks
 * @property {boolean} [untilLand]       Ground pounds: active until the fighter lands, then recovery. Phase time 1-2 is spread
 *                                       over the longest fall, so a clip reaches its falling pose by t = 1.05 and holds it
 * @property {HitData[]} [landHits]      Shockwave of an `untilLand` move; `from` and `to` count from the landing
 * @property {{ tags: string[] }} [ai]   launcher, poke, antiair, kill, multihit, low
 */
/**
 * One hitbox. A victim is hit once per `group`, and the first hit in the list that touches them wins: list the sweet spot
 * first and give the sour spot the same group.
 *
 * @typedef {Object} HitData
 * @property {number} from               Active ticks [from, to) on which it can connect
 * @property {number} to
 * @property {number} dmg
 * @property {number} kb                 Launch speed = kb + damage * ks, see DESIGN section 5
 * @property {number} ks
 * @property {number} [angle]            Launch direction. Not used by `radial` and `pull`, which take it from the positions
 * @property {number} [stun]             Multiplies the hitstun, default 1
 * @property {'fixed'|'radial'|'pull'} [mode]  `fixed`: the angle, mirrored with the attacker's facing. `radial`: away from the middle of
 *                                       all shapes of the hit. `pull`: toward the attacker
 * @property {number} [group]            Default: the position in the list. `landHits` count on from `hits`
 * @property {string} src                'manual', or what the hitbox follows on the rig: weapon, chain (crescent and chain of the scythe),
 *                                       handN, handF, hands, footN, footF, feet, head, body. After every change of the clip or of the
 *                                       active phase run `node tools/bake-hitboxes.mjs --only <weapon or character>`
 * @property {number} [pad]              Baked hits: extra radius around the drawn part, default 4
 * @property {number[][]} [shapes]       Manual hits: capsules [x0, y0, x1, y1, r] relative to the feet
 */
/**
 * Motion keys fire once, when phase time reaches `t`. `grav` and `steer` stay in force until another key changes them.
 * A ground move stops at the edge of its platform unless it has a `vx` or `vy` key after t = 1.
 *
 * @typedef {Object} MotionKey
 * @property {number} t
 * @property {number} [vx]               Set the forward speed. It holds until the recovery, so a lunge covers vx * ticks
 * @property {number} [vy]               Set the vertical speed. Negative lifts a grounded fighter off the floor
 * @property {number} [mul]              Scale the current velocity
 * @property {number} [grav]             Gravity factor, default 1
 * @property {number} [steer]            Control over the own movement, 0..1. Default 0 on the ground, 0.35 in the air
 */
/**
 * @typedef {Object} ShotData
 * @property {number} t                  When it leaves the hand
 * @property {string} kind               'arrow'
 * @property {number} x                  Where the tip starts, relative to the feet
 * @property {number} y
 * @property {number} angle
 * @property {number} speed
 * @property {number} life               Ticks of flight: range = speed * life
 * @property {number} r
 * @property {number} len                Length of the shaft behind the tip
 * @property {number} [grav]             Gravity factor, default 0
 * @property {number} [pierce]           Bodies it passes through before it stops, default 0
 * @property {HitData} hit               dmg, kb, ks, angle, stun, mode
 */
/**
 * A move as the simulation sees it: MoveData with every default filled in.
 * @typedef {MoveData & { id: string, charId: ?string, weapon: string, slot: string, air: boolean, leavesEdge: boolean,
 *   landTicks: number }} Move   `hits[i].ticks[k]` lists the capsules of a hit on tick k of its window
 */

/** Values of `src` that the hitbox baker understands. */
export const BAKED_SOURCES = Object.freeze(['weapon', 'chain', 'handN', 'handF', 'hands', 'footN', 'footF', 'feet', 'head', 'body']);
const MODES = ['fixed', 'radial', 'pull'];
const LONGEST_FALL = 90;

let shapes = baked;
let files = {
  unarmed, blade, hammer, lance, fists, bow, scythe,
  'sig-brannoc': brannoc, 'sig-sorrel': sorrel, 'sig-maelis': maelis, 'sig-veyra': veyra, 'sig-tavi': tavi, 'sig-oriane': oriane,
};

/** 'blade.sair', 'unarmed.nsig', or 'sorrel.bow.nsig' for a signature. */
export const moveIdFor = (charId, weapon, slot) =>
  (weapon !== 'unarmed' && SIG_SLOTS.includes(slot) ? `${charId}.${weapon}.${slot}` : `${weapon}.${slot}`);

/** Every authored move together with its place in the game. */
function* authored(source) {
  for (const weapon of ['unarmed', ...WEAPONS]) {
    for (const [slot, data] of Object.entries(source[weapon])) yield { id: moveIdFor(null, weapon, slot), charId: null, weapon, slot, data };
  }
  for (const { id: charId } of CHARACTERS) {
    for (const [weapon, sigs] of Object.entries(source[`sig-${charId}`])) {
      for (const [slot, data] of Object.entries(sigs)) yield { id: `${charId}.${weapon}.${slot}`, charId, weapon, slot, data };
    }
  }
}

/**
 * Fill in defaults. Never throws on malformed data, so that validateMoves() gets the chance to explain what is wrong.
 * @returns {Move}
 */
export function compileMove({ id, charId = null, weapon, slot, data }, bakedShapes = {}) {
  const own = bakedShapes[id] ?? [], count = data.hits?.length ?? 0;
  const hit = (h, i) => ({ stun: 1, mode: 'fixed', group: i, ...h, ticks: h.src === 'manual' ? [h.shapes ?? []] : own[i] ?? [] });
  const motion = data.motion ?? [], landHits = (data.landHits ?? []).map((h, i) => hit(h, count + i));
  return {
    ai: { tags: [] }, ...data, id, charId, weapon, slot, motion, landHits,
    hits: (data.hits ?? []).map(hit),
    projectiles: (data.projectiles ?? []).map(p => ({ grav: 0, pierce: 0, ...p, hit: { stun: 1, mode: 'fixed', ...p.hit } })),
    air: AIR_SLOTS.includes(slot),
    leavesEdge: motion.some(k => k.t > 1 && (k.vx !== undefined || k.vy !== undefined)),
    landTicks: landHits.reduce((last, h) => Math.max(last, h.to), 0),
  };
}

/** @type {Map<string, Move>} */
export const MOVES = new Map();

function build() {
  MOVES.clear();
  for (const entry of authored(files)) MOVES.set(entry.id, compileMove(entry, shapes));
}
build();

let reloads = 0;
/**
 * Read every move file again (hot reload in Training). Broken data is refused: the old moves stay and the problems come back.
 * @param {number|string} [stamp]  Makes the browser fetch fresh copies. Pass a value that differs between page loads (the
 *                                 clock, say) when the server allows caching; the simulation itself may not read the clock.
 * @returns {Promise<string[]>}    Problems, empty when the new data is live
 */
export async function reloadMoves(stamp = ++reloads) {
  const load = async path => (await import(`${path}?v=${stamp}`)).default;
  const names = Object.keys(files);
  const [newShapes, ...fresh] = await Promise.all([load('../hitboxes.baked.js'), ...names.map(name => load(`./${name}.js`))]);
  const source = Object.fromEntries(names.map((name, i) => [name, fresh[i]]));
  const problems = validateMoves(source);
  if (problems.length === 0) { files = source; shapes = newShapes; build(); }
  return problems;
}

// ---------------------------------------------------------------------------------------------------------- validation

const rule = (ok, what) => ({ ok, what });
const opt = r => ({ ...r, optional: true });
const TEXT = rule(v => typeof v === 'string' && v !== '', 'a text');
const FLAG = rule(v => typeof v === 'boolean', 'true or false');
const LIST = rule(Array.isArray, 'a list');
const TICKS = rule(v => Number.isInteger(v) && v >= 0, 'a whole number of ticks');
const NUMBER = rule(Number.isFinite, 'a number');
const AMOUNT = rule(v => Number.isFinite(v) && v >= 0, 'a number, 0 or more');
const POSITIVE = rule(v => Number.isFinite(v) && v > 0, 'a number above 0');
const DEGREES = rule(v => Number.isFinite(v) && v >= -180 && v <= 180, 'an angle from -180 to 180');
const TIME = rule(v => Number.isFinite(v) && v >= 0 && v < 3, 'a phase time from 0 up to 3');
const OBJECT = rule(v => v !== null && typeof v === 'object', 'an object');
const TAGS = rule(v => Array.isArray(v?.tags) && v.tags.every(t => typeof t === 'string'), '{ tags: [...] }');
const CAPSULES = rule(v => Array.isArray(v) && v.length > 0 && v.every(c => c?.length === 5 && c.every(Number.isFinite) && c[4] > 0), 'a list of [x0, y0, x1, y1, r]');

const STRIKE = { dmg: POSITIVE, kb: AMOUNT, ks: AMOUNT, angle: opt(DEGREES), stun: opt(POSITIVE), mode: opt(TEXT) };
const FIELDS = {
  move: {
    name: TEXT, startup: TICKS, active: TICKS, recovery: TICKS, recoveryHit: TICKS, hits: LIST, motion: opt(LIST), projectiles: opt(LIST),
    chargeAt: opt(POSITIVE), landLag: opt(TICKS), untilLand: opt(FLAG), landHits: opt(LIST), ai: opt(TAGS),
  },
  hit: { ...STRIKE, from: TICKS, to: TICKS, src: TEXT, pad: opt(AMOUNT), shapes: opt(CAPSULES), group: opt(TICKS) },
  motion: { t: TIME, vx: opt(NUMBER), vy: opt(NUMBER), mul: opt(NUMBER), grav: opt(NUMBER), steer: opt(AMOUNT) },
  shot: {
    t: TIME, kind: TEXT, x: NUMBER, y: NUMBER, angle: DEGREES, speed: POSITIVE, life: TICKS, r: POSITIVE, len: POSITIVE, hit: OBJECT,
    grav: opt(NUMBER), pierce: opt(TICKS),
  },
};

/** Compare an object with its field table. Unknown fields count as problems: a typo would otherwise do nothing, silently. */
function checkFields(data, fields, say) {
  for (const [key, r] of Object.entries(fields)) {
    if (data[key] === undefined) { if (!r.optional) say(`${key} is missing`); } else if (!r.ok(data[key])) say(`${key} should be ${r.what}`);
  }
  for (const key of Object.keys(data)) if (!fields[key]) say(`unknown field ${key}`);
}

function checkStrike(hit, say) {
  const mode = hit.mode ?? 'fixed';
  if (!MODES.includes(mode)) say(`unknown mode ${mode}`);
  if (mode === 'fixed' && hit.angle === undefined) say('angle is missing');
}

/** @param {number} limit  Ticks of the phase the hit belongs to, @param {string} phase  its name */
function checkHit(hit, weapon, limit, phase, say) {
  checkFields(hit, FIELDS.hit, say);
  checkStrike(hit, say);
  if (hit.to <= hit.from) say(`ends before it begins (from ${hit.from}, to ${hit.to})`);
  if (hit.to > limit) say(`reaches outside the ${phase} phase (to ${hit.to}, phase ${limit})`);
  if (hit.src === 'manual') { if (!hit.shapes) say('src manual needs shapes'); return; }
  if (!BAKED_SOURCES.includes(hit.src)) say(`unknown src ${hit.src}`);
  if (hit.src === 'weapon' && weapon === 'unarmed') say('src weapon, but there is no weapon');
  if (hit.src === 'chain' && weapon !== 'scythe') say('src chain belongs to the scythe');
}

function checkSorted(list, name, say) {
  if (list?.some((k, i) => i > 0 && k.t < list[i - 1].t)) say(`${name} is not sorted by t`);
}

function checkMove({ charId, weapon, slot, data }, say) {
  const within = (prefix, list, check) => list?.forEach?.((item, i) => check(item, text => say(`${prefix} ${i}: ${text}`)));
  checkFields(data, FIELDS.move, say);

  const slots = charId ? SIG_SLOTS : weapon === 'unarmed' ? SLOTS : BASIC_SLOTS;
  if (!slots.includes(slot)) say(`unknown slot ${slot}`);
  if (charId && !CHARACTERS.find(c => c.id === charId).weapons.includes(weapon)) say(`${charId} does not wield ${weapon}`);

  if (data.startup < 3) say(`startup ${data.startup} is below 3`);
  if (data.active < 1) say('active is below 1');
  if (data.recoveryHit > data.recovery) say('recoveryHit is longer than recovery');
  if (!data.hits?.length && !data.projectiles?.length) say('has nothing to hit with');

  within('hit', data.hits, (h, at) => checkHit(h, weapon, data.active, 'active', at));
  within('landHit', data.landHits, (h, at) => checkHit(h, weapon, data.recoveryHit, 'recovery', at));
  within('motion', data.motion, (k, at) => checkFields(k, FIELDS.motion, at));
  within('projectile', data.projectiles, (p, at) => {
    checkFields(p, FIELDS.shot, at);
    if (p.hit) { checkFields(p.hit, STRIKE, at); checkStrike(p.hit, at); }
  });
  checkSorted(data.motion, 'motion', say);
  checkSorted(data.projectiles, 'projectiles', say);

  if (AIR_SLOTS.includes(slot)) {
    if (!data.untilLand && data.landLag === undefined) say('landLag is missing');
    if (data.untilLand && data.active > LONGEST_FALL) say(`falls for longer than ${LONGEST_FALL} ticks`);
  } else if (data.untilLand || data.landLag !== undefined) say('untilLand and landLag belong to air moves');
  if (data.landHits && !data.untilLand) say('landHits need untilLand');
  if (SIG_SLOTS.includes(slot) !== (data.chargeAt !== undefined)) say('chargeAt belongs to every grounded heavy and to nothing else');
  if (data.chargeAt >= 1) say('chargeAt lies outside the startup');
}

/**
 * Check move data. Without an argument: everything that is registered now.
 * @param {Object} [source]
 * @param {string[]} [warnings]  Receives a line for every hit that should follow the rig but has not been baked yet. It touches nobody.
 * @returns {string[]} one line per problem, empty when all is well
 */
export function validateMoves(source = files, warnings = []) {
  const problems = [];
  for (const entry of authored(source)) {
    const { id, data } = entry;
    checkMove(entry, text => problems.push(`${id}: ${text}`));
    [...data.hits ?? [], ...data.landHits ?? []].forEach((hit, i) => {
      if (hit.src !== 'manual' && !shapes[id]?.[i]?.length) warnings.push(`${id}: hit ${i} (${hit.src}) is not baked yet, run node tools/bake-hitboxes.mjs`);
    });
  }
  return problems;
}
