// Maelis Hollowbell, the Last Bell-Ringer. Her shape is a bell: a steep hood for its shoulder, the great cloak for its flank, a band of brass for its lip,
// and two thin legs for a clapper. The small bells repeat it: cuffs, skirt, and the brass one at her throat, which is as big as her face. It is her emblem
// (src/ui/crests.js): slanted eyes and two ribbons. Its eyes are the eyes of her mask when she strikes.
import { blob, eyes, limb, part, strand, trunk } from '../fighter/skin.js';
import { INK, ellipse, mix, poly, shade, smooth, svg, tint } from '../fighter/shapes.js';
import { solid } from '../fighter/painter.js';
import { PROPS } from '../../anim/clips/maelis.js';
import { wrapDeg } from '../../anim/ease.js';

const { max, min, sqrt } = Math;
/** The values of `wS` that mean something, see PROPS. */
const NOTES = Object.values(PROPS);

// ── Head. Drawn around the centre of the skull, looking to the right at a three-quarter angle ──────────────────────────────────────────────
// There is nobody in the hood: a mask of porcelain floats in the dark.

/** The head is drawn large and worn small: she is tall. */
const HEAD = 0.86;

const MASK = smooth([[4.6, -17.6], [12.8, -14.6], [18.2, -7], [19.4, 0.6], [17.4, 8.4], [13, 14.8], [8.6, 18.4], [3.4, 16.4], [-3.8, 10.8], [-8.4, 3], [-9.2, -5], [-4.8, -13.6]]);
const HOLLOW = smooth([[4.4, -21.4], [13.8, -18.4], [20.6, -10.2], [22.4, 0], [20.4, 9.6], [15.6, 17.4], [9, 22.4], [1, 20.6], [-7.6, 14], [-12.6, 5], [-13.4, -6], [-8, -16.4]]);
/** Crown, steep sides, and a flare where it lies on the shoulders. */
const HOOD = smooth([[1, -28.6], [10.6, -26.6], [18.8, -20.2], [23.6, -10], [25.2, 2], [26.4, 12], [30, 21.6], [26, 27.6], [12, 30.6], [-1, 31], [-15, 30], [-27.6, 26.2], [-31, 20.4], [-27, 9.6], [-25.2, -2], [-23.6, -12], [-17.8, -22], [-8.6, -27.4]]);

function drawHood(g) {
  g.form(HOOD, 'cloak', { cel: 4.6, rim: 1.1, line: 1.5 });
  // Cloth, not hair: a seam over the crown, one fold, and a hem of brass where it lies on the shoulders.
  g.line([[-7, -27], [-16.4, -17], [-20, -2], [-21.4, 12]], 1.5);
  g.within(HOOD, () => {
    g.form(smooth([[-36, 16, 1], [-26, 20.4], [-14, 23.6], [0, 25.4], [13, 27], [25, 29.6], [36, 33, 1], [36, 36, 1], [-36, 36, 1]]), 'trim', { cel: 0, rim: 0, volume: 0, line: 1.3 });
    g.flat(smooth([[-36, 21, 1], [-26, 24.6], [-14, 27.4], [0, 28.8], [13, 30], [36, 34, 1], [36, 36, 1], [-36, 36, 1]]), shade(g.P.trim, 0.42));
  });
  g.shine([[-15, -19], [-8, -24.4], [1, -25.8]], 2.2, { a: 0.34 });
  g.form(smooth([[4.4, -24.2], [14.8, -20.8], [22.8, -11.2], [24.6, 0.2], [22.4, 11], [16.8, 19.6], [9.4, 25.2], [0, 23.4], [-9.6, 16], [-15, 5.8], [-15.8, -6.6], [-9.6, -18.4]]), 'trim', { cel: 2, rim: 0, line: 1.3 });
  g.flat(HOLLOW, 'hollow');
  g.line([[-9, -15], [-12.6, -5], [-11.6, 5]], 1, { color: g.P.lining, a: 0.4 });
}

function drawMask(g) {
  g.form(MASK, 'mask', { cel: 3.4, volume: 0.4, rim: 0.9, shadow: g.P.glaze });
  // Porcelain: one hard light on the brow.
  g.shine([[-4.6, -9.6], [-1.4, -13.2], [3.4, -15]], 1.9, { a: 0.95, color: '#FFFFFF' });
}

/** Holes in the mask. Near eye, far eye. */
const HOLES = {
  neutral: [smooth([[-7.2, 1.6], [-5, -4.8], [0.2, -7], [5.2, -5], [7.2, 0.6], [4.8, 6], [0.2, 7.6], [-4.8, 6]]), smooth([[10.8, 1], [12.2, -5], [14.8, -6.8], [17.2, -4.2], [18, 0.8], [16.8, 5.6], [14.2, 7], [11.8, 5.4]])],
  effort: [smooth([[-8.8, -5.8, 1], [-1.2, -3.4], [7.8, 1.8, 1], [6.8, 5.6], [1.6, 7.8], [-4.6, 5.6], [-7.8, 0.6]]), smooth([[10.6, 2.2, 1], [14.4, -2.2], [19, -5.2, 1], [18.6, 1], [16.4, 5.8], [12.6, 6.6], [10.8, 5]])],
  hurt: [smooth([[-8.2, 5, 1], [-5.6, -1.4], [0.4, -4.8], [7.4, -5.2, 1], [7, 0.6], [2, 4.2], [-3.4, 4.2]]), smooth([[11, -5, 1], [15.4, -3.8], [18.2, 0.2], [18.8, 5, 1], [15.4, 4], [12, 1.4]])],
  ko: [smooth([[-7.2, 1], [-5, -5], [0.2, -7.2], [5.4, -5.2], [7.2, 0.8], [5, 6.4], [0, 8], [-5, 6.2]]), smooth([[10.8, 1], [12.2, -5], [14.8, -6.8], [17.2, -4.2], [18, 0.8], [16.8, 5.6], [14.2, 7], [11.8, 5.4]])],
  happy: [smooth([[-8.4, 4, 1], [-5.6, -3], [0, -6.2], [5.4, -3.6], [8, 3.6, 1], [4.4, 0.8], [0, -0.6], [-4.6, 1]]), smooth([[10.6, 3.6, 1], [12.4, -3], [15, -5.2], [17.6, -2.6], [18.8, 3.2, 1], [16.6, 0.8], [14.8, -0.2], [12.8, 1]])],
};
const FULL = { a: 1 };

/** Two painted thumbprints high on the forehead: all the brows she needs. [x, y, degrees] near and far. */
const BROWS = { neutral: [[0.4, -11.8, -4], [13.6, -12, 6]], effort: [[1.4, -8.8, 26], [13.4, -7.4, -34]], hurt: [[0.6, -10, -26], [13.6, -10.4, 26]], ko: [[-0.4, -11, -16], [13.4, -11.6, 12]], happy: [[0, -11.6, -14], [14, -11.2, 18]] };

const crackLine = (g, points) => g.line(points, 1.3, { a: 1, ends: [0.9, 0.2] });

