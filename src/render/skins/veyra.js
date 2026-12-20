// Veyra Sundergard, Knight of the Broken Sun. One dominant shape, the sun: a disc with pointed rays. It is far too big on her near shoulder, it
// crowns her head, it is her hammer and the guard of her blade. Everywhere it is cracked, and what is missing is light.
import { blob, cloth, eyes, limb, part, trunk } from '../fighter/skin.js';
import { alpha, ellipse, mix, poly, shade, smooth, tint } from '../fighter/shapes.js';
import { PROPS } from '../../anim/clips/veyra.js';

const { cos, sin } = Math;
const RAD = Math.PI / 180;

// ── Head. Drawn around the centre of the skull, looking to the right at a three-quarter angle ──────────────────────────────────────────────

const INK = { a: 1 }, EVEN = { a: 1, ends: [0.7, 0.7] };
const WHITE = '#FFF8EA', GUMS = '#6E1F38', TONGUE = '#E5707C';

/** Forehead, cheekbone, a firm chin, and the line of the jaw back to the ear. */
const FACE = smooth([
  [2, -16], [10, -14.4], [13.8, -9.4], [14.6, -4.6], [13.5, -0.8], [14.4, 2.8], [13.6, 7], [12, 11.2], [10, 15.4], [6.6, 17.3], [2.4, 16], [-3.6, 11.6], [-7.8, 6], [-10.6, -1], [-9, -10],
]);

/** The mass of the hair behind the face, gathered at the nape. */
function drawMane(g) {
  g.form(smooth([[12, -17], [3, -23], [-7, -23.4], [-15.6, -18.6], [-20, -9.6], [-19.4, 0], [-15.4, 8], [-9.4, 12.6, 1], [-4, 8], [-2, -6]]), 'hair', { cel: 4.4, rim: 0 });
  g.line([[-17.4, -4], [-15.4, 3], [-11, 9]], 1.2);
}

function drawHead(g) {
  g.form(FACE, 'skin', { cel: 2.4, rim: 0.7, inside: () => {
    // Below the cheekbone the face falls away: that is what makes her an adult.
    g.flat(smooth([[-10, 3.4], [-4, 5.8], [2.6, 10.8, 1], [0, 12.4], [2, 19], [-12, 14]]), shade(g.P.skin, 0.26), 0.8);
    g.flat(smooth([[-5.4, 4.6], [-1, 5], [2.6, 7.4], [-1.4, 7.6]]), 'blush', 0.5);
  } });
  // Ear with a drop of gold.
  g.form(smooth([[-6.4, -3.6], [-9.8, -4.2], [-11.6, -0.8], [-10, 3.4], [-7.4, 4.4], [-5.8, 0.8]]), 'skin', { cel: 1.2, line: 1.3, rim: 0 });
  g.line([[-9.6, -1.8], [-8, -0.4], [-8.6, 2]], 1);
  g.form(poly([[-8.4, 3.8], [-6.6, 7.2], [-8.4, 10.6], [-10.2, 7.2]]), 'gold', { cel: 0.8, line: 1.1, rim: 0 });
}

/** One link of a braid. +x runs along it; the links lie on each other like scales. */
function drawLink(g, s) {
  g.form(smooth([[-7, 1.4 * s], [-5.6, 6.4 * s], [1.4, 7.4 * s], [8, 3.6 * s], [9.6, -1.4 * s, 1], [2, 0.6 * s]]), 'hair', { cel: 2, rim: 0 });
  g.form(smooth([[-7, 0.6 * s], [-5.4, -5.8 * s], [1.6, -7.2 * s], [8.4, -3 * s], [9.8, 2.4 * s, 1], [2.4, 2 * s]]), 'hair', { cel: 1.8, line: 1.2, rim: 0 });
}

/** Pale hair, parted over the far brow and swept back. A thin braid runs over the ear and joins the long one. Nothing falls into her face. */
function drawHair(g) {
  // the far side
  g.form(smooth([[9.4, -22.8, 1], [14.6, -19], [17.4, -12.4], [17.4, -5], [15.4, 1.4, 1], [14.8, -4.4], [13.4, -9.4], [9.4, -13, 1]]), 'hair', { cel: 1.6, line: 1.3, rim: 0 });
  // the near side, from the parting to the back of the head
  g.form(smooth([[10, -23, 1], [2, -26.4], [-8.4, -25], [-17, -18.4], [-20.4, -8.8], [-18.6, -1, 1], [-12, -4.6], [-6, -5.6], [-2.4, -8.4], [2.4, -12], [10, -13.2, 1], [11.2, -18]]), 'hair', { cel: 2.4, line: 1.3, rim: 0 });
  g.line([[8.4, -19.6], [-1, -20.6], [-10.4, -17.4], [-17, -9]], 1.3); g.line([[7.6, -16.4], [-1.4, -16.6], [-9.6, -12.8], [-16.4, -5.4]], 1.2); g.line([[2.6, -13], [-5, -11], [-12, -6.4]], 1.1);
  g.shine([[6, -23.4], [1, -24.2], [-4, -23.8]], 1.8, { a: 0.8 });
  // the lock in front of the ear
  g.form(smooth([[1.6, -11.4, 1], [-3.2, -7.4], [-5.8, -2], [-6, 4.6], [-4.2, 12.4, 1], [-3.2, 5], [-3, -1.6], [0.4, -7.8]]), 'hair', { cel: 1.2, line: 1.2, rim: 0 });
  [[-2.6, -9], [-6.4, -7.2], [-10.2, -5.4], [-13.8, -3.4], [-17, -1.2]].forEach(([x, y], i) => g.at(x, y, 154, () => drawLink(g, i % 2 ? -1 : 1), 0.46 + i * 0.03));
}

/**
 * A ray of the sun, like a cut stone: one lit side, one dark side. It brings its own ink, because the contour of the engine rounds every tip off;
 * parts made of rays are `inkless`.
 */
function ray(g, [x0, y0], [x1, y1], [tx, ty], { color = 'gold', ink = 3 } = {}) {
  const whole = poly([[x0, y0], [tx, ty], [x1, y1]]);
  if (ink) contour(g, [whole], ink, 3.4);
  g.flat(whole, tint(g.P[color], 0.1)); g.flat(poly([[(x0 + x1) / 2, (y0 + y1) / 2], [tx, ty], [x1, y1]]), shade(g.P[color], 0.44));
}

/** The circlet: three rays over the brow. The near one is snapped. */
const drawRays = g => {
  ray(g, [10.4, -13], [17.2, -11.4], [22, -27]);
  const stump = poly([[-8, -13], [-5.8, -20.6], [-3.4, -18.6], [-2.4, -24.4], [0.4, -20], [1.6, -13]]);
  contour(g, [stump], 3, 2.4);
  g.flat(stump, tint(g.P.gold, 0.1)); g.flat(poly([[-3, -13], [-2.4, -24.4], [0.4, -20], [1.6, -13]]), shade(g.P.gold, 0.44));
  ray(g, [2.4, -13], [12.6, -13], [9.8, -36]);
};
function drawCirclet(g) {
  g.form(smooth([[-17, -15.4, 1], [-8, -12.6], [1, -11.2], [9, -11], [16.6, -12], [16.6, -15], [9, -14.4], [1, -14.8], [-8, -16], [-16, -18.4, 1]]), 'gold', { cel: 1.1, line: 1.3, rim: 0 });
  g.form(poly([[7.6, -17.4], [11, -13.2], [7.6, -9], [4.2, -13.2]]), 'gem', { cel: 1.2, line: 1.3, rim: 0 });
  g.flat(poly([[7.6, -16], [8.8, -13.8], [6, -13]]), '#FFD9D0', 0.85);
  // the hair at the back lies over the end of the band
  g.form(smooth([[-2.6, -26, 1], [-10.4, -24.8], [-17.6, -18.6], [-20.6, -9.6], [-19.4, -1.4, 1], [-15.8, -5.2], [-11.6, -8.6, 1], [-9, -15.4], [-5.6, -21]]), 'hair', { cel: 2, line: 1.3, rim: 0 });
  g.line([[-6, -22.8], [-12.4, -17.4], [-16.4, -7]], 1.1); g.shine([[-9, -22.8], [-14, -19], [-17.2, -13.6]], 1.6, { a: 0.8 });
}

