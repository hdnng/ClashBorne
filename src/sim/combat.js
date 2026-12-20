// Combat: everything between a button press and a fighter leaving the screen.
//
//   tryAttack > startMove > updateMove     which move it is, and running it: phases, charge, motion, arrows
//   resolveHits > applyHit > knockback     who is touched on this tick, and what that does to them
//   updateHitstun                          flight, directional influence, the combo counter
//
// Reading HIT: `charge` runs from 0 to 1, `combo` counts the hits of the string, and `trueCombo` says that the victim could not act
// since the hit before. The first hit of a string (combo 1) is always true; only from the second on does it mean anything.
//
// Timing. The tick of the press is tick 0 of the startup. A move with lengths [s, a, r] is first active s ticks later, and the
// fighter can act again exactly s + a + r ticks after the press. Charging and hitstop come on top.
// A victim with n ticks of hitstun can act again on tick n + 1 after the freeze.
//
// Seams. During ATTACK, HURT and TUMBLE this module sets the velocity, except for the wind, which fighter.js adds. dodge.js opens
// the gravity-cancel window; using it, ending the protection of the dodge and reporting GRAVITY_CANCEL happens here.
//
// Fields on top of state.js. ActiveMove: `started` (tick of the press; tells two swings of the same move apart), `hanging`
// (gravity-cancelled), `nextKey` and `nextShot` (motion keys and projectiles that have not fired yet).
// FighterState: `pressX` and `pressY` (stick direction of the last attack press). FighterState.combo: `air` (the victim has been
// airborne since it left hitstun). FighterState.stats: `lastHitMove`; `hits` counts moves that connected, not single blows, so
// hits / attacks is the accuracy and never exceeds 1.
import { T } from '../data/tuning.js';
import { getCharacter } from '../data/characters.js';
import { BODY, IN, ST } from './constants.js';
import { onLandedHit } from './dodge.js';
import { EV } from './events.js';
import { canAct, dirX, dirY, held, pressed, setState, takeBuffer, topSpeed, toNeutral } from './fighter.js';
import { approach, capsulesHit, clamp, datan2, dcos, dsin, len, sign, wrapDeg } from './fixed.js';
import { applyMotion, effectiveLengths, getMove, hitShapes, keyedValue, moveIdFor } from './moves.js';
import { endProjectile, isFlying, projectileShape, spawnProjectile } from './projectiles.js';
import { phaseTime } from './state.js';

/** @typedef {import('./state.js').FighterState} FighterState */

/**
 * One blow, as `applyHit` takes it. Thrown weapons and gadgets build these themselves.
 *
 * @typedef {Object} HitInfo
 * @property {FighterState} victim
 * @property {?FighterState} [attacker]   Who gets the credit. May be the victim itself (its own bomb) or nobody
 * @property {{ dmg: number, kb: number, ks: number, angle?: number, stun?: number, mode?: 'fixed'|'radial'|'pull' }} hit
 * @property {'move'|'projectile'|'throw'|'gadget'} source
 * @property {number} x                   Where they touch: the sparks fly here
 * @property {number} y
 * @property {{ x: number, y: number }} [from]  Where the blow comes from. `radial` throws the victim away from this point, `pull`
 *                                        drags it there, and the victim turns to face it. Default: the attacker's chest, else (x, y)
 * @property {1|-1} [face]                Side on which angle 0 lies: 1 = right. Default: the attacker's facing
 * @property {number} [charge]            0..1
 * @property {boolean} [freeze]           Let the attacker share the hitstop: yes for anything still in the hand, no for a bomb
 * @property {string} [moveId]            moveId, weapon and slot are passed on in the HIT event
 * @property {string} [weapon]
 * @property {string} [slot]
 * @property {number} [moveStart]         `started` of the move behind it, which then gets its short recovery
 */

const CHEST_Y = (BODY.HURT_Y0 + BODY.HURT_Y1) / 2;

const chest = f => ({ x: f.x, y: f.y + CHEST_Y });
const statOf = (f, stat) => getCharacter(f.charId).stats[stat];

// ------------------------------------------------------------------------------------------------------ starting a move

/** Keep the stick direction of an attack press, because the press may have to wait in the buffer until the stick has moved on. */
function rememberAim(f) {
  if (pressed(f, IN.LIGHT) || pressed(f, IN.HEAVY)) { f.pressX = dirX(f); f.pressY = dirY(f); }
}