/** Everything below the glow of the eyes: the holes, the painted brows, the mouth. */
function drawFace(g, mood, { blink }) {
  if (!blink) for (const hole of HOLES[mood]) {
    g.flat(hole, 'socket');
    g.within(hole, () => g.flat(ellipse(hole === HOLES[mood][0] ? 0 : 14.4, 9, 9, 6.4), 'iris', 0.4)); // light gathers at the lower edge
  }
  for (const [x, y, deg] of BROWS[mood]) g.flat(ellipse(x, y, x > 8 ? 2.5 : 3.4, 1.8, deg), 'brow');
  g.flat(poly([[-0.6, 9.6], [1.2, 12.4], [-0.6, 15.6], [-2.4, 12.4]]), 'mark');
  if (mood === 'neutral') {
    g.flat(smooth([[6.2, 11.8, 1], [8.6, 10.2], [10, 10.9], [11.4, 10.2], [13.6, 11.6, 1], [11.6, 13.8], [9.8, 14.2], [8, 13.8]]), 'lip');
    g.line([[5.8, 11.9], [9.8, 12.1], [14, 11.7]], 1.3, FULL);
  } else if (mood === 'effort') {
    g.flat(smooth([[5.8, 13.6, 1], [8.2, 10.6], [9.8, 11], [11.4, 10.4], [13.8, 13.2, 1], [9.8, 13.2]]), 'lip');
    g.line([[5.4, 14], [9.8, 11.9], [14.2, 13.5]], 1.6, FULL);
  } else if (mood === 'hurt') {
    const mouth = smooth([[4.6, 14.4, 1], [6.8, 9.8], [10.2, 8.4], [13.8, 9.6], [15.2, 13.6, 1], [12.4, 12.6], [9.8, 12.4], [7.2, 12.8]]);
    g.flat(mouth, 'socket'); g.line([[4.4, 14.6], [6.8, 9.7], [10.2, 8.2], [13.8, 9.5], [15.4, 13.8]], 1.5, { a: 1, ends: [0.4, 0.4], color: g.P.lip });
    crackLine(g, [[-2, -16], [0.6, -11.6], [-1.8, -8.8], [1.4, -4.4]]); crackLine(g, [[0.4, -11.4], [3.4, -9.6]]);
  } else if (mood === 'ko') {
    g.flat(ellipse(9.6, 12.6, 2.4, 2.9), 'socket'); g.flat(ellipse(9.6, 14.4, 2, 1.2), 'lip');
    crackLine(g, [[4.6, -17], [5.6, -10.6], [2.6, -8], [4.4, -3.6]]); crackLine(g, [[5.4, -10.6], [9.4, -8.6], [9, -4.4], [11.2, -1.4]]); crackLine(g, [[17.8, 7.4], [13.4, 8.8], [12.6, 11.4]]);
  } else {
    const mouth = smooth([[2.8, 8.4, 1], [6, 11], [10, 11.8], [14.4, 10.6], [17, 7.6, 1], [15, 12.6], [10.4, 15.8], [5.8, 13.4]]);
    g.flat(mouth, 'socket'); g.within(mouth, () => g.flat(ellipse(10.4, 16.2, 4.6, 2.6), 'lip')); g.line([[2.4, 7.8], [6, 11], [10, 11.8], [14.4, 10.6], [17.2, 7.2]], 1.3, FULL);
  }
}

/** Everything above the glow: lids of porcelain, lashes. */
function drawLids(g, mood, { blink }) {
  if (blink) {
    g.flat(smooth([[-9.2, 0, 1], [-4.6, 3.2], [0.2, 4], [4.8, 3], [8, 0.4, 1], [5, 5], [0, 6.4], [-5.2, 5.2]]), g.ink); g.flat(smooth([[10.6, 0.2, 1], [14.4, 3.2], [18.8, 0, 1], [17.4, 4.2], [14.4, 5.4], [11.8, 4]]), g.ink);
  } else if (mood === 'neutral') {
    // Half closed, and level: she has seen this before.
    g.flat(smooth([[-9, -1.2, 1], [8, -2.6, 1], [7, -8.6], [0, -9.4], [-7.6, -7]]), 'mask'); g.flat(smooth([[10.2, -2.6, 1], [18.8, -2, 1], [18.4, -8, 1], [14.4, -9], [11, -7.4]]), 'mask');
    g.flat(smooth([[-11.6, -3, 1], [-8.6, -2.6], [0, -3.4], [8.2, -3.8, 1], [7.8, -1.2, 1], [0, -0.8], [-7.4, 0.6]]), g.ink); g.flat(smooth([[10, -3.4, 1], [14.6, -3.6], [20, -3.6, 1], [18.4, -0.4], [14.6, -1.2], [10.4, -1.2, 1]]), g.ink);
  } else if (mood === 'effort') {
    g.flat(smooth([[-12.6, -9.4, 1], [-7.6, -7.2], [0, -4.8], [8.8, 1.8, 1], [0, -1.6], [-8, -3.4]]), g.ink); g.flat(smooth([[9.8, 2, 1], [14, -3.6], [21, -8, 1], [18.8, -3.8], [14.6, -0.6]]), g.ink);
  } else if (mood === 'ko') {
    for (const [x, r] of [[0, 3.9], [14.5, 3]]) for (const s of [-1, 1]) g.line([[x - r, 0.4 - 4.4 * s], [x + r, 0.4 + 4.4 * s]], 2.3, { a: 1, ends: [0.8, 0.8], color: g.P.iris });
  }
}

/** The fire that leaves the corners of her eyes when she means it. */
function drawFlare(g) {
  g.flat(smooth([[-5.6, -3.4, 1], [-11.6, -7], [-15.6, -14.4], [-14.4, -22.4, 1], [-11.4, -15.6], [-6.4, -11], [-3, -6.4, 1]]), 'iris');
  g.flat(smooth([[-6, -4.4, 1], [-10.6, -7.6], [-13.4, -13.2], [-13.6, -17.8, 1], [-10.4, -13], [-6.6, -9.6], [-4.4, -6.4, 1]]), 'iris2');
}

// ── Hands: porcelain, jointed, long fingers. +x runs along the fingers, for 'grip' along the handle ─────────────────────────────────────────