/** Draw something about the near or the far eye a little larger than it was designed: the eyes have to carry across a whole stage. */
const near = (g, fn) => g.at(3, 0.8, 0, () => g.at(-3, -0.8, 0, fn), 1.12), far = (g, fn) => g.at(12.4, 0.6, 0, () => g.at(-12.4, -0.6, 0, fn), 1.08, 1.12);
const EYE_N = smooth([[-3, 0.2, 1], [0, -2.8], [4.4, -3.2], [7.8, -0.8], [8.8, 2.2, 1], [5.2, 3.7], [0.8, 3.4]]);
const EYE_F = smooth([[10.4, 2, 1], [11.1, -1.6], [12.9, -2.7], [14.4, -1], [14.6, 1.2], [12.9, 3]]);

/** Everything below the pupils: eye whites, nose, mouth. */
function drawFace(g, mood, { blink }) {
  const open = (mood === 'neutral' || mood === 'effort') && !blink;
  if (open) for (const [e, at] of [[EYE_N, near], [EYE_F, far]]) at(g, () => { g.flat(e, WHITE); g.within(e, () => g.flat(ellipse(e === EYE_N ? 3 : 12.6, -3.4, 7, 2.8), '#B7A6C4', 0.7)); });
  // The nose: straight, its shadow on the far side.
  g.flat(smooth([[11, -2.6, 1], [11.7, 1.6], [15, 5.2], [14.4, 7], [11.8, 7.3, 1], [12.6, 5.2], [10.8, 1.6]]), shade(g.P.skin, 0.4), 0.9);
  g.line([[14.6, 5], [14.8, 6.7], [12.4, 7.5], [10.8, 7]], 1.2, INK);
  if (mood === 'neutral') {
    g.flat(smooth([[6, 11.5, 1], [8.4, 10.1], [9.8, 10.7], [11, 10.1], [12.6, 11.1, 1], [9.8, 12.1]]), 'lips');
    g.flat(smooth([[7.1, 11.8, 1], [9.9, 12], [12.1, 11.5, 1], [10.9, 13.7], [8.7, 13.9]]), tint(g.P.lips, 0.26));
    g.line([[5.2, 12], [7, 11.5], [9.8, 11.9], [12.9, 11.2]], 1.2, INK);
  } else if (mood === 'effort') {
    // Clenched, the corners down, the upper lip pulled up on the far side.
    const lips = [[5.8, 13, 1], [7, 10.9], [10, 10.2], [12.8, 9.2], [13.6, 11.4, 1], [12.4, 13.2], [9.6, 14]], teeth = smooth(lips);
    g.flat(teeth, WHITE); g.line([[6.4, 12.6], [9.8, 12], [13.2, 11]], 0.9); g.line([[9.2, 10.6], [9.3, 13.6]], 0.7); g.line([[11.6, 10], [11.6, 13.2]], 0.7);
    g.line([...lips, lips[0]], 1.6, EVEN); g.line([[4.4, 14], [5.8, 12.8]], 1.1, INK);
  } else if (mood === 'hurt') {
    // Not pain: outrage. One eye is shut, the other one wants to know your name.
    near(g, () => { g.flat(EYE_N, WHITE); g.flat(ellipse(4.2, 0.6, 2.1, 2.3), 'iris'); g.flat(ellipse(4.3, 0.6, 1.1, 1.2), g.ink); });
    const m = smooth([[5.6, 11.4, 1], [8.6, 9.6], [12.8, 9.4, 1], [13, 12.6], [10, 14.8], [6.8, 14.2]]);
    g.flat(m, GUMS); g.within(m, () => { g.flat(poly([[4, 8], [14, 8], [14, 11.6], [4, 12.4]]), WHITE); g.flat(ellipse(10, 15, 2.8, 1.6), TONGUE); });
    g.line([[5.6, 11.4], [8.6, 9.6], [12.8, 9.4], [13, 12.6], [10, 14.8], [6.8, 14.2], [5.6, 11.4]], 1.5, EVEN);
  } else if (mood === 'ko') {
    // She has seen enough: the eyes roll up.
    for (const [e, x, r, at] of [[EYE_N, 3.2, 2.9, near], [EYE_F, 12.5, 2, far]]) at(g, () => { g.flat(e, WHITE); g.within(e, () => { g.flat(ellipse(x, -1.9, r, 2.7), 'iris'); g.flat(ellipse(x, -2.1, r * 0.5, 1.4), g.ink); }); });
    const m = smooth([[7, 11.6], [9.8, 9.6], [12.4, 11], [12, 14], [9.6, 15.2], [7.4, 14]]);
    g.flat(m, GUMS); g.within(m, () => g.flat(ellipse(9.8, 15.4, 2.6, 1.8), TONGUE)); g.line([[7, 11.6], [9.8, 9.6], [12.4, 11], [12, 14], [9.6, 15.2], [7.4, 14], [7, 11.6]], 1.4, EVEN);
  } else {
    g.flat(ellipse(-2, 6.2, 3.8, 2.2), 'blush', 0.7);
    g.flat(smooth([[5.4, 10.2, 1], [8.4, 10.2], [9.8, 10.8], [11.2, 10], [13.4, 9.2, 1], [9.8, 12.4]]), 'lips');
    g.flat(smooth([[6.8, 11.6, 1], [9.9, 12.2], [12.6, 10.8, 1], [11, 13.8], [8.4, 14]]), tint(g.P.lips, 0.26));
    g.line([[4.2, 9], [6.6, 11.2], [9.8, 12.1], [13.8, 9.2]], 1.3, INK);
  }
}

