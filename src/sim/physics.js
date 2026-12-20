// Movement and collision. moveFighter turns this tick's velocity into a position; what velocity that is, the owner of the state has decided
// (see fighter.js).
//
// The body is a column 2 * HALF_W wide and BOX_H tall with pointed ends. It stands on one point, the feet at (x, y), so a fighter falls
// exactly when the feet pass an edge, and slides around the corners of a block instead of catching on them.
//
// Collision works the other way round: the block grows by the shape of the body, and the feet are a point that moves past it. A solid block
// becomes an octagon: its own top edge, walls HALF_W outside its sides, an underside BOX_H below it, and 45° corners in between. A straight
// segment against a convex shape is exact at any speed, so nothing tunnels.

import { T } from '../data/tuning.js';
import { BODY, ST } from './constants.js';
import { EV } from './events.js';
import { clamp, sign } from './fixed.js';
import { dirX, landed, leftGround } from './fighter.js';

const { HALF_W, BOX_H } = BODY;
const SKIN = 1 / 64;                                 // more than any rounding error, less than anyone can see

// Faces of the octagon and their outward normals (not normalised; only signs and ratios matter)
const TOP = 0, BOTTOM = 1, LEFT = 2, RIGHT = 3; // 4..7 are the corners: top left, top right, bottom left, bottom right
const NX = [0, 0, -1, 1, -1, 1, -1, 1];
const NY = [-1, 1, 0, 0, -1, -1, 1, 1];

/** How far (x, y) lies outside face `k` of block `p`; negative inside. */
function outside(p, k, x, y) {
  const low = p.y + p.h + BOX_H;
  switch (k) {
    case TOP: return p.y - y;
    case BOTTOM: return y - low;
    case LEFT: return p.x0 - HALF_W - x;
    case RIGHT: return x - p.x1 - HALF_W;
    case 4: return p.x0 + p.y - x - y;
    case 5: return x - y - p.x1 + p.y;
    case 6: return y - x - low + p.x0;
    default: return x + y - p.x1 - low;
  }
}

/** Nearest contact found by sweep(). One shared record: this runs for every moving fighter, every tick. */
const hit = { index: -1, face: TOP, t: 0 };

/** Find what the feet of `f` run into on the way along (dx, dy). Leaves the answer in `hit`; index -1 means the way is clear. */
function sweep(m, f, dx, dy) {
  const { platforms } = m.stage, { x, y } = f;
  hit.index = -1; hit.t = 2;
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (!p.active) continue;
    if (p.solid) sweepBlock(p, i, x, y, dx, dy);
    else if (!f.grounded && (i !== f.dropFrom || f.dropT <= 0)) sweepLedge(p, i, x, y, dx, dy);
  }
}

function found(i, face, t) { if (t < hit.t) { hit.index = i; hit.face = face; hit.t = t; } }

/** The feet enter the octagon where the last of its faces is crossed inwards, provided they have not left through another one by then. */
function sweepBlock(p, i, x, y, dx, dy) {
  let enter = -1, exit = 1, face = -1;
  for (let k = 0; k < 8; k++) {
    const gap = outside(p, k, x, y), dist = gap > -SKIN && gap < 0 ? 0 : gap, speed = -(NX[k] * dx + NY[k] * dy);
    if (speed > 0) {
      if (dist / speed > enter) { enter = dist / speed; face = k; }
    } else if (dist >= 0) return;
    else if (speed < 0) exit = Math.min(exit, dist / speed);
  }
  if (enter >= 0 && enter <= exit) found(i, face, enter);
}

/** Soft platforms exist only for feet that come from above. The platform has already moved this tick, so compare against where it was. */
function sweepLedge(p, i, x, y, dx, dy) {
  const from = y - p.py, to = y + dy - p.y;
  if (from > SKIN || to <= 0 || to <= from) return;
  const t = clamp(-from / (to - from), 0, 1), at = x + dx * t;
  if (at >= p.x0 && at <= p.x1) found(i, TOP, t);
}

/**
 * A fighter frozen in the air does not move, but platforms do. One that rises into the feet takes the fighter along; otherwise it would be above
 * them when the freeze ends, and they would fall through it.
 */
