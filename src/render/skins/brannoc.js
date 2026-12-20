// Brannoc Kilnheart, the Walking Forge. Squares that somebody has hammered round: a slab of a trunk on short legs, fists like anvils, and in the middle
// of it all his emblem, a furnace door with a living fire behind the bars. The same door comes back on the cheek of his hammer and on his belt.
import { blob, cloth, eyes, limb, part, trunk } from '../fighter/skin.js';
import { INK as INK_COLOR, alpha, ellipse, mix, poly, shade, smooth, svg, tint } from '../fighter/shapes.js';
import { Contour } from '../fighter/soft.js';
import { solid } from '../fighter/painter.js';
import { PROPS } from '../../anim/clips/brannoc.js';

const { abs, cos, max, min, sin, sqrt } = Math;
const RAD = Math.PI / 180;

// ── Head. Drawn around the centre of the skull, looking to the right at a three-quarter angle ──────────────────────────────────────────────

/** All parts of the head share this scale: a small head, deep between big shoulders. */
const H = 0.88;
const SKULL = smooth([[-3, -23.4], [6, -21.4], [13.6, -14.6], [17, -5], [16.8, 4], [12.4, 13], [2, 17], [-9, 15], [-15.6, 7], [-18, -2], [-17, -12.4], [-11.6, -20.4]]);
const INK = { a: 1 }, EVEN = { a: 1, ends: [0.7, 0.7] };
const WHITE = '#FFF6E2', GUMS = '#5E1B33', TONGUE = '#F0808A';

/** A crack in coal: jagged, a dark slot with ember light inside. It thins out toward its end. */
function jagged(g, points, width, o) { const n = points.length - 1; for (let i = 0; i < n; i++) g.line([points[i], points[i + 1]], width * (1.15 - 0.7 * i / n), { ends: [1, 1], a: 1, ...o }); }
function crackLine(g, points, width) { jagged(g, points, width + 2.4); jagged(g, points, width, { color: g.P.ember }); }

function drawHead(g) {
  g.form(SKULL, 'skin', { cel: 4.4, rim: 1, line: 1.5 });
  g.shine([[-11, -18.4], [-6, -20.8], [-0.6, -20.6]], 2.4, { a: 0.55 });
  crackLine(g, [[-8.4, -10.4], [-5.4, -6.6], [-7.6, -4.4], [-5, -0.4]], 1.5);
  // Ear with a brass ring.
  g.form(smooth([[-15.4, -3.4], [-12, -5.4], [-9, -3], [-9.6, 2], [-12.6, 4.4], [-15.6, 1.6]]), 'skin', { cel: 1.6, rim: 0, line: 1.4 });
  g.line([[-13.8, -2.6], [-11.8, -3.2], [-11.2, -0.6], [-12.8, 1.6]], 1.2);
  g.form(ellipse(-13.2, 4.8, 2, 2), 'brass', { cel: 0.6, rim: 0, line: 1.1 });
}

/** The great beard: from ear to ear, short in the middle, so that the fire below it stays in sight. Both corners run out into the braids. */
function drawBeard(g) {
  g.form(smooth([
    [-10, -0.4, 1], [-16, 4], [-22.4, 8, 1], [-22.6, 12], [-29, 16.4, 1], [-28, 23], [-23, 28], [-16.6, 26], [-11, 20.6], [-6.4, 23.4, 1], [-3, 21.4], [2, 25.4, 1], [5.4, 21.6], [10.4, 23.4, 1], [13.6, 21], [18.6, 26], [25, 28], [30, 23], [30, 17.6, 1],
    [25.4, 12.4], [25, 8, 1], [20, 7], [20.4, 3.6, 1], [17, 3.4], [14.4, 6.6], [8, 7.4], [1, 7], [-5, 5.4],
  ]), 'beard', { cel: 5, line: 1.5, rim: 0 });
  for (const l of [[[-13.6, 8], [-17, 14], [-21, 22]], [[-8.4, 9], [-11.4, 14], [-15, 20]], [[17, 10], [20, 14.6], [23.6, 21.4]], [[5, 18], [4.6, 20], [4.8, 21.6]]]) g.line(l, 1.5, { a: 0.7 });
  g.shine([[-12.4, 8.6], [-15.4, 13.6], [-19, 18.6]], 1.8, { a: 0.5, color: g.P.lock });
}

const EYE_N = smooth([[-3.6, -0.8], [-2.4, -5.2], [2.2, -7], [6.8, -5], [8, -0.6], [5.4, 2.6], [0, 2.8]]);
const EYE_F = smooth([[10.8, -1], [11.6, -5.4], [14.4, -6.6], [17, -4.4], [17.2, -0.2], [14.8, 2.2], [11.8, 2]]);

/** An open mouth: dark inside, tongue, a row of square teeth. */
function mouth(g, points, { tongue = null, teeth = null }) {
  const shape = smooth(points);
  g.flat(shape, GUMS);
  g.within(shape, () => { if (tongue) g.flat(tongue, TONGUE); if (teeth) { g.flat(teeth, WHITE); } });
  g.line([...points, points[0]], 1.6, { a: 1, ends: [0.8, 0.8] });
}

/** Everything below the pupils: eye whites, mouth. */
function drawFace(g, mood, { blink }) {
  g.flat(ellipse(-3.8, 4, 4, 2), 'blush', mood === 'happy' ? 0.85 : 0.55);
  if ((mood === 'neutral' || mood === 'effort') && !blink) for (const e of [EYE_N, EYE_F]) { g.flat(e, WHITE); g.within(e, () => g.flat(ellipse(e === EYE_N ? 2 : 14.4, -8, 9, 5.4), '#C9A8B4', 0.6)); }
  if (mood === 'neutral') {
    g.line([[3.4, 16], [8.6, 18], [14.4, 15.6]], 2, INK);
  } else if (mood === 'effort') {
    const teeth = smooth([[1.6, 14, 1], [9, 13], [17.6, 13.6, 1], [16.4, 19], [9, 20.4], [3, 19]]);
    g.flat(teeth, WHITE); g.within(teeth, () => { g.line([[1, 16.8], [9, 16.6], [18, 16.4]], 1.2); for (const x of [5, 9, 13]) g.line([[x, 10], [x, 19]], 1.1); });
    g.line([[1.6, 14], [9, 13], [17.6, 13.6], [16.4, 19], [9, 20.4], [3, 19], [1.6, 14]], 1.7, EVEN);
  } else if (mood === 'hurt') {
    mouth(g, [[3.6, 15.4], [9, 13], [15.4, 14.2], [16, 19], [10, 21.6], [4.4, 20]], { tongue: ellipse(10, 21.6, 4.6, 3), teeth: poly([[2, 11], [18, 11], [18, 15.4], [2, 16]]) });
  } else if (mood === 'ko') {
    mouth(g, [[4, 15], [9.4, 13.6], [15, 14.6], [14.4, 19], [9, 20], [5, 18.6]], { teeth: poly([[2, 11], [18, 11], [18, 15.6], [2, 15.8]]) });
    g.form(smooth([[7.4, 17.4], [12.6, 17], [13.6, 22.6], [11.4, 26], [8.4, 25.2], [7.2, 21.6]]), TONGUE, { cel: 1.2, line: 1.3, rim: 0 });
  } else {
    mouth(g, [[0.4, 13.4, 1], [9, 13.4], [18.6, 13, 1], [17, 20], [10, 24.6], [3, 20.6]], { tongue: ellipse(10, 24.4, 6, 4.4), teeth: poly([[-2, 10], [20, 10], [20, 16], [9, 17], [-2, 16.4]]) });
  }
}