/** Everything above the pupils: heavy lids, lashes, strong brows, the scar. */
function drawLids(g, mood, { blink }) {
  const lid = mix(shade(g.P.skin, 0.3), g.P.blush, 0.3);
  if (blink || mood === 'happy') {
    near(g, () => {
      g.flat(smooth([[-3.6, -0.4, 1], [0.6, -3.6], [5, -3.2], [9, 1.8, 1], [4, 2.6], [0, 1.8]]), lid);
      g.flat(smooth([[-6, -1, 1], [-2, 0.9], [3, 2.2], [9.2, 1.6, 1], [4.6, 4.2], [-0.4, 3.4], [-5, 1.4, 1]]), g.ink);
    });
    far(g, () => { g.flat(smooth([[10.2, -1.2, 1], [12.4, -1.8], [14.4, 0, 1], [12.4, 1.8]]), lid); g.flat(smooth([[10, 1.6, 1], [12.4, 2], [15.6, -0.4, 1], [13.6, 3.4], [11.4, 3.4]]), g.ink); });
  } else if (mood === 'ko') {
    near(g, () => {
      g.flat(smooth([[-4, 1, 1], [-1.4, -4], [4, -5.4], [8.6, -2.6, 1], [8.8, 0.4, 1], [4.4, -2], [0, -1.6]]), lid);
      g.flat(smooth([[-6.4, 1.4, 1], [-2.4, -1.2], [3.6, -3.2], [9.4, 1.6, 1], [4.4, -1.2], [0, -0.6], [-3.4, 1.8, 1]]), g.ink); g.line([[-0.4, 4.1], [4, 4.7], [7.8, 3.4]], 1, { a: 0.75 });
    });
    far(g, () => { g.flat(smooth([[9.8, -0.2, 1], [11.4, -4], [13.6, -3.8], [15, 0.4, 1], [13.2, -1.2], [11.4, -1.2]]), lid); g.flat(smooth([[9.8, 1.2, 1], [11.6, -2.2], [13.4, -2], [15.8, 0.8, 1], [13.4, -0.4], [11.8, -0.6]]), g.ink); });
  } else if (mood === 'hurt') {
    near(g, () => {
      g.flat(smooth([[-3.6, -0.6, 1], [0, -4], [5, -3.4], [9, 0.4, 1], [4.8, -1.4], [0, -2]]), lid);
      g.flat(smooth([[-7, -3.8, 1], [-1.4, -3.8], [4.6, -3], [9.8, 2, 1], [4.8, -1.2], [0, -1.8], [-3.4, 0.6, 1]]), g.ink); g.line([[-0.4, 4], [4, 4.6], [7.8, 3.4]], 1.2, INK);
    });
    far(g, () => g.line([[15, -2.6], [13, -0.6], [10.8, 0.8], [13, 1.6], [14.6, 2.8]], 2, EVEN));
  } else {
    const d = mood === 'effort' ? 0.7 : 0;
    near(g, () => {
      g.flat(smooth([[-3.6, 0, 1], [-0.4, -4.8], [4.8, -5.2], [9.2, -0.4, 1], [9.2, 2.2 + d, 1], [5, -0.9 + d], [0.4, -1.2 + d]]), lid);
      g.flat(smooth([[-7.2, -3.4, 1], [-1.4, -2.9 + d], [4.6, -2.4 + d], [9.8, 2.6 + d, 1], [5, -0.1 + d * 2], [0.4, -0.4 + d], [-3.2, 1.4, 1]]), g.ink); g.line([[-0.4, 4.1], [4, 4.7], [7.8, 3.4]], 1, { a: 0.75 });
    });
    far(g, () => { g.flat(smooth([[9.8, 1.4, 1], [11, -3.4], [13.2, -4.2], [15, -1.6, 1], [13.2, -0.9 + d], [11.4, -0.4 + d]]), lid); g.flat(smooth([[9.8, 2.4 + d, 1], [11.3, -1.6 + d], [13.4, -2.3 + d], [16, -3.4, 1], [14.2, -0.4 + d], [11.9, 0.2 + d]]), g.ink); });
  }
  for (const b of BROWS[mood]) g.flat(smooth(b.map(([x, y, sharp]) => [x, y - 0.5, sharp])), 'brow');
  // The scar splits the near brow and goes on below the eye.
  const y = SCAR[mood];
  g.flat(poly([[3.2, y - 3.4], [4.8, y - 3.2], [1.6, y + 3.6], [0.2, y + 3.4]]), 'skin'); g.flat(smooth([[3.8, y - 4, 1], [3.2, y], [0.9, y + 4, 1], [2, y]]), 'scar');
  g.flat(smooth([[-0.6, 5.6, 1], [-0.7, 7.4], [-2.2, 10, 1], [-1.8, 7.4]]), 'scar');
}
const BROWS = {
  neutral: [[[9, -1.8, 1], [8.6, -4.6, 1], [4.6, -7.2], [0, -9.8], [-6.8, -6, 1], [-0.4, -7.2], [4.4, -4.4]], [[10.2, -1.6, 1], [10.6, -4.4, 1], [13, -5.8], [16, -5.8, 1], [13, -3.8]]],
  effort: [[[9.4, -0.2, 1], [9.4, -3.2, 1], [4.6, -6.4], [-0.8, -8.8], [-7.8, -8.2, 1], [-1, -6.2], [4.4, -3.4]], [[10.2, -0.2, 1], [10.6, -3, 1], [13, -5.4], [16.6, -7, 1], [13.4, -3]]],
  hurt: [[[9.2, -0.6, 1], [9, -3.6, 1], [4.4, -6.8], [-0.6, -9.2], [-7.4, -8, 1], [-0.8, -6.6], [4.2, -3.8]], [[10.2, -1, 1], [10.4, -3.8, 1], [13, -6], [16, -6.2, 1], [13.2, -3.6]]],
  ko: [[[8.6, -6.8, 1], [8.8, -9.4, 1], [4, -10], [-0.6, -9], [-6.4, -5, 1], [-0.6, -6.6], [4, -7.4]], [[10.4, -6.4, 1], [10.6, -8.8, 1], [13.4, -8.2], [15.8, -4.8, 1], [13.2, -6]]],
  happy: [[[9, -4, 1], [8.8, -6.6, 1], [4.4, -9], [-0.2, -10], [-6.8, -6.2, 1], [-0.4, -7.6], [4.2, -6.4]], [[10.4, -4.4, 1], [10.6, -7, 1], [13.2, -8], [16, -6.2, 1], [13.2, -5.8]]],
};
const SCAR = { neutral: -7.4, effort: -6.6, hurt: -7, ko: -8.4, happy: -8.2 };

// ── The end of the braid ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A gold ring, and what is left of the hair. */
function drawTassel(g) {
  g.form(smooth([[0, -3.4], [7, -5.4], [15, -3.4], [21.6, 1.6, 1], [13, 5.4], [5, 5], [0, 3.4]]), 'hair', { cel: 2, rim: 0 });
  g.line([[6, 0.6], [12, 0.8], [17, 1]], 1.1);
  g.form(smooth([[-4, -5.2, 1], [2.4, -5.8, 1], [3.4, 0], [2.4, 5.8, 1], [-4, 5.2, 1], [-3, 0]]), 'gold', { cel: 1.4, line: 1.3, rim: 0 });
}

