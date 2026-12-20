// The training partner. It does one simple thing over and over, so that one can practise against it. `behavior` and `di` may be changed at any
// time. When it is knocked off the stage it comes back, unless `recovers` is off.
import { IN, PHASE, ST } from '../sim/constants.js';
import { sign } from '../sim/fixed.js';
import { arsenalOf } from './arsenal.js';
import { Body, DO } from './body.js';
import { Cue, Route, follow, planRoute } from './routes.js';
import { World } from './world.js';

/** @typedef {'stand'|'jump'|'dodge'|'attack'|'walk'} Behavior */
/** @typedef {'none'|'in'|'out'|'up'|'down'|'left'|'right'} Influence  Held during hitstun. in: toward the attacker, out: away */

export const BEHAVIORS = Object.freeze(['stand', 'jump', 'dodge', 'attack', 'walk']);
export const INFLUENCES = Object.freeze(['none', 'in', 'out', 'up', 'down', 'left', 'right']);

const stick = dir => (dir < 0 ? IN.LEFT : dir > 0 ? IN.RIGHT : 0);
const BEAT = { jump: 52, dodge: 78, attack: 46 };     // ticks from one to the next
const STRIDE = 130;                                    // walk: distance to each side of where it started

export class Dummy {
  /** @param {{ slot: number, behavior?: Behavior, di?: Influence, recovers?: boolean }} options */
  constructor({ slot, behavior = 'stand', di = 'none', recovers = true }) {
    this.slot = slot; this.behavior = behavior; this.di = di; this.recovers = recovers;
    this.t = 0; this.dir = 1; this.stride = 0; this.home = null;
    this.world = new World(); this.me = new Body(); this.route = new Route(); this.cue = new Cue(); this.plannedAt = -99; this.last = 0;
  }

  /** @param {import('../sim/match.js').Match} m  @returns {number} InputFrame bits */
  think(m) {
    const f = m.fighters[this.slot];
    this.t++;
    this.world.refresh(m);
    const bits = m.phase !== PHASE.PLAY || f.out || f.state === ST.KO ? 0 : f.hitstun > 0 ? this.influence(m, f) : this.comeBack(m, f) ?? this.behave(f);
    return this.last = bits;
  }

  influence(m, f) {
    this.home = null;
    switch (this.di) {
      case 'up': return IN.UP;
      case 'down': return IN.DOWN;
      case 'left': return IN.LEFT;
      case 'right': return IN.RIGHT;
      case 'in': case 'out': {
        const foe = m.fighters[f.lastHitBy], toward = foe ? sign(foe.x - f.x) || 1 : f.face;
        return stick(this.di === 'in' ? toward : -toward);
      }
      default: return 0;
    }
  }

  /** Off the stage: the way home is the same planner that the bots use. Returns null while there is no need. */
  comeBack(m, f) {
    const { me, world, route, cue } = this;
    if (!this.recovers || f.grounded || f.respawnT > 0) return null;
    if (world.below(1, f.x, f.y) >= 0) return null;
    me.load(f);
    const rise = arsenalOf(f.charId, f.weapon).recovery;
    if (me.busy === 0 && m.tick - this.plannedAt > 20) { planRoute(route, me, world, rise); this.plannedAt = m.tick; }
    follow(route, me, world, 1, rise, cue);
    const button = cue.act === DO.JUMP ? IN.JUMP : cue.act === DO.MOVE ? IN.HEAVY : cue.act === DO.DODGE ? IN.DODGE : 0;
    if (button === 0 || this.last & button) return stick(cue.dir);
    return button === IN.DODGE ? button | stick(cue.ax) | (cue.ay < 0 ? IN.UP : 0) : button | stick(cue.dir);
  }

  behave(f) {
    if (this.home === null || Math.abs(f.x - this.home) > 2 * STRIDE) this.home = f.x; // moved by somebody: this is the new place
    const { t } = this;
    switch (this.behavior) {
      case 'jump': return t % BEAT.jump < 12 ? IN.JUMP : 0;
      case 'dodge': return t % BEAT.dodge < 3 ? IN.DODGE : 0;
      case 'attack': return t % BEAT.attack < 3 ? IN.LIGHT : 0;
      case 'walk':
        // Short of 16 ticks of holding it stays a walk, and two taps within 12 ticks would be a dash: let go for one tick in 15
        if ((f.x - this.home) * this.dir > STRIDE || this.world.roomAhead(0, f.x, f.y, this.dir) < 30) { this.dir = -this.dir; this.stride = 0; }
        return ++this.stride % 15 === 0 ? 0 : stick(this.dir);
      default: return 0;
    }
  }
}
