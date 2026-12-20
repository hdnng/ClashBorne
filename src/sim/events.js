// Typed events. The simulation appends plain objects `{ type, ...payload }` to `match.events` during a step; the
// presentation layer forwards them through an EventBus. Systems never call each other directly.
// `id`, `attacker`, `victim`, `by` and `owner` are fighter indices (-1 = nobody). Coordinates are world units.

export const EV = Object.freeze({
  MATCH_START: 'MATCH_START',     // {}
  COUNTDOWN: 'COUNTDOWN',         // { n }                    3, 2, 1, then 0 for GO
  JUMP: 'JUMP',                   // { id, x, y, kind: 'ground'|'air'|'wall', face }
  LAND: 'LAND',                   // { id, x, y, speed, surface }
  BOUNCE: 'BOUNCE',               // { id, x, y, nx, ny, speed, surface }   a launched fighter slams into a wall or an underside; the normal points away from it
  DASH: 'DASH',                   // { id, x, y, dir }
  SKID: 'SKID',                   // { id, x, y, dir, surface }
  FASTFALL: 'FASTFALL',           // { id, x, y }
  WALL_CLING: 'WALL_CLING',       // { id, x, y, side }       side: -1 wall on the left, 1 wall on the right
  DODGE: 'DODGE',                 // { id, x, y, kind: 'spot'|'dir'|'chase', dx, dy, air }
  GRAVITY_CANCEL: 'GRAVITY_CANCEL', // { id, x, y }
  ATTACK: 'ATTACK',               // { id, moveId, weapon, slot, x, y, face }   the move starts
  SWING: 'SWING',                 // { id, moveId, weapon, slot, x, y, face }   first active tick
  CHARGE: 'CHARGE',               // { id, moveId, stage: 'start'|'full', x, y }
  WHIFF: 'WHIFF',                 // { id, moveId }           active phase ended without a hit
  PROJECTILE: 'PROJECTILE',       // { uid, owner, kind, x, y, vx, vy }
  PROJECTILE_END: 'PROJECTILE_END', // { uid, owner, kind, x, y, vx, vy, reason: 'hit'|'wall'|'expire' }
  HIT: 'HIT',                     // { attacker, victim, moveId, weapon, slot, source: 'move'|'projectile'|'throw'|'gadget',
                                  //   x, y, dmg, damage, kb, angle, hitstop, hitstun, strength: 0..3, tumble, charge,
                                  //   combo, comboDmg, trueCombo }   `angle` is absolute (already mirrored)
  PICKUP: 'PICKUP',               // { id, kind: 'weapon'|'gadget', what, x, y, caught }
  THROW: 'THROW',                 // { id, kind: 'weapon'|'gadget', what, x, y, dx, dy }
  ITEM_SPAWN: 'ITEM_SPAWN',       // { uid, kind, what, x, y }
  ITEM_LAND: 'ITEM_LAND',         // { uid, kind, what, x, y }
  ITEM_END: 'ITEM_END',           // { uid, kind, what, x, y, reason: 'expire'|'taken'|'lost'|'used' }
  GADGET: 'GADGET',               // { uid, what, phase: 'stick'|'tick'|'arm'|'trigger'|'explode'|'bounce', x, y, r, owner }
  KO: 'KO',                       // { id, by, x, y, side: 'l'|'r'|'t'|'b', damage, selfDestruct, last }
  STOCK_LOST: 'STOCK_LOST',       // { id, by, stocksLeft, damage, selfDestruct }
  RESPAWN: 'RESPAWN',             // { id, x, y }
  TAUNT: 'TAUNT',                 // { id, x, y }
  STAGE: 'STAGE',                 // { name, phase: 'warn'|'start'|'end', x, y, dir }
  MATCH_END: 'MATCH_END',         // { winners: number[], team, reason: 'stocks'|'time' }
  CUE: 'CUE',                     // presentation only, from animation clips: { id, cue: 'footstep'|'sfx'|'fx'|'hitbox_on',
                                  //   name, x, y, face, foot, surface, speed, args }
});

/** Minimal typed event bus. Handlers run in subscription order. */
export class EventBus {
  constructor() { this.map = new Map(); this.any = new Set(); }

  /** Subscribe to one type, or to every event with '*'. Returns an unsubscribe function. */
  on(type, fn) {
    if (type === '*') { this.any.add(fn); return () => this.any.delete(fn); }
    if (!EV[type]) throw new Error(`Unknown event type: ${type}`);
    let set = this.map.get(type);
    if (!set) this.map.set(type, set = new Set());
    set.add(fn);
    return () => set.delete(fn);
  }

  emit(ev, ctx) {
    const set = this.map.get(ev.type);
    if (set) for (const fn of set) fn(ev, ctx);
    for (const fn of this.any) fn(ev, ctx);
  }

  clear() { this.map.clear(); this.any.clear(); }
}
