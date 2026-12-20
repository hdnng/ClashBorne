// The fighter state machine: what a fighter does with this tick's input.
//
// match.js calls, per fighter and tick: latchInput, then, unless the fighter is in hitstop, tickTimers → updateFighter → updateMove and
// updateHitstun (combat.js) → moveFighter (physics.js).
//
// Whoever owns the state sets the velocity, gravity and friction included: combat.js during ATTACK, HURT and TUMBLE, dodge.js during DODGE,
// this module during all others. moveFighter only turns velocity into position and reports back through landed() and leftGround().
// On the ground, velocity is relative to the platform.
//
// How to read the fields:
//   lag       ticks until the fighter may act again. Presses made meanwhile wait in the buffer and do not age
//   holdT     ticks the current direction has been held. Long enough turns a walk into a run, also straight out of a landing
//   tapDir    direction of the last tap. tapT: ticks left in which a second tap makes it a dash
//   buf.dash  a dash asked for by double-tap or button (set up by match.js on top of state.js)
//   dropFrom  platform to fall through, else -1. On the ground dropT counts down to the drop, in the air until that platform is solid again
//   jumpHold  ticks left in which letting go of Jump cuts the rise
//   wall      side on which the body touches a wall in the air. A clinging fighter faces the wall
//   respawnT  > 0: standing on the personal platform at (respawnX, respawnY), ticks until it dissolves. Counts as airborne, not grounded

import { getCharacter } from '../data/characters.js';
import { T } from '../data/tuning.js';
import { IN, ST } from './constants.js';
import { EV } from './events.js';
import { approach, sign } from './fixed.js';
import { landMove, tryAttack } from './combat.js';
import { tryDodge, updateDodge } from './dodge.js';
import { tryPickupOrThrow, updateThrow } from './items.js';
import { groundUnder } from './physics.js';

// ------------------------------------------------------------------------------------------------------- helpers for everyone

/** Enter a state. `lag`: ticks before the fighter may act again. */
export function setState(f, state, lag = 0) {
  f.state = state; f.stateT = 0; f.lag = lag;
}
export const held = (f, bit) => (f.input & bit) !== 0;
export const pressed = (f, bit) => (f.input & bit) !== 0 && (f.prevInput & bit) === 0;
export const dirX = f => (held(f, IN.RIGHT) ? 1 : 0) - (held(f, IN.LEFT) ? 1 : 0);
export const dirY = f => (held(f, IN.DOWN) ? 1 : 0) - (held(f, IN.UP) ? 1 : 0);

/** Consume a buffered press. `name` is a key of f.buf. */
export function takeBuffer(f, name) {
  if (f.buf[name] <= 0) return false;
  f.buf[name] = 0;
  return true;
}

const BUSY = new Set([ST.ATTACK, ST.HURT, ST.TUMBLE, ST.KO, ST.RESPAWN, ST.INTRO, ST.WIN, ST.LOSE, ST.DODGE, ST.THROW, ST.JUMPSQUAT]);
/** May the fighter start a new action on this tick? */
export const canAct = f => !f.out && f.lag <= 0 && f.hitstun <= 0 && f.hitstop <= 0 && !BUSY.has(f.state);

/** Back to the state a fighter is in when nothing is going on. */
export const toNeutral = f => setState(f, f.grounded ? ST.IDLE : ST.AIR);

const PER_SPD = { walk: 'walkPer', run: 'runPer', dash: 'dashPer', air: 'airPer' };
/** Top speed in wu per tick. @param {'walk'|'run'|'dash'|'air'} gait */
export const topSpeed = (f, gait) => T.move[gait] + T.move[PER_SPD[gait]] * (getCharacter(f.charId).stats.spd - T.stats.mid);

/** Give back everything that solid ground gives back. */
export function refreshAirOptions(f) {
  f.airJumps = T.jump.airJumps;
  f.recoveryUsed = f.airDodgeUsed = f.fastFall = false;
  f.wallJumps = f.wallLock = f.coyote = f.jumpHold = f.dropT = 0;
  f.dropFrom = -1;
}

// --------------------------------------------------------------------------------------------------------------------- input

