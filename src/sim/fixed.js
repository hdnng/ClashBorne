// Deterministic maths. The simulation may only use + - * / and these helpers, never Math.sin/cos/atan2/pow/exp/random.
// Positions and velocities are fixed-point values with 10 fractional bits, stored exactly in doubles.

const Q = 1024;
/** Snap to the 1/1024 wu grid. Apply to every position and velocity at the end of a tick. */
export const q = v => Math.round(v * Q) / Q + 0;
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
/** Move v toward target by at most step. */
export const approach = (v, target, step) => (v < target ? Math.min(v + step, target) : Math.max(v - step, target));
export const sign = v => (v > 0 ? 1 : v < 0 ? -1 : 0);
export const len = (x, y) => Math.sqrt(x * x + y * y);

/** Wrap an angle in degrees to (-180, 180]. */
export function wrapDeg(a) {
  a %= 360;
  return a > 180 ? a - 360 : a <= -180 ? a + 360 : a;
}

const RAD = 0.017453292519943295;
/** Sine of an angle in degrees: Taylor series to x^13, error below 1e-9. */
export function dsin(deg) {
  let a = wrapDeg(deg);
  if (a > 90) a = 180 - a; else if (a < -90) a = -180 - a;
  const x = a * RAD, z = x * x;
  return x * (1 - z / 6 * (1 - z / 20 * (1 - z / 42 * (1 - z / 72 * (1 - z / 110 * (1 - z / 156))))));
}
export const dcos = deg => dsin(deg + 90);

/** Angle in degrees of the vector (x, y) in screen space: 0 = right, 90 = down, -90 = up. Error below 0.001 degrees. */
export function datan2(y, x) {
  const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y;
  if (ax === 0 && ay === 0) return 0;
  const swap = ay > ax;
  let z = swap ? ax / ay : ay / ax;
  // One half-angle reduction keeps the series short: atan(z) = 2 * atan(z / (1 + sqrt(1 + z*z)))
  z /= 1 + Math.sqrt(1 + z * z);
  const s = z * z;
  let a = 2 * z * (1 - s * (1 / 3 - s * (1 / 5 - s * (1 / 7 - s * (1 / 9 - s * (1 / 11 - s / 13)))))) / RAD;
  if (swap) a = 90 - a;
  if (x < 0) a = 180 - a;
  return y < 0 ? -a : a;
}

/** Squared distance between two segments (ax,ay)-(bx,by) and (cx,cy)-(dx,dy). Used for capsule tests. */
export function segSegDist2(ax, ay, bx, by, cx, cy, dx, dy) {
  const ux = bx - ax, uy = by - ay, vx = dx - cx, vy = dy - cy, wx = ax - cx, wy = ay - cy;
  const a = ux * ux + uy * uy, b = ux * vx + uy * vy, c = vx * vx + vy * vy, d = ux * wx + uy * wy, e = vx * wx + vy * wy;
  const D = a * c - b * b;
  let s, t;
  if (a < 1e-9 && c < 1e-9) return wx * wx + wy * wy;
  if (a < 1e-9) { s = 0; t = clamp(e / c, 0, 1); } else if (c < 1e-9) { t = 0; s = clamp(-d / a, 0, 1); } else {
    s = D > 1e-9 ? clamp((b * e - c * d) / D, 0, 1) : 0;
    t = (b * s + e) / c;
    if (t < 0) { t = 0; s = clamp(-d / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - d) / a, 0, 1); }
  }
  const px = wx + s * ux - t * vx, py = wy + s * uy - t * vy;
  return px * px + py * py;
}

/** Do two capsules overlap? Each is (x0, y0, x1, y1, r). */
export function capsulesHit(ax, ay, bx, by, ar, cx, cy, dx, dy, cr) {
  const r = ar + cr;
  return segSegDist2(ax, ay, bx, by, cx, cy, dx, dy) <= r * r;
}