// ── The sun on her shoulder ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const point = (a, r) => [cos(a * RAD) * r, sin(a * RAD) * r];
/** Sharp contour for everything with points. */
function contour(g, shapes, width = 3, miter = 3) {
  const { ctx } = g; ctx.strokeStyle = g.ink; ctx.lineWidth = width * 2; ctx.lineJoin = 'miter'; ctx.miterLimit = miter;
  for (const s of shapes) ctx.stroke(s.path);
}
/** Disc, rays and crack of her emblem around the origin. `r` is the radius of the disc, `broken` the direction of the snapped ray. */
function drawSun(g, r, { rays = 8, reach = 1.4, broken = 236, ink = 3 } = {}) {
  const list = Array.from({ length: rays }, (_, i) => {
    const a = broken + i * 360 / rays, w = 0.4 * 360 / rays;
    return i ? [a, w, point(a - w, r * 0.92), point(a, r * (i % 2 ? reach * 0.93 : reach)), point(a + w, r * 0.92)] : [a, w, point(a - w, r * 0.92), point(a - w * 0.7, r * 1.2), point(a - w * 0.1, r * 1.08), point(a + w * 0.5, r * 1.26), point(a + w, r * 0.92)];
  });
  if (ink) contour(g, [...list.map(([, , ...pts]) => poly(pts)), ellipse(0, 0, r)], ink);
  for (const [a, w, ...pts] of list) { g.flat(poly(pts), tint(g.P.gold, 0.12)); g.flat(poly([point(a, r * 0.9), ...pts.slice(pts.length > 3 ? 2 : 1)]), shade(g.P.gold, 0.44)); }
  g.form(ellipse(0, 0, r), 'gold', { cel: r * 0.2, line: 1.4 });
  g.form(ellipse(0, 0, r * 0.8), 'plate', { cel: r * 0.18, line: 1.3, rim: 0, inside: () => {
    // the red ring, broken in two halves that no longer fit
    const ring = new Path2D(); ring.arc(0, 0, r * 0.6, 0, 7); ring.arc(0, 0, r * 0.42, 0, 7, true);
    for (const [side, x, y] of [[-60, -0.07, 0.05], [60, 0.07, -0.05]]) g.within(poly([...CRACK.map(([x0, y0]) => [x0 * r / 20, y0 * r / 20]), [side, 60], [side, -60]]), () => g.at(x * r, y * r, 0, () => g.flat({ path: ring }, 'cape')));
  } });
  // The disc has split from the snapped ray down to the rim. Deep inside there is still light.
  const k = r / 20;
  g.flat(fissure(k, 1), g.ink); g.flat(fissure(k, 0.3), 'light');
}
/** Line of the crack in a disc of radius 20: [x, y, width]. A short branch leaves it at the middle. */
const CRACK = [[-11.4, -16.6, 5.4], [-4.4, -9, 4.4], [-8.2, -4.6, 4.2], [1.8, 0.6, 4.6], [-2, 5.4, 3.6], [5.4, 10.4, 3], [4, 13.4, 2.4], [9, 18, 1.6]];
function fissure(k, w) {
  const side = s => CRACK.map(([x, y, t], i) => { const a = CRACK[Math.max(0, i - 1)], b = CRACK[Math.min(CRACK.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy); return [(x - dy / d * t * w / 2 * s) * k, (y + dx / d * t * w / 2 * s) * k]; });
  const up = side(-1), down = side(1).reverse(), tip = [9.4 * k, -5 * k];
  return poly([...up.slice(0, 4), ...(w > 0.5 ? [tip] : []), ...up.slice(4), ...down]);
}

// ── Armour ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The near hand wears a gauntlet: dark leather, a plate on the back. */
const finger = (g, pts, color) => g.form(smooth(pts), color, { cel: 1, line: 1.2, rim: 0 });
function drawHand(g, shape, { far }) {
  const c = far ? 'gloveF' : 'glove', plate = 'plate';
  if (shape === 'grip') {
    g.form(smooth([[-6, -6.4], [2, -7], [6.6, -5], [7.4, 1], [5.4, 5], [-5, 5], [-7.4, 0]]), c, { cel: 2 });
    for (const x of [-4.4, -0.2, 4]) finger(g, [[x - 2.2, 1.2], [x + 1.8, 1], [x + 2.4, 5.2], [x + 0.4, 8.2], [x - 2, 6.8]], c);
    if (!far) { finger(g, [[0.6, -6.4], [6, -6.4], [9.2, -3.6], [7.8, -1.2], [2.6, -2.2]], c); g.form(smooth([[-6.6, -5.4], [-1, -6.8], [1.6, -3], [0.6, 0.6], [-6.4, 0.8]]), plate, { cel: 1.2, line: 1.2, rim: 0 }); }
  } else if (shape === 'fist') {
    for (const y of [-3.8, 0, 3.8]) finger(g, [[2, y - 2.4], [7, y - 2.6], [9.2, y], [7.6, y + 2.2], [2, y + 2.2]], c);
    g.form(smooth([[-7.4, -4.6], [-2, -6.6], [3.4, -6.2], [5, -1], [4.2, 5.2], [-2, 6.6], [-7.4, 4.8]]), plate, { cel: 2, line: 1.2, rim: 0.6 });
    finger(g, [[-2, 1.8], [3.4, 1], [6.2, 3], [4.4, 5.6], [-1, 6]], c);
  } else if (shape === 'open') {
    finger(g, [[2, -6], [8.6, -9], [13.4, -9], [13.6, -6.8], [9, -4.8], [4, -2.6]], c); finger(g, [[3, -3], [10, -3], [15.6, -1.8], [15, 0.6], [9, 0.8], [3, 1.4]], c); finger(g, [[2, 1], [8.6, 3], [12.6, 5.4], [11, 7.4], [6, 6.4], [1, 5]], c);
    finger(g, [[-3.6, -4.6], [-1.6, -10], [1.6, -12.4], [3.4, -10.6], [2.4, -5.6]], c);
    g.form(smooth([[-7.4, -4.6], [-2, -6.6], [3.4, -6.2], [5, -1], [4.2, 5.2], [-2, 6.6], [-7.4, 4.8]]), far ? c : plate, { cel: 2, line: 1.2, rim: 0.6 });
  } else if (shape === 'point') {
    finger(g, [[2, -6], [10, -6], [17.4, -4.8], [17.2, -2.4], [9, -2], [2, -2]], c);
    for (const y of [0, 3.6]) finger(g, [[1, y - 2], [6, y - 2.2], [7.8, y], [6.2, y + 2.2], [1, y + 2.2]], c);
    g.form(smooth([[-7.4, -4.6], [-2, -6.6], [3.4, -6.2], [5, -1], [4.2, 5.2], [-2, 6.6], [-7.4, 4.8]]), far ? c : plate, { cel: 2, line: 1.2, rim: 0.6 });
  } else {
    finger(g, [[2, -5.4], [8, -4.6], [13, -0.8], [11.4, 1.4], [6.6, -0.6], [2, -1]], c); finger(g, [[2, -2], [8, -0.8], [11.8, 3.2], [10, 5], [5.6, 2.6], [1, 2.4]], c); finger(g, [[1, 1], [6, 2.6], [8.4, 6.4], [6.4, 7.8], [2.6, 5.8], [-1, 5]], c);
    g.form(smooth([[-7.4, -4.6], [-2, -6.4], [3.4, -5.6], [5, -1], [4.2, 4.8], [-2, 6.2], [-7.4, 4.6]]), far ? c : plate, { cel: 2, line: 1.2, rim: 0.6 });
    finger(g, [[-3, -4.8], [1, -6.6], [5.6, -5], [5.2, -2.8], [1, -3]], c);
  }
}

/** Elbow cap. +x runs along the forearm. */
function drawCouter(g) {
  g.form(ellipse(0.6, 0, 6, 6.4), 'gold', { cel: 1.6, rim: 0.5 });
  g.form(ellipse(1, -0.4, 3, 3.3), 'plate', { cel: 1, line: 1.1, rim: 0 });
}
/** Greave: one long ray that stands on the shoe, its point above the knee. +x runs down the shin, the front is -y. */
function drawGreave(g) {
  const plate = smooth([[-9, -8.4, 1], [-1, -7.6], [8, -6.2], [20.6, -4, 1], [17, 0.2], [8, 2.4], [0, 3], [-4.6, 0.4]]);
  contour(g, [plate]);
  g.form(plate, 'plate', { cel: 2.2, rim: 0.5 });
  g.flat(smooth([[-9, -8.4, 1], [-4, -4], [4, -2.2], [20.6, -4, 1], [8, -0.8], [-1, -0.4], [-4.6, 0.4]]), shade(g.P.plate, 0.3), 0.8);
  g.form(ellipse(0.4, -2, 3.6, 3.6), 'gold', { cel: 1.1, line: 1.2, rim: 0 });
}
/** The point of the shoe. */
function drawToe(g) {
  const cap = smooth([[-3.6, -5.6, 1], [2, -5], [12.6, 2.6, 1], [-4, 2.7, 1], [-2, -1]]);
  contour(g, [cap], 3, 2.6);
  g.form(cap, 'plate', { cel: 1.8, rim: 0 });
}
/** Far shoulder: one small plate. Drawn as if the arm hung straight down. */
function drawSpaulder(g) {
  g.form(smooth([[-9, -2], [-5, -8.6], [3, -9.4], [9.4, -4.4], [10.6, 4], [6, 9.6, 1], [0, 6.4], [-7, 7.4, 1]]), 'plate', { cel: 2.6 });
  g.form(smooth([[-7.4, 4.4], [0, 3.2], [6.4, 6], [10.4, 2.6], [10.6, 4], [6, 9.6, 1], [0, 6.4], [-7, 7.4, 1]]), 'gold', { cel: 1, line: 1.2, rim: 0 });
}
/** Two petals below the belt. */
const tasset = w => g => {
  g.form(smooth([[-w, -2, 1], [w, -2, 1], [w * 0.92, 8], [0, 19, 1], [-w * 0.92, 8]]), 'plate', { cel: w * 0.5 });
  g.form(smooth([[-w * 0.94, 7, 1], [0, 14.4], [w * 0.94, 7, 1], [w * 0.8, 10.4], [0, 19, 1], [-w * 0.8, 10.4]]), 'gold', { cel: 1, line: 1.2, rim: 0 });
};
/** The breastplate runs down into a point over the waist. */
function drawBib(g) {
  g.form(smooth([[-11, -15, 1], [0, -12.4], [11, -15, 1], [8.6, -3], [0, 11, 1], [-8.6, -3]]), 'plate', { cel: 2.4, line: 1.4, rim: 0 });
  g.form(smooth([[-10.4, -11, 1], [0, 4.6, 1], [10.4, -11, 1], [8.6, -3], [0, 11, 1], [-8.6, -3]]), 'gold', { cel: 1.2, line: 1.2, rim: 0 });
}
function drawGorget(g) {
  g.form(smooth([[-10.6, -2], [-5, -5.4], [4, -5.6], [10, -3.4], [11.4, 1], [6.6, 4.8], [-3, 5.4], [-10, 3]]), 'gold', { cel: 1.8, line: 1.4 });
  g.form(smooth([[-8, -2.2], [-3.4, -4.4], [3.4, -4.4], [7.8, -2.8], [5, -1.2], [-2, -0.6], [-6.6, -1]]), shade(g.P.gold, 0.6), { cel: 0, volume: 0, rim: 0 });
}

// ── What she would never admit to own, and what is missing ──────────────────────────────────────────────────────────────────────────────────

const HEART = (x, y, k) => smooth([[x, y + 5 * k, 1], [x - 5.4 * k, y - 0.6 * k], [x - 3 * k, y - 4.6 * k], [x, y - 2.2 * k, 1], [x + 3 * k, y - 4.6 * k], [x + 5.4 * k, y - 0.6 * k]]);
const PINK = '#E9537F', PAGES = '#FFF6E2';
/** "The Duke of Thorns", volume nine. The origin is the middle of the hand that holds it at the lower edge, +x runs up the book. */
function drawBook(g, open) {
  if (open) {
    const left = poly([[-7, -0.6], [23, -2], [26, -20], [-3.4, -18]]), right = poly([[-7, 1], [23, -0.4], [27, 14], [-2.4, 16]]);
    contour(g, [left, right]);
    g.form(left, PINK, { cel: 3, rim: 0 }); g.form(right, PINK, { cel: 3, rim: 0 });
    for (const p of [[[21.6, -1.8], [26.4, -2], [29.4, -19], [25, -19.8]], [[21.8, -0.2], [26.4, -0.6], [30.4, 12.8], [26, 13.8]]]) g.form(poly(p), PAGES, { cel: 0, rim: 0, line: 1.3 });
    for (const y of [-1.6, 8.6]) g.at(14.6, y === -1.6 ? -9.8 : 6.6, 86, () => g.flat(HEART(0, 0, y === -1.6 ? 0.9 : 1), '#FFD6DF'));
    g.line([[-7, 0.2], [23, -1.2]], 1.6);
  } else {
    const cover = poly([[-8, -9], [21, -10.4], [22, 8], [-7, 9.4]]), pages = poly([[-7, 8], [21.4, 6.6], [21, 11], [-6.4, 12.4]]);
    contour(g, [cover, pages]);
    g.form(pages, PAGES, { cel: 0, rim: 0 }); g.form(cover, PINK, { cel: 3, rim: 0, line: 1.3 });
    g.at(12.6, -0.6, 86, () => g.flat(HEART(0, 0, 1.2), '#FFD6DF')); g.line([[-4.4, -8.6], [-3.6, 8.8]], 1.3);
  }
}

/** Light in the crack of the pauldron: it breathes, and burns while she charges. */
const glowing = (g, shape, color) => { for (const [w, a] of [[9, 0.12], [5.4, 0.2], [2.6, 0.36]]) { g.ctx.globalAlpha = a; g.ctx.strokeStyle = g.color(color); g.ctx.lineWidth = w; g.ctx.lineJoin = 'round'; g.ctx.stroke(shape.path); } g.ctx.globalAlpha = 1; g.flat(shape, color, 0.9); };
const drawDiscLight = g => glowing(g, fissure(1, 0.4), 'light');
/** The crest alight: a ray of light grows out of the stump, and the others burn. */
function drawCrest(g) {
  const { ctx } = g, c = g.color('light');
  const halo = ctx.createRadialGradient(5, -20, 4, 5, -20, 40); halo.addColorStop(0, alpha(c, 0.5)); halo.addColorStop(0.4, alpha(c, 0.2)); halo.addColorStop(1, alpha(c, 0));
  ctx.fillStyle = halo; ctx.fillRect(-36, -61, 82, 82);
  for (const [x, y, deg, k] of [[-5.6, -17, -104, 30], [8.4, -19, -86, 34], [17, -15, -68, 27]]) g.at(x, y, deg, () => { ctx.globalAlpha = 0.9; ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, -3.4); ctx.lineTo(k, 0); ctx.lineTo(0, 3.4); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1; });
}