/** Slot of a press aimed at (x, y). Down beats up beats sideways, so holding up gives the neutral move even on the run. */
function slotFor(x, y, heavy, onGround) {
  const aim = y > 0 ? 'd' : y < 0 || !x ? 'n' : 's';
  if (onGround) return aim + (heavy ? 'sig' : 'light');
  if (!heavy) return aim + 'air';
  return y > 0 ? 'gpound' : 'recovery';
}

function attackWith(m, f, button, cancels) {
  if (f.buf[button] <= 0) return false;
  const slot = slotFor(f.pressX, f.pressY, button === 'heavy', f.grounded || cancels), id = moveIdFor(f.charId, f.weapon, slot);
  // A spent recovery leaves the press in the buffer: touching down in time still turns it into a signature.
  if ((slot === 'recovery' && f.recoveryUsed) || !getMove(id)) return false;
  takeBuffer(f, button);
  f.face = f.pressX || f.face;
  if (cancels) {
    if (f.invuln <= T.dodge.spotTo - f.stateT + 1) f.invuln = 0; // gives up the protection of the dodge, but not that of a respawn
    m.emit(EV.GRAVITY_CANCEL, { id: f.id, x: f.x, y: f.y });
  }
  startMove(m, f, id);
  return true;
}

/** Turn a buffered Light or Heavy into a move, if the fighter is free to attack. The latest press goes first. */
export function tryAttack(m, f) {
  const cancels = f.state === ST.DODGE && f.gravityCancel;
  if (!cancels && !canAct(f)) return false;
  rememberAim(f);
  const [first, second] = f.buf.heavy >= f.buf.light ? ['heavy', 'light'] : ['light', 'heavy'];
  return attackWith(m, f, first, cancels) || attackWith(m, f, second, cancels);
}

const moveEvent = f => ({ id: f.id, moveId: f.move.id, weapon: f.move.weapon, slot: f.move.slot, x: f.x, y: f.y, face: f.face });

/** Start a move at once, whatever the fighter is doing. It keeps the facing the fighter has now. */
export function startMove(m, f, moveId) {
  const move = getMove(moveId);
  const hanging = !move.air && !f.grounded; // only a gravity cancel gets a grounded move into the air
  if (hanging) f.vx = f.vy = 0;
  if (move.slot === 'recovery') f.recoveryUsed = true;
  f.move = {
    id: moveId, slot: move.slot, weapon: move.weapon, phase: 0, pt: -1, len: effectiveLengths(move, statOf(f, 'dex')), t: -1, // updateMove makes this tick 0
    charge: 0, charging: false, connected: false, air: move.air, hitLog: {}, started: m.tick, hanging, nextKey: 0, nextShot: 0,
  };
  f.stats.attacks++;
  setState(f, ST.ATTACK);
  m.emit(EV.ATTACK, moveEvent(f));
}

/** Drop the current move. The caller decides which state comes next. */
export function cancelMove(f) { f.move = null; }

// ------------------------------------------------------------------------------------------------------- running a move

/** One tick of the current move. */
export function updateMove(m, f) {
  const mv = f.move;
  if (!mv) return;
  const move = getMove(mv.id);
  if (!holdCharge(m, f, mv, move)) advance(m, f, mv, move);

  const t = phaseTime(mv);
  drift(f, mv, move, t);
  mv.nextKey = applyMotion(move, mv.nextKey, t, f); // the keys have the last word: what they set is what this tick moves
  if (f.vy < 0) f.fastFall = false;
  else if (f.grounded && !move.leavesEdge) stopAtEdge(m, f);
  while (mv.nextShot < move.projectiles.length && move.projectiles[mv.nextShot].t <= t) spawnProjectile(m, f, move.projectiles[mv.nextShot++], mv);

  // Ending on the last tick of the recovery, not after it, lets the next tick begin with a free fighter.
  if (mv.phase === 2 && mv.pt >= mv.len[2] - 1) { cancelMove(f); toNeutral(f); }
}

/** Heavies freeze their wind-up at `chargeAt` while the button stays down. Returns true as long as they do. */
function holdCharge(m, f, mv, move) {
  const s = mv.len[0];
  if (move.chargeAt === undefined || mv.phase !== 0 || mv.pt !== Math.min(Math.round(move.chargeAt * s), s - 1)) return false;
  const full = T.combat.chargeTicks;
  if (mv.charge >= full || !held(f, IN.HEAVY)) { mv.charging = false; return false; }
  if (!mv.charging) m.emit(EV.CHARGE, { id: f.id, moveId: mv.id, stage: 'start', x: f.x, y: f.y });
  mv.charging = true;
  if (++mv.charge >= full) m.emit(EV.CHARGE, { id: f.id, moveId: mv.id, stage: 'full', x: f.x, y: f.y });
  return true;
}

