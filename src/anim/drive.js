// Puppet: a tiny stand-in for the simulation that walks, runs, jumps and gets hit on a flat floor. It fills an AnimInput the way a match does,
// with the real tuning values, so that tools, tests and the foot-slide audit exercise the animator exactly as the game will.
import { ST } from '../sim/constants.js';
import { T } from '../data/tuning.js';
import { makeAnimInput } from './input.js';

const { abs, max, min, sign } = Math;
const approach = (v, goal, step) => (v < goal ? min(v + step, goal) : max(v - step, goal));

export class Puppet {
  /** @param {{ spd?: number, weapon?: string, x?: number, floor?: [number, number] }} [o]   floor: extent of the ground */
  constructor({ spd = 5.5, weapon = 'unarmed', x = 0, floor = [-1e6, 1e6] } = {}) {
    const n = spd - T.stats.mid, m = T.move;
    this.speed = { walk: m.walk + m.walkPer * n, run: m.run + m.runPer * n, dash: m.dash + m.dashPer * n, air: m.air + m.airPer * n };
    this.i = Object.assign(makeAnimInput(), { x, y: 0, vx: 0, vy: 0, gx0: floor[0], gx1: floor[1], gdx: 0, gdy: 0, wind: 0, mt: 0, charge: 0, launchKb: 0, damage: 0, dodgeDx: 0, dodgeDy: 0, clipT: 0, weapon });
    this.hold = 0; this.late = 0;
  }

  set(state) { const i = this.i; if (i.state !== state) { i.state = state; i.stateT = 0; } else i.stateT++; }
  enter(state) { this.i.state = state; this.i.stateT = 0; }

  /**
   * One tick.
   * @param {Object} [cmd]
   * @param {-1|0|1} [cmd.dir]      Direction held
   * @param {boolean} [cmd.walk]    Never turn the walk into a run
   * @param {boolean} [cmd.jump]    Pressed this tick
   * @param {boolean} [cmd.drop]    The ground ends here: fall, as over the edge of a platform. A jump within the next ticks still counts as one from it
   * @param {boolean} [cmd.down]    Held: fast-fall
   * @param {boolean} [cmd.dash]    Pressed this tick
   * @param {[number, number, number]} [cmd.hit]   Launch velocity and hitstop: be hit now
   * @param {{ slot: string, weapon?: string, lens: number[], motion?: number }} [cmd.attack]   Start an attack; motion = speed while active
   * @param {[number, number]} [cmd.dodge]   Direction of a dodge, [0, 0] = on the spot
   * @param {boolean} [cmd.freeze]  The script sets state and velocity itself, only move
   */
  step(cmd = {}) {
    const { i, speed } = this, m = T.move, dir = cmd.dir ?? 0;
    i.tick++;
    if (cmd.freeze) { i.x += i.vx; i.y += i.vy; return i; }
    if (cmd.hit) { const [vx, vy, stop] = cmd.hit, kb = Math.hypot(vx, vy); Object.assign(i, { vx, vy, hitstop: stop, launchKb: kb, hitstunMax: Math.round(9 + 1.15 * kb), flinch: i.flinch + 1, flinchDir: sign(vx) || 1, face: vx ? -sign(vx) : i.face, grounded: i.grounded && vy >= 0 }); i.hitstun = i.hitstunMax; this.move = null; i.slot = ''; this.enter(kb >= T.combat.tumbleKb ? ST.TUMBLE : ST.HURT); return i; }
    if (i.hitstop > 0) { i.hitstop--; return i; }

    if (cmd.attack) { this.move = { ...cmd.attack, t: 0 }; i.slot = cmd.attack.slot; i.move = `puppet.${cmd.attack.slot}`; i.mlen = cmd.attack.lens; this.enter(ST.ATTACK); } else if (cmd.dodge) { [i.dodgeDx, i.dodgeDy] = cmd.dodge; const spot = !cmd.dodge[0] && !cmd.dodge[1]; i.dodgeKind = spot ? 'spot' : 'dir'; const d = Math.hypot(...cmd.dodge) || 1; i.vx = cmd.dodge[0] / d * T.dodge.dirSpeed * (spot ? 0 : 1); i.vy = cmd.dodge[1] / d * T.dodge.dirSpeed * (spot ? 0 : 1); this.enter(ST.DODGE); } else if (cmd.jump && (i.grounded || i.airJumps > 0) && i.state !== ST.JUMPSQUAT) {
      if (i.grounded) this.enter(ST.JUMPSQUAT); else if (this.late > 0) { this.late = 0; i.vy = -T.jump.ground; this.enter(ST.AIR); } else { i.airJumps--; i.vy = -T.jump.air; i.fastFall = false; this.enter(ST.AIR); }
    } else if (cmd.drop && i.grounded) { i.grounded = false; i.vy = 0; this.late = T.jump.coyote; this.enter(ST.AIR); } else if (cmd.dash && i.grounded) { i.vx = speed.dash * i.face; this.enter(ST.DASH); } else this.run(dir, cmd);

    if (!i.grounded && i.state !== ST.DODGE) {
      const hurt = i.state === ST.HURT || i.state === ST.TUMBLE;
      if (hurt) { i.vx *= T.combat.drag; i.vy *= T.combat.drag; }
      if (cmd.down && i.vy > m.fastFallFrom && i.state === ST.AIR) i.fastFall = true;
      this.late--;
      i.vy = i.fastFall ? m.fastFall : min(m.maxFall, i.vy + m.gravity * (hurt ? T.combat.hitGravity : 1));
      if (i.state === ST.AIR) i.vx = dir ? approach(i.vx, dir * speed.air, m.airAccel) : approach(i.vx, 0, m.airFriction);
    }
    i.x += i.vx; i.y += i.vy;
    if (!i.grounded && i.y >= 0 && i.vy >= 0) {
      i.y = 0; i.grounded = true; i.airJumps = T.jump.airJumps; i.fastFall = false;
      if (i.state !== ST.DODGE) { this.enter(ST.LAND); this.hold = i.vy > m.hardLandSpeed ? m.hardLandLag : m.landLag; }
      this.landed = i.vy; this.pendingStop = true;
    } else if (i.grounded) { i.y = 0; i.vy = 0; }
    return i;
  }

