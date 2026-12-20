// Easing curves for clip keys. Every curve maps 0..1 to 0..1 and starts at exactly 0 and ends at exactly 1.
// `back` overshoots on the way, `hold` stays at the old value until the key is reached.
// `sp` (spline) is not a curve: the sampler runs a smooth curve through the neighbouring keys instead.

const { sin, pow, PI } = Math;

export const EASES = Object.freeze({
  /** Constant speed. Good between the two halves of a strike. */
  lin: t => t,
  /** Starts slow, arrives at full speed. The classic way into an impact. */
  in: t => t * t,
  /** Starts at full speed, settles. The classic way out of an impact and into a hold. */
  out: t => t * (2 - t),
  /** Slow at both ends. Moves that start and end at rest. */
  io: t => 0.5 - 0.5 * sin(PI * (t + 0.5)),
  in3: t => t * t * t,
  out3: t => { const u = 1 - t; return 1 - u * u * u; },
  io3: t => (t < 0.5 ? 4 * t * t * t : 1 - pow(2 - 2 * t, 3) / 2),
  /** Shoots past the pose by about 10 percent and comes back. Follow-through in one word. */
  back: t => { const u = t - 1; return 1 + u * u * (2.70158 * u + 1.70158); },
  /** Covers 88 percent of the way in the first third, then creeps. Strikes and hits. */
  snap: t => (1 - pow(2, -9 * t)) / (1 - pow(2, -9)),
  /** Jumps at the end. For switches such as draw order. */
  hold: t => (t < 1 ? 0 : 1),
});

/** Speed of a curve at its start and end relative to a straight line. The spline mode needs it to leave a key as fast as the last segment arrived. */
export const EASE_SLOPE = Object.freeze({
  lin: [1, 1], in: [0, 2], out: [2, 0], io: [0, 0], in3: [0, 3], out3: [3, 0], io3: [0, 0], back: [4.7, 0], snap: [6.25, 0.01], hold: [0, 0],
});

export const EASE_NAMES = Object.freeze([...Object.keys(EASES), 'sp']);

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** 0 below a, 1 above b, smooth in between. Works with a > b for a falling ramp. */
export const ramp = (v, a, b) => smooth((v - a) / (b - a));

/** Shortest signed way around the circle, in degrees: the result lies in (-180, 180]. */
export function wrapDeg(a) {
  a %= 360;
  return a > 180 ? a - 360 : a <= -180 ? a + 360 : a;
}