// ── Her own weapons. Grip at the origin, +x along the weapon; sizes are fixed by WEAPON_GEO ──────────────────────────────────────────────────

/** The crack of light every Echo carries. The outlines are those of the default art, where the engine adds the glow. */
function crack(g, shape) { contour(g, [shape], 1.5, 2.4); g.flat(shape, 'glow'); }
const BLADE_CRACK = poly([[12.4, 1], [30, -2.9], [28.4, -0.8], [49, -1.5], [27, 2.7], [28.6, 0.6]]);
const HAMMER_CRACK = poly([[49.5, -5.6], [61, -7.6], [59.2, -1.8], [67.4, -3.4], [76, 5.4], [64, 4.4], [66, -0.2], [54.4, 2.6], [57.2, -3.2]]);

/** Rays around (x, 0), half lit and half dark, with a thin line between them and what lies below. The engine adds the outer contour. */
function weaponRays(g, x, r0, r1, half, angles) {
  const at = (a, r) => [x + cos(a * RAD) * r, sin(a * RAD) * r];
  for (const a of angles) {
    const r = poly([at(a - half, r0), at(a, r1), at(a + half, r0)]);
    contour(g, [r], 1.3); g.flat(r, tint(g.P.accent, 0.12)); g.flat(poly([at(a, r0 * 0.9), at(a, r1), at(a + half, r0)]), shade(g.P.accent, 0.44));
  }
}

/** "Oathkeeper", a broadsword. The edge broke off; splinters of light have taken its place. The guard is half a sun. */
function drawBlade(g) {
  const light = poly([[9, 4], [20, 12], [42, 12.6], [60, 9], [75, 0.8], [62, -7], [40, -4], [12, -2]]);
  g.flat(light, tint(g.P.glow, 0.66));
  // splinters: dark gold gaps, and an inner edge that glows
  g.flat(poly([[20, 12], [42, 12.6], [60, 9], [75, 0.8], [59, 6], [41, 9.4], [21, 9]]), 'glow');
  for (const q of [[[59, 10], [62.4, 8.4], [57.4, -1], [55, 1]], [[39, 13], [42.6, 12.6], [40.4, 3], [38, 4]], [[21.4, 12.6], [24.6, 12.4], [27.4, 5], [25, 5]]]) g.flat(poly(q), shade(g.P.accent, 0.12));
  const steel = poly([[7, -8.4], [30, -9.2], [54, -8.8], [67.4, -5.4], [58, -1.8], [60.4, 0.8], [49, 1], [51, 4.2], [38.6, 3], [40, 6.6], [28, 5], [28.6, 8.6], [17, 7], [7, 8]]);
  g.form(steel, 'metal', { cel: 0, rim: 0, volume: 0.4, line: 1.4, inside: () => {
    g.flat(poly([[4, 0.6], [34, -0.6], [56, -2.4], [70, -6], [70, 12], [4, 12]]), shade(g.P.metal, 0.3));
    g.flat(poly([[40, -12], [46, -12], [36, 12], [30, 12]]), '#FFFDF4', 0.55); g.flat(poly([[49, -12], [51, -12], [41, 12], [39, 12]]), '#FFFDF4', 0.55);
  } });
  g.line([[9, -6.2], [30, -7.1], [52, -6.9], [62, -4.9]], 1.4, { color: '#FFFDF4', a: 0.9 });
  crack(g, BLADE_CRACK);
  g.form(smooth([[-14, -3.4, 1], [4, -3.8, 1], [4, 3.8, 1], [-14, 3.4, 1]]), 'dark', { cel: 1.8, rim: 0 }); for (const x of [-11, -7, -3]) g.line([[x - 1.6, 3.4], [x + 1.6, -3.4]], 1.4, { color: g.P.accent, a: 1 });
  weaponRays(g, 5, 7.4, 18.4, 24, [-96, -44, 44, 96]);
  g.form(ellipse(5, 0, 8.6, 9), 'accent', { cel: 2, line: 1.3, rim: 0 }); g.form(ellipse(5, 0, 5.4, 5.8), 'plate', { cel: 1.4, line: 1.2, rim: 0 }); g.flat(poly([[2.4, -5.6], [4.8, -5.4], [5.6, -1.6], [8, 0.6], [6.8, 5.2], [5.4, 1.6], [3, -0.4]]), g.ink);
  g.form(ellipse(-17, 0, 5, 5), 'accent', { cel: 1.3, line: 1.2, rim: 0 }); g.flat(ellipse(-17.2, -0.2, 2, 2), 'gem');
}

