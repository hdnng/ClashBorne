// Echoes, dropped and thrown weapons, and the three gadgets. Owner: E.
//
// An item is plain data (createItem in state.js). What its fields mean here:
//   x, y      centre of the item. At rest it sits T.items.radius above the surface.
//   state     weapon            fall -> ground. Thrown: fly -> fall (after its one hit, or off a wall) -> ground
//             unclaimed gadget  fall -> ground
//             bomb              fly -> stuck (fuse burning) -> explodes
//             orb               fly (bounces, then rolls with ground >= 0) -> breaks
//             mine              fly -> stuck (arming) -> armed -> triggered -> snaps
//   t         ticks in the current state
//   life      ticks left: of an item on the ground, of the bomb's fuse, of a thrown orb, of a planted mine
//   owner     who threw or dropped it last, -1 for a fresh drop. `team` goes with it
//   ground    platform it rests on, sticks to or rolls on, else -1. stuckTo: fighter the bomb clings to, else -1
//   ox, oy    offset from that platform's (x0, y), or from the fighter's feet (ox mirrored with the facing)
//   bounces   contacts of an orb since the throw. spin: angle in degrees. face: direction of travel
//   hitLog    fighter id -> tick of the last hit; 'b' + fighter id -> tick of the last bat, 's' + fighter id -> start of the swing that did it
// The drop timers live in `match.drops = { weapon, gadget }`, in ticks; `opening` counts the Echoes of the opening that are still to come.
//
// Events: ITEM_SPAWN only for fresh drops from the sky. GADGET phases: bomb stick, tick, explode · orb bounce (off the stage; off a fighter it
// is a HIT) · mine stick, arm, trigger (the jaws start to close), explode (they are shut and the hit lands). A batted gadget reports 'bounce'.

import { EV } from './events.js';
import { BODY, GADGETS, PHASE, ST } from './constants.js';
import { capsulesHit, clamp, datan2, dcos, dsin, len, sign, wrapDeg } from './fixed.js';
import { createItem } from './state.js';
import { canAct, dirX, dirY, setState, takeBuffer, toNeutral } from './fighter.js';
import { activeHitShapes, applyHit, canHit, hurtShape } from './combat.js';
import { getMove } from './moves.js';
import { groundUnder } from './physics.js';
import { getCharacter } from '../data/characters.js';
import { T } from '../data/tuning.js';

const DIAG = 0.7071067811865476;
/** Heights on a fighter, relative to the feet: middle of the body and throwing hand. */
const MIDDLE = (BODY.HURT_Y0 + BODY.HURT_Y1) / 2, HAND = -74;
const H = [0, 0, 0, 0, 0];
const shapes = [];

// ---------------------------------------------------------------------------------------------------------------- helpers

export const itemRadius = it => T.items.radius[it.kind === 'weapon' ? 'weapon' : it.what];
/** Degrees an item turns per tick. The renderer uses it to interpolate `spin`. */
export function spinRate(it) {
  if (it.state !== 'fly' && it.state !== 'fall') return 0;
  if (it.what === 'echo') return 0;
  if (it.kind === 'weapon') return (it.state === 'fly' ? 25 : 13) * it.face;
  if (it.state === 'fall') return 0;
  return it.what === 'orb' ? it.vx * 57.3 / T.items.radius.orb : it.vx * 1.3;
}

const isArmed = f => f.weapon !== 'unarmed';
const inPlay = f => !f.out && f.state !== ST.KO;
/** May this item hurt the fighter now? Same rules as a blow of its owner: not himself, nobody who is protected, allies only with friendly fire. */
const foe = (m, it, f) => canHit(m, m.fighters[it.owner], f);
/** Bombs and mines do not care who threw them. */
const foeOrOwner = (m, it, f) => (f.id === it.owner ? inPlay(f) && f.invuln <= 0 : foe(m, it, f));

function enter(it, state) { it.state = state; it.t = 0; }
function end(m, it, reason) {
  it.dead = true;
  m.emit(EV.ITEM_END, { uid: it.uid, kind: it.kind, what: it.what, x: it.x, y: it.y, reason });
}
function gadgetEvent(m, it, phase, r = 0) {
  m.emit(EV.GADGET, { uid: it.uid, what: it.what, phase, x: it.x, y: it.y, r, owner: it.owner });
}