export function holdFrozen(m, f) {
  if (f.grounded || f.state === ST.KO || f.respawnT > 0) return;
  const { platforms } = m.stage;
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (!p.active || p.solid || (i === f.dropFrom && f.dropT > 0) || f.x < p.x0 || f.x > p.x1) continue;
    if (p.py >= f.y - SKIN && p.y < f.y) f.y = p.y;
  }
}

/** Last part of step 5: move, collide, land, fall. */
export function moveFighter(m, f) {
  f.wall = 0;
  if (f.state === ST.KO || f.respawnT > 0) return;
  // Whatever sends a fighter upwards takes the feet off the ground.
  if (f.grounded && f.vy < 0) { f.grounded = false; f.ground = -1; }
  escapeBlocks(m, f);
  if (f.grounded) slide(m, f, f.vx); else fly(m, f);
  if (!f.grounded) f.wall = touchedWall(m, f);
}

/** Along the ground by dx: stop at walls, change platforms without a seam, fall off edges. */
function slide(m, f, dx) {
  f.vy = 0;
  sweep(m, f, dx, 0);
  f.x += dx * Math.min(hit.t, 1);
  if (hit.index >= 0) {
    if (f.hitstun > 0) { bounced(m, f, hit.index, -sign(dx), 0, Math.abs(f.vx)); f.vx *= -T.physics.wallBounce; } else f.vx = 0;
  }

  const ground = supportAt(m, f.x, f.y, f.ground);
  if (ground >= 0) f.ground = ground;
  else if (stopsAtEdges(f)) {
    const p = m.stage.platforms[f.ground];
    f.x = clamp(f.x, p.x0, p.x1); f.vx = 0;
  } else leftGround(m, f);
}

const CAREFUL = new Set([ST.IDLE, ST.SKID, ST.LAND, ST.TAUNT, ST.PICKUP, ST.THROW, ST.INTRO, ST.WIN, ST.LOSE]);
/** Braking never slides a fighter off the stage. Only walking on does, or being hit. combat.js looks after attacks. */
const stopsAtEdges = f => (CAREFUL.has(f.state) && dirX(f) * f.vx <= 0) || (f.state === ST.DODGE && f.dodgeKind === 'spot');

function fly(m, f) {
  let dx = f.vx, dy = f.vy;
  for (let contacts = 0; contacts < 4; contacts++) {
    sweep(m, f, dx, dy);
    if (hit.index < 0) { f.x += dx; f.y += dy; return; }

    const { face, index, t } = hit, p = m.stage.platforms[index], reels = f.hitstun > 0, B = T.physics;
    f.x += dx * t; f.y += dy * t;
    dx *= 1 - t; dy *= 1 - t;
    if (face === TOP) {
      const speed = f.vy - p.vy;
      f.y = p.y;
      if (!reels || speed <= B.groundBounceFrom) { touchDown(m, f, index, speed, dx); return; }
      f.vy *= -B.groundBounce; dy *= -B.groundBounce;
      m.emit(EV.LAND, { id: f.id, x: f.x, y: f.y, speed, surface: p.surface });
    } else if (face === BOTTOM) {
      f.y = p.y + p.h + BOX_H;
      if (reels) bounced(m, f, index, 0, 1, Math.abs(f.vy));
      f.vy = reels ? -B.wallBounce * f.vy : 0; dy = reels ? -B.wallBounce * dy : 0;
    } else if (face === LEFT || face === RIGHT) {
      f.x = face === LEFT ? p.x0 - HALF_W : p.x1 + HALF_W;
      if (reels) bounced(m, f, index, NX[face], 0, Math.abs(f.vx));
      f.vx = reels ? -B.wallBounce * f.vx : 0; dx = reels ? -B.wallBounce * dx : 0;
    } else {
      // Around a corner the height goes on as planned, and the side gives way for as long as the corner lasts. Speed is untouched, so
      // grazing an edge costs nothing.
      const rim = face < 6 ? p.y : p.y + p.h + BOX_H - HALF_W;
      const climb = clamp(f.y + dy, rim, rim + HALF_W) - f.y;
      f.x -= NX[face] * NY[face] * climb; f.y += climb;
      dx *= dy !== 0 ? 1 - climb / dy : 0;
      dy -= climb;
      if (reels && f.vx * NX[face] < 0) f.vx *= -B.wallBounce;
    }
  }
}

