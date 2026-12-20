// A fighter's body as a bot imagines it: the movement rules of the simulation for a single fighter, without events, buffers or garbage.
// A bot tries hundreds of short futures per decision, which is affordable only because this copy costs a small fraction of the real thing.
//
// It follows src/sim line by line: fighter.js (ground, air, jumps, walls), dodge.js, the motion of attacks and the flight in hitstun of
// combat.js, and the swept collision of physics.js. test/bots.test.mjs runs both side by side, so they cannot drift apart unnoticed.
// Left out, because no plan depends on it: other fighters in the way, letting go of Jump in mid-rise, blocks that move into a fighter, the
// 1/1024 grid, except where it decides something: at top speed an attacker keeps pushing or lets go, depending on how the speed rounds.
//
//   step            one tick with every rule
//   coast, travel   many ticks with the stick held still. Free flight, which is most of any future, takes a short cut
//   swing           only the path of an attack, for trying many attacks from one spot
import { getCharacter } from '../data/characters.js';
import { T } from '../data/tuning.js';
import { BODY, ST } from '../sim/constants.js';
import { topSpeed } from '../sim/fighter.js';
import { approach, clamp, datan2, dcos, dsin, q, wrapDeg } from '../sim/fixed.js';
import { applyMotion, effectiveLengths, getMove, keyedValue } from '../sim/moves.js';
import { LOW, PY, STRIDE, VX, X0, X1, Y } from './world.js';

/** States of a body. From IDLE on it stands on the ground and is at ease. BUSY covers pick up, throw, taunt and the respawn platform. */
export const S = Object.freeze({ AIR: 0, WALL: 1, SQUAT: 2, DODGE: 3, MOVE: 4, HURT: 5, BUSY: 6, IDLE: 7, WALK: 8, RUN: 9, DASH: 10, SKID: 11, LAND: 12 });

const STATE_OF = {
  [ST.AIR]: S.AIR, [ST.WALL]: S.WALL, [ST.JUMPSQUAT]: S.SQUAT, [ST.DODGE]: S.DODGE, [ST.ATTACK]: S.MOVE, [ST.HURT]: S.HURT, [ST.TUMBLE]: S.HURT,
  [ST.PICKUP]: S.BUSY, [ST.THROW]: S.BUSY, [ST.IDLE]: S.IDLE, [ST.WALK]: S.WALK, [ST.RUN]: S.RUN, [ST.DASH]: S.DASH, [ST.SKID]: S.SKID, [ST.LAND]: S.LAND,
};

/** What a body can be told to start. DODGE and DASH take a direction, MOVE a strike. HOP is a ground jump with the button let go at once. */
export const DO = Object.freeze({ NOTHING: 0, JUMP: 1, HOP: 2, DODGE: 3, MOVE: 4, DASH: 5, DROP: 6, FASTFALL: 7 });

export const DODGE_KIND = Object.freeze({ spot: 0, dir: 1, chase: 2 });
const DIAGONAL = 0.7071067811865476;
const { HALF_W, BOX_H } = BODY;
const SKIN = 1 / 64;

export class Body {
  constructor() {
    this.x = 0; this.y = 0; this.vx = 0; this.vy = 0; this.face = 1;
    this.state = S.AIR; this.stateT = 0; this.lag = 0;
    this.grounded = false; this.ground = -1; this.wall = 0;
    // what is left to get back with
    this.airJumps = 0; this.recoveryUsed = false; this.airDodgeUsed = false; this.dodgeCd = 0; this.chaseT = 0; this.wallJumps = 0;
    // small print of the movement rules
    this.fastFall = false; this.wallLock = 0; this.coyote = 0; this.dropFrom = -1; this.dropT = 0; this.dir = 0; this.holdT = 0;
    this.tapDir = 0; this.tapT = 0; this.dashT = 0; // a second tap in time makes a dash, wanted or not
    this.dodge = 0; this.invuln = 0;
    this.hitstop = 0; this.hitstun = 0; this.bent = 0; this.stickX = 0; this.stickY = 0; // the stick counts in hitstun only: DI
    this.pinned = false;        // waiting on the respawn platform
    // the attack that is running: compiled move data and its place on the time axis
    this.move = null; this.phase = 0; this.pt = 0; this.s = 0; this.a = 0; this.r = 0; this.nextKey = 0; this.hanging = false; this.hold = 0;
    // who it is
    this.charId = ''; this.walk = 0; this.run = 0; this.dash = 0; this.air = 0;
  }

  /** Take over another body. */
  copy(b) {
    this.x = b.x; this.y = b.y; this.vx = b.vx; this.vy = b.vy; this.face = b.face;
    this.state = b.state; this.stateT = b.stateT; this.lag = b.lag;
    this.grounded = b.grounded; this.ground = b.ground; this.wall = b.wall;
    this.airJumps = b.airJumps; this.recoveryUsed = b.recoveryUsed; this.airDodgeUsed = b.airDodgeUsed;
    this.dodgeCd = b.dodgeCd; this.chaseT = b.chaseT; this.wallJumps = b.wallJumps;
    this.fastFall = b.fastFall; this.wallLock = b.wallLock; this.coyote = b.coyote; this.dropFrom = b.dropFrom; this.dropT = b.dropT;
    this.dir = b.dir; this.holdT = b.holdT; this.tapDir = b.tapDir; this.tapT = b.tapT; this.dashT = b.dashT; this.dodge = b.dodge; this.invuln = b.invuln;
    this.hitstop = b.hitstop; this.hitstun = b.hitstun; this.bent = b.bent; this.stickX = b.stickX; this.stickY = b.stickY;
    this.pinned = b.pinned;
    this.move = b.move; this.phase = b.phase; this.pt = b.pt; this.s = b.s; this.a = b.a; this.r = b.r;
    this.nextKey = b.nextKey; this.hanging = b.hanging; this.hold = b.hold;
    this.charId = b.charId; this.walk = b.walk; this.run = b.run; this.dash = b.dash; this.air = b.air;
    return this;
  }