/** "Verdict", a gavel for giants. The sun sits in the middle of the head; one corner has been knocked off, and light fills the gap. */
function drawHammer(g) {
  g.form(poly([[-31, -3.4], [48, -4], [48, 4], [-31, 3.4]]), 'dark', { cel: 1.8, rim: 0 }); for (const x of [-24, -19, -14, -4, 1, 6]) g.line([[x - 1.8, 3.6], [x + 1.8, -3.6]], 1.5, { color: g.P.accent, a: 1 });
  g.form(poly([[-28, -5.4], [-35, -4.6], [-38.6, 0], [-35, 4.6], [-28, 5.4]]), 'accent', { cel: 1.8, line: 1.2, rim: 0 }); g.flat(ellipse(-32.6, 0, 2, 2), 'gem');
  g.form(poly([[35, -6], [47, -9], [47, 9], [35, 6]]), 'accent', { cel: 2.2, line: 1.4, rim: 0 });
  g.form(poly([[49, -20], [75, -20], [78, 0], [75, 20], [49, 20], [46, 0]]), 'metal', { cel: 5, line: 1.4, rim: 0 });
  // the two faces, banded in gold. The upper one has lost a corner
  g.form(poly([[46, 14.6], [78, 14.6], [81.4, 20], [79.4, 26], [44.6, 26], [42.6, 20]]), 'plate', { cel: 3, line: 1.4, rim: 0, inside: () => g.flat(poly([[40, 14], [84, 14], [84, 18], [40, 18]]), 'accent') }); g.line([[43.6, 18.2], [80.4, 18.2]], 1.2, { ends: [1, 1] });
  g.form(poly([[76, -14.6], [78, -14.6], [81.4, -20], [79.4, -26], [66, -26], [70, -20]]), 'glow', { cel: 0, volume: 0, rim: 0, line: 1.4 }); g.flat(poly([[79.4, -19], [78.4, -24.6], [70, -25], [74, -20]]), tint(g.P.glow, 0.7));
  g.form(poly([[46, -14.6], [75, -14.6], [71.6, -18], [73.4, -21], [67, -22.4], [66.4, -26], [44.6, -26], [42.6, -20]]), 'plate', { cel: 2.4, line: 1.4, rim: 0, inside: () => g.flat(poly([[40, -14], [84, -14], [84, -18], [40, -18]]), 'accent') }); g.line([[43.6, -18.2], [71.6, -18.2]], 1.2, { ends: [1, 1] });
  g.shine([[48, -22.6], [54, -23], [61, -22.8]], 1.8);
  weaponRays(g, 62, 11.6, 22.6, 17, [-64, -22, 22, 64, 180]);
  g.form(ellipse(62, 0, 13.6, 13.6), 'accent', { cel: 2.6, line: 1.4, rim: 0 });
  g.form(ellipse(62, 0, 10.8, 10.8), 'plate', { cel: 2, line: 1.2, rim: 0, inside: () => { const ring = new Path2D(); ring.arc(62, 0, 8.4, 0, 7); ring.arc(62, 0, 5.8, 0, 7, true); g.flat({ path: ring }, 'cape'); } });
  crack(g, HAMMER_CRACK);
}

// ── Acting ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const mixed = (a, b, k) => a + (b - a) * k;
const wrap = a => { a %= 360; return a > 180 ? a - 360 : a < -180 ? a + 360 : a; };

/**
 * The armour has mass, the cloth answers every turn. This item has no picture of its own: it steps in front of the physics of the chains once per
 * tick. The pauldron hangs from its upper edge, follows the chest late and goes up with the arm. Cape and braid stream with her speed, hang heavy
 * when she stands, stay behind her back and above the floor, and never fold into a knot.
 */
class Acting {
  constructor() {
    this.wired = false; this.lean = 0; this.arm = 90;
    this.speed = 0; this.peak = 0; this.flow = 0;                                   // how fast she is, was, and how much of that shows
    this.sole = NaN; this.low = NaN; this.level = 0; this.floor = NaN;              // see stand()
    this.glory = 0; this.proud = false;                                             // the wind that comes from nowhere when she has won
  }

  build(f) { this.proud = inGlory(f); if (!this.wired) this.wire(f); }

  /** Where is the floor? Where the lower sole has kept its height for a moment. It stays there through hops and dodges, until she falls below it. */
  stand(near, far) {
    const low = Math.max(near, far);
    this.level = Math.abs(low - this.low) >= 1.9 ? 0 : this.level + (Number.isNaN(this.low) ? 6 : 1);
    this.low = low;
    if (this.level >= 6) this.floor = low; else if (low > this.floor + 4) this.floor = NaN;
  }

  wire(f) {
    this.wired = true;
    const hook = (name, before, after) => {
      const c = f.chain(name).chain, step = c.update;
      c.update = (rx, ry, angle, face, scale, wind, tick) => { before(c.spec, tick, rx - c.x[0], ry - c.y[0], ry, angle); step.call(c, rx, ry, angle, face, scale, wind, tick); after?.(c, face, scale); };
    };
    hook('soleN', (s, t, vx, vy, y) => { this.sole = y; });
    hook('soleF', (s, t, vx, vy, y) => this.stand(this.sole, y));
    hook('reach', (s, t, vx, vy, y, angle) => { this.arm = angle; });

    hook('braid', (s, t, vx, vy) => {
      const speed = this.speed = Math.sqrt(vx * vx + vy * vy), want = Math.min(1, Math.max(0, speed - 1.2) / 6);
      this.peak = Math.max(speed, this.peak * 0.95);
      // Wind takes hold at once and lets go slowly.
      this.flow += (want - this.flow) * (want > this.flow ? 0.3 : 0.1);
      this.glory += ((this.proud ? 1 : 0) - this.glory) * 0.06;
      s.gravity = mixed(0.8, 0.42, this.flow) - 0.1 * this.glory; s.drag = mixed(0.2, 0.12, this.flow); s.angle = mixed(128, 168, this.flow) + 5 * Math.sin(t * 0.035) + 14 * this.glory; s.curl = mixed(-5, -1, this.flow);
    }, (c, face, scale) => this.behave(c, face, scale, 0.72, 5, 0.5));

    const plate = f.chain('plate').chain.spec.y;
    hook('plate', (s, t, vx, vy, y, angle) => {
      this.lean = angle;
      const arm = wrap(this.arm - 90 - angle), up = Math.max(0, -Math.sin(this.arm * RAD));
      s.angle = 90 + Math.max(-70, Math.min(70, arm)) * 0.2; s.y = plate - 4.6 * up;
    });

    const stream = (name, hang, fly, curl, late) => hook(name, (s, t) => {
      const k = this.flow, brake = this.peak > 4 ? 1 - this.speed / this.peak : 0, g = this.glory;
      s.angle = mixed(hang, fly, k) + g * 34 + Math.sin(t * 0.031 + late) * (3 + 5 * g); s.curl = mixed(curl, -2, k) + g * (2 + 5 * Math.sin(t * 0.07 + late));
      s.stiff = mixed(0.1, 0.05, k) + 0.04 * g; s.stiffTip = mixed(0.03, 0.02, k) + 0.02 * g; s.wind = mixed(0.4, 1.8, k) + 1.4 * g;
      s.gravity = mixed(0.62, 0.16, k) + 0.6 * brake - 0.5 * g; s.drag = mixed(0.2, 0.11, Math.min(1, this.speed / 7)) + 0.1 * brake;
    }, (c, face, scale) => this.behave(c, face, scale, 0.4, 3, 0.8));
    stream('capeA', 150, 188, -9, 0); stream('capeB', 136, 180, -5, 0.5); stream('capeC', 120, 170, -2, 1); stream('capeD', 104, 158, 0, 1.5);
  }

  /**
   * Manners, after the physics of this tick. `bend`: cosine of the sharpest bend between two segments. `above`: how far from the floor.
   * `rise`: sine of the steepest way up, less and less toward the tip: hair this heavy and cloth this thick fly in an arc, however fast she falls.
   */
  behave(c, face, scale, bend, above, rise) {
    const { x, y, px, py, n } = c, len = c.spec.len * scale, floor = this.floor - above;
    for (let i = 1; i <= n; i++) {
      // Behind her back, the further down the more. Right after a turn it swings around.
      const front = (x[i] - x[0]) * face - 2 + i * 1.2;
      let bx = (x[i] - x[i - 1] - (front > 0 ? face * Math.min(front * 0.16, 5) : 0)) / len, by = (y[i] - y[i - 1]) / len;
      const most = rise * (1.2 - 1.5 * i / n);
      if (by < -most) { by = -most; bx = -face * Math.sqrt(1 - most * most); }
      if (i > 1) {
        const ax = (x[i - 1] - x[i - 2]) / len, ay = (y[i - 1] - y[i - 2]) / len, lack = bend - (ax * bx + ay * by);
        if (lack > 0) { bx += ax * lack; by += ay * lack; }
      }
      const d = Math.sqrt(bx * bx + by * by) || 1, mx = x[i - 1] + bx / d * len - x[i], my = y[i - 1] + by / d * len - y[i];
      x[i] += mx; y[i] += my; px[i] += mx * 0.8; py[i] += my * 0.8;
      if (y[i] > floor) { y[i] = py[i] = floor; px[i] += (x[i] - px[i]) * 0.5; }
    }
  }