const finger = (g, pts, cel = 0.9) => g.form(smooth(pts), 'mask', { cel, line: 1.2, rim: 0, shadow: g.P.glaze });
const PALM = smooth([[-7, -3.6], [-2.4, -5.6], [3, -5.4], [4.8, -0.6], [3.8, 4.6], [-2, 5.8], [-7, 3.8]]);
const palm = g => g.form(PALM, 'mask', { cel: 2, line: 1.2, shadow: g.P.glaze });
function drawHand(g, shape, { far }) {
  if (shape === 'grip') {
    g.form(smooth([[-5.6, -6], [2, -6.6], [6, -4.6], [7, 0.8], [5.2, 4.4], [-4.8, 4.4], [-7, 0]]), 'mask', { cel: 1.8, shadow: g.P.glaze });
    for (const x of [-4.2, -0.4, 3.4]) finger(g, [[x - 2, 0.8], [x + 1.6, 0.6], [x + 2.2, 5], [x + 0.4, 8.2], [x - 1.8, 6.8]]);
    if (!far) finger(g, [[0.4, -6], [5.6, -6], [9, -3.4], [7.8, -1.2], [2.6, -2.2]]);
  } else if (shape === 'fist') {
    for (const y of [-3.4, 0, 3.4]) finger(g, [[2, y - 2.2], [6.6, y - 2.4], [8.6, y], [7, y + 2], [2, y + 2]]);
    palm(g); finger(g, [[-2, 1.2], [3, 0.4], [6, 2.2], [4.2, 4.6], [-1, 5.2]]);
  } else if (shape === 'open') {
    finger(g, [[2, -5.6], [9, -9.4], [14.4, -11, 1], [10.6, -5.8], [4, -2.6]]); finger(g, [[3, -3], [11, -3.6], [17, -2.4, 1], [10.6, 0.4], [3, 1.2]]); finger(g, [[2, 1], [9, 2.6], [14, 5.6, 1], [7.6, 6], [1, 4.8]]);
    finger(g, [[-3.6, -4], [-1.8, -10], [1.4, -13.4, 1], [2.6, -8], [1.8, -4.6]]); palm(g);
  } else if (shape === 'point') {
    finger(g, [[2, -5.4], [10, -5.4], [18, -3.8, 1], [10, -2], [2, -1.6]]); finger(g, [[1, -1.6], [6, -1.8], [8, 0.4], [6.2, 2.2], [1, 2.4]]); finger(g, [[0, 1.6], [5, 1.6], [6.8, 3.6], [5, 5.6], [0, 5.4]]);
    palm(g); finger(g, [[-2, 1], [3, 0.4], [5.4, 2], [3.6, 4.2], [-1, 4.8]]);
  } else {
    // Hanging from the wrist, as if the string were tied there.
    finger(g, [[1.6, -5], [8, -4.6], [14.4, -1.4, 1], [8, -1], [2, -1]]); finger(g, [[2, -2], [8.6, -0.6], [13.6, 3.8, 1], [7.4, 2.8], [1, 2]]); finger(g, [[1, 0.8], [6.6, 2.8], [10, 7.4, 1], [4.8, 6], [-1, 4.8]]);
    palm(g); finger(g, [[-3, -4.2], [1, -6.4], [7, -6, 1], [4, -3], [1, -2.4]]);
  }
  if (shape !== 'grip') g.line([[-5.4, -3.8], [-4.4, 0], [-5.4, 4]], 1.1);
}

// ── What hangs on her ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A bell with its crown at the origin, the mouth at y = h. */
const bellShape = (w, h) => smooth([[-w * 0.22, 0], [w * 0.22, 0], [w * 0.5, h * 0.2], [w * 0.6, h * 0.5], [w * 0.74, h * 0.76], [w, h * 0.92, 1], [w * 0.94, h, 1], [-w * 0.94, h, 1], [-w, h * 0.92, 1], [-w * 0.74, h * 0.76], [-w * 0.6, h * 0.5], [-w * 0.5, h * 0.2]]);

/** The one she never let go of: as big as her face. Upright, hanging from the origin. */
const SLITS = [-1, 1].map(s => poly([[s * 1.6, 12], [s * 7.4, 7.6], [s * 7, 13], [s * 2.2, 15.6]]));
const LIGHTS = [-1, 1].map(s => poly([[s * 2.8, 12.4], [s * 6.3, 9.8], [s * 6, 12.4], [s * 3.1, 14.1]]));
function drawBell(g) {
  g.form(ellipse(0, 28, 4.4, 4.2), 'trim', { cel: 1.4, rim: 0 });
  g.form(ellipse(0, -1.6, 3.6, 3.4), 'trim', { cel: 1, rim: 0 }); g.flat(ellipse(0, -1.8, 1.4, 1.2), g.ink);
  g.form(bellShape(14, 26), 'trim', { cel: 4.4, volume: 0.8, line: 1.3, inside: () => { g.flat(poly([[-16, 21], [16, 21], [16, 23.6], [-16, 23.6]]), tint(g.P.trim, 0.55)); g.flat(poly([[-16, 25.2], [16, 25.2], [16, 27], [-16, 27]]), shade(g.P.trim, 0.4)); } });
  g.line([[-12.6, 20.6], [0, 21.6], [12.6, 20.6]], 1.3); g.line([[-7.6, 4.8], [0, 5.8], [7.6, 4.8]], 1.1);
  for (const slit of SLITS) g.flat(slit, g.ink);
  g.shine([[-5.8, 5], [-7, 10.4], [-9, 16.4]], 2.4, { a: 0.95 });
}
/** The eyes of the bell open when she does something she will apologise for. */
const drawBellEyes = g => { for (const light of LIGHTS) g.flat(light, 'iris2'); };
/** A star of light that shows while the bell swings through it. */
const drawGlint = g => g.flat(smooth([[-6, -1.6, 1], [-4.6, 5.4], [2.4, 6.6, 1], [-4.6, 7.8], [-6, 15, 1], [-7.4, 7.8], [-14.4, 6.6, 1], [-7.4, 5.4]]), '#FFFDF2');

/** The bow that ties it on. */
function drawBow(g) {
  for (const s of [1, -1]) g.form(smooth([[s * 1, -1.4], [s * 5, -4.6], [s * 10, -4], [s * 10.8, 0.4], [s * 8, 4], [s * 4, 2.8], [s * 1, 1.4]]), 'ribbon', { cel: 1.6, line: 1.3, rim: 0 });
  g.form(smooth([[-2.6, -2.6], [2.6, -2.6], [3, 2.4], [-3, 2.4]]), 'ribbon', { cel: 1, line: 1.2, rim: 0 });
}

/** The cape over one shoulder. Drawn as if the arm hung down; origin at the shoulder joint. */
function drawCape(g) {
  g.form(smooth([[-8, -8.6], [-1, -9.2], [4, -6], [6.2, 1], [7, 9.4, 1], [0, 13.6], [-7.6, 14], [-14.4, 11, 1], [-12.4, 1]]), 'cloak', { cel: 3.4, line: 1.5 });
  g.line([[-4.4, -4], [-5.6, 3], [-7.4, 10.6]], 1.3); g.line([[0.6, -2.6], [1.2, 3], [1.4, 9.4]], 1.2);
  g.shine([[-7.6, -5.4], [-9.8, 0], [-11, 5]], 1.9, { a: 0.35 });
}

// ── Her own weapons. Grip at the origin, +x along the weapon; sizes are fixed by WEAPON_GEO ──────────────────────────────────────────────────

/** The crack of light every Echo carries: an ink slot with a glow inside. The outlines are those of the default art, where the engine adds the glow. */
function crack(g, shape) { g.ctx.strokeStyle = g.ink; g.ctx.lineWidth = 2.8; g.ctx.lineJoin = 'round'; g.ctx.stroke(shape.path); g.flat(shape, 'glow'); }
const grip = (g, x0, x1, r) => { g.form(poly([[x0, -r], [x1, -r], [x1, r], [x0, r]]), 'dark', { cel: r * 0.8, rim: 0, line: 1.2 }); for (let x = x0 + 3; x < x1; x += 4.4) g.line([[x - 1.6, r], [x + 1.6, -r]], 1.3); };
/** A ring of brass around a shaft. */
const collar = (g, x, w, r) => g.form(smooth([[x, -r], [x + w, -r], [x + w + 1, 0], [x + w, r], [x, r], [x - 1, 0]]), 'accent', { cel: r * 0.5, line: 1.2, rim: 0 });