/** Distance from the fighter's body to an item. Right down to the feet, so that for things on the floor only the sideways distance counts. */
function bodyDistance(f, it) {
  const ay = clamp(it.y, f.y + BODY.HURT_Y1, f.y - T.items.radius.weapon);
  return len(it.x - f.x, it.y - ay);
}
/** Does the item, on its way through this tick, touch the fighter? */
function touches(it, f, r) {
  hurtShape(f, H);
  return capsulesHit(it.px, it.py, it.x, it.y, r, H[0], H[1], H[2], H[3], H[4]);
}
/** Is the fighter's body within `r` of the item's centre? */
function within(it, f, r) {
  hurtShape(f, H);
  return capsulesHit(it.x, it.y, it.x, it.y, r, H[0], H[1], H[2], H[3], H[4]);
}

/** Every hit an item deals goes through here. `angle` is absolute. Items do not freeze their owner: he is somewhere else by now. */
function strike(m, it, victim, source, dmg, kb, ks, angle, stun = 1) {
  const ay = clamp(it.y, victim.y + BODY.HURT_Y1, victim.y + BODY.HURT_Y0);
  applyHit(m, {
    attacker: m.fighters[it.owner], victim, hit: { dmg, kb, ks, angle, stun }, source, face: 1, from: { x: it.x, y: it.y },
    x: (it.x + victim.x) / 2, y: (it.y + ay) / 2, moveId: `${source}.${it.what}`, weapon: it.what, slot: source,
  });
}

// ---------------------------------------------------------------------------------------------------------------- physics

/** What `sweep` ran into: platform, the side of it as a normal, and how much of the way was free. i = -1: nothing. */
const contact = { i: -1, nx: 0, ny: 0, t: 1 };
function found(t, i, nx, ny) {
  if (t > contact.t) return;
  contact.t = Math.max(0, t); contact.i = i; contact.nx = nx; contact.ny = ny;
}

/**
 * Move a ball of radius `r` by (dx, dy) up to the first surface. Blocks stop it from every side, soft platforms only from above, and a platform
 * that rises into it counts as well. `floor` is the platform it is rolling on, if any. Returns `contact` or null.
 */
function sweep(m, it, dx, dy, r, floor = -1) {
  const list = m.stage.platforms, { x, y } = it;
  contact.i = -1; contact.t = 1;
  for (let i = 0; i < list.length; i++) {
    const p = list[i], top = p.y - r, was = (p.py ?? p.y) - r; // where the centre is when the ball touches the surface, now and one tick ago
    if (!p.active) continue;
    if (i !== floor && (dy > 0 || top < was) && y <= Math.max(was, top) + 0.01 && y + dy >= top) {
      const t = dy > 0 ? (top - y) / dy : 0;
      if (onTop(p, x + dx * t, r)) { found(t, i, 0, -1); continue; }
    }
    if (p.solid) sweepSides(p, i, x, y, dx, dy, r);
  }
  it.x = x + dx * contact.t; it.y = y + dy * contact.t;
  for (let i = 0; i < list.length; i++) if (list[i].solid && list[i].active) cutCorner(list[i], i, it, r);
  if (contact.i < 0) return null;
  if (contact.ny < 0) it.y = list[contact.i].y - r; // exactly, so that it rests and does not sink by rounding errors
  return contact;
}
/** Does a ball with its centre at `x` find a hold on top of the platform? It may hang over the edge by half its radius. */
const onTop = (p, x, r) => x > p.x0 - r * 0.5 && x < p.x1 + r * 0.5;

function sweepSides(p, i, x, y, dx, dy, r) {
  const bottom = p.y + p.h;
  if (dx !== 0) {
    const n = dx > 0 ? -1 : 1, face = dx > 0 ? p.x0 - r : p.x1 + r, t = (face - x) / dx, cy = y + dy * t;
    if (t >= 0 && cy >= p.y && cy <= bottom) found(t, i, n, 0);
  }
  if (dy < 0 && y >= bottom + r) {
    const t = (bottom + r - y) / dy, cx = x + dx * t;
    if (cx >= p.x0 && cx <= p.x1) found(t, i, 0, 1);
  }
}