const BROWS = {
  neutral: [[[-8.4, -4.6, 1], [-6.4, -9.4], [0.4, -12.6], [7.6, -12.4], [10, -9.4, 1], [4, -9.2], [-2, -7.6]], [[11.4, -9.8, 1], [13.6, -12.8], [17.6, -11.4], [21, -5.6, 1], [16.6, -8.4]]],
  effort: [[[-8.4, -10, 1], [-4.4, -12.4], [3, -10], [9.4, -5], [10, -1.6, 1], [3.6, -5.6], [-2.4, -7.6]], [[11.2, -1.8, 1], [12, -5.6], [16.4, -9.4], [21.6, -10.2, 1], [18, -5.8]]],
  hurt: [[[-8.4, -3.6, 1], [-5.8, -8], [1, -11.4], [8.4, -12], [9.8, -9.4, 1], [3.4, -7.8], [-2.4, -5]], [[11.8, -10, 1], [14, -12], [18, -9.2], [21, -4.2, 1], [16.6, -6.8]]],
  ko: [[[-8, -5, 1], [-5.6, -9], [1, -11.4], [8, -11], [9.4, -8.2, 1], [3.6, -7.8], [-2, -6.6]], [[11.8, -8.6, 1], [14, -11], [18, -9.4], [20.8, -5.2, 1], [16.6, -7.2]]],
  happy: [[[-8, -7, 1], [-5.6, -11.8], [1, -14.2], [8.4, -11.8], [9.6, -8.4, 1], [3.6, -10], [-2, -9.6]], [[11.6, -8.8, 1], [13.6, -12.4], [17.6, -11.6], [20.8, -7.6, 1], [16.6, -8.8]]],
};
/** Two wings of a handlebar moustache: [near, far]. Their tips say how he feels. */
const MOUSTACHE = {
  neutral: [[[10.4, 7.4], [3, 7], [-4.6, 9.6], [-11, 8.4], [-15.6, 4.6, 1], [-14.4, 11], [-8.4, 15], [0, 15.2], [7, 13.4], [10.8, 12]], [[10.4, 7.4], [14.6, 7], [18.8, 8.4], [24, 5, 1], [23.2, 11], [18.6, 14.2], [13.4, 13.6], [10.8, 12]]],
  effort: [[[10.4, 7], [3, 6.4], [-5, 8.4], [-11.6, 6.6], [-16.6, 2, 1], [-15.2, 9.4], [-8.6, 13.6], [0, 13.8], [7, 12.4], [10.8, 11.4]], [[10.4, 7], [14.8, 6.4], [19.4, 7.2], [24.8, 3, 1], [23.8, 9.6], [19, 13], [13.4, 12.6], [10.8, 11.4]]],
  hurt: [[[10.4, 7.4], [3.4, 7], [-3.4, 9.4], [-9, 14], [-13.4, 20, 1], [-7, 19], [-1, 15.6], [6, 12.6], [10.8, 11.6]], [[10.4, 7.4], [14.8, 7.2], [18.8, 10], [23.4, 17.6, 1], [18.6, 15.6], [14, 12.4], [10.8, 11.6]]],
  ko: [[[10.4, 7.4], [3.4, 7], [-3.4, 9.4], [-9, 14], [-13.4, 20, 1], [-7, 19], [-1, 15.6], [6, 12.6], [10.8, 11.6]], [[10.4, 7.4], [14.8, 7.2], [18.8, 10], [23.4, 17.6, 1], [18.6, 15.6], [14, 12.4], [10.8, 11.6]]],
  happy: [[[10.4, 6.6], [3, 5.8], [-5, 7], [-11, 4.6], [-15, -1, 1], [-15, 7], [-8.6, 12.6], [0, 13.4], [7, 12.4], [10.8, 11.4]], [[10.4, 6.6], [14.8, 5.8], [19, 6], [23.4, 0.6, 1], [23.8, 8], [19, 12.4], [13.4, 12.4], [10.8, 11.4]]],
};

/** Everything above the pupils: lids, brows, moustache and nose. */
function drawLids(g, mood, { blink }) {
  if (blink) {
    g.line([[-4, -0.6], [2, 2], [8.4, -1]], 2.2, INK); g.line([[10.8, -1], [14.2, 1.4], [17.6, -1]], 2, INK);
  } else if (mood === 'neutral') {
    // A little heavy, a little amused: he has been up since four and likes it.
    g.flat(smooth([[-4.8, -2, 1], [-2.4, -6.2], [2.4, -8], [7, -6.2], [9, -2.4, 1], [5.8, -5], [2, -5.8], [-1.4, -4.6]]), g.ink); g.flat(smooth([[10.2, -2.6, 1], [11.6, -6], [14.6, -7.4], [17.4, -5.2], [18.6, -2, 1], [16, -4.4], [14, -5], [12, -4]]), g.ink);
    g.line([[-3.4, 2.4], [1.4, 4], [6.6, 2.6]], 1.3, { a: 0.85 }); g.line([[12, 2.4], [14.6, 3.2], [17.2, 1.6]], 1.2, { a: 0.85 });
  } else if (mood === 'effort') {
    g.flat(smooth([[10, -0.6, 1], [4, -3.6], [-5, -5.4, 1], [-4, -10, 1], [10, -9, 1]]), 'skin'); g.flat(smooth([[10, -0.4, 1], [13.8, -3], [18.6, -5.4, 1], [18, -9, 1], [10.4, -8, 1]]), 'skin');
    g.flat(smooth([[10.2, 0.6, 1], [4.4, -4.4], [-5.4, -7, 1], [-1, -4.2], [4, -2]]), g.ink); g.flat(smooth([[10.2, 0.6, 1], [13.4, -4], [19, -6.8, 1], [17, -3.4], [13.8, -1.6]]), g.ink);
    g.line([[-2.4, 2.6], [2, 3.8], [6.8, 2.4]], 1.3, { a: 0.9 }); g.line([[12, 2.2], [14.6, 3], [17, 1.6]], 1.2, { a: 0.9 });
  } else if (mood === 'hurt') {
    g.line([[-3.6, -4.4], [1.4, -2.6], [7.2, 0], [1.4, 1.6], [-2.8, 3.6]], 2.6, EVEN); g.line([[18, -4], [15, -2.2], [11.4, -0.2], [14.6, 1.4], [17.2, 3.2]], 2.3, EVEN);
  } else if (mood === 'ko') {
    g.line([[-1.8, -5], [2.4, -0.8], [6.4, 3.2]], 2.8, EVEN); g.line([[6.6, -5], [2.4, -0.8], [-1.6, 3.4]], 2.8, EVEN);
    g.line([[11.6, -4.6], [14.4, -1], [17, 2.6]], 2.4, EVEN); g.line([[17, -4.6], [14.4, -1], [11.8, 2.8]], 2.4, EVEN);
  } else {
    g.flat(smooth([[9, 1.4, 1], [6.4, -3], [2.6, -5.4], [-1.6, -3.4], [-5.2, 1.6, 1], [-1.4, -0.6], [2.4, -2], [5.8, -0.8]]), g.ink); g.flat(smooth([[10.4, 1, 1], [12, -3.2], [14.6, -5], [17, -2.8], [19, 1.2, 1], [16.4, -0.8], [14.4, -1.8], [12.4, -0.8]]), g.ink);
  }
  for (const b of BROWS[mood]) g.form(smooth(b), 'lock', { cel: 1.4, rim: 0, line: 1.4 });
  for (const m of [...MOUSTACHE[mood]].reverse()) g.form(smooth(m), 'lock', { cel: 2, rim: 0, line: 1.5 });
  const droop = mood === 'hurt' || mood === 'ko';
  g.line(droop ? [[5, 9.4], [-1, 11.4], [-7, 15.6]] : [[5.4, 9.6], [-2, 11.4], [-9.6, 11]], 1.2, { a: 0.6 }); if (!droop) g.line([[15.4, 9.4], [18.4, 10.4], [21.4, 9.4]], 1.1, { a: 0.6 });
  g.form(smooth([[6.2, 4.6], [8, 1], [12, 0], [16, 2.2], [17, 6], [14.4, 9.2], [10, 9.6], [6.8, 7.8]]), 'nose', { cel: 1.8, rim: 0.6, line: 1.4 });
  g.shine([[8.6, 3.4], [10.8, 2], [13, 2.4]], 1.7, { a: 0.75 });
}