/** Report a fighter slamming into a wall or an underside. (nx, ny) points away from the surface. */
function bounced(m, f, index, nx, ny, speed) {
  m.emit(EV.BOUNCE, { id: f.id, x: f.x - nx * HALF_W, y: f.y - (ny > 0 ? BOX_H : BOX_H / 2), nx, ny, speed, surface: m.stage.platforms[index].surface });
}

/** Landing, with `dx` of sideways motion left. The rest of the tick is spent on the platform; nobody lands and falls off in one go. */
function touchDown(m, f, index, speed, dx) {
  const p = m.stage.platforms[index];
  f.vy = 0;
  f.grounded = true; f.ground = index;
  sweep(m, f, dx, 0);
  f.x += dx * Math.min(hit.t, 1);
  const ground = supportAt(m, f.x, f.y, index);
  if (ground >= 0) f.ground = ground; else f.x = clamp(f.x, p.x0, p.x1);
  landed(m, f, speed);
}

/** A block that has moved into a fighter, or that a teleport ended in, pushes the fighter out through the nearest face. */
function escapeBlocks(m, f) {
  const { platforms } = m.stage;
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (!p.active || !p.solid) continue;
    let depth = Infinity, face = TOP;
    for (let k = 0; k < 8; k++) {
      const d = -outside(p, k, f.x, f.y) * (k < 4 ? 1 : Math.SQRT1_2);
      if (d < depth) { depth = d; face = k; }
    }
    if (depth < SKIN) continue;
    const step = face < 4 ? depth : depth * Math.SQRT1_2; // along a diagonal, each axis does its share
    f.x += NX[face] * step; f.y += NY[face] * step;
  }
}

/** Side on which the body leans against a wall: -1 left, 1 right, 0 none. */
function touchedWall(m, f) {
  for (const p of m.stage.platforms) {
    if (!p.active || !p.solid) continue;
    // From where the body is at its full width down to where its middle still has wall beside it
    if (f.y < p.y + HALF_W || f.y - BOX_H / 2 > p.y + p.h) continue;
    if (Math.abs(f.x - HALF_W - p.x1) <= SKIN) return -1;
    if (Math.abs(f.x + HALF_W - p.x0) <= SKIN) return 1;
  }
  return 0;
}

const carries = (p, x, y) => p.active && Math.abs(p.y - y) <= SKIN && x >= p.x0 && x <= p.x1;

/** Platform that carries feet at (x, y), `current` if that still does, or -1. */
function supportAt(m, x, y, current) {
  const { platforms } = m.stage;
  if (current >= 0 && carries(platforms[current], x, y)) return current;
  for (let i = 0; i < platforms.length; i++) if (carries(platforms[i], x, y)) return i;
  return -1;
}

/** Is the fighter standing on something that is still there? */
export const isSupported = (m, f) => f.grounded && supportAt(m, f.x, f.y, f.ground) >= 0;

/** Index of the first active platform at or below (x, y), or -1 over the void. */
export function groundUnder(m, x, y) {
  const { platforms } = m.stage;
  let best = -1;
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (p.active && x >= p.x0 && x <= p.x1 && p.y >= y - SKIN && (best < 0 || p.y < platforms[best].y)) best = i;
  }
  return best;
}

/** Dashing and dodging past each other is the point of both, and nobody moves in hitstop or chooses to in hitstun. */
const takesSpace = f => f.grounded && f.hitstop <= 0 && f.hitstun <= 0 && f.state !== ST.DASH && f.state !== ST.DODGE;

/** Fighters who stand inside each other drift apart, both by the same amount, but never over an edge. */
export function separateFighters(m) {
  const { fighters } = m;
  for (let i = 0; i < fighters.length; i++) {
    const a = fighters[i];
    if (!takesSpace(a)) continue;
    for (let j = i + 1; j < fighters.length; j++) {
      const b = fighters[j], overlap = T.physics.personalSpace - Math.abs(b.x - a.x);
      if (overlap <= 0 || a.y !== b.y || !takesSpace(b)) continue;
      const push = Math.min(overlap * T.physics.push, T.physics.pushMax) * (b.x < a.x ? -1 : 1);
      nudge(m, a, -push); nudge(m, b, push);
    }
  }
}
function nudge(m, f, dx) { if (supportAt(m, f.x + dx, f.y, f.ground) === f.ground) f.x += dx; }