  /** Read a fighter of the simulation, or a snapshot of one: anything with the fields of FighterState. */
  load(f) {
    this.x = f.x; this.y = f.y; this.vx = f.vx; this.vy = f.vy; this.face = f.face;
    this.state = STATE_OF[f.state] ?? S.BUSY;
    this.stateT = f.stateT; this.lag = f.lag;
    this.grounded = f.grounded; this.ground = f.ground; this.wall = f.wall;
    this.airJumps = f.airJumps; this.recoveryUsed = f.recoveryUsed; this.airDodgeUsed = f.airDodgeUsed;
    this.dodgeCd = f.dodgeCd; this.chaseT = f.chaseT; this.wallJumps = f.wallJumps;
    this.fastFall = f.fastFall; this.wallLock = f.wallLock; this.coyote = f.coyote; this.dropFrom = f.dropFrom; this.dropT = f.dropT;
    this.dir = 0; this.holdT = f.holdT; this.tapDir = f.tapDir ?? 0; this.tapT = f.tapT ?? 0; this.dashT = f.buf?.dash ?? 0; // known of the own fighter only
    this.dodge = DODGE_KIND[f.dodgeKind] ?? 0; this.invuln = f.invuln;
    this.hitstop = f.hitstop; this.hitstun = f.hitstun; this.bent = f.diUsed; this.stickX = 0; this.stickY = 0;
    this.pinned = f.respawnT > 0;
    if (this.charId !== f.charId) {
      this.charId = f.charId;
      this.walk = topSpeed(f, 'walk'); this.run = topSpeed(f, 'run'); this.dash = topSpeed(f, 'dash'); this.air = topSpeed(f, 'air');
    }
    const mv = f.move;
    this.move = mv ? getMove(mv.id) : null;
    this.hold = 0;
    if (this.move) {
      this.phase = mv.phase; this.pt = mv.pt; this.s = mv.len[0]; this.a = mv.len[1]; this.r = mv.len[2];
      this.nextKey = mv.nextKey; this.hanging = mv.hanging;
    }
    return this;
  }

  /** Ticks during which it cannot start anything yet. 0: it can on the next tick. */
  get busy() {
    let left = Math.max(0, this.lag - 1);
    if (this.hitstun > 0) left = this.hitstun;
    else if (this.move) left = (this.phase === 0 ? this.s - 1 - this.pt + this.hold + this.a : this.phase === 1 ? this.a - 1 - this.pt : -1 - this.pt) + this.r;
    else if (this.state === S.DODGE) left = dodgeLength(this.dodge) - 1 - this.stateT;
    else if (this.state === S.SQUAT) left = T.jump.squat - this.stateT;
    return this.hitstop + left;
  }
}

/** Positions per tick: path.x[k], path.y[k] is where a body will be k ticks from now. */
export class Path {
  constructor(length = 64) { this.x = new Float64Array(length); this.y = new Float64Array(length); }
}

/** Frame data of one move for one fighter, the form in which bodies take attacks. `connected`: with the short recovery of a hit. */
export function strikeFor(move, charId, connected = false) {
  const [s, a, r] = effectiveLengths(move, getCharacter(charId).stats.dex, connected);
  return { move, s, a, r };
}

// ----------------------------------------------------------------------------------------------------------------- one tick

/**
 * Advance a body by one tick, the k-th from now.
 * @param {Body} b
 * @param {import('./world.js').World} w
 * @param {number} k        1 = the next tick of the match
 * @param {number} dir      Stick: -1, 0, 1
 * @param {number} [act]    One of DO: started on this tick, if the body is free to
 * @param {number} [ax]     Direction of a dodge or dash, facing of a move (0 = as it is)
 * @param {number} [ay]
 * @param {{ move: Object, s: number, a: number, r: number }} [strike]  For DO.MOVE
 * @returns {boolean} true if `act` was started
 */