/** Welding goggles, pushed up to where other people have hair. */
function drawGoggles(g) {
  g.form(smooth([[-18.4, -5.4, 1], [-10, -11.4], [1, -14, 1], [1, -19.4, 1], [-10.4, -16.6], [-18.6, -10.4, 1]]), 'strap', { cel: 1.2, rim: 0, line: 1.4 });
  for (const [x, y, rx, ry] of [[15.4, -15.4, 4.8, 5.8], [5, -16.8, 7, 6.4]]) {
    g.form(ellipse(x, y, rx, ry), 'brass', { cel: 1.8, rim: 0, line: 1.4 });
    g.flat(ellipse(x + 0.4, y, rx - 1.9, ry - 1.9), g.ink); g.form(ellipse(x + 0.4, y, rx - 2.7, ry - 2.7), 'lens', { cel: 1.4, rim: 0 });
    g.shine([[x - rx * 0.36, y + 0.4], [x - rx * 0.2, y - ry * 0.36], [x + rx * 0.2, y - ry * 0.44]], 1.5, { a: 0.95 });
  }
}

// ── Hands: thick, square, and warm to the touch. +x runs along the fingers, for 'grip' along the handle ─────────────────────────────────────

const finger = (g, pts, cel = 1.4) => g.form(smooth(pts), 'skin', { cel, line: 1.3, rim: 0 });
function drawHand(g, shape, { far }) {
  if (shape === 'grip') {
    g.form(smooth([[-11, -9.4], [3, -10.4], [10.6, -7.6], [12.8, 0], [11, 6], [-10, 6], [-13, 0]]), 'skin', { cel: 3 });
    for (const x of [-7.8, -2, 3.8, 9.2]) finger(g, [[x - 3, 2], [x + 2.6, 1.8], [x + 3.2, 8], [x + 1, 12.4], [x - 2.4, 11.4]]);
    if (!far) finger(g, [[1, -9.4], [8.6, -9.6], [13.8, -5.4], [12, -1.6], [4, -3]]);
  } else if (shape === 'fist') {
    for (const y of [-7.6, -2.4, 2.8, 7.4]) finger(g, [[3, y - 3], [9.8, y - 3.2], [13.2, y - 0.2], [11.4, y + 2.8], [3, y + 2.8]]);
    g.form(smooth([[-11.4, -7], [-4, -10.8], [5, -10.6], [8, -4], [7.6, 5], [4, 10.6], [-6, 10.4], [-11.4, 6]]), 'skin', { cel: 3.2, line: 1.3 });
    finger(g, [[-3.4, 2], [5, 0.8], [9.6, 4], [6.6, 8], [-2, 8.6]]);
    for (const y of [-6.8, -1.4]) g.flat(ellipse(5.6, y, 1.3, 1), 'ember', 0.95);
  } else if (shape === 'open') {
    finger(g, [[2, -8.6], [10, -13], [16.6, -14], [17.4, -10.4], [11.4, -7.2], [5, -3.6]]); finger(g, [[4, -5], [13, -6], [20, -5], [20, -1], [13, 0], [4, 1]]);
    finger(g, [[4, -0.6], [13, 0.8], [18.6, 3.4], [17.4, 7], [11, 6], [3, 5]]); finger(g, [[2, 4], [9, 6.6], [13.4, 10.6], [11, 13.4], [5.6, 11], [0, 9]]);
    finger(g, [[-5.4, -6.6], [-3, -14], [1.4, -17.4], [4.8, -15], [3.4, -8]]);
    g.form(smooth([[-11.4, -7], [-4, -10], [4.6, -9.4], [7, -2], [5.6, 7], [-3, 10.6], [-11.4, 7]]), 'skin', { cel: 3.2, line: 1.3 });
    g.flat(ellipse(1, -0.6, 2.2, 1.6), 'ember', 0.9);
  } else if (shape === 'point') {
    finger(g, [[2, -9], [13, -9.4], [21, -8], [21.2, -4], [13, -3], [2, -3]]);
    for (const y of [-0.4, 4.6, 8.4]) finger(g, [[3, y - 2.8], [8.8, y - 3], [11.4, y], [9.6, y + 2.6], [3, y + 2.6]]);
    g.form(smooth([[-11.4, -7], [-4, -10.6], [4.6, -10], [7.2, -3], [6.6, 5], [3, 10.6], [-6, 10.4], [-11.4, 6]]), 'skin', { cel: 3.2, line: 1.3 });
    finger(g, [[-3, 1.6], [4.6, 0.6], [8.6, 3.4], [5.8, 7], [-2, 7.6]]);
  } else {
    finger(g, [[2, -8], [10, -7.4], [16.4, -2.6], [15, 1.4], [8, -0.6], [2, -1.6]]); finger(g, [[2, -3.4], [10, -2], [15.4, 3.6], [13, 7], [7, 3.4], [1, 3]]); finger(g, [[1, 1], [8, 3.4], [11.4, 8.8], [8.6, 11.6], [3.4, 8.6], [-1, 8]]);
    g.form(smooth([[-11.4, -7], [-4, -10], [4.4, -9], [6.4, -2], [4.6, 6], [-3, 10.2], [-11.4, 7]]), 'skin', { cel: 3.2, line: 1.3 });
    finger(g, [[-4, -7], [2, -10], [8.4, -8], [8, -4.4], [2, -4]]);
  }
}

/** Soft round light, for parts with `light: true`. */
function shineDisc(g, r, color) {
  const grad = g.ctx.createRadialGradient(0, 0, 0, 0, 0, r), c = g.color(color);
  grad.addColorStop(0, alpha(c, 0.85)); grad.addColorStop(0.35, alpha(c, 0.42)); grad.addColorStop(0.7, alpha(c, 0.1)); grad.addColorStop(1, alpha(c, 0));
  g.ctx.fillStyle = grad; g.ctx.beginPath(); g.ctx.arc(0, 0, r, 0, Math.PI * 2); g.ctx.fill();
}

/** Coal that glows from inside: a crack down the forearm, +x toward the hand. The second version is only its light. */
const CRACK = [[1, -8], [7.4, -4.4], [5.6, 0], [13.6, 1.4], [11.4, 6], [18.4, 9]], TWIG = [[8.4, 0.4], [13, -4.6], [12.4, -8.4], [17.4, -10.4]];
const drawCrack = g => { crackLine(g, TWIG, 1.4); crackLine(g, CRACK, 2); };
const drawCrackLight = g => { for (const [w, a] of [[8, 0.16], [4.6, 0.3], [2, 0.75]]) for (const c of [CRACK, TWIG]) jagged(g, c, w, { color: g.P.flame, a }); };

// ── The furnace door in his chest ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Where the door sits on the round of his chest, see `wrap` in the skin guide. */
const DOOR = { r: 22, az: 42, y: -5 };
/** Opening behind the bars: half width, top and bottom. */
const HOLE = { w: 12.4, top: -9.4, low: 13 };

const drawHole = g => { g.flat(poly([[-14, -11], [14, -11], [13, 14.6], [-13, 14.6]]), '#35102A'); };
/** Red heat that fills the opening from below. */
function drawBed(g) {
  const grad = g.ctx.createLinearGradient(0, 14, 0, -11);
  grad.addColorStop(0, alpha(g.P.flame, 0.95)); grad.addColorStop(0.5, alpha(g.P.flame, 0.4)); grad.addColorStop(1, alpha(g.P.flame, 0.05));
  g.ctx.fillStyle = grad; g.ctx.fill(poly([[-13, -10], [13, -10], [12, 13.6], [-12, 13.6]]).path);
}
function drawDoor(g) {
  const frame = svg('M-17.4 -16 L17.4 -16 L18.6 -9.4 L16.4 17.4 L-16.4 17.4 L-18.6 -9.4 Z M-12.8 -9.4 L-11.8 12.8 L11.8 12.8 L12.8 -9.4 Z', [-18, -16, 18, 17]);
  g.ctx.strokeStyle = g.ink; g.ctx.lineWidth = 2.6; g.ctx.lineJoin = 'round'; g.ctx.stroke(frame.path);
  for (const x of [-6, 0, 6]) g.flat(poly([[x - 1.5, -10], [x + 1.5, -10], [x + 1.4, 13.4], [x - 1.4, 13.4]]), g.ink);
  g.form(frame, 'iron', { cel: 1.6, rim: 0.8 });
  g.flat(poly([[-17.4, -16], [17.4, -16], [18.2, -12], [-18.2, -12]]), tint(g.P.iron, 0.3)); g.line([[-18, -11.8], [18, -11.8]], 1.1, { ends: [1, 1] });
  for (const [x, y] of [[-14.8, -14], [14.8, -14], [-13.8, 15.2], [13.8, 15.2]]) g.flat(ellipse(x, y, 1.6, 1.6), 'brass');
}

