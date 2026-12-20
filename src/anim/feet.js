// Feet. A planted foot is locked to a spot in the world (or on a moving platform) and stays there, whatever the body does; IK takes care of
// the leg. When the pose wants the foot somewhere else it takes a quick step with a small arc, one foot at a time. It never slides.
//
// All positions are soles in world space. `pose` goes in with the foot targets of the clip and comes out with the real ones.
import { CH } from './channels.js';
import { clamp, smooth, wrapDeg } from './ease.js';
import { LEG, ankleAhead, reachDeficit, reachGap } from './rig.js';

const { abs, max, min, sin, PI } = Math;
const { x: X, y: Y, hipX: HX, hipY: HY, sx: SX } = CH;

export const AIR = 0, PLANT = 1, STEP = 2;
/** A foot either stands or it is in the air: from the height LIFTED on it may travel, and on its way down it stands from TOUCHED on, wu. */
const LIFTED = 1, TOUCHED = 0.8;
/** Deepest the hips may sink to let a leg reach, in wu of the standard body. Beyond it they move toward the foot. */
const MAX_SINK = 12;
/** So far a standing foot may be behind its place in the cycle, wu of the standard body. */
const OUTRUN = 24;
/** Ticks over which feet find their places when the fighter comes down. */
const LANDING = 4;
/** Farthest they may move. */
const MAX_SHIFT = 16;

class Foot {
  constructor() {
    this.mode = AIR;
    this.x = 0.5; this.y = 0.5; this.r = 0.5;      // where the sole is now
    this.ox = 0.5; this.oy = 0.5; this.or = 0.5;   // what is left of the last jump between clip and reality (facing space)
    this.age = 0; this.fade = 5;                   // how long that has been fading, and over how many ticks
    this.ax = 0.5; this.ay = 0.5; this.ar = 0.5;   // where a step began
    this.t = 0; this.n = 7;                        // step clock
    this.landed = false;                           // touched the ground during this tick: footstep cue
    this.pending = false;                          // the clip changed: take the next jump into the offset
    this.low = false; this.held = 0;               // the cycle swings it, but it touches the ground and stands still, and until which age that lasted
    this.turned = false;                           // the fighter turned around since the last update
    this.ankle = 0.5; this.wide = 1.5;             // where the ankle was in the world, and how far the figure was stretched sideways
  }
}

/** What is left of a jump after `age` ticks when it fades within n. Nothing at all for n = 0. */
const fading = (age, n) => (age >= n ? 0 : 1 - smooth((age + 1) / (n + 1)));

/**
 * @typedef {Object} FootInput
 * @property {number} x y face           Fighter position and facing
 * @property {number} dx dy              Movement of the fighter during this tick
 * @property {number} vx                 Velocity, to predict where the body will be when a step lands
 * @property {boolean} grounded
 * @property {number} gx0 gx1            Extent of the surface under the fighter
 * @property {number} gdx gdy            Movement of that surface during this tick
 * @property {boolean[]} contact         Does the pose want this foot on the ground? [near, far]
 * @property {boolean[]} slides          The clip says itself when this foot stands, so on the floor outside those times it slides on purpose
 * @property {number[]} ahead            Where the pose wants each sole (facing space, wu) by the time a step could land, NaN = same as now
 * @property {number} tolerance          How far a planted foot may be from its target before it steps
 * @property {boolean} gait              The cycle lifts the feet itself, no extra steps
 * @property {number} fade               Ticks over which jumps between clips disappear
 */
export class Feet {
  constructor() { this.list = [new Foot(), new Foot()]; this.sink = 0; this.shift = 0; this.fresh = true; this.still = 0; this.stood = true; }

  /** Forget everything: the next update takes the feet from the pose as they are (spawn, teleport). */
  reset() { this.fresh = true; this.sink = this.shift = 0; }

  /** Turning around on the spot: the feet stay where they are, the one that was near is now the far one. update() does the rest. */
  turn() {
    this.list.reverse();
    for (const f of this.list) { f.ox = -f.ox; f.turned = true; }
    this.shift = -this.shift;
  }

  /** Remember the current distance between foot and target so that it can fade out instead of jumping. */
  release(f, tx, ty, tr, face, fade) {
    f.low = f.low || f.mode === PLANT; f.held = 0;
    f.mode = AIR; f.ox = (f.x - tx) * face; f.oy = f.y - ty; f.or = wrapDeg(f.r - tr); f.fade = fade; f.age = f.turned && fade ? -1 : 0;
  }