function advance(m, f, mv, move) {
  mv.t++; mv.pt++;
  const landed = move.untilLand && mv.phase === 1 && f.grounded;
  if (mv.phase < 2 && (landed || mv.pt >= mv.len[mv.phase])) { mv.phase++; mv.pt = 0; }
  if (mv.phase === 1 && mv.pt === 0) m.emit(EV.SWING, moveEvent(f));
  if (mv.phase === 2 && mv.pt === move.landTicks && !mv.connected) m.emit(EV.WHIFF, { id: f.id, moveId: mv.id });
}

/** What moves an attacking fighter besides the keys of its move: the stick, friction and gravity. */
function drift(f, mv, move, t) {
  const M = T.move, recovering = mv.phase === 2, floats = mv.hanging && !recovering;

  const steer = keyedValue(move, 'steer', t) ?? (f.grounded || floats ? 0 : T.combat.airSteer), dir = steer > 0 ? dirX(f) : 0;
  const top = topSpeed(f, f.grounded ? 'walk' : 'air');
  if (dir !== 0 && f.vx * dir < top) f.vx = dir * Math.min(f.vx * dir + (f.grounded ? M.accel : M.airAccel) * steer, top);
  else if (recovering || keyedValue(move, 'vx', t) === undefined) f.vx = approach(f.vx, 0, f.grounded ? M.friction : M.airFriction);

  if (f.grounded || floats && keyedValue(move, 'vy', t) === undefined) return;
  const limit = f.fastFall ? M.fastFall : M.maxFall;
  if (f.vy < limit) f.vy = Math.min(f.vy + M.gravity * (keyedValue(move, 'grav', t) ?? 1), limit);
}

/** A ground move is a commitment, but not to walk off a cliff. */
function stopAtEdge(m, f) {
  const x = f.x + f.vx, carries = p => p.active && x >= p.x0 && x <= p.x1, floor = m.stage.platforms[f.ground];
  if (!floor || carries(floor) || m.stage.platforms.some(p => p.y === floor.y && carries(p))) return; // the floor may go on: a bridge between islands
  const room = (f.vx > 0 ? floor.x1 : floor.x0) - f.x;
  f.vx = room * f.vx > 0 ? room : 0;
}

/**
 * Physics calls this when a fighter touches ground in the middle of a move.
 * @returns {number} landing lag if that ends the move, or -1 if the move carries on
 */
export function landMove(_m, f, _speed) {
  const mv = f.move, move = getMove(mv.id);
  if (!mv.air || (move.untilLand && mv.phase < 2)) return -1; // a ground pound goes on to its recovery in `advance`
  cancelMove(f);
  return move.landLag ?? T.move.landLag;
}

// ------------------------------------------------------------------------------------------------------------- touching

/** Hurt capsule [x0, y0, x1, y1, r] in world space. */
export function hurtShape(f, out = []) {
  out[0] = f.x; out[1] = f.y + BODY.HURT_Y0; out[2] = f.x; out[3] = f.y + BODY.HURT_Y1; out[4] = BODY.HURT_R;
  return out;
}

const NO_HITS = [];
/** The part of a move that hurts in its current phase: `hits` while active, `landHits` once a ground pound has come down. */
const liveHits = (f, move) => (f.move.phase === 1 ? move.hits : f.move.phase === 2 && f.grounded ? move.landHits : NO_HITS);
const isLive = (hit, pt) => pt >= hit.from && pt < hit.to;
const toWorld = (f, [x0, y0, x1, y1, r]) => [f.x + x0 * f.face, f.y + y0, f.x + x1 * f.face, f.y + y1, r];

/** World capsules [x0, y0, x1, y1, r] with which a fighter's move hurts on this tick, for overlays and bots. Arrows are not included. */
export function activeHitShapes(_m, f, out = []) {
  out.length = 0;
  if (!f.move) return out;
  const { pt } = f.move;
  for (const hit of liveHits(f, getMove(f.move.id))) {
    if (isLive(hit, pt)) for (const shape of hitShapes(hit, pt - hit.from)) out.push(toWorld(f, shape));
  }
  return out;
}

const isVulnerable = f => !f.out && f.invuln <= 0 && f.state !== ST.KO && f.state !== ST.RESPAWN;