/**
 * The fire itself: tongues that climb, lick and fall, alive in every frame. How hot it burns is decided in `Heart`. They stand behind the bars; when it
 * roars they climb over the door.
 */
class Fire {
  constructor(skin) {
    this.sheets = [['flame', 1, 5], ['blaze', 0.74, 4], ['core', 0.44, 3]].map(([color, size, n], i) => ({ c: new Contour(n * 2 + 3), paint: solid(skin.flat(color)), size, n, i }));
    this.on = false;
  }
  build(f) {
    const b = f.rig.b.chest, t = (DOOR.az - f.rig.yaw) * RAD, sx = max(0, sin(t)), k = f.scale, c = cos(b.a * RAD), s = sin(b.a * RAD), ox = cos(t) * DOOR.r, heat = f.heat;
    this.on = sx > 0.08;
    if (!this.on) return;
    for (const q of this.sheets) {
      const w = HOLE.w * (0.5 + 0.48 * q.size) * min(1, 0.62 + 0.45 * heat), h = (HOLE.low - HOLE.top) * (0.14 + q.size) * heat, p = f.tick * (0.16 + 0.05 * q.i) + q.i * 2.1, l = q.c;
      const add = (x, y, sharp) => { const X = ox + x * sx, Y = DOOR.y + y; l.add(b.x + (c * X - s * Y) * k, b.y + (s * X + c * Y) * k, 4, sharp); };
      l.begin(); add(-w, HOLE.low, 1);
      for (let i = 0; i < q.n; i++) {
        const u = (i + 0.5) / q.n * 2 - 1, mid = 1 - 0.45 * u * u, lick = 0.72 + 0.2 * sin(p * 1.7 + i * 2.4) + 0.14 * sin(p * 3.1 + i * 4.1), sway = 1.8 * sin(p * 1.3 + i * 1.9);
        add(u * w + sway, HOLE.low - h * mid * lick, 1);
        if (i < q.n - 1) add((u + 1 / q.n) * w + sway * 0.4, HOLE.low - h * mid * 0.34, 0);
      }
      add(w, HOLE.low, 1);
      l.close(f.sun, 0, 0);
    }
  }
  ink() {}
  fill(p) { if (this.on) for (const q of this.sheets) p.grow(q.c, 0, q.paint); }
}
const fire = { make: s => new Fire(s) };

// ── Beard, apron, sausages ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** One turn of a braid, hanging down from the origin. `way` tells which lock lies on top. */
const plait = way => g => {
  g.form(smooth([[2 * way, -3], [8 * way, 0], [9.4 * way, 6], [6 * way, 12], [-1 * way, 13], [-3 * way, 6]]), 'beard', { cel: 2, rim: 0, line: 1.3 });
  g.form(smooth([[-3 * way, -4], [-8.6 * way, -0.6], [-9 * way, 5], [-5 * way, 10.4], [3 * way, 13.4], [5 * way, 8], [2 * way, 1]]), 'beard', { cel: 2.2, rim: 0, line: 1.3 });
  g.line([[-5.4 * way, 0.6], [-4 * way, 6], [1 * way, 10.4]], 1.2, { a: 0.55 });
  g.shine([[-6 * way, 1], [-6 * way, 4.4], [-4 * way, 7.4]], 1.5, { a: 0.4, color: g.P.lock });
};
function drawTuft(g) {
  g.form(smooth([[-5, -1, 1], [-7, 5], [-5.6, 11], [-7, 15, 1], [-2.4, 14], [0, 21, 1], [2.6, 14], [6.6, 15.4, 1], [5.8, 9], [7, 4], [5, -1, 1]]), 'beard', { cel: 2, rim: 0, inside: () => {
    g.flat(smooth([[-9, 10, 1], [-4, 7.6], [-1, 9.4], [2, 7], [5, 9], [9, 8, 1], [8, 24, 1], [-8, 24, 1]]), 'flame'); g.flat(smooth([[-9, 13.6, 1], [-3, 11.4], [0, 13], [3, 11], [9, 12.6, 1], [8, 24, 1], [-8, 24, 1]]), 'blaze');
  } });
  g.form(poly([[-5.6, -3], [5.6, -3], [6, 2.6], [-6, 2.6]]), 'brass', { cel: 1.4, rim: 0, line: 1.3 });
}
const drawSausage = g => {
  g.form(smooth([[-1.4, -1], [1.4, -1], [4.6, 2], [5, 7], [3.4, 11], [0, 12.4], [-3.4, 11], [-5, 7], [-4.6, 2]]), 'sausage', { cel: 1.8, rim: 0.6 });
  g.shine([[-2.6, 2.8], [-3, 5.6], [-2.2, 8]], 1.5, { a: 0.7 });
  g.flat(poly([[-2.2, -2.6], [2.2, -2.6], [1, 0.4], [-1, 0.4]]), 'sausage');
};

/** Dinner on a toasting fork, pointing along +x. `state`: raw, done or bitten. */
const drawFork = state => g => {
  g.form(poly([[-15, -1.8], [17, -1.5], [17, 1.5], [-15, 1.8]]), 'steel', { cel: 1, rim: 0 });
  for (const y of [-3.2, 3.2]) g.form(smooth([[15, 0, 1], [18, y - 0.9], [27, y - 0.8, 1], [27, y + 0.8, 1], [17, y + 1.2], [14, 1.2, 1]]), 'steel', { cel: 0, rim: 0, line: 1 });
  const done = state !== 'raw', color = done ? mix(g.P.sausage, '#6A2A1C', 0.5) : 'sausage';
  g.form(state === 'bitten' ? smooth([[19, -3], [23, -6], [29, -6, 1], [27.6, -3], [30.4, -1, 1], [28, 1.4], [30, 4.6, 1], [23, 5.6], [19, 3]]) : smooth([[19, -3], [24, -6], [38, -6.6], [44, -3], [45, 1], [42, 4.4], [34, 5.4], [23, 5], [19, 2.6]]), color, { cel: 2, rim: 0, line: 1.3 });
  if (done) for (const x of state === 'bitten' ? [23.6] : [25, 31, 37]) g.line([[x - 1.4, -4.8], [x + 1.4, 4]], 1.7, { color: '#4A1A1A', a: 0.8 });
  g.shine(state === 'bitten' ? [[22, -3.6], [25, -4.2], [27, -4]] : [[24, -3.8], [30, -4.6], [37, -4]], 1.5, { a: 0.8 });
};

/** Stitched hem of the apron: a lighter strip that runs along the cloth just above its lower edge. */
class Hem {
  constructor(skin) { this.X = new Float64Array(5); this.Y = new Float64Array(5); this.trim = solid(skin.flat('hem')); this.line = solid(skin.flat('lining')); }
  build(f) {
    for (let i = 0; i < 5; i++) {
      // Through the three chains and the middle between them, a quarter of a segment above the tips.
      const a = f.chain(APRON[i >> 1]), b = f.chain(APRON[(i + 1) >> 1]), n = a.n;
      this.X[i] = (a.x[n] * 0.72 + a.x[n - 1] * 0.28 + b.x[n] * 0.72 + b.x[n - 1] * 0.28) / 2; this.Y[i] = (a.y[n] * 0.72 + a.y[n - 1] * 0.28 + b.y[n] * 0.72 + b.y[n - 1] * 0.28) / 2;
    }
    this.k = f.scale;
  }
  ink() {}
  fill(p) { p.band(this.X, this.Y, 5, 4.6 * this.k, 4.6 * this.k, this.line); p.band(this.X, this.Y, 5, 2.6 * this.k, 2.6 * this.k, this.trim); }
}
const APRON = ['apronA', 'apronB', 'apronC'];
const hem = { make: s => new Hem(s) };

// ── His own weapons. Grip at the origin, +x along the weapon; sizes are fixed by WEAPON_GEO ──────────────────────────────────────────────────