  run(dir, cmd) {
    const { i, speed } = this, m = T.move;
    switch (i.state) {
      case ST.JUMPSQUAT:
        if (i.stateT + 1 >= T.jump.squat) { i.grounded = false; i.vy = -T.jump.ground; this.enter(ST.AIR); } else i.stateT++;
        return;
      case ST.AIR: i.stateT++; return;
      case ST.DASH: i.stateT++; if (i.stateT >= m.dashTicks) this.enter(dir ? ST.RUN : ST.IDLE); return;
      case ST.LAND: i.stateT++; i.vx = approach(i.vx, 0, m.friction); if (i.stateT >= this.hold) this.enter(ST.IDLE); return;
      case ST.HURT: case ST.TUMBLE:
        i.stateT++; i.hitstun--;
        if (i.grounded) i.vx = approach(i.vx, 0, m.friction);
        if (i.hitstun <= 0) this.enter(i.grounded ? ST.IDLE : ST.AIR);
        return;
      case ST.DODGE: {
        const len = i.dodgeKind === 'spot' ? T.dodge.spot : T.dodge.dir;
        i.stateT++; i.vx *= T.dodge.dirDecay; i.vy *= T.dodge.dirDecay;
        if (i.stateT >= len) this.enter(i.grounded ? ST.IDLE : ST.AIR);
        return;
      }
      case ST.ATTACK: {
        const mv = this.move, [s, a, r] = mv.lens; mv.t++; i.stateT++;
        i.mt = mv.t < s ? mv.t / s : mv.t < s + a ? 1 + (mv.t - s) / a : min(3, 2 + (mv.t - s - a) / r);
        if (i.grounded) i.vx = i.mt >= 1 && i.mt < 2 && mv.motion ? mv.motion * i.face : approach(i.vx, 0, m.friction);
        if (mv.t >= s + a + r) { i.slot = ''; i.move = ''; i.mt = 0; this.enter(i.grounded ? ST.IDLE : ST.AIR); }
        return;
      }
      case ST.SKID:
        i.stateT++; i.vx = approach(i.vx, 0, m.skid);
        if (i.stateT >= m.skidTicks) { if (dir) i.face = dir; this.enter(dir ? ST.RUN : ST.IDLE); }
        return;
      default:
    }
    if (!i.grounded) { this.set(ST.AIR); return; }
    if (!dir) { this.held = 0; i.vx = approach(i.vx, 0, m.friction); this.set(ST.IDLE); return; }
    this.held = (this.held ?? 0) + 1;
    if (sign(i.vx) === -dir && abs(i.vx) > m.skidSpeed) { this.enter(ST.SKID); return; }
    i.face = dir;
    const running = !cmd.walk && (i.state === ST.RUN || this.held > m.walkToRun || abs(i.vx) > speed.walk + 0.5);
    i.vx = approach(i.vx, dir * (running ? speed.run : speed.walk), abs(i.vx) > (running ? speed.run : speed.walk) ? m.friction : m.accel);
    this.set(running ? ST.RUN : ST.WALK);
  }
}