/** The counterweight of the scythe: everything she swings, she rings. A part of its own, because the weapon is drawn over the head and the bell must not cover her face. */
function drawCounterweight(g) {
  g.form(ellipse(-39, 0, 3, 3), 'trim', { cel: 1, rim: 0 });
  g.at(-20.4, 0, 90, () => {
    g.form(bellShape(10, 17.6), 'trim', { cel: 3.2, volume: 0.7, line: 1.3, inside: () => g.flat(poly([[-11, 14], [11, 14], [11, 16], [-11, 16]]), tint(g.P.trim, 0.55)) });
    g.line([[-8.8, 13.8], [0, 14.6], [8.8, 13.8]], 1.2);
  });
  g.shine([[-23, -4.4], [-28, -5.2], [-33, -7]], 1.8, { a: 0.9 });
}
function drawHandle(g) {
  g.form(ellipse(-23.4, 0, 3.6, 3.8), 'accent', { cel: 1.2, line: 1.2, rim: 0 });
  collar(g, -22, 3, 4.6); grip(g, -18.6, 7, 3.8); collar(g, 7, 4, 5.4);
  g.form(ellipse(15, 0, 4.4, 4.4), 'metal', { cel: 1.2, line: 1.2, rim: 0 }); g.flat(ellipse(15, 0, 1.8, 1.8), g.ink);
  crack(g, poly([[9.6, -1.3], [14, -1.3], [14, 1.3], [9.6, 1.3]]));
}

/** A thin moon on a chain. The edge is on the inside, like on every sickle. */
function drawSickle(g) {
  g.form(smooth([[-3, -5.6], [9, -8.6], [20, -12, 1], [20, 10, 1], [9, 7.4], [-3, 5.6]]), 'accent', { cel: 2.4, line: 1.3, rim: 0 });
  const moon = smooth([[-19, -20, 1], [-6, -29], [10, -30.4], [26, -22], [35.6, -6], [35, 10], [25, 24], [8, 32], [-12, 31, 1], [4, 24.6], [15.6, 14], [19.4, 0], [15, -13.6], [2, -21.6]]);
  g.form(moon, 'metal', { cel: 0, rim: 0, volume: 0.5, line: 1.3, inside: () => {
    g.flat(smooth([[-22, -24, 1], [12, -36], [42, -20], [42, 20], [14, 38], [-16, 36, 1], [12, 27.6], [26, 14], [29.6, 0], [25, -14], [8, -25]]), shade(g.P.metal, 0.34));
    g.flat(poly([[6, -34], [13, -34], [27, 12], [21, 14]]), '#FFFDF4', 0.6); g.flat(poly([[16, -34], [19, -34], [33, 10], [30, 11]]), '#FFFDF4', 0.6);
  } });
  g.line([[-16, -20.6], [2, -24.4], [16.4, -15.4], [21.4, -1], [17.4, 14.8], [5, 26], [-9, 30.4]], 1.3, { color: '#FFFDF4', a: 0.9 });
  crack(g, svg('M15.6 -21.4 Q29.8 -15 30.4 0 Q30 13 19.6 20.2 Q26 10.8 26 0 Q25.2 -13 15.6 -21.4 Z', [15, -22, 31, 21]));
  g.form(ellipse(0, 0, 6, 6), 'accent', { cel: 1.8, line: 1.3, rim: 0 }); g.flat(ellipse(0, 0, 2.4, 2.4), g.ink);
}

/** A steeple on a pole. There is a light on in the window, and the bell under the roof is in tune with hers. */
function drawSpire(g) {
  g.form(smooth([[36, 2, 1], [28, 9.6], [18, 9], [8.6, 13.4], [8.4, 15], [14, 16.8, 1], [11, 20.6], [12.4, 21.6], [21, 17.8], [31, 17], [42, 4, 1]]), 'ribbon', { cel: 2, rim: 0 });
  g.form(smooth([[-46, -3.6], [-52, -5, 1], [-58, 0, 1], [-52, 5, 1], [-46, 3.6]]), 'accent', { cel: 1.6, rim: 0, line: 1.2 });
  g.form(poly([[-48, -2.6], [38, -2.9], [38, 2.9], [-48, 2.6]]), 'dark', { cel: 2, rim: 0, line: 1.2 });
  grip(g, -36, -20, 3.1); grip(g, -8, 9, 3.2); for (const x of [-40, -18, 11, 33]) collar(g, x, 2.4, 4);
  // Two pinnacles, then the belfry and the long roof between them.
  for (const s of [-1, 1]) g.form(smooth([[50, 6 * s, 1], [60, 7 * s], [73, 12.6 * s, 1], [59, 12.4 * s], [49.6, 11.6 * s, 1]]), 'metal', { cel: 1.4, line: 1.2, rim: 0 });
  g.form(poly([[37, -6], [56, -7.6], [56, 7.6], [37, 6]]), 'metal', { cel: 2.6, line: 1.3, rim: 0 });
  g.flat(smooth([[39.6, -4, 1], [49, -4], [53.4, 0], [49, 4], [39.6, 4, 1]]), g.ink);
  g.at(50, 0, 90, () => g.form(bellShape(3.4, 7.6), 'accent', { cel: 1, rim: 0 }));
  g.form(smooth([[54, -11, 1], [60, -8.4], [74, -4.2], [96, 0, 1], [74, 4.2], [60, 8.4], [54, 11, 1], [57, 0]]), 'metal', { cel: 0, volume: 0.4, rim: 0, line: 1.3, inside: () => {
    g.flat(poly([[52, 0], [98, 0], [98, 14], [52, 14]]), shade(g.P.metal, 0.36)); g.flat(poly([[62, -12], [66, -12], [58, 12], [54, 12]]), '#FFFDF4', 0.5);
  } });
  g.line([[57, -8], [68, -4.8], [80, -2.6], [93, -0.4]], 1.3, { color: '#FFFDF4', a: 0.9 });
  crack(g, poly([[56.6, -2.4], [79, -1.1], [84.5, 0], [79, 1.1], [56.6, 2.4], [60, 0]]));
}

// ── The great cloak ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Points between two chain points, and between two columns of chains. */
const FINE = 2, TONES = 9;
/** Catmull-Rom through four values. */
const curve = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

/**
 * A sheet that hangs on several chains, cut into pleats that run from the neck to the hem. Every pleat has a lit and a dark side, the hem is a wave with a
 * band of brass. Edges that cross in a turn do no harm, because it is painted column by column.
 */
class Pleats {
  constructor(spec, skin) {
    const n = skin.chainSpec(spec.chains[0]).n, rows = this.rows = n * FINE + 1, cols = this.cols = (spec.chains.length - 1) * spec.fine + 1, line = m => new Float64Array(m);
    this.spec = spec; this.n = n;
    this.CX = spec.chains.map(() => line(rows)); this.CY = spec.chains.map(() => line(rows));
    this.X = Array.from({ length: cols }, () => line(rows)); this.Y = Array.from({ length: cols }, () => line(rows));
    this.hx = line(cols); this.hy = line(cols); this.tx = line(cols); this.ty = line(cols); this.mx = line(cols); this.my = line(cols);
    const c = skin.flat(spec.color), dark = shade(c, 0.72), lit = tint(c, 0.1);
    this.tones = Array.from({ length: TONES }, (_, i) => solid(mix(dark, lit, i / (TONES - 1))));
    this.fold = solid(shade(c, 0.86)); this.rim = solid(mix(skin.light.rim, c, 0.35));
    const brass = skin.flat('trim');
    this.brass = solid(brass); this.brassDark = solid(shade(brass, 0.5)); this.k = 1; this.sun = -1;
  }