export function step(b, w, k, dir, act = 0, ax = 0, ay = 0, strike = null) {
  if (b.pinned) return false;
  const row = w.row(k);
  if (b.grounded) {
    const at = row + b.ground * STRIDE;
    if (w.data[at + X0] === Infinity) offGround(b, w, row); else { b.x += w.data[at + VX]; b.y = w.data[at + Y]; }
  }
  if (b.dashT > 0 && b.hitstop <= 0 && b.lag <= 0) b.dashT--;
  if (act === DO.DASH) { b.tapDir = ax; b.tapT = 0; } else if (dir !== 0 && dir !== b.dir) {
    if (dir === b.tapDir && b.tapT > 0) { b.dashT = T.buffer.dodge; b.tapT = 0; } else { b.tapDir = dir; b.tapT = T.move.doubleTap; }
  } else if (b.tapT > 0) b.tapT--;
  b.holdT = dir !== 0 && dir === b.dir ? b.holdT + 1 : 0;
  b.dir = dir;
  if (b.hitstop > 0) { b.hitstop--; return false; }

  if (b.lag > 0) b.lag--;
  if (b.invuln > 0) b.invuln--;
  if (b.dodgeCd > 0) b.dodgeCd--;
  if (b.chaseT > 0) b.chaseT--;
  if (b.coyote > 0) b.coyote--;
  if (b.wallLock > 0) b.wallLock--;
  if (b.dropT > 0 && --b.dropT === 0 && !b.grounded) b.dropFrom = -1;
  b.stateT++;

  const wind = w.windAt(k);
  let started = false, moving = true; // moving: the rules for walking and falling apply on this tick
  switch (b.state) {
    case S.HURT:
      if (b.hitstun > 0) { reel(b, wind); moving = false; } else neutral(b);
      break;
    case S.MOVE:
      if (b.move) { if (!b.grounded) b.vx += wind; advance(b, w, row, dir); moving = false; } else neutral(b);
      break;
    case S.DODGE:
      moving = dodging(b);
      if (!moving && act === DO.MOVE && opensCancel(b)) { begin(b, w, row, dir, act, ax, ay, strike); advance(b, w, row, dir); started = true; }
      break;
    case S.SQUAT:
      if (!b.grounded || b.stateT >= T.jump.squat) groundJump(b, w, row, b.hold > 0);
      moving = false;
      break;
    case S.BUSY: if (b.lag <= 0) neutral(b); break;
  }
  if (moving) {
    const able = b.lag <= 0 && b.state !== S.BUSY && b.state !== S.DODGE;
    if (act !== 0 && able) started = begin(b, w, row, dir, act, ax, ay, strike);
    if (!started && b.dashT > 0 && able && b.grounded && begin(b, w, row, dir, DO.DASH, dir || b.tapDir, 0, null)) b.dashT = 0;
    else if (!started) { if (b.grounded) onGround(b, dir, wind, w, row); else inAir(b, dir, wind, act === DO.FASTFALL); } else {
      if (b.grounded) b.dropFrom = -1; // Down was the first half of something else
      if (act === DO.MOVE) advance(b, w, row, dir);
    }
  }
  collide(b, w, row, dir);
  return started;
}

/** Gravity cancel: an airborne spot dodge may turn into a grounded attack. */
const opensCancel = b => b.dodge === DODGE_KIND.spot && !b.grounded && b.stateT >= T.dodge.gcFrom;

function enter(b, state, lag = 0) { b.state = state; b.stateT = 0; b.lag = lag; }
const neutral = b => enter(b, b.grounded ? S.IDLE : S.AIR);

function begin(b, w, row, dir, act, ax, ay, strike) {
  switch (act) {
    case DO.JUMP: case DO.HOP:
      if (b.grounded) { enter(b, S.SQUAT); b.hold = act === DO.HOP ? 1 : 0; return true; }
      if (b.wall !== 0) { wallJump(b); return true; }
      if (b.coyote > 0) { groundJump(b, w, row, act === DO.HOP); return true; }
      if (b.airJumps <= 0) return false;
      b.airJumps--;
      if (b.vx * dir < 0) b.vx = 0;
      leap(b, T.jump.air);
      return true;
    case DO.DODGE: return dodge(b, ax, b.grounded ? Math.min(0, ay) : ay);
    case DO.MOVE:
      if (strike.move.air === (b.grounded || b.state === S.DODGE)) return false; // no flying kicks on the floor
      if (strike.move.slot === 'recovery') { if (b.recoveryUsed) return false; b.recoveryUsed = true; }
      if (ax !== 0) b.face = ax;
      b.move = strike.move; b.s = strike.s; b.a = strike.a; b.r = strike.r;
      b.phase = 0; b.pt = -1; b.nextKey = 0; b.hold = 0;
      b.hanging = !strike.move.air && !b.grounded;
      if (b.hanging) b.vx = b.vy = 0;
      enter(b, S.MOVE);
      return true;
    case DO.DASH:
      if (!b.grounded || (ax === b.face && (b.state === S.DASH || (b.state === S.RUN && b.stateT < T.move.dashTicks)))) return false;
      b.face = ax; b.vx = ax * b.dash;
      enter(b, S.DASH, T.move.dashCancel);
      return true;
    case DO.DROP:
      if (!b.grounded || w.solid[b.ground]) return false;
      b.dropFrom = b.ground; b.dropT = T.move.dropDelay;
      return false; // the fighter goes on standing for a moment
    case DO.FASTFALL:
      if (!b.grounded && b.state <= S.WALL && b.vy >= T.move.fastFallFrom) { if (b.state === S.WALL) enter(b, S.AIR); b.fastFall = true; }
  }
  return false;
}

// ---------------------------------------------------------------------------------------------------------- many ticks at once

/**
 * Advance up to `n` ticks, beginning with the k-th from now, with the stick held at `dir` and no button pressed. Stops after the tick on
 * which the body lands, loses its footing or touches a wall. Writes the way it takes to `path`, if there is one.
 * @returns {number} ticks done
 */
export function coast(b, w, k, n, dir, path = null) {
  let done = 0;
  while (done < n) {
    const clear = Math.min(glides(b), n - done);
    const free = clear >= 2 ? Math.min(clear, clearance(b, w, k + done)) : 0;
    if (free >= 2) { glide(b, w, k + done, free, dir, path); done += free; continue; }
    const stood = b.grounded;
    step(b, w, k + done, dir);
    if (path) { path.x[k + done] = b.x; path.y[k + done] = b.y; }
    done++;
    if (b.grounded !== stood || b.wall !== 0) break;
  }
  return done;
}

/** Like `coast`, but never stops early. */
export function travel(b, w, k, n, dir, path = null) {
  for (let done = 0; done < n;) done += coast(b, w, k + done, n - done, dir, path);
}