/** The crack of light every Echo carries: an ink slot with a glow inside. The outlines are those of the default art, where the engine adds the glow. */
function crack(g, shape) { g.ctx.strokeStyle = g.ink; g.ctx.lineWidth = 2.8; g.ctx.lineJoin = 'round'; g.ctx.stroke(shape.path); g.flat(shape, 'glow'); }
const rivet = (g, x, y, r = 1.7) => g.form(ellipse(x, y, r, r), 'accent', { cel: 0.6, rim: 0, line: 1 });

/** Marta. Two anvils back to back with a furnace between them, a heart of brass where the shaft goes in, and a ribbon, because she is a lady. */
function drawMarta(g) {
  g.form(smooth([[-28, -3.6, 1], [46, -4.4, 1], [46, 4.4, 1], [-28, 3.6, 1]]), 'dark', { cel: 2.2, rim: 0 });
  g.line([[10, -1.6], [20, -1.4], [30, -1.8]], 1.1, { a: 0.5 });
  for (const x0 of [-25, -6]) {
    g.form(poly([[x0, -4.6], [x0 + 13, -4.6], [x0 + 13, 4.6], [x0, 4.6]]), 'ribbon', { cel: 1.8, rim: 0, line: 1.2 });
    for (let i = 0; i < 3; i++) g.line([[x0 + 2 + i * 4, 4.4], [x0 + 5.4 + i * 4, -4.4]], 1.2);
  }
  g.form(smooth([[-27, -5.8, 1], [-33, -6.6], [-37.6, 0], [-33, 6.6], [-27, 5.8, 1]]), 'metal', { cel: 2, rim: 0.6, line: 1.2 });
  // The ribbon: two loops and two tails, tied under her chin.
  g.form(smooth([[29, 4], [25.4, 12], [19, 19.6, 1], [24, 18.6], [26.4, 22, 1], [31, 13], [32.6, 5]]), 'ribbon', { cel: 1.6, rim: 0, line: 1.2 });
  g.form(smooth([[32, 4], [34, 11], [33.4, 19], [38.4, 16, 1], [41.6, 19.6, 1], [40, 10], [36, 3.6]]), 'ribbon', { cel: 1.6, rim: 0, line: 1.2 });
  // Cheeks first, then the two faces.
  g.form(poly([[45, -13], [80, -13], [82, 0], [80, 13], [45, 13], [42.6, 0]]), 'metal', { cel: 0, rim: 0, volume: 0, inside: () => { g.flat(poly([[40, -14], [84, -14], [84, 14], [40, 14]]), shade(g.P.metal, 0.5)); g.flat(poly([[46.6, -10], [78.6, -10], [80, 0], [78.6, 10], [46.6, 10], [45, 0]]), '#2C1430'); g.flat(poly([[46.6, 3], [80, 2], [78.6, 10], [46.6, 10]]), 'glow', 0.34); } });
  crack(g, svg('M49.5 -5.6 L61 -7.6 L59.2 -1.8 L67.4 -3.4 L76 5.4 L64 4.4 L66 -0.2 L54.4 2.6 L57.2 -3.2 Z', [49, -8, 76, 6]));
  for (const m of [1, -1]) {
    const face = smooth([[44.6, 12 * m, 1], [80.6, 12 * m, 1], [85.6, 18.6 * m, 1], [84.6, 25 * m, 1], [80, 28 * m, 1], [45, 28 * m, 1], [40.4, 25 * m, 1], [39.4, 18.6 * m, 1]]);
    g.form(face, 'metal', { cel: 0, rim: 0.9, volume: 0.35, line: 1.3, inside: () => {
      // Lit from above: the plate of the upper face, the belly of the lower one.
      g.flat(poly([[68, 10 * m], [90, 10 * m], [90, 30 * m], [73, 30 * m]]), shade(g.P.metal, 0.3)); g.flat(poly([[38, 22 * m], [88, 22 * m], [88, 30 * m], [38, 30 * m]]), m < 0 ? tint(g.P.metal, 0.5) : shade(g.P.metal, 0.42));
      g.flat(poly([[46, 12 * m], [53, 12 * m], [50, 22 * m], [43, 22 * m]]), '#FFFDF4', 0.5); g.flat(poly([[56, 12 * m], [58, 12 * m], [55, 22 * m], [53, 22 * m]]), '#FFFDF4', 0.5);
    } });
    g.line([[39.6, 21.8 * m], [85.4, 21.8 * m]], 1.4, { ends: [1, 1] });
    g.line([[64, 28 * m], [66.4, 24.6 * m], [69.6, 26.6 * m]], 1.2, { ends: [0.8, 0.6] });
    g.form(poly([[43.4, 10.4 * m], [81.6, 10.4 * m], [82.4, 14 * m], [42.8, 14 * m]]), 'accent', { cel: 0.8, rim: 0, line: 1.1 });
  }
  g.form(smooth([[78, -6.4, 1], [85, -5], [87.4, 0], [85, 5], [78, 6.4, 1]]), 'accent', { cel: 1.4, rim: 0, line: 1.2 });
  // The heart.
  g.form(smooth([[46.4, 0, 1], [42.6, -7.2], [36.6, -8.2], [33.4, -3.4], [36.6, 0, 1], [33.4, 3.4], [36.6, 8.2], [42.6, 7.2]]), 'accent', { cel: 2, rim: 0, line: 1.3 });
  g.shine([[36, -5], [38.4, -6.2], [41, -5.4]], 1.5, { a: 0.9 });
}

/** A furnace for the fist: a striking plate, a fire chamber with its slit, a piston on the back of the hand and a little chimney at the wrist. */
function drawGauntlet(g) {
  g.form(smooth([[-24, -10, 1], [-31.4, -20, 1], [-25.4, -23.6, 1], [-17, -13, 1]]), 'dark', { cel: 1.6, rim: 0, line: 1.3 });
  g.form(smooth([[-32.8, -19.4, 1], [-30.6, -23.6], [-25.6, -25.6, 1], [-23.6, -22.4, 1], [-30.6, -17.4, 1]]), 'accent', { cel: 1, rim: 0, line: 1.1 });
  g.form(smooth([[-10, -12, 1], [-19, -13.4], [-28.4, -16.4, 1], [-30.6, 0], [-28.4, 16.4, 1], [-19, 13.8], [-10, 12.4, 1]]), 'dark', { cel: 4, rim: 0.8, line: 1.3 });
  g.form(smooth([[-25, -16, 1], [-29.8, -17, 1], [-32.2, 0], [-29.8, 17, 1], [-25, 16, 1], [-27, 0]]), 'accent', { cel: 1.4, rim: 0, line: 1.2 });
  g.form(smooth([[-14, -13.4, 1], [-9, -16.4], [8, -17, 1], [10, 0], [8, 16.4, 1], [-8, 16], [-14, 12, 1]]), 'metal', { cel: 5, rim: 0.8, line: 1.4 });
  // Piston: cylinder and rod.
  g.form(poly([[-8, -18.6], [10, -18.6], [10, -14.8], [-8, -14.8]]), 'metal', { cel: 1, rim: 0, line: 1.2, volume: 0, inside: () => g.flat(poly([[-9, -20], [11, -20], [11, -16.6], [-9, -16.6]]), tint(g.P.metal, 0.7)) });
  g.form(smooth([[-21, -21, 1], [-4, -21.6, 1], [-2.6, -17], [-4, -12.4, 1], [-21, -12.6, 1], [-22.6, -17]]), 'accent', { cel: 2.4, rim: 0, line: 1.3 });
  g.line([[-15.6, -21], [-16.6, -17], [-15.6, -12.8]], 1.2); g.line([[-9.6, -21.2], [-10.6, -17], [-9.6, -12.6]], 1.2);
  // The slit over the fire.
  g.flat(poly([[-8.4, -9.4], [8.6, -12.6], [8.2, -4.4], [-7.4, -1]]), '#2C1430');
  crack(g, svg('M-5.6 -6.2 L7.2 -9.2 L6.6 -6.4 L-4.8 -3.4 Z', [-6, -9, 7, -3]));
  // Thumb plate and striking plate.
  g.form(smooth([[-9, 4], [0, 1.4], [9, 3.4], [11, 8], [6.4, 12.4], [-5, 12], [-9.6, 9]]), 'metal', { cel: 2, rim: 0, line: 1.3 });
  g.form(smooth([[8, -18.4, 1], [15, -17.4, 1], [20.6, -11, 1], [21.6, 0], [20.6, 10.6, 1], [15, 16.6, 1], [8, 17.4, 1], [9.6, 0]]), 'metal', { cel: 2.6, rim: 0.9, line: 1.4, inside: () => g.flat(poly([[6, -20], [14, -20], [13, 20], [6, 20]]), tint(g.P.metal, 0.45), 0.8) });
  g.line([[15, -16.6], [16.4, 0], [15, 16]], 1.3, { ends: [0.9, 0.9] });
  for (const y of [-11, -3.8, 3.6, 10.6]) rivet(g, 12, y, 1.5);
}