/** May `attacker` hurt `victim` now? Never itself, nobody who is protected, and allies only with friendly fire on. */
export const canHit = (m, attacker, victim) =>
  victim !== attacker && isVulnerable(victim) && (m.config.friendlyFire || victim.team !== attacker?.team);

const touches = (a, b) => capsulesHit(a[0], a[1], a[2], a[3], a[4], b[0], b[1], b[2], b[3], b[4]);

const nearestOn = ([x0, y0, x1, y1], p) => {
  const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy;
  const k = l > 0 ? clamp(((p.x - x0) * dx + (p.y - y0) * dy) / l, 0, 1) : 0;
  return { x: x0 + dx * k, y: y0 + dy * k };
};

/** Middle of the overlap of two capsules. Going back and forth between their axes closes in on the spot where they are nearest. */
function contactPoint(hit, hurt) {
  let q = { x: (hurt[0] + hurt[2]) / 2, y: (hurt[1] + hurt[3]) / 2 }, p = q;
  for (let i = 0; i < 6; i++) { p = nearestOn(hit, q); q = nearestOn(hurt, p); }
  const dx = q.x - p.x, dy = q.y - p.y, d = len(dx, dy);
  if (d < 0.001) return p;
  const k = (Math.max(-hit[4], d - hurt[4]) + Math.min(hit[4], d + hurt[4])) / 2 / d;
  return { x: p.x + dx * k, y: p.y + dy * k };
}

/** @type {HitInfo[]} Every blow of the current tick */
const blows = [];

/** Find every touch of this tick first and only then apply them, so that two fighters who hit each other both get hit. */
export function resolveHits(m) {
  for (const f of m.fighters) rememberAim(f); // here, because everybody passes through here on every tick, hitstop or not
  for (const f of m.fighters) if (f.move && f.hitstop <= 0) collectMove(m, f); // a frozen blade does not cut
  for (const p of m.projectiles) if (isFlying(p)) collectProjectile(m, p);
  for (const blow of blows) applyHit(m, blow);
  blows.length = 0;
}

const hurt = [];

/** Middle of a whole hitbox, so that a shockwave with one capsule on each side still pushes outwards everywhere. */
function middle(shapes) {
  let x = 0, y = 0;
  for (const s of shapes) { x += s[0] + s[2]; y += s[1] + s[3]; }
  return { x: x / shapes.length / 2, y: y / shapes.length / 2 };
}

function collectMove(m, f) {
  const mv = f.move;
  for (const hit of liveHits(f, getMove(mv.id))) {
    if (!isLive(hit, mv.pt)) continue;
    const shapes = hitShapes(hit, mv.pt - hit.from).map(shape => toWorld(f, shape));
    for (const v of m.fighters) {
      if (!canHit(m, f, v)) continue;
      const touching = shapes.find(shape => touches(shape, hurtShape(v, hurt)));
      if (!touching) continue;
      const key = `${hit.group}:${v.id}`;
      if (mv.hitLog[key] !== undefined) continue;
      mv.hitLog[key] = m.tick;
      blows.push({
        attacker: f, victim: v, hit, source: 'move', ...contactPoint(touching, hurt), face: f.face, freeze: true,
        from: hit.mode === 'radial' ? middle(shapes) : chest(f),
        charge: mv.charge / T.combat.chargeTicks, moveId: mv.id, weapon: mv.weapon, slot: mv.slot, moveStart: mv.started,
      });
    }
  }
}

function collectProjectile(m, p) {
  const owner = m.fighters[p.owner], shape = projectileShape(p), { weapon, slot } = getMove(p.moveId);
  const along = v => v.x * p.vx + v.y * p.vy; // the arrow reaches whoever stands first on its way first
  const reached = m.fighters.filter(v => p.hitLog[v.id] === undefined && canHit(m, owner, v) && touches(shape, hurtShape(v, hurt)));
  for (const v of reached.sort((a, b) => along(a) - along(b) || a.id - b.id)) {
    const at = contactPoint(shape, hurtShape(v, hurt));
    p.hitLog[v.id] = m.tick;
    blows.push({
      attacker: owner, victim: v, hit: p.hit, source: 'projectile', ...at, face: p.face, from: { x: shape[0], y: shape[1] },
      freeze: owner.move?.started === p.moveStart, // an archer who is already doing something else does not stumble over the arrow
      charge: p.charge / T.combat.chargeTicks, moveId: p.moveId, weapon, slot, moveStart: p.moveStart,
    });
    if (p.pierce-- > 0) continue;
    p.x = at.x; p.y = at.y;
    endProjectile(m, p, 'hit');
    return;
  }
}