/** Ticks for which nothing but plain flight can happen to the body, if platforms stay out of the way. 0 = it needs `step`. */
function glides(b) {
  if (b.grounded || b.hitstop > 0 || b.pinned || b.wall !== 0) return 0;
  if (b.state === S.AIR) return b.wallLock > 0 || b.dropT > 0 ? 0 : 999;
  if (b.state === S.HURT) return b.stickX || b.stickY ? 0 : b.hitstun;
  return 0;
}

/** Ticks that will certainly pass before the body can touch anything, whatever it does with the stick. Rounded down. */
function clearance(b, w, k) {
  const { data } = w, { x, y, vy } = b, M = T.move, platform = w.moving ? 4 : 0;
  const side = Math.max(Math.abs(b.vx), b.air) + Math.abs(w.windAt(k)) * T.wind.carry + platform;
  const sink = Math.max(vy, b.fastFall ? M.fastFall : M.maxFall) + platform;
  const hurt = b.state === S.HURT, apex = vy < 0 ? -vy / (M.gravity * (hurt ? T.combat.hitGravity : 1)) : 0; // ticks to the peak
  let least = 999;
  for (let i = 0, at = w.row(k); i < w.n; i++, at += STRIDE) {
    const gap = Math.max(data[at + X0] - x, x - data[at + X1]) - HALF_W, top = data[at + Y], low = data[at + LOW];
    let ticks = gap > 0 ? gap / side : 0;
    if (y <= top) ticks = Math.max(ticks, (top - y) / sink);
    else if (low < top) { // a soft platform overhead counts only after the feet have passed it
      const short = y + apex * vy / 2 - top; // how far below it the jump ends
      if (short > 0 && !w.moving) continue;
      ticks = Math.max(ticks, short > 0 ? short / platform : hurt || w.moving ? (y - top) / (platform - vy) : apex);
    } else if (y >= low) ticks = Math.max(ticks, vy < 0 ? (y - low) / (platform - vy) : 99);
    if (ticks < least) least = ticks;
  }
  return Math.floor(least);
}

/** `n` ticks of flight with nothing in the way. */
function glide(b, w, k, n, dir, path) {
  const M = T.move, C = T.combat, hurt = b.state === S.HURT, windy = w.moving, max = b.fastFall ? M.fastFall : M.maxFall, { gravity } = M;
  let { x, y, vx, vy } = b;
  for (let i = k; i < k + n; i++) {
    const wind = windy ? w.windAt(i) : 0;
    if (hurt) {
      vx = (vx + wind) * C.drag; vy *= C.drag;
      if (vy < M.maxFall) vy = Math.min(vy + gravity * C.hitGravity, M.maxFall);
    } else {
      const drift = wind * T.wind.carry;
      if (dir !== 0) vx = steer(vx, dir * b.air + drift, M.airAccel, M.airFriction); else vx = approach(vx, drift, M.airFriction + Math.abs(wind));
      vy = b.fastFall ? max : approach(vy, max, gravity);
    }
    x += vx; y += vy;
    if (path) { path.x[i] = x; path.y[i] = y; }
  }
  b.x = x; b.y = y; b.vx = vx; b.vy = vy;
  if (dir !== 0 && !hurt) b.face = dir;
  if (dir !== 0 && dir !== b.dir) { b.tapDir = dir; b.tapT = T.move.doubleTap; }
  b.tapT = Math.max(0, b.tapT - n); b.dashT = 0;
  b.holdT = dir === 0 ? 0 : dir === b.dir ? b.holdT + n : n - 1;
  b.dir = dir;
  b.stateT += n;
  b.lag = Math.max(0, b.lag - n); b.invuln = Math.max(0, b.invuln - n); b.dodgeCd = Math.max(0, b.dodgeCd - n);
  b.chaseT = Math.max(0, b.chaseT - n); b.coyote = Math.max(0, b.coyote - n);
  if (hurt && (b.hitstun -= n) <= 0) neutral(b);
}

/** Motion keys of a move, spread over its ticks for one fighter's frame data, so that `swing` need not search for them every time. */
function scoreOf({ move, s, a }) {
  const length = s + Math.min(a, 40), score = { keys: [], steer: [], grav: [], vx: [], vy: [] };
  for (let i = 0, next = 0; i < length; i++) {
    const t = i < s ? i / s : 1 + (i - s) / a, due = [];
    while (next < move.motion.length && move.motion[next].t <= t) due.push(move.motion[next++]);
    score.keys.push(due);
    score.steer.push(keyedValue(move, 'steer', t)); score.grav.push(keyedValue(move, 'grav', t) ?? 1);
    score.vx.push(keyedValue(move, 'vx', t) !== undefined); score.vy.push(keyedValue(move, 'vy', t) !== undefined);
  }
  return score;
}

/** What is left of a strike after `done` ticks of startup, as a strike of its own. */
export function restOf(strike, done) {
  const score = strike.move.motion.length > 0 ? strike.score ??= scoreOf(strike) : null;
  return { ...strike, s: Math.max(1, strike.s - done), score: score && Object.fromEntries(Object.entries(score).map(([key, list]) => [key, list.slice(done)])) };
}

/**
 * Where an attack carries the body if it starts on the k-th tick from now. Fills path[i] for the ticks i = 0 .. s + a - 1 of the attack.
 * Quicker than `step` because it looks at the floor only, not at walls; the body itself stays as it is.
 * @returns {number} how many ticks the attack lasts: fewer than s + a if a landing cuts it short
 */