  build(f) {
    const { spec, n, rows, cols, CX, CY, X, Y } = this, last = spec.chains.length - 1;
    this.k = f.scale; this.sun = f.sun.x;
    for (let j = 0; j <= last; j++) {
      const { x, y } = f.chain(spec.chains[j]);
      for (let r = 0; r < rows; r++) {
        const i = min(n - 1, r / FINE | 0), t = r / FINE - i, a = i ? i - 1 : 0, d = i + 2 > n ? n : i + 2;
        CX[j][r] = curve(x[a], x[i], x[i + 1], x[d], t); CY[j][r] = curve(y[a], y[i], y[i + 1], y[d], t);
      }
    }
    for (let c = 0; c < cols; c++) {
      const j = min(last - 1, c / spec.fine | 0), t = c / spec.fine - j, a = j ? j - 1 : 0, d = j + 2 > last ? last : j + 2;
      for (let r = 0; r < rows; r++) { X[c][r] = curve(CX[a][r], CX[j][r], CX[j + 1][r], CX[d][r], t); Y[c][r] = curve(CY[a][r], CY[j][r], CY[j + 1][r], CY[d][r], t); }
      // The hem: outer folds hang lower than inner ones. Then the upper edge of the brass band, and the light on it.
      const e = rows - 1, dx = X[c][e] - X[c][e - 1], dy = Y[c][e] - Y[c][e - 1], l = sqrt(dx * dx + dy * dy) || 1, ux = dx / l * f.scale, uy = dy / l * f.scale, wave = c & 1 ? spec.wave : -spec.wave;
      X[c][e] += ux * wave; Y[c][e] += uy * wave;
      this.hx[c] = X[c][e]; this.hy[c] = Y[c][e]; this.tx[c] = X[c][e] - ux * spec.band; this.ty[c] = Y[c][e] - uy * spec.band; this.mx[c] = X[c][e] - ux * spec.band * 0.42; this.my[c] = Y[c][e] - uy * spec.band * 0.42;
    }
  }

  ink(p, width, paint) {
    const { X, Y, rows, cols, hx, hy } = this, w = width * 2, e = cols - 1;
    p.band(X[0], Y[0], rows, w, w, paint); p.band(X[e], Y[e], rows, w, w, paint); p.band(hx, hy, cols, w, w, paint);
    p.dot(hx[0], hy[0], width, width, paint, true); p.dot(hx[e], hy[e], width, width, paint, true);
  }

  fill(p) {
    const { X, Y, rows, cols, tones, k, spec } = this, lit = this.sun < 0 ? 0 : 1;
    for (let c = 0; c + 1 < cols; c++) {
      const ax = X[c], ay = Y[c], bx = X[c + 1], by = Y[c + 1], side = (c & 1) === lit; let from = 0, now = -1;
      for (let r = 0; r < rows - 1; r++) {
        // Darker where the mantle throws its shadow, where a pleat is squeezed shut, and on the side that turns away from the light.
        const dx = bx[r] - ax[r], dy = by[r] - ay[r], open = min(1, sqrt(dx * dx + dy * dy) / ((2 + spec.open * r / rows) * k)), v = r / (rows - 1);
        const tone = max(0, min(TONES - 1, Math.round((side ? 0.86 : 0.42) * TONES - (v < 0.2 ? 2.4 : v < 0.36 ? 1 : 0) - (1 - open) * 3)));
        if (tone !== now) { if (now >= 0) p.sheet(ax, ay, bx, by, from, r, tones[now]); now = tone; from = r; }
      }
      p.sheet(ax, ay, bx, by, from, rows - 1, tones[now]);
    }
    for (let c = 1; c + 1 < cols; c++) p.band(X[c], Y[c], rows, 0.2 * k, (c & 1 ? 0.5 : 1.5) * k, this.fold);
    if (spec.band) {
      p.sheet(this.hx, this.hy, this.tx, this.ty, 0, cols - 1, this.brassDark); p.sheet(this.mx, this.my, this.tx, this.ty, 0, cols - 1, this.brass);
      p.band(this.tx, this.ty, cols, 1.4 * k, 1.4 * k, this.fold);
    }
  }
}
const pleats = spec => ({ make: s => new Pleats(spec, s) });

/** Pieces of the rope, and the length of one, wu. */
const ROPE = 11, ROPE_LEN = 21;
/** The rope of the last bell. It hangs straight down into her far hand, from somewhere above that nobody has seen: upwards it fades into the sky. */
class Rope {
  constructor(skin) {
    const brass = skin.flat('trim'), fade = i => min(1, (ROPE - i) / 6);
    this.on = false; this.X = new Float64Array(2); this.Y = new Float64Array(2); this.x = 0; this.y = 0; this.k = 1;
    this.ink0 = Array.from({ length: ROPE }, (_, i) => solid(INK, fade(i))); this.brass = Array.from({ length: ROPE }, (_, i) => solid(brass, fade(i))); this.dark = Array.from({ length: ROPE }, (_, i) => solid(shade(brass, 0.55), fade(i)));
    this.tassel = solid(skin.flat('ribbon'));
  }
  build(f) { this.on = Math.abs(f.stretch - PROPS.rope) < 1e-4; const h = f.rig.b.handF; this.x = h.x; this.y = h.y; this.k = f.scale; }
  piece(p, i, w, paint) { const { X, Y, k } = this; X[0] = X[1] = this.x; Y[0] = this.y + (12 - i * ROPE_LEN) * k; Y[1] = Y[0] - ROPE_LEN * k; p.band(X, Y, 2, w, w, paint); }
  ink(p, width) { if (this.on) { for (let i = 0; i < ROPE; i++) this.piece(p, i, (4.6 + width * 2) * this.k, this.ink0[i]); p.dot(this.x, this.y + 18 * this.k, 4.6 * this.k + width, 8 * this.k + width, this.ink0[0], true); } }
  fill(p) {
    if (!this.on) return;
    const { x, y, k } = this;
    p.dot(x, y + 18 * k, 4.6 * k, 8 * k, this.tassel);
    for (let i = 0; i < ROPE; i++) {
      this.piece(p, i, 4.6 * k, this.brass[i]);
      for (let j = 0; j < 3; j++) { const at = y + (12 - (i + j / 3) * ROPE_LEN) * k; p.curve(x - 2.3 * k, at, x, at - 2.4 * k, x + 2.3 * k, at - 4.6 * k, 2 * k, this.dark[i]); }
    }
  }
}
const rope = { make: s => new Rope(s) };

// ── Acting ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const mixed = (a, b, k) => a + (b - a) * k;
/** How she carries the two tips of her hood. near, far: rest angles, curl, stiff and weight as in a ChainSpec. They hang, rise when she strikes, and perk up when nobody is meant to notice. */
const MOODS = {
  neutral: { near: 122, far: 106, curl: -5, stiff: 0.3, weight: 0.2 },
  effort: { near: 176, far: 158, curl: -9, stiff: 0.4, weight: 0.1 },
  hurt: { near: 150, far: 132, curl: -6, stiff: 0.06, weight: 0.5 },
  ko: { near: 110, far: 96, curl: 0, stiff: 0.03, weight: 0.5 },
  happy: { near: 208, far: 178, curl: 13, stiff: 0.4, weight: 0.06 },
};
/** The cloak, chain by chain: [angle, curl] of its rest shape when she stands, when it streams behind her, and when it opens in a fall. */
const DRAPE = {
  cloakA: [[106, 6], [175, 0], [152, -4]], cloakB: [[100, 4.4], [160, 1], [134, -3]], cloakC: [[94, 2.4], [138, 4], [114, -2]],
  cloakD: [[88, 0], [154, 2], [92, 0]], cloakE: [[74, -7], [128, 5], [34, 5]],
};
/** Neighbours in the cloth: how far apart two chains may be at their root, and how much further per segment, wu. */
const SEAMS = [['cloakA', 'cloakB', 9, 4.4], ['cloakB', 'cloakC', 9, 4.4], ['cloakA', 'cloakD', 16, 6], ['cloakD', 'cloakE', 14, 6]];
/** Cloth hangs in the world and not in her spine: this much of her lean gets through to its rest shape. */
const LEAN = 0.3;
/** Sharpest bend between two segments of cloth (cosine). It curls, it does not crumple. */
const BEND = 0.6;
/** How far the bell at her throat may swing out: cosine of the angle from straight down. */
const SWING = 0.5;