/** Step 4 of the tick: remember presses. Runs in hitstop too, so that no button is ever lost in a freeze. */
export function latchInput(f, bits) {
  const { buf } = f, before = dirX(f), waiting = f.hitstop > 0 || f.lag > 0;
  f.prevInput = f.input;
  f.input = bits;

  if (!waiting) for (const name in buf) if (buf[name] > 0) buf[name]--;
  const edges = bits & ~f.prevInput;
  if (edges & IN.JUMP) buf.jump = T.buffer.jump;
  if (edges & IN.LIGHT) buf.light = T.buffer.attack;
  if (edges & IN.HEAVY) buf.heavy = T.buffer.attack;
  if (edges & IN.DODGE) buf.dodge = T.buffer.dodge;
  if (edges & IN.PICKUP) buf.pickup = T.buffer.pickup;

  const dir = dirX(f), tapped = dir !== 0 && dir !== before;
  if (edges & IN.DASH || (tapped && dir === f.tapDir && f.tapT > 0)) {
    buf.dash = T.buffer.dodge;
    f.tapDir = dir || f.face; f.tapT = 0;
  } else if (tapped) {
    f.tapDir = dir; f.tapT = T.move.doubleTap;
  } else if (f.tapT > 0) f.tapT--;
  f.holdT = dir !== 0 && dir === before ? f.holdT + 1 : 0;
}

/** Count down whatever runs out by itself. Not called during hitstop, so a freeze never costs the player anything. */
export function tickTimers(f) {
  if (f.lag > 0) f.lag--;
  if (f.invuln > 0) f.invuln--;
  if (f.dodgeCd > 0) f.dodgeCd--;
  if (f.chaseT > 0) f.chaseT--;
  if (f.coyote > 0) f.coyote--;
  if (f.wallLock > 0) f.wallLock--;
  if (f.dropT > 0 && --f.dropT === 0 && !f.grounded) f.dropFrom = -1;
}

// ------------------------------------------------------------------------------------------------------------- state machine

/** Step 5: settle the state and the velocity of this tick. */
export function updateFighter(m, f) {
  f.stateT++;
  f.gravityCancel = false; // updateDodge opens it
  if (f.respawnT > 0 && !leavePlatform(m, f)) return;

  switch (f.state) {
    case ST.KO: return;
    case ST.ATTACK: case ST.HURT: case ST.TUMBLE:
      if (f.move || f.hitstun > 0) { // combat.js is at the wheel, only the wind is ours
        if (!f.grounded) f.vx += m.wind;
        f.jumpHold = 0;
        return;
      }
      toNeutral(f);
      break;
    case ST.DODGE:
      updateDodge(m, f);
      if (f.state === ST.DODGE || f.state === ST.ATTACK) return;
      break;
    case ST.JUMPSQUAT:
      if (!f.grounded || f.stateT >= T.jump.squat) groundJump(m, f); // an edge passed while crouching never eats the jump
      return;
    case ST.THROW: updateThrow(m, f); break;
    case ST.PICKUP: if (f.lag <= 0) toNeutral(f); break;
  }

  if (canAct(f) && startAction(m, f)) {
    if (f.grounded) f.dropFrom = -1; // Down was the first half of this action, not a wish to drop
    return;
  }
  if (f.grounded) moveOnGround(m, f); else moveInAir(m, f);
}

/**
 * Start what the player asked for, the most urgent first. Jump comes before attack: pressing both gives a rising aerial, because the
 * attack waits in the buffer until the feet are off the ground.
 */
function startAction(m, f) {
  const { buf } = f;
  if (buf.dodge > 0 && tryDodge(m, f)) return true;
  if (buf.pickup > 0 && tryPickupOrThrow(m, f)) return true;
  if (buf.jump > 0 && tryJump(m, f)) return true;
  if ((buf.light > 0 || buf.heavy > 0) && tryAttack(m, f)) return true;
  if (!f.grounded) return false;
  if (buf.dash > 0 && tryDash(m, f)) return true;
  if (pressed(f, IN.TAUNT) && f.state !== ST.TAUNT) {
    setState(f, ST.TAUNT, T.taunt.lock);
    m.emit(EV.TAUNT, { id: f.id, x: f.x, y: f.y });
  }
  return false;
}