export function swing(b, w, k, strike, face, dir, path) {
  const { move, s } = strike, M = T.move, length = s + Math.min(strike.a, 40), { grounded } = b, floats = !move.air && !grounded;
  const score = move.motion.length > 0 ? strike.score ??= scoreOf(strike) : null;
  const under = grounded ? b.ground : w.below(k, b.x, b.y), at = w.row(k) + under * STRIDE;
  const floor = under >= 0 ? w.data[at + Y] : Infinity, x0 = under >= 0 ? w.data[at + X0] : -Infinity, x1 = under >= 0 ? w.data[at + X1] : Infinity;
  const top = grounded ? b.walk : b.air, gain = grounded ? M.accel : M.airAccel, loss = grounded ? M.friction : M.airFriction;
  const ease = grounded || floats ? 0 : T.combat.airSteer, lo = Math.min(x0, b.x), hi = Math.max(x1, b.x);
  const xs = path.x, ys = path.y;
  let { x, y } = b, vx = floats ? 0 : b.vx, vy = floats ? 0 : b.vy;
  for (let i = 0; i < length; i++) {
    const grip = score ? score.steer[i] ?? ease : ease;
    if (dir !== 0 && grip > 0 && q(vx) * dir < top) vx = dir * Math.min(vx * dir + gain * grip, top);
    else if (!score || !score.vx[i]) vx = approach(vx, 0, loss);
    if (!grounded && (!floats || (score && score.vy[i])) && vy < M.maxFall) vy = Math.min(vy + M.gravity * (score ? score.grav[i] : 1), M.maxFall);
    if (score) {
      for (const key of score.keys[i]) {
        if (key.mul !== undefined) { vx *= key.mul; vy *= key.mul; }
        if (key.vx !== undefined) vx = key.vx * face;
        if (key.vy !== undefined) vy = key.vy;
      }
    }
    x += vx; y += vy;
    if (grounded && vy === 0) { if (!move.leavesEdge) x = x < lo ? lo : x > hi ? hi : x; } else if (vy > 0 && y >= floor && x >= x0 && x <= x1) {
      xs[i] = x; ys[i] = floor;
      return i + 1; // a landing ends air moves, and turns a ground pound into its shockwave
    }
    xs[i] = x; ys[i] = y;
  }
  return length;
}

// ------------------------------------------------------------------------------------------------------------ ground and air

function onGround(b, dir, wind, w, row) {
  const v = T.move, drift = wind * T.wind.ground * T.wind.carry;
  switch (b.state) {
    case S.IDLE: case S.WALK: gaitFor(b, dir); break;
    case S.RUN:
      if (dir === b.face) break;
      if (Math.abs(b.vx) >= v.skidSpeed) enter(b, S.SKID); else gaitFor(b, dir);
      break;
    case S.DASH: if (b.stateT >= v.dashTicks) enter(b, dir === b.face ? S.RUN : S.SKID); break;
    case S.SKID:
      if (dir === b.face) enter(b, S.RUN);
      else if (b.vx === 0 || b.stateT >= v.skidTicks) { if (dir !== 0) b.face = dir; enter(b, dir !== 0 ? S.RUN : S.IDLE); }
      break;
    case S.LAND: if (b.lag <= 0 && (dir !== 0 || b.stateT >= v.landPose)) gaitFor(b, dir); break;
  }
  if (b.dropFrom >= 0 && b.dropT <= 0) {
    if (w.solid[b.ground]) b.dropFrom = -1;
    else if (b.lag <= 0) {
      b.dropFrom = b.ground; b.dropT = v.dropIgnore;
      liftOff(b, w, row);
      enter(b, S.AIR);
      return;
    }
  }
  const stride = b.state === S.WALK ? b.walk : b.state === S.RUN ? b.run
    : b.state === S.LAND || b.state === S.BUSY ? (b.holdT >= v.walkToRun ? b.run : b.walk) : 0;
  if (b.state === S.DASH) b.vx = b.face * b.dash;
  else if (stride > 0 && dir !== 0) b.vx = steer(b.vx, dir * stride + drift, v.accel, v.friction);
  else b.vx = approach(b.vx, drift, b.state === S.SKID ? v.skid : v.friction);
}

const steer = (v, target, gain, loss) => approach(v, target, v * target > 0 && Math.abs(v) > Math.abs(target) ? loss : gain);

function gaitFor(b, dir) {
  const next = dir === 0 ? S.IDLE : b.holdT >= T.move.walkToRun ? S.RUN : S.WALK;
  if (dir !== 0) {
    b.face = dir;
    if (b.vx * dir < 0 && Math.abs(b.vx) < T.move.skidSpeed) b.vx = -b.vx;
  }
  if (b.state !== next) enter(b, next);
}

function inAir(b, dir, wind, down) {
  const v = T.move, d = b.wallLock > 0 ? 0 : dir;
  if (b.state === S.WALL || (b.state === S.AIR && b.vy >= 0)) {
    if (b.wall !== 0 && d === b.wall && !down) { cling(b); return; }
    if (b.state === S.WALL) enter(b, S.AIR);
  }
  if (d !== 0 && b.state === S.AIR) b.face = d;
  const drift = wind * T.wind.carry;
  if (d !== 0) b.vx = steer(b.vx, d * b.air + drift, v.airAccel, v.airFriction);
  else b.vx = approach(b.vx, drift, v.airFriction + Math.abs(wind));
  b.vy = b.fastFall ? v.fastFall : approach(b.vy, v.maxFall, v.gravity);
}

/** Ticks of fatigue: 0 for the first few wall jumps of an airtime, then one more each time. */
const wallFatigue = b => Math.max(0, b.wallJumps - T.wall.freeJumps + 1);