/**
 * What hangs on her, hangs by itself. This item has no picture. It steps in front of the physics of the chains and changes their rest shapes once per tick:
 * the cloak is a bell while she stands, streams with her speed, opens in a fall and lies down on the floor when she kneels; the tips of the hood say what
 * her face does not; the bell at her throat is struck, or held still, when a clip asks for it (PROPS in src/anim/clips/maelis.js).
 */
class Acting {
  constructor() {
    this.mood = MOODS.neutral; this.wired = false; this.near = 122; this.far = 106; this.curl = -5;
    this.flow = 0; this.fall = 0;                                                       // how much of her speed and of her fall shows in the cloth
    this.sole = NaN; this.low = NaN; this.level = 0; this.floor = NaN;                  // see stand()
    this.note = 0; this.strike = 0; this.aloft = false;
  }

  build(f) {
    this.mood = MOODS[f.face] ?? MOODS.neutral;
    const note = f.stretch === 1 ? 0 : NOTES.find(n => Math.abs(f.stretch - n) < 1e-4) ?? 0;
    if (note !== this.note) { this.note = note; if (note === PROPS.ring) this.strike = 6; else this.aloft = note === PROPS.aloft; }
    if (!this.wired) this.wire(f);
  }

  /** The floor is where the lowest point of her soles has kept its height for a moment. It stays there through hops, until she falls below it. */
  stand(low) {
    this.level = Math.abs(low - this.low) >= 1.9 ? 0 : this.level + (Number.isNaN(this.low) ? 6 : 1);
    this.low = low;
    if (this.aloft) this.floor = NaN; else if (this.level >= 6) this.floor = low; else if (low > this.floor + 14) this.floor = NaN;
  }

  wire(f) {
    this.wired = true;
    const hook = (name, before, after, lean = 1) => {
      const c = f.chain(name).chain, step = c.update;
      c.update = (rx, ry, angle, face, scale, wind, tick) => { before(c, rx - c.x[0], ry - c.y[0], ry, face); step.call(c, rx, ry, wrapDeg(angle) * lean, face, scale, wind, tick); after?.(c, scale); };
    };
    hook('toeN', (c, vx, vy, y) => { this.sole = y; });
    for (const name of ['toeF', 'heelN']) hook(name, (c, vx, vy, y) => { this.sole = max(this.sole, y); });
    hook('heelF', (c, vx, vy, y) => this.stand(max(this.sole, y)));

    const tip = (c, rest) => { const s = c.spec, m = this.mood; s.angle = rest; s.curl = this.curl; s.stiff = m.stiff; s.stiffTip = m.stiff * 0.6; s.gravity = m.weight; };
    hook('tipN', c => { this.near += (this.mood.near - this.near) * 0.3; this.curl += (this.mood.curl - this.curl) * 0.3; tip(c, this.near); });
    hook('tipF', c => { this.far += (this.mood.far - this.far) * 0.3; tip(c, this.far); });

    const manners = (c, scale) => this.behave(c, scale, 2.5), drape = name => {
      const [rest, stream, open] = DRAPE[name];
      return c => {
        const s = c.spec, { flow: k, fall: u } = this;
        s.angle = mixed(mixed(rest[0], stream[0], k), open[0], u * (1 - k)); s.curl = mixed(mixed(rest[1], stream[1], k), open[1], u * (1 - k));
        s.stiff = mixed(0.3, 0.17, k); s.stiffTip = mixed(0.24, 0.1, k); s.gravity = mixed(mixed(0.3, 0.14, k), 0.12, u); s.drag = mixed(0.24, 0.13, max(k, u)); s.wind = mixed(0.35, 1.6, k);
      };
    };
    // Wind takes hold of the cloth at once and lets go slowly.
    hook('cloakA', (c, vx, vy) => {
      const want = min(1, max(0, Math.abs(vx) - 2.6) / 5), drop = min(1, max(0, vy - 2) / 9);
      this.flow += (want - this.flow) * (want > this.flow ? 0.28 : 0.11); this.fall += (drop - this.fall) * (drop > this.fall ? 0.2 : 0.14);
      drape('cloakA')(c);
    }, manners, LEAN);
    for (const name of ['cloakB', 'cloakC', 'cloakD']) hook(name, drape(name), manners, LEAN);
    const cloak = Object.fromEntries(Object.keys(DRAPE).map(n => [n, f.chain(n).chain])), seams = SEAMS.map(([a, b, w, dw]) => [cloak[a], cloak[b], w, dw]);
    hook('cloakE', drape('cloakE'), (c, scale) => { manners(c, scale); for (const [a, b, w, dw] of seams) this.sew(a, b, w * scale, dw * scale); }, LEAN);

    const stream = (c, hang) => { const s = c.spec, k = this.flow; s.angle = mixed(hang, 186, k); s.curl = mixed(-1, -1.5, k); s.stiff = mixed(0.14, 0.045, k); s.stiffTip = mixed(0.05, 0.025, k); s.gravity = mixed(0.7, 0.14, k); s.drag = mixed(0.2, 0.11, k); s.wind = mixed(0.5, 2, k); };
    hook('ribbonN', c => stream(c, 116), manners, LEAN); hook('ribbonF', c => stream(c, 104), manners, LEAN);

    hook('bell', (c, vx, vy, y, face) => {
      c.spec.drag = this.note === PROPS.mute ? 0.5 : 0.05;
      if (this.strike) { c.px[1] -= this.strike * face; this.strike = 0; }
    }, c => {
      // It may swing as it likes, but not into her face.
      const { x, y, px, py } = c, dx = x[1] - x[0], dy = y[1] - y[0], l = sqrt(dx * dx + dy * dy) || 1;
      if (dy > l * SWING) return;
      const nx = Math.sign(dx || 1) * l * sqrt(1 - SWING * SWING), ny = l * SWING, mx = x[0] + nx - x[1], my = y[0] + ny - y[1];
      x[1] += mx; y[1] += my; px[1] = x[1]; py[1] = y[1]; x[2] += mx; y[2] += my; px[2] += mx; py[2] += my;
    }, 0);
  }

  /** Manners of everything long, after the physics of a tick: no sharp bends, and not through the floor. */
  behave(c, scale, above) {
    const { x, y, px, py, n } = c, len = c.spec.len * scale, floor = this.floor - above * scale;
    for (let i = 1; i <= n; i++) {
      if (i > 1) {
        const ax = (x[i - 1] - x[i - 2]) / len, ay = (y[i - 1] - y[i - 2]) / len, bx = (x[i] - x[i - 1]) / len, by = (y[i] - y[i - 1]) / len, lack = BEND - (ax * bx + ay * by);
        if (lack > 0) { const dx = bx + ax * lack, dy = by + ay * lack, d = sqrt(dx * dx + dy * dy) || 1, mx = x[i - 1] + dx / d * len - x[i], my = y[i - 1] + dy / d * len - y[i]; x[i] += mx; y[i] += my; px[i] += mx * 0.8; py[i] += my * 0.8; }
      }
      if (y[i] > floor) { y[i] = py[i] = floor; px[i] += (x[i] - px[i]) * 0.5; }
    }
  }