  ink() {}
  fill() {}
}
const acting = { make: () => new Acting() };

/**
 * Her clips switch these on. A pose has no channel for props, so the stretch of the weapon lends a hand: a fifth of a percent cannot be seen on
 * a weapon, and no strike ever rests there. The values are PROPS in src/anim/clips/veyra.js.
 */
const prop = value => f => Math.abs(f.stretch - value) < 1e-4;
const inGlory = prop(PROPS.crest);

// ── Assembly ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The sun faces away from the shoulder: it narrows when she turns the chest toward us or away from us. */
const pauldron = name => ({ make: s => {
  const it = part(name).make(s), build = it.build;
  it.build = f => {
    build.call(it, f);
    const yaw = f.rig.yaw * RAD, k = 0.6 + 0.4 * cos(yaw);
    // Coming forward it lies closer to the body than it stands off behind her.
    it.m[0] *= k; it.m[1] *= k; it.m[4] -= Math.max(0, sin(yaw)) * 12 * f.scale;
  };
  return it;
} });

/**
 * The cape hangs on her back: behind her while we look at her chest, in front once she has turned her back on us. Two sheets over the same
 * chains, and only one of them is there. Between the two turns it keeps its place, so that a run does not make it flicker.
 */
const CAPES = new WeakMap();
const cape = front => ({ make: s => {
  if (!CAPES.has(s)) CAPES.set(s, { front: false });
  const state = CAPES.get(s), sheet = cloth(['capeA', 'capeB', 'capeC', 'capeD'], { color: 'cape', lining: front ? 'cape' : 'lining', inside: front }).make(s);
  return {
    build(f) { if (!front) state.front = f.rig.yaw > (state.front ? 22 : 46); if (state.front === front) sheet.build(f); },
    ink(p, width, paint) { if (state.front === front) sheet.ink(p, width, paint); },
    fill(p, f) { if (state.front === front) sheet.fill(p, f); },
  };
} });

const upper = side => limb('arm', side, [{ color: 'sleeve', u: [0, 0.56], w: [[0, 6], [0.25, 6.2], [0.56, 4.9]] }]);
const fore = side => limb('arm', side, [
  { color: 'sleeve', u: [0.46, 1.02], w: [[0.46, 4.9], [0.7, 4.6], [1, 3.7]] },
  { color: 'plate', u: [0.55, 0.95], w: [[0.55, 6.6, 6.8], [0.72, 6.3], [0.95, 4.8]], cap: ['flat', 'flat'], line: 1.5, shine: [0.6, 0.88, 1.8] },
  { color: 'gold', u: [0.88, 0.98], w: [[0.88, 5.8], [0.98, 6.2]], cap: ['flat', 'flat'], line: 1.3, rim: 0 },
]);
const leg = side => limb('leg', side, [
  { color: 'hose', u: [0, 0.8], w: [[0, 8, 8.8], [0.2, 7.4, 7.8], [0.42, 5.2, 5], [0.5, 4.8, 4.5], [0.62, 4.4, 5.4], [0.8, 3.8, 4.4]] },
  { color: 'plate', u: [0.12, 0.4], w: [[0.12, 8.8, 5], [0.26, 8.2, 4.4], [0.4, 6, 3]], cap: ['flat', 'flat'], line: 1.5, shine: [0.16, 0.34, 2] },
]);
/** High boot with a heel, in one piece from the calf to the ball of the foot. */
const foot = side => {
  const f = `foot${side}`, t = `toe${side}`, shin = `shin${side}`, far = side === 'F';
  return blob({ color: 'boot', far, depth: 9, points: [
    { at: shin, x: 6, y: 5.8, sharp: 1 }, { at: shin, x: 5, y: -5.4, sharp: 1 }, { at: shin, x: 16, y: -4.2 }, { at: f, x: 4, y: -5.4 }, { at: t, x: -1, y: -5 }, { at: t, x: 5, y: -2.4 }, { at: t, x: 9, y: 2.4, sharp: 1 },
    { at: t, x: 0, y: 2.7 }, { at: f, x: 1, y: 4.4 }, { at: f, x: -2.4, y: 6, sharp: 1 }, { at: f, x: -7.6, y: 6, sharp: 1 }, { at: f, x: -7.2, y: -1 }, { at: shin, x: 18, y: 4 }, { at: shin, x: 11, y: 6.4 },
  ] });
};

/** Two links on every segment of the chain, smaller toward the tip. The upper ones lie on the lower ones. */
const LINKS = Array.from({ length: 14 }, (_, k) => 13 - k).map(k => part(k % 2 ? 'linkA' : 'linkB', { bone: `~braid:${k >> 1}`, x: k % 2 ? 8 : 2.7, scale: 0.86 - k * 0.018 }));

/** Her head is drawn a little larger than it is worn. */
const HEAD = 0.9;
const onHead = list => list.map(e => ({ ...e, x: e.x * HEAD, y: e.y * HEAD, r: e.r * HEAD }));