/** The faces are swept, the corners are round: whoever has cut into one is put back on its surface along the shortest way. */
function cutCorner(p, i, it, r) {
  const cx = clamp(it.x, p.x0, p.x1), cy = clamp(it.y, p.y, p.y + p.h), dx = it.x - cx, dy = it.y - cy, d = len(dx, dy);
  if (d >= r - 0.001) return;
  let nx = 0, ny = 0;
  if (d > 0) {
    it.x = cx + dx / d * r; it.y = cy + dy / d * r;
    if (Math.abs(dx) > r * 0.5) nx = sign(dx); else ny = sign(dy);
  } else { // a fast one got in with its centre
    const left = it.x - p.x0, right = p.x1 - it.x, up = it.y - p.y, down = p.y + p.h - it.y, least = Math.min(left, right, up, down);
    if (least === up) { it.y = p.y - r; ny = -1; } else if (least === down) { it.y = p.y + p.h + r; ny = 1; } else if (least === left) { it.x = p.x0 - r; nx = -1; } else { it.x = p.x1 + r; nx = 1; }
  }
  if (contact.i < 0) found(0, i, nx, ny);
}

/** Attach to platform `i` where it is now. */
function attach(m, it, i) {
  const p = m.stage.platforms[i];
  it.ground = i; it.ox = it.x - p.x0; it.oy = it.y - p.y;
}
/** Off a wall, always away from it: at a corner it may already be on its way out. Off an underside, down. */
function bounceOff(it, c, keep) {
  if (c.nx) it.vx = c.nx * Math.abs(it.vx) * keep; else it.vy = Math.max(1, Math.abs(it.vy) * keep);
}
/** Follow the platform. False when it is gone. */
function ride(m, it) {
  const p = m.stage.platforms[it.ground];
  if (!p || !p.active) { it.ground = -1; return false; }
  it.x = p.x0 + it.ox; it.y = p.y + it.oy;
  return true;
}
/** Platform whose top carries a point at height `bottom`, or -1. */
function supportAt(m, x, bottom, r) {
  const list = m.stage.platforms;
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    if (p.active && Math.abs(p.y - bottom) < 2 && onTop(p, x, r)) return i;
  }
  return -1;
}

function fallBy(it, gravity, max) { it.vy = Math.min(it.vy + gravity, max); }
function windOn(m, it) { it.vx += (m.wind || 0) * T.items.windShare; }

// ------------------------------------------------------------------------------------------------------------------ drops

/** How many weapons may lie around: one more than there are unarmed fighters, 1 to 3 (4 with four fighters). */
export function weaponCap(m) {
  let unarmed = 0;
  for (const f of m.fighters) if (!f.out && !isArmed(f)) unarmed++;
  return clamp(unarmed + 1, 1, m.fighters.length >= 4 ? 4 : 3);
}
function countItems(m, kind) {
  let n = 0;
  for (const it of m.items) if (!it.dead && it.kind === kind) n++;
  return n;
}

/** A random x inside the stage's drop ranges with ground below and no other item close by, or NaN. */
function dropX(m, spread = 0) {
  const ranges = m.stage.data.drops;
  let total = 0;
  for (const r of ranges) total += r.x1 - r.x0;
  const spacing = Math.max(T.items.spacing, Math.min(spread, total / (m.fighters.length + 1)));
  for (let tries = 0; tries < 16; tries++) {
    let at = m.rng.next() * total, x = ranges[0].x0;
    for (const r of ranges) {
      if (at <= r.x1 - r.x0) { x = r.x0 + at; break; }
      at -= r.x1 - r.x0;
    }
    if (groundUnder(m, x, T.items.spawnY) >= 0 && m.items.every(it => it.dead || Math.abs(it.x - x) >= spacing)) return x;
  }
  return NaN;
}