  /** Two neighbouring chains belong to one sheet: pull them together where they have drifted apart. */
  sew(a, b, w, dw) {
    for (let i = 1; i <= a.n; i++) {
      const dx = b.x[i] - a.x[i], dy = b.y[i] - a.y[i], d = sqrt(dx * dx + dy * dy), far = w + dw * i;
      if (d <= far) continue;
      const k = (d - far) / d * 0.3; a.x[i] += dx * k; a.y[i] += dy * k; b.x[i] -= dx * k; b.y[i] -= dy * k;
    }
  }

  ink() {}
  fill() {}
}
const acting = { make: () => new Acting() };

// ── Assembly ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** One ring of light in both holes of the mask: radius, width of the near and the far one, how far it follows the opponent, offset, shine. */
const glow = (color, r, near, far, reach, y = 0, shine = 0) => eyes({ turn: 3, color, shine, list: [{ x: 0.6 * HEAD, y: (1.6 + y) * HEAD, r: r * HEAD, w: near, reach }, { x: 14.6 * HEAD, y: (1.4 + y) * HEAD, r: r * 0.9 * HEAD, w: far, reach: reach * 0.8 }] });
const tip = (chain, far) => strand(chain, { color: 'cloak', far, cap: ['round', 'point'], w: [[0, 6], [0.4, 5.4], [0.75, 3.6], [1, 1.5]] });
const ribbon = (chain, far) => strand(chain, { color: 'ribbon', far, w: [[0, 2.2], [0.3, 3.2], [0.8, 3.8], [1, 4.2]], cap: ['round', 'notch'], cel: 0.36 });

const thread = (bone, x, y) => ({ bone, x, y, n: 1, len: 1, gravity: 0, wind: 0 });

/** Slim boots with a needle toe, in one piece from the ankle to the tip. The heel is narrow, so that tiptoe reads as tiptoe. */
const foot = side => {
  const f = `foot${side}`, t = `toe${side}`, shin = `shin${side}`, far = side === 'F';
  return blob({ color: far ? 'bootF' : 'boot', far, depth: 7, points: [
    { at: shin, x: 15.4, y: 5, sharp: 1 }, { at: shin, x: 13, y: -4.8, sharp: 1 }, { at: shin, x: 20, y: -3.8, to: f, tx: 3.8, ty: -7, k: 0.35 }, { at: f, x: 6.2, y: -2 }, { at: t, x: 2.6, y: -3.4 }, { at: t, x: 13.4, y: 1.6, sharp: 1 },
    { at: t, x: 1, y: 2.7 }, { at: f, x: 3.4, y: 3 }, { at: f, x: -2.6, y: 2.4 }, { at: f, x: -4.6, y: 6, sharp: 1 }, { at: f, x: -7, y: 5.6, sharp: 1 }, { at: f, x: -6.2, y: -1 }, { at: shin, x: 21, y: 3.8, to: f, tx: -4.4, ty: -6, k: 0.4 },
  ] });
};
const leg = side => limb('leg', side, [
  { color: 'hose', u: [0, 1], w: [[0, 8, 8.4], [0.2, 7.2, 7], [0.42, 5, 4.6], [0.5, 4.6, 4.2], [0.62, 4.2, 5.4], [0.8, 3.4, 3.8], [1, 3, 3]] },
  { color: 'trim', u: [0.72, 0.79], w: [[0.72, 5, 5.6], [0.79, 4.8, 5.2]], cap: ['flat', 'flat'], line: 1.3, rim: 0 },
]);
const arm = side => limb('arm', side, [
  { color: 'mask', u: [0.8, 1.02], w: [[0.8, 3.6], [1.02, 3.4]], shadow: 'glaze' },
  { color: 'dress', u: [0, 0.66], w: [[0, 6], [0.25, 5.2], [0.5, 4.4], [0.66, 5]], shine: [0.08, 0.36, 1.8] },
  { color: 'hollow', u: [0.86, 0.95], w: [[0.86, 9.4], [0.95, 9]], rim: 0 },
  { color: 'cloak', u: [0.52, 0.91], w: [[0.52, 4.8], [0.66, 6], [0.8, 8.4], [0.91, 11.4]], cap: ['round', 'flat'], line: 1.5 },
  { color: 'trim', u: [0.86, 0.92], w: [[0.86, 10.2], [0.92, 11.8]], cap: ['flat', 'flat'], line: 1.3, rim: 0 },
]);