  /** A foot comes down. Beyond the edge of the platform it has to step onto it first. @returns {boolean} does it stand? */
  land(f, B, o) {
    const off = this.onSurface(f.x, B, o) - f.x;
    if (abs(off) > 6) { this.step(f, abs(off), o); return false; }
    f.x += off; f.landed = true;
    return true;
  }

  /** Start a step over a distance of `off`. */
  step(f, off, o) { f.mode = STEP; f.ax = f.x; f.ay = f.y; f.ar = f.r; f.t = 0; f.n = clamp(Math.round(5 + off / 14 - abs(o.vx) * 0.25), 4, 8); }

  /** The pose changed abruptly: feet in the air fade over from where they are. */
  blend(fade) { for (const f of this.list) { f.pending = true; f.fade = fade; } }

  update(pose, B, o) {
    const v = pose.v, K = B.legK, k = v[SX], face = o.face, list = this.list;
    this.still = abs(o.vx) < 0.4 ? this.still + 1 : 0;
    // Coming down is a change for the feet, also in the middle of a move whose clip goes on: from now on there is ground, and it has an edge.
    if (o.grounded && !this.stood) for (const f of list) if (!f.pending) { f.pending = true; f.fade = LANDING; }
    this.stood = o.grounded;
    for (let s = 0; s < 2; s++) {
      const f = list[s], L = LEG[s], other = list[1 - s];
      f.landed = false;
      if (!this.fresh) {
        let way = 0;
        // What stays in a turn is the ankle, its pivot. On a foot that stands on its heel or ball the ankle is not above the sole point, and mirrored it
        // would be on the other side of it. When the body is squashed or stretched, what stays is the point that touches the ground.
        if (f.turned) way = f.ankle - face * ankleAhead(B, f.r, f.y - o.y + o.dy) * k - f.x;
        else if (f.mode === PLANT || f.low) way = face * (f.r > 1 ? B.ball : f.r < -1 ? -B.heel : 0) * (f.wide - k);
        f.x += way; f.ax += way;
      }
      let tx = o.x + face * (v[L.x] + v[X]) * K * k, ty = o.y + (v[L.y] + v[Y]) * K; const tr = v[L.r];
      const down = o.contact[s] && o.grounded;
      // A foot that comes down beyond the edge is led back onto the platform on its way, the lower the further.
      if (o.grounded) tx += (this.onSurface(tx, B, o) - tx) * (down ? 1 : clamp(1 + (ty - o.y) / 14, 0, 1));
      if (down) ty = min(ty, o.y);
      if (this.fresh) { f.mode = down ? PLANT : AIR; f.x = tx; f.y = down ? o.y : ty; f.r = tr; f.ox = f.oy = f.or = 0; f.age = 99; f.pending = false; continue; }
      // A foot that is about to touch down when the clip changes does so right there, instead of being dragged along.
      if (f.mode === AIR && f.pending && down && f.y + o.dy > o.y - 3.5) { if (f.low || this.land(f, B, o)) f.mode = PLANT; f.y = o.y; f.low = false; }
      // Feet in the air travel with the body, feet on the ground with the platform.
      if (f.mode === AIR && !(f.low && !o.slides[s])) { f.x += o.dx; f.y += o.dy; } else { f.x += o.gdx; f.y += o.gdy; f.ax += o.gdx; }
      if (f.mode !== AIR && !down) this.release(f, tx, ty, tr, face, f.pending ? f.fade : o.fade); else if (f.mode === AIR && f.pending) this.release(f, tx, ty, tr, face, f.fade);
      if (f.mode !== PLANT) f.pending = false;

      if (f.mode === AIR) {
        const left = fading(f.age, f.fade); f.age++;
        f.y = ty + f.oy * left; f.r = tr + f.or * left;
        // A foot that has just stood must come off the ground before it travels, or it would be dragged along. Until then it stays, and what it misses
        // of the way is faded out afterwards. If the pose wants it down again before it got up, it has never left. A swing may also reach the ground
        // early, while an older jump still fades: then it ends there, and the foot waits for the cycle to catch up.
        // Where a clip slides its feet on purpose they may.
        const touches = o.grounded && f.y > o.y - (f.low ? LIFTED : TOUCHED), stands = touches && !o.slides[s];
        if (!stands || !f.low) f.x = tx + f.ox * face * fading(f.age - 1 - f.held, f.fade);
        if (stands || (down && f.y >= o.y - 1.2)) {
          f.y = o.y;
          if (f.low || this.land(f, B, o)) { if (down) { f.mode = PLANT; f.or = f.r - tr; f.age = 0; f.fade = 4; } else { f.ox = (f.x - tx) * face; f.held = f.age; } }
        }
        f.low = touches && f.mode === AIR;
      } else if (f.mode === PLANT) {
        f.y = o.y;
        // On the tick of a turn the pitch waits: the foot swings around its ankle and does nothing else.
        if (f.pending) { f.or = wrapDeg(f.r - tr); f.age = f.turned && f.fade ? -1 : 0; f.pending = false; }
        f.r = tr + f.or * fading(f.age, f.fade);
        f.age++;
        // In a gait the body runs over the foot and away from it. One that came down far behind would hold it back, so it takes a step.
        if (o.gait && (tx - f.x) * face > OUTRUN * K) this.step(f, (tx - f.x) * face, o);
        if (!o.gait) {
          const goal = Number.isNaN(o.ahead[s]) ? tx : this.onSurface(o.x + face * o.ahead[s] * k, B, o);
          const off = abs(goal - f.x), otherOff = abs((Number.isNaN(o.ahead[1 - s]) ? o.x + face * (v[LEG[1 - s].x] + v[X]) * K * k : o.x + face * o.ahead[1 - s] * k) - other.x);
          const limit = this.still > 10 ? min(4, o.tolerance) : o.tolerance, free = other.mode !== STEP || other.t > other.n * 0.7;
          // The foot that is further off goes first. If the body is running away from it, it may not wait for the other one.
          if (off > limit && ((free && (other.mode !== PLANT || off >= otherOff - 0.01)) || off > 44)) {
            this.step(f, off, o);
          }
        }
      }
      if (f.mode === STEP) {
        const goal = Number.isNaN(o.ahead[s]) ? tx : o.x + face * o.ahead[s] * k;
        // After a turn the goal is somewhere else, and what is left of the step would be one leap. Then it begins anew from here.
        if (abs(goal - f.x) > 14 * (f.n - f.t) + 6) this.step(f, abs(goal - f.x), o);
        f.t++;
        const u = f.t / f.n, bx = this.onSurface(goal + o.vx * (f.n - f.t) * 0.8, B, o);
        const way = (bx - f.ax) * face, high = (4 + min(9, abs(way) * 0.16)) * B.scale;
        f.x = f.ax + (bx - f.ax) * smooth(u);
        f.y = o.y - high * sin(PI * min(1, u * 1.04));
        // Push off with the heel up, arrive heel first when stepping forward and toes first when stepping back.
        f.r = f.ar + wrapDeg(tr - f.ar) * smooth(u) + sin(PI * u) * (way >= 0 ? 24 * (1 - u) - 12 * u : 20);
        if (f.t >= f.n) { f.mode = PLANT; f.x = bx; f.y = o.y; f.r = tr; f.or = 0; f.age = 99; f.landed = true; }
      }
    }
    this.fresh = false; list[0].turned = list[1].turned = false;

    // Write the result back and let the hips give way until both standing legs reach: down first, then toward the foot.
    for (let s = 0; s < 2; s++) {
      const f = list[s], L = LEG[s];
      f.ankle = f.x + face * ankleAhead(B, f.r, f.y - o.y) * k; f.wide = k;
      v[L.x] = ((f.x - o.x) * face) / (K * k) - v[X]; v[L.y] = (f.y - o.y) / K - v[Y]; v[L.r] = f.r;
    }
    this.shift = abs(this.shift) < 0.05 ? 0 : this.shift * 0.7; v[HX] += this.shift;
    let need = 0;
    if (o.grounded) for (let s = 0; s < 2; s++) if (list[s].mode !== AIR) need = max(need, reachDeficit(v, B, s));
    this.sink = need > this.sink ? min(need, MAX_SINK) : this.sink + (need - this.sink) * 0.3;
    v[HY] += this.sink;
    if (o.grounded && need > MAX_SINK) {
      const a = list[0].mode === AIR ? 0 : reachGap(v, B, 0), b = list[1].mode === AIR ? 0 : reachGap(v, B, 1), gap = a * b < 0 ? (a + b) / 2 : abs(a) > abs(b) ? a : b, shift = clamp(this.shift + gap, -MAX_SHIFT, MAX_SHIFT);
      v[HX] += shift - this.shift; this.shift = shift;
    }
    return pose;
  }

  /** Nearest place where the whole foot still stands on the surface. */
  onSurface(x, B, o) {
    const front = B.ball + 2, back = B.heel + 1, lo = o.gx0 + (o.face > 0 ? back : front), hi = o.gx1 - (o.face > 0 ? front : back);
    return lo > hi ? (o.gx0 + o.gx1) / 2 : clamp(x, lo, hi);
  }
}