function cling(b) {
  if (b.state !== S.WALL) { enter(b, S.WALL); b.fastFall = b.airDodgeUsed = false; }
  b.face = b.wall;
  b.vx = 0;
  b.vy = Math.min(T.wall.slide + T.wall.fatigueSlide * wallFatigue(b), T.move.maxFall);
}

function liftOff(b, w, row) {
  if (b.grounded) b.vx += w.data[row + b.ground * STRIDE + VX];
  b.grounded = false; b.ground = -1;
}
function offGround(b, w, row) {
  liftOff(b, w, row);
  b.dropFrom = -1;
  if (b.state < S.IDLE) return;
  enter(b, S.AIR, b.lag);
  b.coyote = T.jump.coyote + 1;
}

// ------------------------------------------------------------------------------------------------------------------- jumps

function leap(b, power) {
  b.vy = -power;
  b.wall = b.coyote = 0;
  b.fastFall = false;
  enter(b, S.AIR);
}
function groundJump(b, w, row, short) {
  liftOff(b, w, row);
  leap(b, T.jump.ground * (short ? T.jump.shortHop : 1));
  b.hold = 0;
}
function wallJump(b) {
  let power = T.wall.jumpY;
  for (let i = wallFatigue(b); i > 0; i--) power *= T.wall.fatigueJump;
  b.face = -b.wall;
  b.vx = b.face * T.wall.jumpX;
  b.wallJumps++;
  b.recoveryUsed = false;
  leap(b, power);
  b.wallLock = T.wall.lock;
}

// ------------------------------------------------------------------------------------------------------------------- dodges

function dodge(b, dx, dy) {
  const d = T.dodge, air = !b.grounded, kind = dx === 0 && dy === 0 ? DODGE_KIND.spot : b.chaseT > 0 ? DODGE_KIND.chase : DODGE_KIND.dir;
  if (kind === DODGE_KIND.chase) {
    b.chaseT = 0;
    b.dodgeCd = Math.max(b.dodgeCd, d.chaseCooldown);
  } else {
    if (b.dodgeCd > 0 || (air && b.airDodgeUsed)) return false;
    b.dodgeCd = air ? d.airCooldown : d.cooldown;
    if (air) b.airDodgeUsed = true;
  }
  if (kind !== DODGE_KIND.spot) {
    const speed = (kind === DODGE_KIND.chase ? d.chaseSpeed : d.dirSpeed) * (dx !== 0 && dy !== 0 ? DIAGONAL : 1);
    b.vx = dx * speed; b.vy = dy * speed;
    if (dx !== 0 && kind === DODGE_KIND.chase) b.face = dx; // any other dodge keeps the eyes on the opponent
  } else if (air) b.vx = b.vy = 0;
  b.dodge = kind;
  b.fastFall = false; b.wallLock = 0;
  enter(b, S.DODGE);
  return true;
}

/** Length of a dodge and its last protected tick. */
const dodgeLength = kind => (kind === DODGE_KIND.spot ? T.dodge.spot : kind === DODGE_KIND.chase ? T.dodge.chase : T.dodge.dir);
export const protectedUntil = kind => (kind === DODGE_KIND.spot ? T.dodge.spotTo : kind === DODGE_KIND.chase ? T.dodge.chaseTo : T.dodge.dirTo);
const protectedFrom = kind => (kind === DODGE_KIND.spot ? T.dodge.spotFrom : kind === DODGE_KIND.chase ? T.dodge.chaseFrom : T.dodge.dirFrom);

/** One tick of a dodge. Returns true once it is over, and walking or falling takes over within the same tick. */
function dodging(b) {
  const t = b.stateT;
  if (t >= dodgeLength(b.dodge)) { neutral(b); return true; }
  if (t === protectedFrom(b.dodge)) b.invuln = Math.max(b.invuln, protectedUntil(b.dodge) - t + 1);
  if (b.dodge !== DODGE_KIND.spot) { b.vx *= T.dodge.dirDecay; b.vy *= T.dodge.dirDecay; }
  else if (b.grounded) b.vx = approach(b.vx, 0, T.move.skid);
  else b.vx = b.vy = 0;
  return false;
}

// ------------------------------------------------------------------------------------------------------- attacks and hitstun

/** One tick of the running attack. `b.hold` counts the charge ticks still to come. */
function advance(b, w, row, dir) {
  const { move } = b, M = T.move;
  if (b.hold > 0 && b.phase === 0 && move.chargeAt !== undefined && b.pt === Math.min(Math.round(move.chargeAt * b.s), b.s - 1)) b.hold--;
  else {
    b.pt++;
    if (b.phase < 2 && ((move.untilLand && b.phase === 1 && b.grounded) || b.pt >= (b.phase === 0 ? b.s : b.a))) { b.phase++; b.pt = 0; }
  }
  const length = b.phase === 0 ? b.s : b.phase === 1 ? b.a : b.r, t = b.phase + Math.min(1, b.pt / Math.max(1, length));

  const recovering = b.phase === 2, floats = b.hanging && !recovering, keyed = move.motion.length > 0;
  const grip = (keyed ? keyedValue(move, 'steer', t) : undefined) ?? (b.grounded || floats ? 0 : T.combat.airSteer), d = grip > 0 ? dir : 0;
  const top = b.grounded ? b.walk : b.air;
  if (d !== 0 && q(b.vx) * d < top) b.vx = d * Math.min(b.vx * d + (b.grounded ? M.accel : M.airAccel) * grip, top);
  else if (recovering || !keyed || keyedValue(move, 'vx', t) === undefined) b.vx = approach(b.vx, 0, b.grounded ? M.friction : M.airFriction);
  if (!b.grounded && !(floats && (!keyed || keyedValue(move, 'vy', t) === undefined))) {
    const limit = b.fastFall ? M.fastFall : M.maxFall;
    if (b.vy < limit) b.vy = Math.min(b.vy + M.gravity * ((keyed ? keyedValue(move, 'grav', t) : undefined) ?? 1), limit);
  }
  if (keyed) b.nextKey = applyMotion(move, b.nextKey, t, b);
  if (b.vy < 0) b.fastFall = false;
  else if (b.grounded && !move.leavesEdge) stopAtEdge(b, w, row);
  if (b.phase === 2 && b.pt >= b.r - 1) { b.move = null; neutral(b); }
}