export default {
  palettes: [
    { // Vesper: the hour after sunset
      cloak: '#4A36A0', lining: '#8B5FE0', dress: '#2E2362', trim: '#F2B646', mask: '#FFF7EE', glaze: '#C3B4E6', socket: '#25134F', hollow: '#1E1442', iris: '#8B5CF0', iris2: '#D3B6FF', lip: '#D8577E', brow: '#4A3A86', mark: '#8B5CF0',
      hose: '#DCD0F2', boot: '#3B2C80', ribbon: '#B58CFF', weapon: { metal: '#D9D3F2', dark: '#3B2A78', accent: '#F2B646', glow: '#C79BFF' },
    },
    { // Requiem: bone and one red thought
      cloak: '#EFE5D6', lining: '#C22B45', dress: '#3B2F45', trim: '#C99A45', mask: '#FFFCF6', glaze: '#C9BFD0', socket: '#3A0F22', hollow: '#2A1626', iris: '#E8415A', iris2: '#FFC0B8', lip: '#B5203C', brow: '#57405A', mark: '#C22B45',
      hose: '#4A3A50', boot: '#2E2234', ribbon: '#C22B45', weapon: { metal: '#F2EADC', dark: '#4A2A3A', accent: '#C99A45', glow: '#FF7A84' },
    },
    { // Mossgrave: rain on copper
      cloak: '#2F6B55', lining: '#A7C46A', dress: '#1F423E', trim: '#D9814A', mask: '#F8F5E2', glaze: '#AEC4B4', socket: '#0F332F', hollow: '#122B2A', iris: '#49C28A', iris2: '#C9FFD6', lip: '#C0603F', brow: '#3B5B4C', mark: '#3FA877',
      hose: '#D9DDBE', boot: '#5A3B34', ribbon: '#D9814A', weapon: { metal: '#CFE0C8', dark: '#35504A', accent: '#D9814A', glow: '#8FF0B4' },
    },
    { // Dawnmass: the first bell of a feast day
      cloak: '#EE8FA2', lining: '#FFEBC8', dress: '#B04A72', trim: '#F4BE4A', mask: '#FFFAF0', glaze: '#E8BCC8', socket: '#5E1C42', hollow: '#6E2B4E', iris: '#FF7F9C', iris2: '#FFE0C8', lip: '#D63F68', brow: '#A0506E', mark: '#F4A63A',
      hose: '#8C3B62', boot: '#F8E3C0', ribbon: '#FFF4DC', weapon: { metal: '#FFF3DC', dark: '#A04468', accent: '#F4BE4A', glow: '#FFB0BE' },
    },
  ].map(p => ({ ...p, bootF: shade(p.boot, 0.3) })),
  chains: {
    // Four threads that hold nothing: they tell the cloth where her soles are. They come first, so that it knows before it moves.
    toeN: thread('toeN', 0, 2.7), toeF: thread('toeF', 0, 2.7), heelN: thread('footN', -5, 6), heelF: thread('footF', -5, 6),
    tipF: { bone: 'head', x: -13, y: -13, n: 4, len: 5.4, angle: 106, curl: -5, stiff: 0.3, gravity: 0.2, drag: 0.24 },
    tipN: { bone: 'head', x: -16.4, y: -11, n: 4, len: 6.4, angle: 122, curl: -5, stiff: 0.3, gravity: 0.2, drag: 0.24 },
    cloakA: { bone: 'chest', x: -15, y: -13, n: 6, len: 13.8, angle: 106, curl: 6, stiff: 0.3, gravity: 0.3, drag: 0.24, wind: 0.35 },
    cloakB: { bone: 'chest', x: -10, y: -13, yaw: 4, n: 6, len: 13.4, angle: 100, curl: 4.4, stiff: 0.3, gravity: 0.3, drag: 0.24, wind: 0.35 },
    cloakC: { bone: 'chest', x: -4, y: -13, yaw: 8, n: 6, len: 12.6, angle: 94, curl: 2.4, stiff: 0.3, gravity: 0.3, drag: 0.24, wind: 0.35 },
    cloakD: { bone: 'chest', x: -1, y: -13, yaw: -4, n: 6, len: 11.6, angle: 88, stiff: 0.3, gravity: 0.3, drag: 0.24, wind: 0.35 },
    cloakE: { bone: 'chest', x: 8, y: -13, yaw: -8, n: 6, len: 11.4, angle: 74, curl: -7, stiff: 0.3, gravity: 0.3, drag: 0.24, wind: 0.35 },
    ribbonF: { bone: 'neck', x: -8, y: 5, n: 7, len: 10.6, angle: 104, stiff: 0.14, stiffTip: 0.05, gravity: 0.7, drag: 0.2, wind: 0.5 },
    ribbonN: { bone: 'neck', x: -11, y: 6, n: 7, len: 11.6, angle: 116, stiff: 0.14, stiffTip: 0.05, gravity: 0.7, drag: 0.2, wind: 0.5 },
    bell: { bone: 'neck', x: 15.4, y: 6.4, n: 2, len: 10, angle: 88, stiff: 0.07, gravity: 0.7, drag: 0.05, wind: 0.2 },
  },
  parts: {
    hood: { bone: 'head', scale: HEAD, draw: drawHood },
    mask: { bone: 'head', scale: HEAD, inkless: true, turn: 2.4, draw: drawMask },
    face: { bone: 'head', scale: HEAD, variants: 'face', inkless: true, turn: 3, draw: drawFace },
    lids: { bone: 'head', scale: HEAD, variants: 'face', inkless: true, turn: 3, draw: drawLids },
    flare: { bone: 'head', scale: HEAD, inkless: true, turn: 3, when: f => f.face === 'effort', draw: drawFlare },
    hand: { variants: 'hand', draw: drawHand },
    cape: { swing: 0.42, draw: drawCape },
    counterweight: { bone: 'weapon', draw: drawCounterweight },
    bell: { bone: '~bell:0', rot: -90, draw: drawBell },
    bellEyes: { bone: '~bell:0', rot: -90, inkless: true, alpha: f => (f.face === 'effort' ? 1 : f.face === 'ko' ? 0 : 0.62 + 0.14 * f.breath), draw: drawBellEyes },
    glint: { bone: '~bell:0', rot: -90, inkless: true, alpha: f => { const { x, y } = f.chain('bell'), lean = (x[0] - x[1]) / max(1, y[1] - y[0]); return max(0, 1 - Math.abs(lean - 0.22) * 7); }, draw: drawGlint },
    bow: { bone: 'neck', x: 14.6, y: 5.4, draw: drawBow },
  },
  groups: [
    { id: 'lining', items: [acting, pleats({ chains: ['cloakA', 'cloakD', 'cloakE'], color: 'lining', fine: 3, wave: 0.9, band: 7.4, open: 20 })] },
    { id: 'ribbonF', items: [ribbon('ribbonF', true)] },
    { id: 'cloak', items: [pleats({ chains: ['cloakA', 'cloakB', 'cloakC'], color: 'cloak', fine: 3, wave: 1.3, band: 8, open: 14 })] },
    { id: 'bellBack', items: [part('counterweight', { when: f => f.weapon === 'scythe' && f.weaponZ < 0 })] },
    { id: 'armF', items: [rope, arm('F'), part('hand', { bone: 'handF', side: 'F' }), part('cape', { bone: 'armF', side: 'F' })] },
    { id: 'legF', items: [leg('F'), foot('F')] },
    { id: 'legN', items: [leg('N'), foot('N')] },
    { id: 'body', items: [trunk([
      { color: 'dress', u: [-0.44, 1], w: [[-0.44, 14.6, 13.6, 18], [-0.28, 12.2, 11.4, 15.2], [0, 8, 7.8, 10.4], [0.2, 6.6, 6.4, 8.8], [0.5, 8.4, 7.6, 11], [0.8, 8.4, 7.8, 11.2], [1, 5, 5.2, 6.6]], cap: ['flat', 'round'], seams: [{ az: 30, u: [-0.4, 0.06], width: 1.3 }, { az: 78, u: [-0.4, 0.06], width: 1.3 }, { az: 126, u: [-0.4, 0.06], width: 1.3 }] },
      { color: 'trim', u: [0.14, 0.24], w: [[0.14, 7.2, 7, 9.4], [0.24, 7, 6.8, 9.2]], cap: ['flat', 'flat'], line: 1.3, rim: 0 },
      { color: 'cloak', u: [0.56, 1.06], w: [[0.56, 13.6, 13, 17], [0.7, 12.2, 11.8, 15.4], [0.88, 9.6, 9.6, 12.6], [1.06, 6.4, 6.6, 7.6]], cap: ['flat', 'round'], line: 1.5 },
    ])] },
    { id: 'ribbonN', items: [ribbon('ribbonN', false)] },
    { id: 'bellFront', items: [part('counterweight', { when: f => f.weapon === 'scythe' && f.weaponZ >= 0 })] },
    { id: 'head', items: [
      tip('tipF', true), tip('tipN', false), part('hood'), part('mask'), part('flare'), part('face'),
      glow('iris', 5.8, 0.9, 0.58, 1), glow('iris2', 4, 0.92, 0.6, 1.1, 0.4), glow(INK, 2, 0.9, 0.62, 1.4, 0.2, 0.5),
      part('lids'),
    ] },
    { id: 'bell', items: [part('bow'), part('bell'), part('bellEyes'), part('glint')] },
    { id: 'armN', items: [arm('N'), part('hand', { bone: 'handN', side: 'N' }), part('cape', { bone: 'armN' })] },
  ],
  weapons: { scytheHandle: drawHandle, scytheHead: drawSickle, lance: drawSpire },
  order: ['lining', 'ribbonF', 'cloak', 'bellBack', 'weaponBack', 'belt', 'armF', 'legF', 'legN', 'body', 'ribbonN', 'armFront', 'bellFront', 'head', 'bell', 'weapon', 'armN'],
};