/** Let one item fall from the sky. Returns it, or null when there is no room. Training and tests may call this directly. */
export function spawnDrop(m, kind, what, x = dropX(m)) {
  if (Number.isNaN(x)) return null;
  const it = createItem(m.nextUid(), kind, what, x, T.items.spawnY);
  it.vy = T.items.fallSpeed; it.life = T.items.life;
  m.items.push(it);
  m.emit(EV.ITEM_SPAWN, { uid: it.uid, kind, what, x: it.x, y: it.y });
  return it;
}

/** The opening brings one Echo per fighter, soon after each other and far apart. From then on they come at random, as long as there are too few. */
function stepDrops(m) {
  const t = T.items;
  m.drops ??= { weapon: t.firstWeapon, opening: m.fighters.length, gadget: m.rng.between(t.gadgetMin, t.gadgetMax) };
  const d = m.drops;
  if (m.config.weapons && countItems(m, 'weapon') < weaponCap(m) && --d.weapon <= 0) {
    if (!spawnDrop(m, 'weapon', 'echo', dropX(m, d.opening > 0 ? t.openingSpread : 0))) d.weapon = t.retry;
    else d.weapon = d.opening-- > 1 ? t.openingGap : m.rng.between(t.weaponMin, t.weaponMax);
  }
  if (m.config.gadgets && countItems(m, 'gadget') < t.gadgetCap && --d.gadget <= 0) {
    d.gadget = spawnDrop(m, 'gadget', m.rng.pick(GADGETS)) ? m.rng.between(t.gadgetMin, t.gadgetMax) : t.retry;
  }
}

// --------------------------------------------------------------------------------------------------------- pick up, throw

/**
 * What a weapon item becomes in this fighter's hands. Forms he can wield stay as they are; an Echo, or a form that is not his, turns into
 * the one of his two weapons that he did not hold last.
 */
function formFor(m, f, what) {
  const [a, b] = getCharacter(f.charId).weapons;
  if (what === a || what === b) return what;
  const last = isArmed(f) ? f.weapon : f.lastWeapon;
  return last === a ? b : last === b ? a : m.rng.chance(0.5) ? a : b;
}

const OUT_OF_REACH = 1e9;
/** How badly the fighter wants this item: lower is better. Catches come first, and weapons before gadgets for the unarmed. */
function reachScore(f, it) {
  const t = T.items, flying = it.state === 'fly';
  if (it.dead) return OUT_OF_REACH;
  if (it.kind === 'weapon') {
    if (it.owner === f.id && it.t < (flying ? t.ownCatch : it.state === 'fall' ? t.dropLock : 0)) return OUT_OF_REACH;
  } else if (f.gadget || (it.state !== 'fall' && it.state !== 'ground')) return OUT_OF_REACH;
  const d = bodyDistance(f, it);
  if (d > (flying ? T.items.catchRange : T.items.pickupRange)) return OUT_OF_REACH;
  return d - (flying ? 2000 : 0) + (it.kind === 'gadget' && !isArmed(f) ? 1000 : 0);
}

/** The item that a Pick Up press would take right now, or null. Bots and training hints may ask. */
export function pickupTarget(m, f) {
  let best = null, score = OUT_OF_REACH;
  for (const it of m.items) {
    const s = reachScore(f, it);
    if (s < score) { best = it; score = s; }
  }
  if (!best) return null;
  // Two hands on the same item in the same tick: the nearer one gets it, not the lower player number.
  for (const g of m.fighters) {
    if (g.id > f.id && g.buf.pickup > 0 && canAct(g) && reachScore(g, best) < OUT_OF_REACH
      && bodyDistance(g, best) < bodyDistance(f, best)) return null;
  }
  return best;
}

/** Put a weapon form into the world as a loose item. */
function dropWeapon(m, f, vx, vy) {
  const it = createItem(m.nextUid(), 'weapon', f.weapon, f.x, f.y + MIDDLE);
  it.owner = f.id; it.team = f.team; it.vx = vx; it.vy = vy; it.face = vx < 0 ? -1 : 1; it.life = T.items.life;
  m.items.push(it);
}