function stopAtEdge(b, w, row) {
  const { data } = w, x = b.x + b.vx, floor = row + b.ground * STRIDE, y = data[floor + Y];
  for (let i = 0, at = row; i < w.n; i++, at += STRIDE) if (data[at + Y] === y && x >= data[at + X0] && x <= data[at + X1]) return;
  const room = data[floor + (b.vx > 0 ? X1 : X0)] - b.x;
  b.vx = room * b.vx > 0 ? room : 0;
}

/** One tick of hitstun with the stick at rest. */
function reel(b, wind) {
  const C = T.combat, M = T.move;
  if (!b.grounded) b.vx += wind;
  if (b.stickX || b.stickY) bend(b);
  b.vx *= C.drag; b.vy *= C.drag;
  if (!b.grounded && b.vy < M.maxFall) b.vy = Math.min(b.vy + M.gravity * C.hitGravity, M.maxFall);
  if (--b.hitstun === 0) neutral(b);
}

/** Directional influence. A plan that wants it sets `stickX` and `stickY` on the body. */
function bend(b) {
  if (b.grounded || (b.vx === 0 && b.vy === 0)) return;
  const C = T.combat, off = wrapDeg(datan2(b.stickY, b.stickX) - datan2(b.vy, b.vx));
  if (off === 180) return;
  const total = clamp(b.bent + clamp(off, -C.diPerTick, C.diPerTick), -C.diMax, C.diMax), turn = total - b.bent;
  if (turn === 0) return;
  const { vx, vy } = b, cos = dcos(turn), sin = dsin(turn);
  b.vx = vx * cos - vy * sin;
  b.vy = vx * sin + vy * cos;
  b.bent = total;
}

// ----------------------------------------------------------------------------------------------------------------- collision

const TOP = 0, BOTTOM = 1, LEFT = 2, RIGHT = 3;
const NX = [0, 0, -1, 1, -1, 1, -1, 1], NY = [-1, 1, 0, 0, -1, -1, 1, 1];
let hitIndex = -1, hitFace = 0, hitT = 2;

function collide(b, w, row, dir) {
  b.wall = 0;
  if (b.grounded && b.vy < 0) { b.grounded = false; b.ground = -1; }
  if (b.grounded) { slide(b, w, row, dir); return; }
  fly(b, w, row);
  if (!b.grounded && b.y >= w.lip + HALF_W) b.wall = leansOn(b, w, row);
}

function sweep(b, w, row, dx, dy) {
  const { data } = w, { x, y } = b, y1 = y + dy, left = dx < 0 ? x + dx : x, right = dx > 0 ? x + dx : x;
  hitIndex = -1; hitT = 2;
  for (let i = 0, at = row; i < w.n; i++, at += STRIDE) {
    const top = data[at + Y];
    if (y < top - SKIN && y1 < top - SKIN) continue; // above it and staying there
    const low = data[at + LOW];
    if (low > top) {
      if (y > low + SKIN && y1 > low + SKIN) continue;
      if (right < data[at + X0] - HALF_W - SKIN || left > data[at + X1] + HALF_W + SKIN) continue;
      sweepBlock(data[at + X0], data[at + X1], top, low, i, x, y, dx, dy);
    } else if (!b.grounded && (i !== b.dropFrom || b.dropT <= 0)) {
      const from = y - data[at + PY], to = y1 - top;
      if (from > SKIN || to <= 0 || to <= from) continue;
      const t = clamp(-from / (to - from), 0, 1), px = x + dx * t;
      if (px >= data[at + X0] && px <= data[at + X1] && t < hitT) { hitIndex = i; hitFace = TOP; hitT = t; }
    }
  }
}

function sweepBlock(x0, x1, top, low, i, x, y, dx, dy) {
  let enterT = -1, exitT = 1, face = -1;
  for (let k = 0; k < 8; k++) {
    let gap;
    switch (k) {
      case TOP: gap = top - y; break;
      case BOTTOM: gap = y - low; break;
      case LEFT: gap = x0 - HALF_W - x; break;
      case RIGHT: gap = x - x1 - HALF_W; break;
      case 4: gap = x0 + top - x - y; break;
      case 5: gap = x - y - x1 + top; break;
      case 6: gap = y - x - low + x0; break;
      default: gap = x + y - x1 - low;
    }
    const dist = gap > -SKIN && gap < 0 ? 0 : gap, speed = -(NX[k] * dx + NY[k] * dy);
    if (speed > 0) { if (dist / speed > enterT) { enterT = dist / speed; face = k; } } else if (dist >= 0) return;
    else if (speed < 0) exitT = Math.min(exitT, dist / speed);
  }
  if (enterT >= 0 && enterT <= exitT && enterT < hitT) { hitIndex = i; hitFace = face; hitT = enterT; }
}