// ---------------------------------------------------------------------------------------------------------- respawn platform

/** Put a fighter on the personal platform at `at`. */
export function enterPlatform(f, at) {
  f.x = f.px = f.respawnX = at.x; // px and py too: the renderer must not draw a streak across the arena
  f.y = f.py = f.respawnY = at.y;
  f.vx = f.vy = 0;
  f.face = at.x > 0 ? -1 : 1;
  f.grounded = false; f.ground = -1; f.wall = 0;
  f.respawnT = T.match.respawnPlatform;
  for (const name in f.buf) f.buf[name] = 0;
  setState(f, ST.RESPAWN, T.match.respawnHold);
}

/** Returns true once the fighter is off the platform, be it by choice or because it has dissolved. */
function leavePlatform(m, f) {
  f.vx = f.vy = 0;
  if (--f.respawnT > 0 && (f.lag > 0 || !wantsOff(m, f))) return false;
  f.respawnT = 0;
  setState(f, ST.AIR);
  f.coyote = T.jump.coyote; // jumping off is a full ground jump
  return true;
}

/** Any wish to move or act will do. After the match nobody needs to ask: the winner celebrates on solid ground, if there is any below. */
function wantsOff(m, f) {
  if (m.result) return groundUnder(m, f.x, f.y) >= 0;
  const { buf } = f;
  return dirX(f) !== 0 || dirY(f) > 0 || buf.jump > 0 || buf.light > 0 || buf.heavy > 0 || buf.dodge > 0;
}

// -------------------------------------------------------------------------------------------------------------------- ground

function moveOnGround(m, f) {
  const v = T.move, dir = dirX(f), drift = m.wind * T.wind.ground * T.wind.carry;
  settleGroundState(m, f, dir);
  if (m.result && f.state === ST.IDLE && Math.abs(f.vx - drift) < 1) setState(f, m.result.winners.includes(f.id) ? ST.WIN : ST.LOSE);
  if (dropThrough(m, f)) return;

  const gait = gaitOf(f);
  if (f.state === ST.DASH) f.vx = f.face * topSpeed(f, 'dash');
  else if (gait && dir !== 0) f.vx = steer(f.vx, dir * topSpeed(f, gait) + drift, v.accel, v.friction);
  else f.vx = approach(f.vx, drift, f.state === ST.SKID ? v.skid : v.friction);
}

/** Approach `target`: with `gain` to reach it, with `loss` while already faster than that in the same direction. */
const steer = (v, target, gain, loss) => approach(v, target, v * target > 0 && Math.abs(v) > Math.abs(target) ? loss : gain);

const strideOf = f => (f.holdT >= T.move.walkToRun ? 'run' : 'walk');

/** The top speed that counts while a direction is held, '' for none. Landing or picking something up in full stride does not stop anyone. */
function gaitOf(f) {
  switch (f.state) {
    case ST.WALK: return 'walk';
    case ST.RUN: return 'run';
    case ST.LAND: case ST.PICKUP: return strideOf(f);
    default: return '';
  }
}

function settleGroundState(m, f, dir) {
  const v = T.move;
  switch (f.state) {
    case ST.IDLE: case ST.WALK: chooseGait(f, dir); return;
    case ST.RUN:
      if (dir === f.face) return;
      if (Math.abs(f.vx) >= v.skidSpeed) skid(m, f); else chooseGait(f, dir);
      return;
    case ST.DASH:
      if (f.stateT < v.dashTicks) return;
      if (dir === f.face) setState(f, ST.RUN); else skid(m, f);
      return;
    case ST.SKID:
      if (dir === f.face) setState(f, ST.RUN);
      else if (f.vx === 0 || f.stateT >= v.skidTicks) {
        if (dir !== 0) f.face = dir;
        setState(f, dir !== 0 ? ST.RUN : ST.IDLE); // out of the brake straight into a run the other way
      }
      return;
    case ST.LAND: if (f.lag <= 0 && (dir !== 0 || f.stateT >= T.move.landPose)) chooseGait(f, dir); return;
    case ST.TAUNT: if (f.lag <= 0 && (dir !== 0 || f.stateT >= T.taunt.ticks)) chooseGait(f, dir);
  }
}

