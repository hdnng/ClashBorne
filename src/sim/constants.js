// Shared vocabulary of the simulation. Pure constants: no logic, no imports.

export const TICK_RATE = 60;

/**
 * InputFrame: one integer bitmask per fighter per tick. Humans, bots and replays all produce exactly this.
 * Directions are digital (analog sticks are quantised to 8 ways by the input layer).
 */
export const IN = Object.freeze({
  LEFT: 1, RIGHT: 2, UP: 4, DOWN: 8, JUMP: 16, LIGHT: 32, HEAVY: 64, DODGE: 128, PICKUP: 256, DASH: 512, TAUNT: 1024,
});
export const IN_MASK = 2047;

/** Fighter states. `f.stateT` counts ticks since the state was entered (0 on the entering tick). */
export const ST = Object.freeze({
  IDLE: 'idle', WALK: 'walk', RUN: 'run', DASH: 'dash', SKID: 'skid', JUMPSQUAT: 'jumpsquat', AIR: 'air', LAND: 'land',
  WALL: 'wall', DODGE: 'dodge', ATTACK: 'attack', HURT: 'hurt', TUMBLE: 'tumble', PICKUP: 'pickup', THROW: 'throw',
  TAUNT: 'taunt', KO: 'ko', RESPAWN: 'respawn', INTRO: 'intro', WIN: 'win', LOSE: 'lose',
});

/** Match phases. Inputs are ignored outside PLAY. */
export const PHASE = Object.freeze({ COUNTDOWN: 'countdown', PLAY: 'play', FINISH: 'finish', OVER: 'over' });

export const WEAPONS = Object.freeze(['blade', 'hammer', 'lance', 'fists', 'bow', 'scythe']);
export const WEAPON_NAMES = Object.freeze({
  unarmed: 'Unarmed', blade: 'Blade', hammer: 'Warhammer', lance: 'Lance', fists: 'Twin Fists', bow: 'Longbow', scythe: 'Chain Scythe',
});
export const GADGETS = Object.freeze(['bomb', 'orb', 'mine']);
export const GADGET_NAMES = Object.freeze({ bomb: 'Tar Bomb', orb: 'Bramble Orb', mine: 'Snapbloom' });

/** Move slots. The first 8 exist for unarmed and every weapon; the last 3 are signatures (unarmed has plain heavies there). */
export const BASIC_SLOTS = Object.freeze(['nlight', 'slight', 'dlight', 'nair', 'sair', 'dair', 'recovery', 'gpound']);
export const SIG_SLOTS = Object.freeze(['nsig', 'ssig', 'dsig']);
export const SLOTS = Object.freeze([...BASIC_SLOTS, ...SIG_SLOTS]);
export const AIR_SLOTS = Object.freeze(['nair', 'sair', 'dair', 'recovery', 'gpound']);

/** Fighter body, in wu. Every fighter shares it, whatever the art looks like. */
export const BODY = Object.freeze({
  HEIGHT: 129,
  /** Hurt capsule: from (0, HURT_Y0) to (0, HURT_Y1) with radius HURT_R. */
  HURT_Y0: -25, HURT_Y1: -100, HURT_R: 25,
  /** Collision box against solids: half width and height, anchored at the feet. */
  HALF_W: 20, BOX_H: 112,
});

/**
 * Weapon geometry along the weapon's own +x axis, measured from the main grip. Fixed so that hitboxes fit every skin.
 * `base`..`tip` is the part that cuts; `r` is the visual half thickness of the striking part; `off` is the second hand's grip.
 */
export const WEAPON_GEO = Object.freeze({
  blade: { base: 10, tip: 70, r: 7, off: null },
  hammer: { base: 46, tip: 78, r: 18, off: -24, butt: -30, head: 62 },
  lance: { base: 34, tip: 96, r: 7, off: -28, butt: -52 },
  fists: { base: 0, tip: 12, r: 13, off: null },
  bow: { base: -38, tip: 38, r: 7, off: null },
  scythe: { base: 0, tip: 22, r: 22, off: null, chainMax: 170 },
});