/** The simulation rounds to its grid, the model does not: a hair's breadth at the edge must not decide about standing or falling. */
const HAIR = 0.002;
const carries = (w, at, x, y) => Math.abs(w.data[at + Y] - y) <= SKIN && x >= w.data[at + X0] - HAIR && x <= w.data[at + X1] + HAIR;
/** Platform under the feet, the current one first, or -1. */
function support(b, w, row, current) {
  if (current >= 0 && carries(w, row + current * STRIDE, b.x, b.y)) return current;
  for (let i = 0; i < w.n; i++) if (carries(w, row + i * STRIDE, b.x, b.y)) return i;
  return -1;
}

function slide(b, w, row, dir) {
  b.vy = 0;
  sweep(b, w, row, b.vx, 0);
  b.x += b.vx * Math.min(hitT, 1);
  if (hitIndex >= 0) b.vx = b.hitstun > 0 ? -T.physics.wallBounce * b.vx : 0;
  const ground = support(b, w, row, b.ground);
  if (ground >= 0) { b.ground = ground; return; }
  const careful = b.state === S.IDLE || b.state === S.SKID || b.state === S.LAND || b.state === S.BUSY;
  if ((careful && dir * b.vx <= 0) || (b.state === S.DODGE && b.dodge === DODGE_KIND.spot)) {
    b.x = clamp(b.x, w.data[row + b.ground * STRIDE + X0], w.data[row + b.ground * STRIDE + X1]); b.vx = 0;
  } else offGround(b, w, row);
}

function fly(b, w, row) {
  let dx = b.vx, dy = b.vy;
  const { data } = w, B = T.physics;
  for (let contacts = 0; contacts < 4; contacts++) {
    sweep(b, w, row, dx, dy);
    if (hitIndex < 0) { b.x += dx; b.y += dy; return; }
    const i = hitIndex, at = row + i * STRIDE, face = hitFace, t = hitT, reels = b.hitstun > 0, top = data[at + Y], low = data[at + LOW];
    b.x += dx * t; b.y += dy * t;
    dx *= 1 - t; dy *= 1 - t;
    if (face === TOP) {
      const speed = b.vy - (top - data[at + PY]);
      b.y = top;
      if (!reels || speed <= B.groundBounceFrom) { touchDown(b, w, row, i, speed, dx); return; }
      b.vy *= -B.groundBounce; dy *= -B.groundBounce;
    } else if (face === BOTTOM) {
      b.y = low;
      b.vy = reels ? -B.wallBounce * b.vy : 0; dy = reels ? -B.wallBounce * dy : 0;
    } else if (face === LEFT || face === RIGHT) {
      b.x = face === LEFT ? data[at + X0] - HALF_W : data[at + X1] + HALF_W;
      b.vx = reels ? -B.wallBounce * b.vx : 0; dx = reels ? -B.wallBounce * dx : 0;
    } else {
      const rim = face < 6 ? top : low - HALF_W, climb = clamp(b.y + dy, rim, rim + HALF_W) - b.y;
      b.x -= NX[face] * NY[face] * climb; b.y += climb;
      dx *= dy !== 0 ? 1 - climb / dy : 0;
      dy -= climb;
      if (reels && b.vx * NX[face] < 0) b.vx *= -B.wallBounce;
    }
  }
}

function touchDown(b, w, row, i, speed, dx) {
  b.vy = 0;
  b.grounded = true; b.ground = i;
  sweep(b, w, row, dx, 0);
  b.x += dx * Math.min(hitT, 1);
  const ground = support(b, w, row, i);
  if (ground >= 0) b.ground = ground; else b.x = clamp(b.x, w.data[row + i * STRIDE + X0], w.data[row + i * STRIDE + X1]);

  b.vx -= w.data[row + b.ground * STRIDE + VX];
  b.airJumps = T.jump.airJumps;
  b.recoveryUsed = b.airDodgeUsed = b.fastFall = false;
  b.wallJumps = b.wallLock = b.coyote = b.dropT = 0;
  b.dropFrom = -1;
  b.dodgeCd = Math.min(b.dodgeCd, T.dodge.cooldown);
  let lag = speed >= T.move.hardLandSpeed ? T.move.hardLandLag : T.move.landLag;
  if (b.state === S.HURT || b.state === S.DODGE || b.state === S.BUSY) return;
  if (b.state === S.MOVE && b.move) {
    if (!b.move.air || (b.move.untilLand && b.phase < 2)) return;
    lag = Math.max(lag, b.move.landLag ?? T.move.landLag);
    b.move = null;
  }
  enter(b, S.LAND, lag);
}

function leansOn(b, w, row) {
  const { data } = w;
  for (let i = 0, at = row; i < w.n; i++, at += STRIDE) {
    if (b.y < data[at + Y] + HALF_W || b.y - BOX_H / 2 > data[at + LOW] - BOX_H) continue;
    if (Math.abs(b.x - HALF_W - data[at + X1]) <= SKIN) return -1;
    if (Math.abs(b.x + HALF_W - data[at + X0]) <= SKIN) return 1;
  }
  return 0;
}

/**
 * Launch a body the way combat.js does: `kb` along `angle` (absolute), then hitstop and hitstun. For imagining what a blow will do.
 */
export function launch(b, kb, angle, hitstop, hitstun) {
  let x = dcos(angle) * kb, y = dsin(angle) * kb;
  if (b.grounded && y > 0) y *= -T.combat.floorBounce;
  b.vx = x; b.vy = y;
  b.move = null;
  enter(b, S.HURT);
  if (y < 0) { b.grounded = false; b.ground = -1; }
  b.fastFall = b.airDodgeUsed = false;
  b.hitstop = Math.max(b.hitstop, hitstop); b.hitstun = hitstun; b.bent = 0;
  b.stickX = b.stickY = 0;
}