// -------------------------------------------------------------------------------------------------------------- hurting

/**
 * DESIGN section 5: what a blow does, without doing it. Bots use it to see whether a hit would kill.
 *
 * @param {Object} o
 * @param {number} o.kb
 * @param {number} o.ks
 * @param {number} o.dmg
 * @param {number} o.damage            The victim's damage before the blow
 * @param {number} [o.charge]          0..1
 * @param {number} [o.stun]
 * @param {?FighterState} [o.attacker] Anything with a charId. Leave out for a fighter with perfectly average stats
 * @param {?FighterState} [o.victim]
 * @returns {{ dealt: number, kb: number, hitstun: number, hitstop: number }} `kb` is the launch speed in wu per tick
 */
export function knockback({ kb, ks, dmg, damage, charge = 0, stun = 1, attacker = null, victim = null }) {
  const S = T.stats, C = T.combat;
  const str = attacker ? statOf(attacker, 'str') - S.mid : 0, def = victim ? statOf(victim, 'def') - S.mid : 0;
  const dealt = dmg * (1 + S.strDmg * str) * (1 + C.chargeDmg * charge);
  const speed = (kb + (damage + dealt) * ks) * (1 + C.chargeKb * charge) * (1 + S.str * str) / (1 + S.def * def);
  return {
    dealt, kb: speed,
    hitstun: clamp(Math.floor((C.hitstunBase + C.hitstunPer * speed) * stun), C.hitstunMin, C.hitstunMax),
    hitstop: clamp(Math.round(C.hitstopBase + C.hitstopPer * dealt), C.hitstopMin, C.hitstopMax),
  };
}

/** Velocity with which a blow of strength `kb` sends its victim off. */
function launchVelocity(hit, kb, face, from, v) {
  let x, y;
  if (hit.mode === 'radial' || hit.mode === 'pull') {
    const c = chest(v), way = hit.mode === 'pull' ? -1 : 1, d = len(c.x - from.x, c.y - from.y);
    [x, y] = d < 1 ? [0, -1] : [(c.x - from.x) / d * way, (c.y - from.y) / d * way]; // on the very spot: straight up
  } else { x = dcos(hit.angle) * face; y = dsin(hit.angle); }
  if (v.grounded && y > 0) y *= -T.combat.floorBounce;
  return { vx: x * kb, vy: y * kb };
}

/** Send a fighter flying. Whatever it was doing is over. */
function launch(v, vx, vy, kb, hitstun, toward) {
  cancelMove(v);
  setState(v, kb >= T.combat.tumbleKb ? ST.TUMBLE : ST.HURT);
  v.vx = vx; v.vy = vy;
  if (vy < 0) { v.grounded = false; v.ground = -1; }
  v.face = toward || v.face;
  v.fastFall = false;
  v.hitstun = v.hitstunMax = hitstun;
  v.launchAngle = datan2(vy, vx); v.launchKb = kb; v.diUsed = 0;
}

/**
 * Land a blow: damage, launch, hitstop on both sides, combo, statistics, HIT event.
 * Whether the attacker may hit this victim (allies, itself) is up to the caller, see `canHit`.
 * @param {Object} m  Match
 * @param {HitInfo} info
 * @returns {boolean} false, and nothing happens, when the victim cannot be hurt right now
 */
export function applyHit(m, info) {
  const { victim: v, attacker: a = null, hit, charge = 0 } = info, foe = a !== null && a !== v;
  if (!isVulnerable(v)) return false;
  const face = info.face ?? a?.face ?? 1, from = info.from ?? (a ? chest(a) : info);
  const { dealt, kb, hitstun, hitstop } = knockback({ ...hit, damage: v.damage, charge, attacker: a, victim: v });
  const { vx, vy } = launchVelocity(hit, kb, face, from, v);

  // Struck while still frozen by a harder blow, or twice on one tick: the damage adds up, the harder launch and the credit for it stand.
  const softer = v.hitstop > 0 && v.hitstun > 0 && v.launchKb > kb;
  if (!softer) {
    launch(v, vx, vy, kb, hitstun, sign(from.x - v.x));
    if (foe) { v.lastHitBy = a.id; v.lastHitT = m.tick; }
  }
  v.damage += dealt;
  v.stats.taken += dealt;
  v.airDodgeUsed = false;
  v.hitstop = Math.max(v.hitstop, hitstop);
  v.flinch++;
  v.flinchDir = sign(vx) || -v.face;

  const trueCombo = countHit(v, a, dealt), { hits: combo, dmg: comboDmg } = v.combo;
  if (foe) {
    creditHit(a, v, info.moveStart, dealt);
    if (info.freeze) a.hitstop = Math.max(a.hitstop, hitstop);
    onLandedHit(a);
  }

  m.emit(EV.HIT, {
    attacker: a ? a.id : -1, victim: v.id, moveId: info.moveId ?? '', weapon: info.weapon ?? '', slot: info.slot ?? '', source: info.source,
    x: info.x, y: info.y, dmg: dealt, damage: v.damage, kb, angle: datan2(vy, vx), hitstop, hitstun,
    strength: T.combat.strength.filter(limit => kb >= limit).length, tumble: kb >= T.combat.tumbleKb, charge, combo, comboDmg, trueCombo,
  });
  return true;
}