/** Stand, walk or run, as the stick says. Turning at walking speed is instant. */
function chooseGait(f, dir) {
  const next = dir === 0 ? ST.IDLE : strideOf(f) === 'run' ? ST.RUN : ST.WALK;
  if (dir !== 0) {
    f.face = dir;
    if (f.vx * dir < 0 && Math.abs(f.vx) < T.move.skidSpeed) f.vx = -f.vx;
  }
  if (f.state !== next) setState(f, next);
}

function skid(m, f) {
  setState(f, ST.SKID);
  m.emit(EV.SKID, { id: f.id, x: f.x, y: f.y, dir: sign(f.vx) || f.face, surface: m.stage.platforms[f.ground].surface });
}

function tryDash(m, f) {
  const dir = dirX(f) || f.tapDir, onward = dir === f.face;
  // No chaining: another dash the same way needs a breather as long as a dash. Turning a dash around is always allowed.
  if (onward && (f.state === ST.DASH || (f.state === ST.RUN && f.stateT < T.move.dashTicks))) return false;
  takeBuffer(f, 'dash');
  f.face = dir;
  f.vx = dir * topSpeed(f, 'dash');
  setState(f, ST.DASH, T.move.dashCancel);
  m.emit(EV.DASH, { id: f.id, x: f.x, y: f.y, dir });
  return true;
}

/** Down on a soft platform. The drop waits `dropDelay` ticks, because Down may be the first half of a down attack. */
function dropThrough(m, f) {
  const soft = !m.stage.platforms[f.ground].solid;
  if (soft && pressed(f, IN.DOWN) && !BUSY.has(f.state)) { f.dropFrom = f.ground; f.dropT = T.move.dropDelay; }
  if (f.dropFrom < 0 || f.dropT > 0 || !canAct(f)) return false;
  f.dropFrom = soft ? f.ground : -1;
  if (!soft) return false;
  f.dropT = T.move.dropIgnore;
  liftOff(m, f);
  setState(f, ST.AIR);
  return true;
}

/** Feet off the ground. A moving platform passes its speed on. */
function liftOff(m, f) {
  if (f.grounded) f.vx += m.stage.platforms[f.ground].vx;
  f.grounded = false; f.ground = -1;
}

// --------------------------------------------------------------------------------------------------------------------- jumps

/** Ground jump, wall jump, ground jump just past an edge, air jump: the first that is possible. */
function tryJump(m, f) {
  if (f.grounded) setState(f, ST.JUMPSQUAT);
  else if (f.wall !== 0) wallJump(m, f);
  else if (f.coyote > 0) groundJump(m, f);
  else if (f.airJumps > 0) airJump(m, f);
  else return false; // the press stays buffered for the landing
  takeBuffer(f, 'jump');
  return true;
}

function groundJump(m, f) {
  liftOff(m, f);
  leap(m, f, T.jump.ground, 'ground');
  f.jumpHold = T.jump.shortHopWindow + 1; // the window opens after the tick of the jump itself
  cutShortHop(f);
}

function airJump(m, f) {
  f.airJumps--;
  if (f.vx * dirX(f) < 0) f.vx = 0; // it may turn the fighter around on the spot
  leap(m, f, T.jump.air, 'air');
}

function wallJump(m, f) {
  const w = T.wall;
  let power = w.jumpY;
  for (let i = wallFatigue(f); i > 0; i--) power *= w.fatigueJump;
  f.face = -f.wall;
  f.vx = f.face * w.jumpX;
  f.wallJumps++;
  f.recoveryUsed = false;
  leap(m, f, power, 'wall');
  f.wallLock = w.lock;
}

/** 0 for the first `freeJumps` wall jumps of an airtime, then one more each time. */
const wallFatigue = f => Math.max(0, f.wallJumps - T.wall.freeJumps + 1);

