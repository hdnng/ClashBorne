// Shapes of everything the simulation stores. Plain data only, so that a match can be hashed, copied and inspected.
import { ST } from './constants.js';

/**
 * @typedef {Object} SlotConfig
 * @property {string} charId
 * @property {number} color                 Palette index, 0..3
 * @property {number} team                  Equal teams are allies. In FFA every slot has its own team.
 * @property {'human'|'bot'|'dummy'} control
 * @property {number} [level]               Bot level 0..3 (Easy, Medium, Hard, Expert)
 * @property {string} [weapon]              Start holding this weapon (training, tests)
 */
/**
 * @typedef {Object} MatchConfig
 * @property {number} seed
 * @property {string} stageId
 * @property {'1v1'|'ffa'|'2v2'|'training'} mode
 * @property {SlotConfig[]} slots           2 to 4 entries
 * @property {number} stocks                0 = infinite
 * @property {number} timeLimit             Ticks, 0 = none
 * @property {boolean} friendlyFire
 * @property {boolean} weapons              Spawn Echoes
 * @property {boolean} gadgets              Spawn gadgets
 * @property {boolean} countdown            false = start playing at tick 0
 */

/** Fill in defaults. @returns {MatchConfig} */
export function matchConfig(partial = {}) {
  const base = {
    seed: 1, stageId: 'sunspire', mode: '1v1', stocks: 3, timeLimit: 6 * 60 * 60, friendlyFire: false, weapons: true, gadgets: true, countdown: true,
    slots: [{ charId: 'sorrel' }, { charId: 'veyra' }],
  };
  const cfg = { ...base, ...partial };
  cfg.slots = cfg.slots.map((s, i) => ({ color: 0, team: i, control: 'bot', level: 2, ...s }));
  return cfg;
}

/** @typedef {ReturnType<typeof createFighter>} FighterState */
export function createFighter(id, slot) {
  return {
    // identity
    id, charId: slot.charId, color: slot.color, team: slot.team, control: slot.control,
    // kinematics. (px, py) is the position one tick ago, for render interpolation.
    x: 0, y: 0, vx: 0, vy: 0, px: 0, py: 0, face: 1,
    grounded: false, ground: -1,         // index into stage.platforms, -1 in the air
    wall: 0,                             // -1 / 1 while touching a wall on the left / right in the air
    wallJumps: 0,                        // since the last landing
    // state machine
    state: ST.IDLE, stateT: 0, lag: 0,   // lag: ticks before the fighter may act again
    // movement resources
    airJumps: 2, recoveryUsed: false, airDodgeUsed: false, fastFall: false, coyote: 0, dropT: 0, dropFrom: -1, jumpHold: 0, wallLock: 0,
    // dodge
    dodgeKind: '', dodgeDx: 0, dodgeDy: 0, dodgeAir: false, dodgeCd: 0, dodgeCdMax: 60, chaseT: 0, gravityCancel: false,
    // vitals
    damage: 0, stocks: 3, invuln: 0, out: false, // out = no stocks left
    koT: 0, respawnT: 0, respawnX: 0, respawnY: 0,
    // combat. `move` is an ActiveMove or null.
    move: null, hitstop: 0, hitstun: 0, hitstunMax: 0, launchAngle: 0, launchKb: 0, diUsed: 0, lastHitBy: -1, lastHitT: 0,
    flinch: 0, flinchDir: 1,             // bumped on every hit taken; the animator watches it
    combo: { hits: 0, dmg: 0, by: -1, gap: 0, free: 0, true: true }, // the string this fighter is currently suffering
    // equipment
    weapon: slot.weapon ?? 'unarmed', lastWeapon: '', gadget: '', // '' = none
    aimX: 1, aimY: 0,                    // throw direction, kept for the throw animation
    // input
    input: 0, prevInput: 0, buf: { jump: 0, light: 0, heavy: 0, dodge: 0, pickup: 0 }, tapDir: 0, tapT: 0, holdT: 0,
    // statistics for the results screen
    stats: { dealt: 0, taken: 0, kos: 0, falls: 0, selfDestructs: 0, attacks: 0, hits: 0, longestCombo: 0, bestComboDmg: 0, koDamages: [] },
  };
}

/**
 * @typedef {Object} ActiveMove
 * @property {string} id        Move id, e.g. 'blade.slight' or 'sorrel.bow.nsig'
 * @property {string} slot      'nlight' .. 'dsig'
 * @property {string} weapon
 * @property {0|1|2} phase      0 startup, 1 active, 2 recovery
 * @property {number} pt        Ticks spent in the current phase
 * @property {number[]} len     Effective length of each phase after DEX: [startup, active, recovery]
 * @property {number} t         Ticks since the move started (charge time excluded)
 * @property {number} charge    Ticks held, 0..60
 * @property {boolean} charging
 * @property {boolean} connected
 * @property {boolean} air      Started in the air (gravity-cancelled grounded moves count as ground)
 * @property {Object<string, number>} hitLog   `${hitGroup}:${victimId}` -> tick of the hit
 */

/** Phase time of a move on the 0..3 axis shared by frame data and animation clips: 0-1 startup, 1-2 active, 2-3 recovery. */
export const phaseTime = mv => mv.phase + Math.min(1, mv.pt / Math.max(1, mv.len[mv.phase]));

/** @typedef {ReturnType<typeof createItem>} ItemState */
export function createItem(uid, kind, what, x, y) {
  return {
    uid, kind, what,                     // kind 'weapon': what = 'echo' or a weapon id. kind 'gadget': what = 'bomb' | 'orb' | 'mine'
    x, y, vx: 0, vy: 0, px: x, py: y,
    state: 'fall',                       // 'fall' | 'ground' | 'fly' | 'stuck' | 'armed' | 'triggered'
    t: 0, life: 0, owner: -1, team: -1, ground: -1,
    stuckTo: -1, ox: 0, oy: 0, bounces: 0, spin: 0, face: 1, hitLog: {}, dead: false,
  };
}

/** @typedef {ReturnType<typeof createProjectile>} ProjectileState */
export function createProjectile(uid, kind, owner, team, x, y) {
  return {
    uid, kind, owner, team, x, y, vx: 0, vy: 0, px: x, py: y, t: 0, life: 60, grav: 0, r: 6, len: 30, pierce: 0,
    moveId: '', hit: null, charge: 0, face: 1, hitLog: {}, dead: false,
  };
}