function take(m, f, it) {
  const caught = it.state === 'fly';
  let what = it.what;
  if (it.kind === 'weapon') {
    what = formFor(m, f, it.what);
    if (isArmed(f)) dropWeapon(m, f, -f.face * 3.4, -6.5);
    f.weapon = what; f.lastWeapon = what;
  } else f.gadget = what;
  end(m, it, 'taken');
  setState(f, ST.PICKUP, T.items.pickupLag);
  m.emit(EV.PICKUP, { id: f.id, kind: it.kind, what, x: it.x, y: it.y, caught });
}

/**
 * Buffered Pick Up press: grab the best item in reach, else start throwing what is held, the gadget first. Without an item and with empty
 * hands the press stays in the buffer, so that pressing slightly too early still works.
 */
export function tryPickupOrThrow(m, f) {
  if (f.buf.pickup <= 0 || !canAct(f)) return false;
  const it = pickupTarget(m, f);
  if (it) {
    takeBuffer(f, 'pickup');
    take(m, f, it);
    return true;
  }
  if (!f.gadget && !isArmed(f)) return false;
  takeBuffer(f, 'pickup');
  setState(f, ST.THROW, T.items.throwLag);
  aim(f);
  return true;
}

function aim(f) {
  const dx = dirX(f), dy = dirY(f);
  if (dx) f.face = dx;
  f.aimX = dx || dy ? dx : f.face; f.aimY = dy;
}

/** Runs every tick of the `throw` state: late aiming, the release, and the end of the state. */
export function updateThrow(m, f) {
  const t = T.items;
  if (f.stateT > 0 && f.stateT <= t.reaim && (dirX(f) || dirY(f))) aim(f);
  if (f.stateT === t.release) release(m, f);
  if (f.stateT >= T.items.throwLag) toNeutral(f);
}

function release(m, f) {
  const t = T.items, gadget = f.gadget, what = gadget || f.weapon;
  if (what === 'unarmed') return;
  const it = createItem(m.nextUid(), gadget ? 'gadget' : 'weapon', what, f.x, f.y + HAND);
  const k = f.aimX && f.aimY ? DIAG : 1, dx = f.aimX * k, dy = f.aimY * k;
  const [speed, lift] = gadget ? t.toss[what] : [T.items.throwSpeed, 0];
  it.state = 'fly'; it.owner = f.id; it.team = f.team; it.face = f.aimX || f.face;
  it.vx = dx * speed; it.vy = dy * speed - (f.aimY ? 0 : lift);
  it.life = what === 'bomb' ? T.items.bombFuse : what === 'orb' ? t.orbLife : what === 'mine' ? T.items.mineLife : T.items.life;
  sweep(m, it, dx * 24, dy * 22, itemRadius(it)); // from the chest to the hand, but never into a wall
  it.px = it.x; it.py = it.y;
  if (gadget) f.gadget = ''; else { f.lastWeapon = f.weapon; f.weapon = 'unarmed'; }
  m.items.push(it);
  m.emit(EV.THROW, { id: f.id, kind: it.kind, what, x: it.x, y: it.y, dx, dy });
}

/** Empty the fighter's hands, after a KO for example. Inside the arena the things fall to the floor, beyond the blast zone they are lost. */
export function dropHeld(m, f) {
  const b = m.stage.data.blast, inside = f.x > b.l && f.x < b.r && f.y > b.t && f.y < b.b;
  if (isArmed(f)) {
    if (inside) dropWeapon(m, f, -f.face * 2.4, -5);
    f.lastWeapon = f.weapon; f.weapon = 'unarmed';
  }
  if (f.gadget) {
    if (inside) {
      const it = createItem(m.nextUid(), 'gadget', f.gadget, f.x, f.y + MIDDLE);
      it.vy = T.items.fallSpeed; it.life = T.items.life;
      m.items.push(it);
    }
    f.gadget = '';
  }
}

// ----------------------------------------------------------------------------------------------------------------- weapons

function settle(m, it, c) {
  attach(m, it, c.i);
  enter(it, 'ground');
  it.vx *= 0.45; it.vy = 0;
  m.emit(EV.ITEM_LAND, { uid: it.uid, kind: it.kind, what: it.what, x: it.x, y: it.y });
}

