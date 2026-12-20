// Secondary motion: hair, scarves, capes, ears, tails. Each chain is a row of points hanging from a bone, moved by verlet integration in world
// space, so speed, turns and landings swing it without any keys. A pull toward its rest shape decides whether it is a ribbon or an ear.
const RAD = Math.PI / 180;
const { abs, cos, hypot, min, sin, sqrt } = Math;

/**
 * @typedef {Object} ChainSpec
 * @property {string} bone          Bone it hangs from, see rig.js
 * @property {number} [x] [y]       Root in the frame of that bone, wu of the standard body
 * @property {number} n             Number of segments
 * @property {number} len           Length of one segment, wu
 * @property {number} [angle]       Rest direction of the first segment in the frame of the bone: 0 forward, 90 down, 180 backward
 * @property {number} [curl]        Degrees added to the rest direction per segment
 * @property {number} [stiff]       Pull toward the rest shape per tick, 0 = ribbon, 0.1 = heavy hair, 0.5 = ear
 * @property {number} [stiffTip]    The same at the tip (default: 0.35 of `stiff`)
 * @property {number} [gravity]     wu per tick squared (default 0.45)
 * @property {number} [drag]        Share of the speed lost per tick (default 0.12)
 * @property {number} [wind]        How much stage wind and the general flutter move it (default 1)
 * @property {number} [yaw]         Root slides sideways with the body twist: distance from the spine axis, wu. Positive = near side
 */

/** Fastest a point may move relative to nothing, wu per tick. Keeps the solver calm after violent launches. */
const MAX_SPEED = 34;

export class Chain {
  /** @param {ChainSpec} spec */
  constructor(spec, seed = 1) {
    this.spec = { x: 0, y: 0, angle: 90, curl: 0, stiff: 0.06, gravity: 0.45, drag: 0.12, wind: 1, yaw: 0, ...spec };
    this.spec.stiffTip ??= this.spec.stiff * 0.35;
    this.n = spec.n;
    this.x = new Float64Array(spec.n + 1); this.y = new Float64Array(spec.n + 1);
    /** Positions one tick ago: for the integration and for drawing between two ticks. */
    this.px = new Float64Array(spec.n + 1); this.py = new Float64Array(spec.n + 1);
    this.fresh = true; this.seed = seed;
  }

  /**
   * @param {number} rx ry        Root in world space
   * @param {number} angle        Lean of the bone in facing space, degrees
   * @param {1|-1} face
   * @param {number} scale        Body scale
   * @param {number} wind         Wind acceleration along x, wu per tick squared
   * @param {number} tick
   */
  update(rx, ry, angle, face, scale, wind, tick) {
    const s = this.spec, { x, y, px, py, n } = this, len = s.len * scale;
    const jump = hypot(rx - x[0], ry - y[0]);
    if (this.fresh || jump > 400) { this.rest(rx, ry, angle, face, len); return; }
    // Moved further than any fighter can in a tick: carry the whole chain along instead of whipping it.
    if (jump > 90) { const mx = rx - x[0], my = ry - y[0]; for (let i = 0; i <= n; i++) { x[i] += mx; y[i] += my; px[i] += mx; py[i] += my; } }
    px[0] = x[0]; py[0] = y[0]; x[0] = rx; y[0] = ry;
    const keep = 1 - s.drag, flutter = s.wind * 0.1;
    for (let i = 1; i <= n; i++) {
      let vx = (x[i] - px[i]) * keep, vy = (y[i] - py[i]) * keep;
      const speed = sqrt(vx * vx + vy * vy);
      if (speed > MAX_SPEED) { vx *= MAX_SPEED / speed; vy *= MAX_SPEED / speed; }
      px[i] = x[i]; py[i] = y[i];
      x[i] += vx + s.wind * wind + flutter * sin(tick * 0.11 + i * 0.9 + this.seed);
      y[i] += vy + s.gravity * scale + flutter * 0.6 * sin(tick * 0.083 + i * 1.3 + this.seed * 2);
      const a = (angle + s.angle + s.curl * (i - 1)) * RAD, k = s.stiff + (s.stiffTip - s.stiff) * ((i - 1) / Math.max(1, n - 1));
      x[i] += (x[i - 1] + cos(a) * face * len - x[i]) * k; y[i] += (y[i - 1] + sin(a) * len - y[i]) * k;
      const dx = x[i] - x[i - 1], dy = y[i] - y[i - 1], d = sqrt(dx * dx + dy * dy) || 1e-6;
      x[i] = x[i - 1] + (dx / d) * len; y[i] = y[i - 1] + (dy / d) * len;
    }
  }

  /** Snap to the rest shape. */
  rest(rx, ry, angle, face, len) {
    const s = this.spec; let cx = rx, cy = ry;
    for (let i = 0; i <= this.n; i++) {
      if (i) {
        // Between the pure rest direction and hanging down, depending on how stiff the chain is.
        const a = (angle + s.angle + s.curl * (i - 1)) * RAD, g = min(1, s.gravity * (1 - min(1, abs(s.stiff) * 2)) * 1.4);
        let dx = cos(a) * face * (1 - g), dy = sin(a) * (1 - g) + g;
        const d = hypot(dx, dy) || 1; dx /= d; dy /= d;
        cx += dx * len; cy += dy * len;
      }
      this.x[i] = this.px[i] = cx; this.y[i] = this.py[i] = cy;
    }
    this.fresh = false;
  }
}