function leap(m, f, power, kind) {
  f.vy = -power;
  f.wall = f.coyote = f.jumpHold = 0;
  f.fastFall = false;
  setState(f, ST.AIR);
  m.emit(EV.JUMP, { id: f.id, x: f.x, y: f.y, kind, face: f.face });
}

/** Letting go of Jump early cuts the rise, once. */
function cutShortHop(f) {
  if (f.jumpHold <= 0) return;
  if (held(f, IN.JUMP)) { f.jumpHold--; return; }
  if (f.vy < 0) f.vy *= T.jump.shortHop;
  f.jumpHold = 0;
}

// ----------------------------------------------------------------------------------------------------------------------- air

function moveInAir(m, f) {
  const v = T.move, dir = f.wallLock > 0 ? 0 : dirX(f), down = held(f, IN.DOWN);
  if (f.state === ST.WALL || (f.state === ST.AIR && f.vy >= 0)) {
    if (f.wall !== 0 && dir === f.wall && !down) { cling(m, f); return; }
    if (f.state === ST.WALL) setState(f, ST.AIR);
  }
  if (dir !== 0 && f.state === ST.AIR) f.face = dir;
  cutShortHop(f);

  const drift = m.wind * T.wind.carry;
  if (dir !== 0) f.vx = steer(f.vx, dir * topSpeed(f, 'air') + drift, v.airAccel, v.airFriction);
  else f.vx = approach(f.vx, drift, v.airFriction + Math.abs(m.wind));

  // Fast-fall: Down pressed at the peak or later, or still held when the peak comes.
  const opens = f.vy >= v.fastFallFrom && f.vy - v.gravity < v.fastFallFrom;
  if (down && !f.fastFall && f.state === ST.AIR && f.vy >= v.fastFallFrom && (opens || pressed(f, IN.DOWN))) {
    f.fastFall = true;
    m.emit(EV.FASTFALL, { id: f.id, x: f.x, y: f.y });
  }
  f.vy = f.fastFall ? v.fastFall : approach(f.vy, v.maxFall, v.gravity);
}

function cling(m, f) {
  if (f.state !== ST.WALL) {
    setState(f, ST.WALL);
    f.fastFall = f.airDodgeUsed = false;
    m.emit(EV.WALL_CLING, { id: f.id, x: f.x, y: f.y, side: f.wall });
  }
  f.face = f.wall;
  f.vx = 0;
  f.vy = Math.min(T.wall.slide + T.wall.fatigueSlide * wallFatigue(f), T.move.maxFall);
}

// ------------------------------------------------------------------------------------------------------ reports from physics

const AT_EASE = new Set([ST.IDLE, ST.WALK, ST.RUN, ST.DASH, ST.SKID, ST.LAND, ST.TAUNT, ST.INTRO, ST.WIN, ST.LOSE]);

/** The ground is gone: an edge was crossed or the platform vanished. Attacks, dodges and throws carry on in the air. */
export function leftGround(m, f) {
  liftOff(m, f);
  f.dropFrom = -1;
  if (!AT_EASE.has(f.state)) return;
  setState(f, ST.AIR, f.lag);
  f.coyote = T.jump.coyote + 1; // the timer runs once before it is first used
}

/** The feet touched ground, coming down at `speed` wu per tick. */
export function landed(m, f, speed) {
  const ground = m.stage.platforms[f.ground];
  f.vx -= ground.vx;
  refreshAirOptions(f);
  f.dodgeCd = Math.min(f.dodgeCd, T.dodge.cooldown);
  m.emit(EV.LAND, { id: f.id, x: f.x, y: f.y, speed, surface: ground.surface });

  let lag = speed >= T.move.hardLandSpeed ? T.move.hardLandLag : T.move.landLag;
  switch (f.state) {
    case ST.TUMBLE: setState(f, ST.HURT); return; // nobody spins on the floor: reel on until the hitstun is over
    case ST.HURT: case ST.DODGE: case ST.THROW: case ST.PICKUP: return; // goes on, now on the ground
    case ST.ATTACK: {
      const moveLag = landMove(m, f, speed);
      if (moveLag < 0) return;
      lag = Math.max(lag, moveLag);
    }
  }
  setState(f, ST.LAND, lag);
}