// ── Acting ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** How hot he burns in every mood, how far the braids bristle apart (degrees) and how firmly they stand. */
const MOODS = {
  neutral: { heat: 0.8, part: 0, stiff: 0.24 },
  effort: { heat: 1.12, part: 14, stiff: 0.32 },
  hurt: { heat: 0.4, part: -4, stiff: 0.1 },
  ko: { heat: 0.14, part: 0, stiff: 0.04 },
  happy: { heat: 1.04, part: 6, stiff: 0.2 },
};

/**
 * The fire breathes with him, flares when he charges, sinks when he is hurt: this item decides `f.heat` and has no picture of its own. It also steps in
 * front of the physics of everything that hangs on him, once per tick. The braids are heavy, bristle when he fights and trail when he runs; the apron
 * lies on his thighs; nothing goes through the floor.
 */
class Heart {
  constructor() { this.heat = 0.8; this.tick = -1; this.mood = MOODS.neutral; this.wired = false; this.sole = NaN; this.low = NaN; this.level = 0; this.floor = NaN; this.thigh = [90, 90]; this.flow = 0; }

  build(f) {
    const blow = f.weapon === 'bow' ? f.glow : f.glow + f.draw; // see 'hammer.victory' in his clips
    const want = max(0.06, (this.mood = MOODS[f.face] ?? MOODS.neutral).heat * (1 + 0.07 * f.breath) + blow * (blow > 0 ? 0.62 : 0.8)), dt = this.tick < 0 ? 60 : max(0, min(60, f.tick - this.tick));
    this.tick = f.tick;
    this.heat += (want - this.heat) * (1 - (want > this.heat ? 0.5 : 0.84) ** dt);
    f.heat = this.heat;
    if (!this.wired) this.wire(f);
  }

  /** Where is the floor? Where the lower sole has kept its height for a moment. It stays there through hops, until he falls below it. */
  stand(near, far) {
    const low = max(near, far);
    this.level = abs(low - this.low) >= 1.9 ? 0 : this.level + (Number.isNaN(this.low) ? 6 : 1);
    this.low = low;
    if (this.level >= 6) this.floor = low; else if (low > this.floor + 4) this.floor = NaN;
  }

  wire(f) {
    this.wired = true;
    const hook = (name, before, pad = NaN) => {
      const c = f.chain(name).chain, step = c.update;
      c.update = (rx, ry, angle, face, scale, wind, tick) => {
        before(c.spec, angle, rx - c.x[0], ry - c.y[0], ry);
        step.call(c, rx, ry, angle, face, scale, wind, tick);
        for (let i = 1; i <= c.n; i++) if (c.y[i] > this.floor - pad) { c.y[i] = c.py[i] = this.floor - pad; c.px[i] += (c.x[i] - c.px[i]) * 0.4; }
      };
    };
    hook('soleN', (s, a, vx, vy, y) => { this.sole = y; });
    hook('soleF', (s, a, vx, vy, y) => this.stand(this.sole, y));
    hook('thighN', (s, a) => { this.thigh[0] = a; });
    hook('thighF', (s, a) => { this.thigh[1] = a; });

    const braid = (rest, way) => (s, a, vx, vy) => {
      // Wind takes hold at once and lets go slowly.
      const want = min(1, max(0, sqrt(vx * vx + vy * vy) - 2.5) / 7);
      this.flow += (want - this.flow) * (want > this.flow ? 0.2 : 0.07);
      s.angle = rest + way * this.mood.part + 34 * this.flow; s.stiff = this.mood.stiff; s.stiffTip = this.mood.stiff * 0.36;
    };
    hook('braidF', braid(80, -1), 5); hook('braidN', braid(98, 1), 5);

    // Leather falls straight down, unless a thigh comes up under it. A standing leg points 50 to 60 degrees forward, that does not count.
    const leather = pick => (s, a) => { const up = max(0, min(110, 48 - pick(this.thigh[0], this.thigh[1]))), lift = min(1, up / 24); s.angle = 91 - a - up * 1.5; s.stiff = 0.1 + 0.5 * lift; s.stiffTip = 0.04 + 0.42 * lift; };
    hook('apronA', leather((n, far) => far), 3); hook('apronB', leather(min), 3); hook('apronC', leather(n => n), 3);
    hook('links', () => {}, 7);
  }

  ink() {}
  fill() {}
}
const heart = { make: () => new Heart() };

/** Props are switched on by his clips, see PROPS there. */
const prop = value => f => abs(f.stretch - value) < 1e-4;
const FORKS = [['raw', PROPS.raw, PROPS.rawF], ['done', PROPS.done, PROPS.doneF], ['bitten', PROPS.bitten, PROPS.bittenF]];
const forks = side => FORKS.map(([state, near, far]) => part(`fork-${state}`, { bone: `hand${side}`, when: prop(side === 'N' ? near : far) }));
/** One sausage less on the string while he has dinner. */
const eating = f => FORKS.some(([, near, far]) => prop(near)(f) || prop(far)(f));

/** Marta as a stool: she stands on one of her faces and points her handle backwards. Both are in the same place in every frame, however much he shakes. */
class Seat {
  constructor(skin) { this.art = skin.weapons; this.on = false; this.k = 1; }
  build(f) { this.on = prop(PROPS.seat)(f); }
  ink() {}
  fill(p) { if (this.on) this.art.stamp(p, this.art.part('hammer', 'hammer'), SEAT.x, SEAT.y, 0); }
}
/** Place of her grip, wu from the point between his feet. */
const SEAT = { x: -70, y: -28 };
const seat = { make: s => new Seat(s) };

/**
 * Piston Line: while his clip moves the weapon ahead of the hand (`wG` below 0), the near gauntlet has left the fist. It flies at the end of a rod of
 * three tubes, each one thinner than the last, that slide out of one another.
 */
class Piston {
  constructor(skin) {
    this.skin = skin; this.out = 0; this.at = { x: 0.5, y: 0.5, a: 0.5 }; this.X = new Float64Array(2); this.Y = new Float64Array(2);
    const { metal, accent } = skin.weapons.palette('fists'), ink = solid(INK_COLOR);
    this.tubes = [[0, 0.4, 13, accent], [0.34, 0.74, 9.6, metal], [0.68, 1, 6.6, accent]].map(([from, to, width, color]) => ({ from, to, width, paints: [ink, solid(shade(color, 0.3)), solid(color), solid(tint(color, 0.55))] }));
  }
  build(f) {
    const h = f.rig.b.handN, w = f.rig.b.weapon;
    this.out = reach(f); this.hand = h; this.at.x = w.x; this.at.y = w.y; this.at.a = h.a;
    this.c = cos(h.a * RAD); this.s = sin(h.a * RAD);
  }
  line(p, from, to, width, side, paint) {
    const { X, Y, c, s, hand } = this;
    X[0] = hand.x + c * from - s * side; Y[0] = hand.y + s * from + c * side; X[1] = hand.x + c * to - s * side; Y[1] = hand.y + s * to + c * side;
    p.band(X, Y, 2, width, width, paint);
  }
  ink() {}
  fill(p, f) {
    if (!this.out) return;
    const long = this.out - 20, [ink, dark, base, light] = [0, 1, 2, 3];
    for (let i = 2; i >= 0; i--) {
      const { from, to, width, paints } = this.tubes[i], a = 8 + long * from, b = 8 + long * to;
      this.line(p, a - 3, b + 3, width + 6, 0, paints[ink]); this.line(p, a, b, width, 0, paints[dark]); this.line(p, a, b, width * 0.62, -width * 0.19, paints[base]); this.line(p, a + 2, b - 2, width * 0.2, -width * 0.28, paints[light]);
    }
    this.skin.weapons.gauntlet(p, f, this.at);
  }
}
/** How far the near gauntlet is ahead of the fist, wu. 0 = on it. */
const reach = f => { const h = f.rig.b.handN, w = f.rig.b.weapon, d = f.weapon === 'fists' ? sqrt((w.x - h.x) ** 2 + (w.y - h.y) ** 2) : 0; return d > 4 ? d : 0; };
const piston = { make: s => new Piston(s) };