/** Loose items that nobody has claimed: they fall, settle, slide to a stop, ride their platform and fade. */
function stepLoose(m, it, r) {
  if (it.state === 'ground') {
    if (!ride(m, it)) { enter(it, 'fall'); it.vx = 0; it.vy = 0; return; }
    if (it.vx) {
      const p = m.stage.platforms[it.ground], wide = p.x1 - p.x0;
      it.ox = clamp(it.ox + it.vx, Math.min(r, wide / 2), Math.max(wide - r, wide / 2)); it.x = p.x0 + it.ox;
      it.vx = Math.abs(it.vx) < 0.2 ? 0 : it.vx * T.items.slide;
    }
    if (--it.life <= 0) end(m, it, 'expire');
    return;
  }
  if (it.what === 'echo' || it.kind === 'gadget') it.vy = T.items.fallSpeed; // these float down
  else { fallBy(it, T.items.dropGravity, T.items.dropMax); it.vx *= 0.985; }
  const c = sweep(m, it, it.vx, it.vy, r);
  if (!c) return;
  if (c.ny < 0) settle(m, it, c); else bounceOff(it, c, 0.35);
}

/** A thrown weapon: straight, then an arc, one hit, and from then on it is a loose item. */
function stepThrown(m, it, r) {
  const t = T.items;
  if (it.t > t.throwGravityAfter) fallBy(it, t.throwGravity, 20);
  const c = sweep(m, it, it.vx, it.vy, r);
  let victim = null, near = 1e9;
  for (const f of m.fighters) {
    if (!foe(m, it, f) || !touches(it, f, T.items.hitRadius)) continue;
    const d = len(f.x - it.px, f.y + MIDDLE - it.py);
    if (d < near) { near = d; victim = f; }
  }
  if (victim) {
    it.hitLog[victim.id] = m.tick;
    const speed = len(it.vx, it.vy);
    strike(m, it, victim, 'throw', t.throwDmg, t.throwKb, t.throwKs, datan2(it.vy - 0.6 * speed, it.vx), t.throwStun);
    enter(it, 'fall');
    it.vx *= -0.22; it.vy = -7; it.face = -it.face;
    return;
  }
  if (!c) return;
  if (c.ny < 0) settle(m, it, c);
  else {
    enter(it, 'fall');
    bounceOff(it, c, 0.35);
    if (c.nx) { it.vy = Math.min(it.vy, -2); it.face = c.nx; }
  }
}

// ----------------------------------------------------------------------------------------------------------------- gadgets

function stepBomb(m, it, r) {
  const t = T.items;
  if (it.state === 'stuck') {
    if (it.stuckTo >= 0) {
      const f = m.fighters[it.stuckTo];
      if (!inPlay(f)) { end(m, it, 'lost'); return; }
      it.x = f.x + it.ox * f.face; it.y = f.y + it.oy;
    } else if (!ride(m, it)) { enter(it, 'fly'); it.vx = 0; it.vy = 0; }
    it.life--;
  } else {
    if (it.life < t.bombFuse) it.life--; // it was stuck before, so the fuse is lit
    fallBy(it, t.gadgetGravity, t.gadgetMax); windOn(m, it);
    const c = sweep(m, it, it.vx, it.vy, r);
    let host = null, near = 1e9;
    for (const f of m.fighters) {
      if ((f.id === it.owner && it.t < t.bombSelf) || !foeOrOwner(m, it, f) || !touches(it, f, r * 0.6)) continue;
      const d = len(f.x - it.px, f.y + MIDDLE - it.py);
      if (d < near) { near = d; host = f; }
    }
    if (host || c) {
      enter(it, 'stuck');
      it.vx = 0; it.vy = 0; it.spin = wrapDeg(it.spin);
      if (host) {
        it.stuckTo = host.id;
        it.ox = clamp((it.x - host.x) * host.face, -17, 17); it.oy = clamp(it.y - host.y, BODY.HURT_Y1, BODY.HURT_Y0 - 9); // on the body, not in the air around it
        it.x = host.x + it.ox * host.face; it.y = host.y + it.oy;
      } else attach(m, it, c.i);
      gadgetEvent(m, it, 'stick');
      return;
    }
  }
  if (t.bombTicks.includes(it.life)) gadgetEvent(m, it, 'tick');
  if (it.life <= 0) {
    gadgetEvent(m, it, 'explode', t.bombRadius);
    for (const f of m.fighters) {
      if (!foeOrOwner(m, it, f) || !within(it, f, t.bombRadius)) continue;
      const dx = f.x - it.x, dy = f.y + MIDDLE - it.y, d = Math.max(1, len(dx, dy));
      // Away from the blast, with enough lift that a victim on the floor leaves it.
      const ux = Math.abs(dx) < 4 ? 0.35 * (dx < 0 || (dx === 0 && f.face > 0) ? -1 : 1) : dx / d;
      strike(m, it, f, 'gadget', t.bombDmg, t.bombKb, t.bombKs, datan2(Math.min(dy / d, 0.4) - 0.75, ux));
    }
    end(m, it, 'used');
  }
}

