// Dodges: on the spot, in eight directions, and the chase dodge that a landed hit pays for.
//
// f.gravityCancel is true exactly while an airborne spot dodge may be cancelled into a grounded attack. combat.js reads it in tryAttack,
// ends the protection of the dodge and reports GRAVITY_CANCEL.
import { T } from '../data/tuning.js';
import { tryAttack } from './combat.js';
import { ST } from './constants.js';
import { EV } from './events.js';
import { dirX, dirY, setState, takeBuffer, toNeutral } from './fighter.js';
import { approach } from './fixed.js';

const DIAGONAL = 0.7071067811865476;

/** The T.dodge entries that make up each kind: length, first and last invulnerable tick. */
const TIMES = {
  spot: { total: 'spot', from: 'spotFrom', to: 'spotTo' },
  dir: { total: 'dir', from: 'dirFrom', to: 'dirTo' },
  chase: { total: 'chase', from: 'chaseFrom', to: 'chaseTo' },
};

/** A hit landed: for a while, the next directional dodge is a chase dodge. combat.js calls this for the attacker. */
export function onLandedHit(f) { f.chaseT = T.dodge.chaseWindow; }

/** Answer a buffered dodge press. Returns false, and leaves the press in the buffer, while no dodge is available. */
export function tryDodge(m, f) {
  const d = T.dodge, air = !f.grounded, dx = dirX(f);
  const dy = air ? dirY(f) : Math.min(0, dirY(f)); // the floor is in the way
  const kind = dx === 0 && dy === 0 ? 'spot' : f.chaseT > 0 ? 'chase' : 'dir';

  if (kind === 'chase') {
    // The hit has paid for it: it needs neither the cooldown nor the air dodge. Nor does it shorten a longer cooldown.
    f.chaseT = 0;
    if (f.dodgeCd < d.chaseCooldown) f.dodgeCd = f.dodgeCdMax = d.chaseCooldown;
  } else {
    if (f.dodgeCd > 0 || (air && f.airDodgeUsed)) return false;
    f.dodgeCd = f.dodgeCdMax = air ? d.airCooldown : d.cooldown;
    if (air) f.airDodgeUsed = true;
  }
  takeBuffer(f, 'dodge');

  const k = dx !== 0 && dy !== 0 ? DIAGONAL : 1;
  f.dodgeKind = kind; f.dodgeDx = dx * k; f.dodgeDy = dy * k; f.dodgeAir = air;
  if (kind !== 'spot') {
    const speed = kind === 'chase' ? d.chaseSpeed : d.dirSpeed;
    f.vx = f.dodgeDx * speed; f.vy = f.dodgeDy * speed;
    if (dx !== 0 && kind === 'chase') f.face = dx; // it goes after someone; any other dodge keeps the eyes on the opponent
  } else if (air) f.vx = f.vy = 0;
  f.fastFall = false;
  f.jumpHold = f.wallLock = 0;
  setState(f, ST.DODGE);
  m.emit(EV.DODGE, { id: f.id, x: f.x, y: f.y, kind, dx: f.dodgeDx, dy: f.dodgeDy, air });
  return true;
}

/** Runs every tick of the `dodge` state. There is no gravity: a dodge goes where it was sent. */
export function updateDodge(m, f) {
  const d = T.dodge, times = TIMES[f.dodgeKind], t = f.stateT;
  if (t >= d[times.total]) { toNeutral(f); return; }
  if (t === d[times.from]) f.invuln = Math.max(f.invuln, d[times.to] - t + 1);

  if (f.dodgeKind !== 'spot') { f.vx *= d.dirDecay; f.vy *= d.dirDecay; return; }
  if (f.grounded) { f.vx = approach(f.vx, 0, T.move.skid); return; }
  f.vx = f.vy = 0;
  f.gravityCancel = f.dodgeAir && t >= d.gcFrom;
  if (f.gravityCancel && (f.buf.light > 0 || f.buf.heavy > 0)) tryAttack(m, f);
}