// ── Assembly ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Live pupils in the coordinates of the head art. */
const iris = o => eyes({ turn: 3, ...o, list: o.list.map(e => ({ ...e, x: e.x * H, y: e.y * H, r: e.r * H })) });

const foot = side => {
  const f = `foot${side}`, t = `toe${side}`, shin = `shin${side}`, far = side === 'F';
  return [
    blob({ color: far ? 'bootF' : 'boot', far, depth: 14, points: [
      { at: shin, x: 7, y: 11.4, sharp: 1 }, { at: shin, x: 7, y: -11, sharp: 1 }, { at: f, x: 10, y: -6.6 }, { at: t, x: 2, y: -8.6 }, { at: t, x: 9.4, y: -5.6 }, { at: t, x: 12, y: -0.6 }, { at: t, x: 11.4, y: 2.7 },
      { at: t, x: 1, y: 2.7 }, { at: f, x: 2, y: 6 }, { at: f, x: -10.6, y: 6 }, { at: f, x: -12.4, y: 0 }, { at: shin, x: 15, y: 10.6 },
    ] }),
    blob({ color: far ? 'steelF' : 'steel', far, depth: 8, line: 1.4, points: [{ at: t, x: 0.6, y: -8.6, sharp: 1 }, { at: t, x: 6, y: -7.6 }, { at: t, x: 11, y: -4 }, { at: t, x: 12.4, y: 0.4, sharp: 1 }, { at: t, x: 1.6, y: 0.4, sharp: 1 }] }),
    blob({ color: far ? 'soleF' : 'sole', far, depth: 3, rim: 0, line: 1.2, points: [
      { at: f, x: -12.4, y: 2.8 }, { at: f, x: 1, y: 3.4 }, { at: t, x: 0, y: 0.2 }, { at: t, x: 12.6, y: 0.2 }, { at: t, x: 12, y: 3.2, sharp: 1 }, { at: t, x: 0, y: 3.2 }, { at: f, x: 2, y: 6.4 }, { at: f, x: -11.4, y: 6.4, sharp: 1 },
    ] }),
  ];
};
const leg = side => limb('leg', side, [{ color: 'pants', u: [0, 0.8], w: [[0, 13, 14], [0.25, 12.8, 13], [0.5, 11, 10.4], [0.8, 10, 10.4]], cap: ['round', 'flat'] }]);

const arm = side => limb('arm', side, [
  { color: 'skin', w: [[0, 12], [0.24, 11.4], [0.4, 10, 9.8], [0.5, 11.4, 11.4], [0.64, 16.6, 15.6], [0.78, 17.6, 16], [0.92, 14.6, 13.8], [1, 11.6]], cel: 0.36 },
  { color: side === 'F' ? 'cuffF' : 'cuff', u: [0.87, 1.03], w: [[0.87, 16.6, 15.4], [1.03, 13, 13]], cap: ['flat', 'flat'], line: 1.5, marks: [{ u: 0.95, sag: 1.6, width: 1.3 }] },
  { color: 'shirt', u: [0, 0.33], w: [[0, 14, 14.6], [0.2, 13.4, 13.4], [0.33, 11.6, 11.6]], cap: ['round', 'flat'], line: 1.5, shine: [0.04, 0.24, 2.4] },
  { color: 'shirt', u: [0.27, 0.38], w: [[0.27, 12.2, 12.2], [0.33, 13, 13], [0.38, 12, 12]], cap: ['flat', 'flat'], line: 1.4, rim: 0 },
]);

const braid = (side, o) => [0, 1, 2, 3].map(i => part(i % 2 ? 'plaitB' : 'plaitA', { bone: `~braid${side}:${i}`, rot: -90, scale: 0.92 - 0.08 * i, ...o }));