function stepOrb(m, it, r) {
  const t = T.items;
  if (it.ground >= 0) {
    const p = m.stage.platforms[it.ground];
    if (!p.active) it.ground = -1;
    else {
      it.x += p.vx || 0; it.y = p.y - r;
      it.vx = (it.vx + (m.wind || 0) * t.windShare * 0.4) * t.orbRoll; it.vy = 0;
      const c = sweep(m, it, it.vx, 0, r, it.ground);
      if (c && c.nx) bounceOff(it, c, 0.7);
      it.ground = supportAt(m, it.x, it.y + r, r);
      if (it.ground >= 0 && Math.abs(it.vx) < t.orbStop) { end(m, it, 'used'); return; }
    }
  } else {
    fallBy(it, t.gadgetGravity, t.gadgetMax); windOn(m, it);
    const c = sweep(m, it, it.vx, it.vy, r);
    if (c) {
      const spent = it.bounces >= t.orbBounces;
      if (c.ny >= 0) bounceOff(it, c, 0.8); else if (spent) { it.ground = c.i; it.vy = 0; } else it.vy = -Math.max(Math.abs(it.vy) * t.orbBounce, t.orbHop);
      if (!spent) { it.bounces++; forgetHits(it); gadgetEvent(m, it, 'bounce'); }
    }
  }
  if (it.vx) it.face = sign(it.vx);
  for (const f of m.fighters) {
    if (it.hitLog[f.id] !== undefined || !foe(m, it, f) || !touches(it, f, r)) continue;
    const speed = Math.max(4, len(it.vx, it.vy)), side = sign(it.x - f.x) || -it.face;
    strike(m, it, f, 'gadget', t.orbDmg, t.orbKb, t.orbKs, datan2(Math.min(0, it.vy) * 0.5 - speed, it.vx || -side));
    if (it.bounces >= t.orbBounces) { end(m, it, 'used'); return; } // the last hit breaks it
    it.bounces++; forgetHits(it); it.hitLog[f.id] = m.tick;
    it.ground = -1; it.vx = side * Math.max(3.5, Math.abs(it.vx) * 0.55); it.vy = -8;
    break;
  }
  if (!it.dead && --it.life <= 0) end(m, it, 'used');
}

function stepMine(m, it, r) {
  const t = T.items;
  if (it.state === 'fly') {
    fallBy(it, t.gadgetGravity, t.gadgetMax); windOn(m, it);
    const c = sweep(m, it, it.vx, it.vy, r);
    if (!c) return;
    if (c.ny >= 0) { bounceOff(it, c, 0.35); return; }
    attach(m, it, c.i);
    enter(it, 'stuck');
    it.vx = 0; it.vy = 0; it.spin = 0;
    gadgetEvent(m, it, 'stick');
    return;
  }
  if (!ride(m, it)) { enter(it, 'fly'); it.vx = 0; it.vy = 0; return; }
  it.life--;
  if (it.state === 'stuck') {
    if (it.t >= t.mineArm) { enter(it, 'armed'); gadgetEvent(m, it, 'arm', t.mineRange); }
    return;
  }
  const prey = f => foeOrOwner(m, it, f) && within(it, f, t.mineRange);
  if (it.state === 'armed') {
    if (m.fighters.some(prey)) { enter(it, 'triggered'); gadgetEvent(m, it, 'trigger', t.mineRange); } else if (it.life <= 0) end(m, it, 'expire');
  } else if (it.t >= t.mineDelay) {
    gadgetEvent(m, it, 'explode', t.mineRange);
    for (const f of m.fighters) if (prey(f)) strike(m, it, f, 'gadget', t.mineDmg, t.mineKb, t.mineKs, -90 + clamp((f.x - it.x) * 0.12, -7, 7));
    end(m, it, 'used');
  }
}