/** Statistics and the short recovery for whoever landed the blow. */
function creditHit(a, v, moveStart, dealt) {
  a.stats.dealt += dealt;
  a.stats.longestCombo = Math.max(a.stats.longestCombo, v.combo.hits);
  a.stats.bestComboDmg = Math.max(a.stats.bestComboDmg, v.combo.dmg);
  if (moveStart === undefined) return;
  if (moveStart > (a.stats.lastHitMove ?? -1)) { a.stats.hits++; a.stats.lastHitMove = moveStart; }
  const mv = a.move;
  if (mv?.started !== moveStart || mv.connected) return;
  mv.connected = true;
  const recovery = effectiveLengths(getMove(mv.id), statOf(a, 'dex'), true)[2];
  // An arrow may land when the archer is already recovering. Shorten what is left in proportion, rounded so that phase time never runs back.
  if (mv.phase === 2) mv.pt = Math.ceil(mv.pt * recovery / mv.len[2]);
  mv.len[2] = recovery;
}

// ------------------------------------------------------------------------------------------------- flight and the combo

function resetCombo(v, by = -1) {
  v.combo = { hits: 0, dmg: 0, by, gap: 0, free: 0, true: true, air: false };
}

/** Add a blow to the string its victim is suffering. Returns true if the victim had no chance to act since the last one. */
function countHit(v, attacker, dealt) {
  const by = attacker ? attacker.id : -1;
  if (v.combo.by !== by) resetCombo(v, by);
  const c = v.combo, trueCombo = c.free === 0;
  c.hits++; c.dmg += dealt; c.gap = 0; c.free = 0; c.air = false;
  c.true = c.true && trueCombo;
  return trueCombo;
}

/** A string lives on while its victim reels, then for `comboGap` more ticks or until the victim lands. */
function ageCombo(f) {
  const c = f.combo;
  if (c.hits === 0) return;
  c.gap++;
  if (f.hitstun > 0) return;
  c.free++;
  if (!f.grounded) c.air = true;
  if (c.free > T.combat.comboGap || (c.air && f.grounded)) resetCombo(f);
}

/** Directional influence: the held direction bends the flight, a little per tick and never by more than `diMax` in total. */
function influence(f) {
  const dx = dirX(f), dy = dirY(f), C = T.combat;
  if (f.grounded || (dx === 0 && dy === 0) || (f.vx === 0 && f.vy === 0)) return;
  const off = wrapDeg(datan2(dy, dx) - datan2(f.vy, f.vx));
  if (off === 180) return; // straight against the launch there is nothing to lean on
  const total = clamp(f.diUsed + clamp(off, -C.diPerTick, C.diPerTick), -C.diMax, C.diMax), turn = total - f.diUsed;
  const { vx, vy } = f, cos = dcos(turn), sin = dsin(turn);
  f.vx = vx * cos - vy * sin;
  f.vy = vx * sin + vy * cos;
  f.diUsed = total;
}

/** One tick of reeling or tumbling. Sets the velocity; physics moves the body and lets it bounce. */
export function updateHitstun(_m, f) {
  ageCombo(f);
  if (f.hitstun <= 0) return;
  const C = T.combat, M = T.move;
  influence(f);
  f.vx *= C.drag;
  f.vy *= C.drag;
  if (!f.grounded && f.vy < M.maxFall) f.vy = Math.min(f.vy + M.gravity * C.hitGravity, M.maxFall);
  if (--f.hitstun === 0) toNeutral(f);
}