export default {
  palettes: [
    { // Ember: the first fire of the morning
      skin: '#6E5566', ember: '#FF9A3C', beard: '#D9662F', lock: '#F59A4C', nose: '#B86A5A', blush: '#E8603C', iris: '#B8500F', iris2: '#FFB43C', brass: '#F0B04A', strap: '#8A4432', lens: '#35B8AE',
      shirt: '#EAD6B4', apron: '#A8482E', lining: '#5E2A34', hem: '#D98A4C', belt: '#4A2A38', pants: '#43385E', boot: '#7C4A3E', sole: '#33213A', steel: '#B4B0C8', cuff: '#B9B2CA', iron: '#54496A', sausage: '#C8503C', ribbon: '#C93A4A',
      flame: '#FF7A1F', blaze: '#FFC03C', core: '#FFF3C4',
      weapon: { hammer: { metal: '#8E90B4', dark: '#7A4534', accent: '#F0B04A', glow: '#FF8A2B' }, fists: { metal: '#8E88AE', dark: '#51303E', accent: '#F0B04A', glow: '#FF8A2B' } },
    },
    { // Verdigris: a statue that has been out in the rain for a hundred years and liked it
      skin: '#457F79', ember: '#8CFFF0', beard: '#8FD0B4', lock: '#C6F0D8', nose: '#C07A5C', blush: '#E08A5E', iris: '#0F7F86', iris2: '#62F0EA', brass: '#D98E4E', strap: '#7A4630', lens: '#F5A048',
      shirt: '#3C3358', apron: '#A05F3A', lining: '#4F2C3C', hem: '#E0A564', belt: '#2A2742', pants: '#2C3A50', boot: '#5E4650', sole: '#231C36', steel: '#8FB9B4', cuff: '#D08A52', iron: '#33525C', sausage: '#C25A48', ribbon: '#E0A03C',
      flame: '#17B4C6', blaze: '#62F0EA', core: '#EEFFF8',
      weapon: { hammer: { metal: '#7FA8A2', dark: '#5E3A34', accent: '#D98E4E', glow: '#3FE8DC' }, fists: { metal: '#7FA8A2', dark: '#33525C', accent: '#D98E4E', glow: '#3FE8DC' } },
    },
    { // Glacier: somebody lit a stove in the ice, and it never went out
      skin: '#62779A', ember: '#BFEBFF', beard: '#E6EEF6', lock: '#FFFFFF', nose: '#D08C98', blush: '#EE8EA0', iris: '#2B62B8', iris2: '#86DAFF', brass: '#C4D2E8', strap: '#8E4A58', lens: '#FF9A4C',
      shirt: '#2F3F78', apron: '#54639A', lining: '#27305C', hem: '#C9D8F2', belt: '#232A52', pants: '#2A315C', boot: '#8E4A58', sole: '#1F2046', steel: '#DCE8F6', cuff: '#DCE8F6', iron: '#3F4C78', sausage: '#D2586A', ribbon: '#E0485C',
      flame: '#3FA2FF', blaze: '#9BE2FF', core: '#FFFFFF',
      weapon: { hammer: { metal: '#A9C0E0', dark: '#4E3F66', accent: '#E8F0FC', glow: '#6FD0FF' }, fists: { metal: '#A9C0E0', dark: '#34406E', accent: '#E8F0FC', glow: '#6FD0FF' } },
    },
    { // Sovereign: the king's own smith, on the one day a year when he dresses up
      skin: '#774681', ember: '#E2B4FF', beard: '#E6B040', lock: '#FFDC84', nose: '#C2607E', blush: '#F0608C', iris: '#7A2FC8', iris2: '#CE9BFF', brass: '#FFD05A', strap: '#33224F', lens: '#4FD8C8',
      shirt: '#2E2150', apron: '#A02C50', lining: '#4C1840', hem: '#FFD05A', belt: '#241A42', pants: '#3A2A66', boot: '#4A2A5E', sole: '#1E1638', steel: '#FFD88A', cuff: '#F2C04E', iron: '#4A2F66', sausage: '#D0506A', ribbon: '#F4E4F8',
      flame: '#9A4DFF', blaze: '#D6A0FF', core: '#FFF2FF',
      weapon: { hammer: { metal: '#8E7CB8', dark: '#4A2444', accent: '#FFD05A', glow: '#B06BFF' }, fists: { metal: '#8E7CB8', dark: '#3A2458', accent: '#FFD05A', glow: '#B06BFF' } },
    },
  ].map(p => ({ ...p, bootF: shade(p.boot, 0.42), soleF: shade(p.sole, 0.3), steelF: shade(p.steel, 0.4), cuffF: shade(p.cuff, 0.4) })), // dark leather needs help to fall back
  chains: {
    // Four threads that hold nothing: they tell `Heart` in every tick where his soles are and where his thighs point.
    soleN: { bone: 'toeN', y: 2.7, n: 1, len: 1, gravity: 0, wind: 0 }, soleF: { bone: 'toeF', y: 2.7, n: 1, len: 1, gravity: 0, wind: 0 }, thighN: { bone: 'thighN', n: 1, len: 1, gravity: 0, wind: 0 }, thighF: { bone: 'thighF', n: 1, len: 1, gravity: 0, wind: 0 },
    braidF: { bone: 'head', x: 22, y: 19, n: 4, len: 8.4, angle: 80, stiff: 0.24, stiffTip: 0.08, gravity: 1.05, drag: 0.2, wind: 0.3 },
    braidN: { bone: 'head', x: -20, y: 19, n: 4, len: 8.4, angle: 98, stiff: 0.24, stiffTip: 0.08, gravity: 1.05, drag: 0.2, wind: 0.3 },
    apronA: { bone: 'hips', x: 16, y: 0, yaw: -18, n: 3, len: 8, angle: 88, stiff: 0.12, gravity: 0.7, drag: 0.16, wind: 0.3 },
    apronB: { bone: 'hips', x: 23, y: 0, yaw: 4, n: 3, len: 8.8, angle: 90, stiff: 0.12, gravity: 0.7, drag: 0.16, wind: 0.3 },
    apronC: { bone: 'hips', x: 6, y: 0, yaw: 24, n: 3, len: 8.4, angle: 92, stiff: 0.12, gravity: 0.7, drag: 0.16, wind: 0.3 },
    links: { bone: 'hips', x: -19, y: 2, yaw: 14, n: 3, len: 10.6, angle: 92, stiff: 0.02, gravity: 0.7, drag: 0.06, wind: 0.3 },
  },
  parts: {
    head: { bone: 'head', scale: H, draw: drawHead },
    beard: { bone: 'head', scale: H, draw: drawBeard },
    face: { bone: 'head', scale: H, variants: 'face', inkless: true, turn: 3, draw: drawFace },
    lids: { bone: 'head', scale: H, variants: 'face', inkless: true, turn: 3, draw: drawLids },
    goggles: { bone: 'head', scale: H, draw: drawGoggles },
    hand: { variants: 'hand', draw: drawHand },
    hole: { bone: 'chest', wrap: DOOR, y: DOOR.y, inkless: true, draw: drawHole },
    door: { bone: 'chest', wrap: DOOR, y: DOOR.y, inkless: true, draw: drawDoor },
    crack: { inkless: true, draw: drawCrack },
    crackLight: { light: true, alpha: f => min(1, 0.75 * f.heat - 0.1), draw: drawCrackLight },
    glow: { bone: 'chest', wrap: DOOR, y: DOOR.y, light: true, alpha: f => min(1, 0.4 * f.heat), draw: g => shineDisc(g, 44, 'flame') },
    bed: { bone: 'chest', wrap: DOOR, y: DOOR.y, light: true, alpha: f => min(1, f.heat), draw: drawBed },
    plaitA: { draw: plait(1) }, plaitB: { draw: plait(-1) },
    tuft: { rot: -90, x: 8, scale: 0.8, draw: drawTuft },
    tipGlow: { x: 17, light: true, alpha: f => min(1, 0.62 * f.heat), draw: g => shineDisc(g, 17, 'flame') },
    sausage: { rot: -90, draw: drawSausage },
    'fork-raw': { draw: drawFork('raw') }, 'fork-done': { draw: drawFork('done') }, 'fork-bitten': { draw: drawFork('bitten') },
  },
  groups: [
    { id: 'back', items: [heart] },
    { id: 'seat', items: [seat] },
    { id: 'armF', items: [...forks('F'), arm('F'), part('crack', { bone: 'foreF', side: 'F' }), part('crackLight', { bone: 'foreF' }), part('hand', { bone: 'handF', side: 'F' })] },
    { id: 'legF', items: [leg('F'), ...foot('F')] },
    { id: 'legN', items: [trunk([{ color: 'pants', rim: 0, cel: 0.2, w: [[-0.22, 12, 12, 18], [-0.06, 20, 19, 26], [0.2, 22, 20, 28]], cap: ['round', 'flat'] }]), leg('N'), ...foot('N')] },
    { id: 'body', items: [
      trunk([
        { color: 'shirt', u: [0.02, 1.05], w: [[0.02, 23, 21, 29], [0.25, 26, 22, 32], [0.55, 28, 24.6, 35], [0.8, 26.6, 26, 36.6], [0.94, 20, 22, 30], [1.05, 11, 14, 18]], cap: ['flat', 'flat'], line: 1.5, cel: 0.3,
          panels: [{ az: [-74, 98], u: [0.02, 0.78], color: 'apron', line: 1.5 }, { az: [70, 98], u: [0.6, 1], color: 'apron', line: 1.4 }] },
        { color: 'belt', u: [-0.02, 0.14], w: [[-0.02, 23.6, 21.8, 29.6], [0.14, 25, 22.4, 31]], cap: ['flat', 'flat'], line: 1.5, rim: 0 },
      ]),
      part('hole'), part('bed'), fire, part('door'), part('glow'),
    ] },
    { id: 'apron', items: [cloth(APRON, { color: 'apron', lining: 'lining' }), hem] },
    { id: 'links', items: [part('sausage', { bone: '~links:0' }), part('sausage', { bone: '~links:1' }), part('sausage', { bone: '~links:2', when: f => !eating(f) })] },
    { id: 'braids', items: [...braid('F', { side: 'F' }), part('tuft', { bone: '~braidF:3', side: 'F' }), part('tipGlow', { bone: '~braidF:3' }), ...braid('N', {}), part('tuft', { bone: '~braidN:3' }), part('tipGlow', { bone: '~braidN:3' })] },
    { id: 'head', items: [
      part('head'), part('beard'), part('face'),
      iris({ color: 'iris', shine: 0, list: [{ x: 2.8, y: -1.6, r: 4.4, w: 0.9, reach: 1 }, { x: 14.6, y: -1.8, r: 4.2, w: 0.62, reach: 0.7 }] }),
      iris({ color: 'iris2', shine: 0, list: [{ x: 2.8, y: -0.2, r: 2.7, w: 1.1, reach: 1 }, { x: 14.6, y: -0.4, r: 2.5, w: 0.76, reach: 0.7 }] }),
      iris({ shine: 0.46, list: [{ x: 3, y: -1.8, r: 2.5, w: 0.9, reach: 1.1 }, { x: 14.8, y: -2, r: 2.4, w: 0.62, reach: 0.8 }] }),
      part('lids'), part('goggles'),
    ] },
    { id: 'armN', items: [...forks('N'), arm('N'), part('crack', { bone: 'foreN' }), part('crackLight', { bone: 'foreN' }), part('hand', { bone: 'handN', side: 'N', when: f => !reach(f) }), piston] },
  ],
  weapons: { hammer: drawMarta, gauntlet: drawGauntlet },
  order: ['back', 'seat', 'weaponBack', 'belt', 'armF', 'legF', 'legN', 'body', 'apron', 'links', 'braids', 'armFront', 'head', 'weapon', 'armN'],
};