/** The hit of a running move that is live on this tick. */
function liveHit(mv) {
  const move = getMove(mv.id), list = mv.phase === 1 ? move.hits : move.landHits;
  return list.find(h => mv.pt >= h.from && mv.pt < h.to);
}

/**
 * Whoever was hit up to the tick `until` may be hit again. Who has batted the thing stays on record, or one long swing would bat it into its
 * victim tick after tick.
 */
function forgetHits(it, until = Infinity) {
  for (const k of Object.keys(it.hitLog)) if (k[0] !== 'b' && k[0] !== 's' && it.hitLog[k] <= until) delete it.hitLog[k];
}

/** Swinging at a loose orb or a flying bomb knocks it away in the direction of the blow and makes it yours. */
function tryBat(m, it, r) {
  if (it.what === 'mine' || (it.what === 'bomb' && it.state !== 'fly')) return;
  const t = T.items;
  for (const f of m.fighters) {
    if (!f.move || f.hitstop > 0 || m.tick - (it.hitLog[`b${f.id}`] ?? -99) < t.batLock || it.hitLog[`s${f.id}`] === f.move.started) continue;
    if (!activeHitShapes(m, f, shapes).some(s => capsulesHit(it.px, it.py, it.x, it.y, r, s[0], s[1], s[2], s[3], s[4]))) continue;
    const { angle, kb } = liveHit(f.move), speed = Math.min(t.batMax, t.batSpeed + t.batPerKb * kb);
    // Blows without a fixed angle push the gadget straight away from the fighter.
    const way = angle === undefined ? datan2(it.y - f.y - MIDDLE, (it.x - f.x) || f.face) : f.face > 0 ? angle : 180 - angle;
    it.vx = dcos(way) * speed; it.vy = dsin(way) * speed - 2.5;
    if ((it.ground >= 0 || it.state === 'ground') && it.vy > -4) it.vy = -Math.max(4, Math.abs(it.vy) * 0.6); // off the floor, not into it
    enter(it, 'fly');
    it.ground = -1; it.owner = f.id; it.team = f.team; it.face = sign(it.vx) || f.face; it.bounces = 0;
    forgetHits(it, m.tick - t.batAgain);
    it.hitLog[`b${f.id}`] = m.tick; it.hitLog[`s${f.id}`] = f.move.started;
    if (it.what === 'orb') it.life = t.orbLife;
    gadgetEvent(m, it, 'bounce');
    return;
  }
}

// ------------------------------------------------------------------------------------------------------------------- tick

/** Step 6 of the tick: drops, movement, hits and timers of every item. */
export function updateItems(m) {
  if (m.phase === PHASE.PLAY) stepDrops(m);
  const b = m.stage.data.blast, items = m.items;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.dead) continue;
    const r = itemRadius(it), gadget = it.kind === 'gadget';
    it.t++;
    if (gadget) tryBat(m, it, r);
    it.spin = wrapDeg(it.spin + spinRate(it));
    if (it.state === 'fall' || it.state === 'ground') stepLoose(m, it, r);
    else if (!gadget) stepThrown(m, it, r);
    else if (it.what === 'bomb') stepBomb(m, it, r);
    else if (it.what === 'orb') stepOrb(m, it, r);
    else stepMine(m, it, r);
    if (!it.dead && (it.x < b.l || it.x > b.r || it.y > b.b)) end(m, it, 'lost');
  }
  let n = 0;
  for (const it of items) if (!it.dead) items[n++] = it;
  items.length = n;
}
