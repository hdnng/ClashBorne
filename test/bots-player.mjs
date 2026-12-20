// A scripted person with a few evenings of practice: the yardstick for how hard the levels are. He sees everything 12 ticks late and decides 15
// times a second. He keeps his distance, pokes, punishes recoveries, plays down light > jump > side air, waits at the edge, finishes with
// signatures and comes home properly.
import { IN, ST } from '../src/sim/constants.js';
import { sign } from '../src/sim/fixed.js';
import { Rng } from '../src/sim/rng.js';

const { LEFT, RIGHT, UP, DOWN, JUMP, LIGHT, HEAVY, DODGE, DASH, PICKUP } = IN;
const STEP = 4, LATE = 3;                                  // ticks per decision, and how many decisions old his picture is
const REACH = { unarmed: 78, fists: 84, blade: 112, hammer: 112, lance: 140, bow: 330, scythe: 150 };
const toward = dx => (dx > 0 ? RIGHT : LEFT);

/** What he takes in of one moment: the foe and the nearest weapon. */
function glance(me, foe, items) {
  const lying = items.filter(i => i.kind === 'weapon' && (i.state === 'ground' || (i.state === 'fall' && i.y > -170))).sort((p, q) => Math.abs(p.x - me.x) - Math.abs(q.x - me.x))[0];
  return {
    item: lying ? lying.x : null,
    foe: foe.state === ST.KO || foe.respawnT > 0 ? null : {
      x: foe.x, y: foe.y, vx: foe.vx, vy: foe.vy, grounded: foe.grounded, damage: foe.damage, stunned: foe.hitstun > 8,
      swinging: foe.move !== null && foe.move.phase < 2, recovering: foe.move?.phase === 2,
    },
  };
}

/** @returns {{ think(m: import('../src/sim/match.js').Match): number }} a controller, like a bot */
export function practised(slot, seed) {
  const rng = new Rng(seed), seen = [];
  let bits = 0, turn = 0, plan = null, dodgedAt = -99, hitLast = false, hit = false;
  /** A button only counts when it goes down, so it has to be up before. */
  const tap = button => (bits & button ? 0 : button);
  const follow = steps => { plan = { from: turn, steps }; return steps(0); };
  const attack = (keys, hold = 1) => follow(i => (i <= hold ? keys : i === hold + 1 ? 0 : null));
  const fetch = (me, x) => (x === null ? 0 : Math.abs(x - me.x) < 48 ? tap(PICKUP) : toward(x - me.x));
  /** Down light, and only if it hits: jump and side air. */
  const combo = (me, to) => follow(i => (i <= 1 ? DOWN | LIGHT
    : i < 10 && me.move?.slot === 'dlight' ? (me.move.connected ? to : 0)
    : i < 14 && me.grounded && !me.move ? (hitLast ? to | JUMP : null)
    : i < 18 && !me.grounded ? to | (i % 2 ? LIGHT : 0) : null));

  function decide(m, me, foe) {
    const solid = m.stage.platforms.filter(p => p.solid), l = Math.min(...solid.map(p => p.x0)), r = Math.max(...solid.map(p => p.x1)), home = me.x > (l + r) / 2 ? LEFT : RIGHT;
    const free = !me.move && me.lag <= 0;
    if ((me.hitstun > 0 && me.hitstop <= 0) || me.state === ST.TUMBLE) { plan = null; return home | UP | (me.hitstun < 5 && rng.chance(0.35) ? tap(DODGE) : 0); }
    if (!me.grounded && (me.x < l - 5 || me.x > r + 5 || me.y > 10)) {
      plan = null;
      return home | (free && me.vy > 1 ? (me.airJumps > 0 ? tap(JUMP) : UP | tap(HEAVY)) : 0);
    }
    if (plan) { const keys = plan.steps(turn - plan.from); if (keys !== null) return keys; plan = null; }
    const { foe: f, item } = seen[Math.max(0, seen.length - 1 - LATE)], bare = me.weapon === 'unarmed';
    if (!f) return bare ? fetch(me, item) : 0;

    const dx = f.x + f.vx * LATE * STEP * 0.7 - me.x, dy = f.y + (f.grounded ? 0 : f.vy * LATE * 2) - me.y, near = Math.abs(dx), to = toward(dx), away = toward(-dx);
    const reach = REACH[me.weapon], level = Math.abs(dy) < 95, strong = f.damage > 105, room = d => me.x + sign(dx) * d > l + 12 && me.x + sign(dx) * d < r - 12;
    if (!free) return me.move?.connected && me.move.phase === 2 ? to : 0;
    if (bare && item !== null && Math.abs(item - me.x) < 700 && (near > 110 || Math.abs(item - me.x) < 60)) return fetch(me, item);
    if (f.swinging && near < 190 && Math.abs(dy) < 130 && turn - dodgedAt > 16 && rng.chance(0.5)) { // out of the way, or through it
      const keys = DODGE | (rng.chance(0.5) ? to : 0);
      dodgedAt = turn;
      return follow(i => (i < 2 ? keys : null));
    }
    if ((f.x < l - 10 || f.x > r + 10) && near < 500) {                           // off the stage: wait at the edge
      const edge = f.x > r ? r - 70 : l + 70;
      if (Math.abs(me.x - edge) > 50) return toward(edge - me.x);
      if (!bare && near < 330 && rng.chance(0.12)) return to | tap(PICKUP);
      return near < 150 && Math.abs(dy) < 130 ? attack(DOWN | HEAVY, 5) : 0;
    }
    if (level && (f.recovering || f.stunned) && near < reach + 70) {              // busy: now
      if (near > reach - 8) return room(45) ? to : 0;
      if (strong && f.recovering && rng.chance(0.75)) return attack(to | HEAVY);
      return me.grounded && near < 100 && !strong ? combo(me, to) : attack(to | LIGHT);
    }
    if (level && near < reach * 0.6) {                                             // too close: jab, or step back
      const whim = rng.next();
      if (whim < 0.42) return attack(LIGHT);
      if (whim < 0.6 && me.grounded) return combo(me, to);
      return room(-80) ? follow(i => (i < 5 ? away : null)) : attack(to | LIGHT);
    }
    if (level && near < reach + 10) {                                              // the tip of the weapon: the place to be
      if (rng.chance(me.weapon === 'bow' ? 0.5 : 0.3)) return attack(to | (strong && rng.chance(0.3) ? HEAVY : LIGHT));
      return room(-80) ? away : 0;
    }
    if (level && near < reach + 70 && rng.chance(0.55)) return 0;
    if (dy < -95 && near < 130) return !me.grounded ? tap(LIGHT) : f.vy > 0 && rng.chance(0.5) ? attack(UP | HEAVY, 3) : tap(JUMP);
    if (dy > 110 && near < 110 && !me.grounded) return DOWN | tap(LIGHT);
    return (dy > 110 && me.grounded ? DOWN : 0) | (room(45) ? to : 0) | (near > 380 && turn % 10 === 0 ? tap(DASH) : 0) | (dy < -150 && turn % 5 === 0 ? tap(JUMP) : 0);
  }

  return { think(m) {
    if (m.tick % STEP !== 0) return bits;
    const me = m.fighters[slot], foe = m.fighters[1 - slot];
    turn++;
    seen.push(glance(me, foe, m.items));
    if (seen.length > LATE + 1) seen.shift();
    hitLast = hit; hit = me.move?.connected ?? false;
    bits = decide(m, me, foe) ?? 0;
    return bits;
  } };
}