export default {
  palettes: [
    { // Oathgold: high noon, and everybody may look
      skin: '#E2A478', scar: '#F9D2B4', blush: '#D9694E', lips: '#B23A4A', hair: '#F6E9CB', brow: '#7C4A34', iris: '#B5651A', iris2: '#FFC93F', plate: '#FBEFD6', gold: '#F2B233', gem: '#E23B4E', cape: '#C42B45', lining: '#7A1E42',
      sleeve: '#8E2440', hose: '#46304F', boot: '#7A3240', glove: '#8A3F3E', light: '#FFD257',
      weapon: { metal: '#E3EAF6', dark: '#6A2A3E', accent: '#F2B233', glow: '#FFE27A' },
    },
    { // Eclipse: the eight minutes nobody talks about
      skin: '#C98F8A', scar: '#EBC2BE', blush: '#B8467C', lips: '#A81F6C', hair: '#DDD6F4', brow: '#3F2C58', iris: '#7E1B74', iris2: '#FF74D4', plate: '#4A4470', gold: '#C6CEE6', gem: '#FF4FC2', cape: '#D42A92', lining: '#611868',
      sleeve: '#6A1F6C', hose: '#2A2244', boot: '#322A50', glove: '#6B6292', light: '#FF6FD2',
      weapon: { metal: '#9BA1C8', dark: '#2E264A', accent: '#C6CEE6', glow: '#FF9AE4' },
    },
    { // Seaguard: ten years on the cliffs, and salt in every hinge
      skin: '#F1C4A4', scar: '#FFE6D2', blush: '#E8826A', lips: '#C4524E', hair: '#E9804C', brow: '#8E3A20', iris: '#14807C', iris2: '#63E6D6', plate: '#5A9DAE', gold: '#EEF4EC', gem: '#2FC6C0', cape: '#F4F4EA', lining: '#3C8F9A',
      sleeve: '#235F70', hose: '#214257', boot: '#2B5A6C', glove: '#A0694C', light: '#6FF0E2',
      weapon: { metal: '#DCEBF0', dark: '#2A5B70', accent: '#EEF4EC', glow: '#8CF5EA' },
    },
    { // Rosethorn: the garden behind the chapel, after dark
      skin: '#96593F', scar: '#CF8F70', blush: '#B5405A', lips: '#D6506E', hair: '#4C2A40', brow: '#2E1826', iris: '#3C7A3E', iris2: '#A6E667', plate: '#93294A', gold: '#EDB593', gem: '#58B86C', cape: '#F6C1CD', lining: '#C25A7C',
      sleeve: '#5C1A38', hose: '#3A1C36', boot: '#56203A', glove: '#C98A76', light: '#FF9FBC',
      weapon: { metal: '#F1DCD8', dark: '#56203A', accent: '#EDB593', glow: '#FFB9CC' },
    },
  ].map(p => ({ ...p, gloveF: shade(p.glove, 0.3) })),
  chains: {
    braid: { bone: 'head', x: -14.6, y: -3, n: 8, len: 10.6, angle: 134, curl: -5, stiff: 0.07, gravity: 0.6, drag: 0.14 },
    // The pauldron hangs from its upper edge; `yaw` is further out than the shoulder joint.
    plate: { bone: 'chest', x: -1, y: -26, yaw: 28, n: 1, len: 8, angle: 90, stiff: 0.42, gravity: 0.1, drag: 0.2, wind: 0 },
    // Threads that hold nothing: they tell the cloth where her soles are and the pauldron where the arm points, in every tick.
    soleN: { bone: 'toeN', y: 2.7, n: 1, len: 1, gravity: 0, wind: 0 }, soleF: { bone: 'toeF', y: 2.7, n: 1, len: 1, gravity: 0, wind: 0 }, reach: { bone: 'armN', n: 1, len: 1, gravity: 0, wind: 0 },
    capeA: { bone: 'chest', x: -6, y: -20, yaw: 14, n: 5, len: 9.6, angle: 150, curl: -9, stiff: 0.07, gravity: 0.42 },
    capeB: { bone: 'chest', x: -8, y: -18, yaw: 6, n: 5, len: 13.4, angle: 136, curl: -5, stiff: 0.07, gravity: 0.42 },
    capeC: { bone: 'chest', x: -7.4, y: -13, yaw: -2, n: 5, len: 11.6, angle: 120, curl: -2, stiff: 0.07, gravity: 0.42 },
    capeD: { bone: 'chest', x: -6, y: -7, yaw: -7, n: 5, len: 8.4, angle: 104, curl: 0, stiff: 0.07, gravity: 0.42 },
  },
  parts: {
    mane: { bone: 'head', scale: HEAD, draw: drawMane },
    head: { bone: 'head', scale: HEAD, draw: drawHead },
    hair: { bone: 'head', scale: HEAD, draw: drawHair },
    rays: { bone: 'head', scale: HEAD, inkless: true, draw: drawRays },
    circlet: { bone: 'head', scale: HEAD, draw: drawCirclet },
    face: { bone: 'head', scale: HEAD, variants: 'face', inkless: true, turn: 2.4, draw: drawFace },
    lids: { bone: 'head', scale: HEAD, variants: 'face', inkless: true, turn: 2.4, draw: drawLids },
    linkA: { draw: g => drawLink(g, 1) }, linkB: { draw: g => drawLink(g, -1) },
    tassel: { bone: '~braid:7', x: 2, draw: drawTassel },
    // The contour of the disc alone: it carries the team ring, which the rays with their own ink do not have.
    discBase: { bone: '~plate:0', x: 8, rot: -90, draw: g => g.flat(ellipse(0, 0, 20), 'gold') },
    disc: { bone: '~plate:0', x: 8, rot: -90, inkless: true, draw: g => drawSun(g, 20) },
    discLight: { bone: '~plate:0', x: 8, rot: -90, light: true, alpha: f => 0.07 + 0.05 * f.breath + 0.8 * f.charge, draw: drawDiscLight },
    crest: { bone: 'head', scale: HEAD, light: true, alpha: f => 0.62 + 0.16 * sin(f.tick * 0.13) * sin(f.tick * 0.31), draw: drawCrest },
    book: { inkless: true, draw: g => drawBook(g, false) }, novel: { inkless: true, draw: g => drawBook(g, true) },
    hand: { variants: 'hand', scale: 0.94, draw: drawHand },
    couter: { draw: drawCouter }, greave: { inkless: true, draw: drawGreave }, toecap: { inkless: true, draw: drawToe },
    spaulder: { bone: 'armF', swing: 0.45, y: 1, draw: drawSpaulder },
    tassetN: { bone: 'thighN', swing: 0.5, draw: tasset(7.4) }, tassetF: { bone: 'thighF', swing: 0.5, draw: tasset(6.4) },
    bib: { bone: 'chest', wrap: { r: 9, az: 24 }, draw: drawBib },
    gorget: { bone: 'neck', draw: drawGorget },
  },
  groups: [
    { id: 'cape', items: [acting, cape(false)] },
    { id: 'braid', items: [part('tassel'), ...LINKS] },
    { id: 'armF', items: [part('book', { bone: 'handF', when: prop(PROPS.book) }), part('novel', { bone: 'handF', when: prop(PROPS.novel) }), upper('F'), fore('F'), part('couter', { bone: 'foreF', side: 'F' }), part('hand', { bone: 'handF', side: 'F' }), part('spaulder', { side: 'F' })] },
    { id: 'legF', items: [leg('F'), foot('F'), part('toecap', { bone: 'toeF', side: 'F' }), part('greave', { bone: 'shinF', side: 'F' }), part('tassetF', { side: 'F' })] },
    { id: 'legN', items: [trunk([{ color: 'hose', rim: 0, cel: 0.2, w: [[-0.24, 6.6, 7.6, 8.4], [-0.06, 8.6, 9.4, 10.6], [0.2, 7.4, 7.2, 9.4]], cap: ['round', 'flat'] }]), leg('N'), foot('N'), part('toecap', { bone: 'toeN' }), part('greave', { bone: 'shinN' }), part('tassetN')] },
    { id: 'body', items: [
      blob({ color: 'skin', depth: 8, rim: 0, shadow: 'blush', points: [{ at: 'neck', x: -6, y: 3 }, { at: 'head', x: -7, y: 5 }, { at: 'head', x: 4.6, y: 9 }, { at: 'neck', x: 6, y: 3 }] }),
      trunk([
        { color: 'hose', u: [0.12, 0.5], w: [[0.12, 7.2, 6.8, 9], [0.28, 6, 5.8, 7.6], [0.5, 9, 8, 11]], cap: ['flat', 'flat'], rim: 0 },
        { color: 'plate', u: [0.42, 1], w: [[0.42, 8, 7.4, 10], [0.6, 11.6, 9, 14.6], [0.78, 13.2, 10, 18], [0.9, 10.8, 9, 17], [1, 6, 6.6, 9.4]], cap: ['flat', 'round'], line: 1.5 },
        { color: 'gold', u: [0.08, 0.18], w: [[0.08, 8.4, 8, 10.4], [0.18, 7.4, 7, 9.2]], cap: ['flat', 'flat'], line: 1.4, rim: 0, cel: 0.26 },
      ]),
      part('bib'), part('gorget'),
    ] },
    { id: 'capeFront', items: [cape(true)] },
    { id: 'upperN', items: [upper('N')] },
    { id: 'disc', items: [pauldron('discBase'), pauldron('disc'), pauldron('discLight')] },
    { id: 'head', items: [
      part('mane'), part('head'), part('hair'), part('rays'), part('circlet'), part('crest', { when: inGlory }), part('face'),
      eyes({ turn: 2.4, color: 'iris', shine: 0, list: onHead([{ x: 4.2, y: 0.6, r: 3.4, w: 0.92, reach: 0.9 }, { x: 12.5, y: 0.4, r: 3.1, w: 0.64, reach: 0.6 }]) }),
      eyes({ turn: 2.4, color: 'iris2', shine: 0, list: onHead([{ x: 4.2, y: 1.7, r: 2.1, w: 1.2, reach: 0.9 }, { x: 12.5, y: 1.5, r: 1.9, w: 0.8, reach: 0.6 }]) }),
      eyes({ turn: 2.4, shine: 0.5, list: onHead([{ x: 4.3, y: 0.4, r: 1.8, w: 0.92, reach: 1 }, { x: 12.6, y: 0.2, r: 1.7, w: 0.66, reach: 0.7 }]) }),
      part('lids'),
    ] },
    { id: 'armN', items: [fore('N'), part('couter', { bone: 'foreN' }), part('hand', { bone: 'handN', side: 'N' })] },
  ],
  order: ['cape', 'braid', 'weaponBack', 'belt', 'armF', 'legF', 'legN', 'body', 'capeFront', 'upperN', 'disc', 'armFront', 'head', 'weapon', 'armN'],
  weapons: { blade: drawBlade, hammer: drawHammer },
};
