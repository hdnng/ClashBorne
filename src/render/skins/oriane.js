// Oriane Saltmere, captain of the ship that sank upward. One wave, again and again: the brim of her hat breaks at the front, the braids curl like
// crests, the coat-tails follow like a wake. Her emblem, an anchor that points up, sits on the hat, on the belt and at the tip of her harpoon.
import { blob, eyes, limb, part, strand, trunk } from '../fighter/skin.js';
import { ellipse, poly, shade, smooth, stroke, svg, taper, tint } from '../fighter/shapes.js';
import { HELM, PROPS, RISE } from '../../anim/clips/oriane.js';

// ── Head. Drawn around the centre of the skull, looking to the right at a three-quarter angle ──────────────────────────────────────────────

const SKULL = smooth([
  [0.5, -18.6], [9.6, -17], [15.8, -11.6], [18, -5], [17.4, -0.6], [19, 3.6], [17.6, 9], [14, 14.4], [9.2, 18], [4.2, 17.8], [-2.6, 15], [-9.8, 10.2], [-15.6, 4.6], [-18.6, -3.6], [-16.8, -12], [-9, -17.4],
]);
const NOSE = smooth([[9.4, -5.4], [12.4, -3.4], [14.8, 0.6], [17.8, 4.8, 1], [16, 7.2], [11.8, 7], [9.8, 4]]);
const INK = { a: 1 }, EVEN = { a: 1, ends: [0.7, 0.7] };
const WHITE = '#FFFAEC', GUMS = '#6E1C3A', TONGUE = '#EE7A86';

/** Freckles, like spray that never dried: [x, y, radius]. */
const FRECKLES = [[-12.6, 3.4, 1], [-9.6, 6.4, 1.2], [-6.6, 8.6, 1], [-6, 5.4, 0.8], [-3, 10.2, 0.8], [17.2, 6, 0.8], [15.8, 9, 0.8], [-15, -1.6, 0.9], [13.4, -12.6, 0.9], [9.4, -14.6, 0.8], [5.8, -15.8, 0.7]];

function drawHead(g) {
  g.form(SKULL, 'skin', { cel: 3.6, rim: 1, line: 1.5, inside: () => {
    g.flat(smooth([[20, 9.4], [12, 13], [2, 11.4], [-8, 6.6], [-18, 2.6], [-14, 22], [10, 24], [22, 18]]), 'belly', 0.5);
    for (const [x, y, r] of FRECKLES) g.flat(ellipse(x, y, r, r), 'freckle');
  } });
  g.form(NOSE, 'skin', { cel: 1.4, rim: 0, volume: 0.3 });
  g.line([[15, 0.6], [18.2, 4.8], [16, 7.4], [12.6, 7.2]], 1.6, INK);
  g.flat(ellipse(13, 2.6, 0.8, 0.8), 'freckle'); g.flat(ellipse(14.6, 4.7, 0.7, 0.7), 'freckle');
  g.shine([[12.4, -2], [13.8, 0.8], [15.2, 3]], 1.2, { a: 0.6 });
}

/** Where the braids grow: a smooth knot at the nape. */
function drawNape(g) {
  g.form(smooth([[-4, -18], [-14, -17], [-22, -9], [-23.6, 0], [-20, 9], [-11, 11.6], [-5, 4]]), 'tent', { cel: 3, rim: 1 });
  g.line([[-9, -14], [-16, -7], [-18.6, 2]], 1.3); g.line([[-6, -8], [-12, -1], [-13.6, 7]], 1.3);
}
/** What the hat hides: braids swept back over the crown like a swell. */
function drawCrown(g) {
  g.form(smooth([[14.6, -13.4, 1], [9, -20.4], [-1, -24.6], [-13, -23], [-22, -14], [-24, -3], [-16, 1, 1], [-11, -8], [-2, -13.6]]), 'tent', { cel: 3.4, line: 1.4, rim: 1 });
  g.line([[10.6, -16.4], [-2, -19.4], [-13.4, -15], [-19, -6]], 1.4); g.line([[4, -15.6], [-7, -15], [-14.6, -8], [-17, -2]], 1.3);
  g.shine([[-9, -21.4], [-1, -22.4], [6, -20]], 1.8, { a: 0.45, color: '#FFE3B8' });
}
/** The hairline in front of the ear. The near lock hangs from it. */
function drawTemple(g) {
  g.form(smooth([[2, -19, 1], [-4.6, -14.6], [-9, -9.4], [-11, -4.6], [-15.4, -4.4], [-18, -9], [-16, -18, 1], [-8, -20]]), 'tent', { cel: 2, rim: 0, line: 1.4 });
  g.line([[-4, -17.6], [-9.4, -12.4], [-12.4, -6.6]], 1.2);
}
/** A fin for an ear, with a gold ring and a pearl. */
function drawFin(g) {
  g.form(smooth([[-11.4, 4.4], [-12.4, -4], [-19, -10], [-29.6, -12.6, 1], [-25.4, -6], [-30.6, -2, 1], [-24.4, 1], [-26, 7, 1], [-17, 6.4]]), 'fin', { cel: 2, line: 1.4, rim: 0.8 });
  for (const p of [[[-14, -2], [-19.6, -6], [-26, -10.4]], [[-14, 0.6], [-19.4, -1.4], [-27, -2]], [[-14, 3], [-18.6, 3.2], [-23.2, 5.2]]]) g.line(p, 1.3);
  g.line([[-13, 4.8], [-15, 7.2], [-13.2, 9.6], [-11, 7.6], [-12.2, 5]], 1.9, { color: g.P.trim, a: 1, ends: [1, 1] });
  g.form(ellipse(-13.2, 11.2, 2.3, 2.5), 'pearl', { cel: 0.8, line: 1.1, rim: 0 });
}

const EYE_N = smooth([[-7.2, 1.2], [-5.8, -5], [-0.8, -8], [4.8, -7], [8, -2.4], [7, 3.2], [2.8, 5.8], [-3.2, 5.4]]);
const EYE_F = smooth([[10.8, 0.4], [11.6, -5], [14.2, -7.6], [16.8, -6.2], [17.9, -1.8], [16.8, 3], [13.8, 5]]);

/** An open mouth: dark inside, tongue, teeth, painted lips around it. */
function mouth(g, points, { tongue = null, teeth = null }) {
  const shape = smooth(points);
  g.line([...points, points[0]], 4.2, { a: 1, ends: [0.9, 0.9] }); g.line([...points, points[0]], 2.6, { a: 1, ends: [0.9, 0.9], color: g.P.lips });
  g.flat(shape, GUMS);
  g.within(shape, () => { if (tongue) g.flat(tongue, TONGUE); if (teeth) g.flat(teeth, WHITE); });
  g.line([...points, points[0]], 1, { a: 1, ends: [0.8, 0.8] });
}

/** Everything below the pupils: eye whites, mouth, the beauty mark. */
function drawFace(g, mood, { blink }) {
  if (mood === 'happy') g.flat(ellipse(-6, 8, 4.4, 2.8), 'blush', 0.85);
  if ((mood === 'neutral' || mood === 'effort') && !blink) for (const e of [EYE_N, EYE_F]) { g.flat(e, WHITE); g.within(e, () => g.flat(ellipse(e === EYE_N ? 1 : 14.4, -8.6, 9, 6), '#B9B4D8', 0.6)); }
  if (mood === 'neutral') {
    // A smile for the back row: one corner climbs the near cheek.
    g.form(smooth([[3.6, 9.8, 1], [8.2, 10], [11, 11.1], [13.4, 10], [16.4, 10.2, 1], [12.2, 12.9], [7.4, 12.4]]), 'lips', { cel: 0, volume: 0.3, rim: 0, line: 1 });
    g.form(smooth([[5.6, 11.9, 1], [11.4, 13.1], [15.6, 11, 1], [14, 14.6], [10, 15.4], [7, 14.2]]), 'lips', { cel: 0.8, rim: 0, line: 1 });
    g.line([[1.2, 7.4], [3.6, 9.8], [7.8, 12], [11.6, 12.6], [17, 9.8]], 1.5, INK);
    g.shine([[8.8, 14], [10.6, 14.4], [12.4, 13.9]], 0.9);
  } else if (mood === 'effort') {
    const teeth = smooth([[3.4, 8.2, 1], [10.4, 10.6], [17.2, 8.2, 1], [16.2, 13], [10.6, 15.4], [5.2, 13.2]]);
    g.line([[2.8, 7.6], [10.4, 10], [17.6, 7.6], [16.8, 13.4], [10.6, 16.2], [4.6, 13.8], [2.8, 7.6]], 4, { a: 1, ends: [0.8, 0.8] }); g.line([[3.2, 8], [10.4, 10.2], [17.4, 8], [16.6, 13.2], [10.6, 15.8], [4.8, 13.6], [3.2, 8]], 2.4, { a: 1, ends: [0.9, 0.9], color: g.P.lips });
    g.flat(teeth, WHITE); g.within(teeth, () => { g.line([[2, 10.8], [10.6, 13], [18.4, 10.6]], 1.1); g.line([[8.2, 9], [8, 16]], 0.9, { a: 0.5 }); g.line([[12.6, 9], [12.8, 16]], 0.9, { a: 0.5 }); });
  } else if (mood === 'hurt') {
    // The mask of tragedy: a wail that reaches the balcony, and paint that runs.
    mouth(g, [[4.4, 15.4], [5.4, 10.6], [10.8, 8.2], [15.6, 10], [16.8, 14.2], [11.4, 13.4]], { tongue: ellipse(11, 14.2, 4.4, 2.4), teeth: poly([[4, 6], [18, 6], [18, 10.4], [4, 11]]) });
    g.form(smooth([[-3.4, 5.4, 1], [-0.8, 10], [-2.4, 13], [-5.2, 12.6], [-6, 9.6]]), '#CFF3FF', { cel: 0.8, line: 1.1, rim: 0 });
  } else if (mood === 'ko') {
    mouth(g, [[6, 11.8], [9.6, 10], [14.6, 10.2], [16, 12.6], [12.4, 14.4], [7.8, 14]], { teeth: poly([[5, 7], [17, 7], [17, 11.4], [5, 12]]) });
    g.form(smooth([[9.4, 13], [13.6, 12.6], [15.4, 17], [13.8, 20.8], [10.8, 20.2], [9.4, 16.8]]), TONGUE, { cel: 1.2, line: 1.3, rim: 0 });
    g.line([[12, 14], [12.6, 17.8]], 1.1);
  } else {
    // The mask of comedy.
    mouth(g, [[2, 7.8, 1], [10, 10], [17.8, 8, 1], [16.6, 13.2], [11.2, 16.8], [5.2, 14.2]], { tongue: ellipse(11, 16.8, 4.6, 3.2), teeth: smooth([[1, 6.6, 1], [10, 9], [19, 6.8, 1], [17.6, 10.6], [10.4, 12.6], [3, 10.8]]) });
  }
  g.flat(ellipse(0, 12.2, 1.1, 1.1), g.ink);
}

/** Everything above the pupils: painted lids, lashes, brows. */
function drawLids(g, mood, { blink }) {
  if (blink) {
    g.flat(smooth([[8.8, -0.8, 1], [5.4, -7], [-0.4, -8.8], [-6, -6], [-9.2, -0.8, 1], [-4, 3], [3, 3.4]]), 'makeup'); g.flat(smooth([[10.4, -0.8, 1], [12, -6], [14.4, -8.2], [17.2, -6], [18.4, -1, 1], [14.4, 2.6]]), 'makeup');
    g.flat(smooth([[9.4, -0.6, 1], [3.4, 4.8], [-2.8, 4.8], [-7.4, 2.2], [-14.4, 1.4, 1], [-9.4, -1.8], [-4.2, 1.6], [2.6, 2]]), g.ink); g.flat(smooth([[10.2, -0.2, 1], [14.2, 4], [17.6, 1.6], [21.4, 0.4, 1], [18.2, -1.6], [14.4, 1.4]]), g.ink);
  } else if (mood === 'neutral') {
    // Heavy lids: she has seen better ships than yours.
    g.flat(smooth([[9, -2.8, 1], [6.2, -8.4], [-0.4, -10.8], [-6.6, -8.4], [-12.4, -9.6, 1], [-8, -4.6], [-0.4, -5], [5, -4.4]]), 'makeup');
    g.flat(smooth([[10.2, -3.2, 1], [12, -8.2], [14.8, -10], [17.6, -7.8], [20.6, -8, 1], [18, -4.2], [14, -5]]), 'makeup');
    g.flat(smooth([[9.6, -1.4, 1], [5.6, -5], [-0.4, -6], [-6, -4.8], [-11, -6.2], [-16.4, -11.6, 1], [-13.6, -4.6], [-8.4, -0.8, 1], [-6.2, -2.6], [-0.4, -3.4], [5, -2.6]]), g.ink);
    g.flat(smooth([[10, -1.8, 1], [12, -5.2], [14.4, -6.1], [17.2, -4.8], [22.2, -8.6, 1], [19.4, -3.2], [16.8, -2.6], [14.2, -3.6]]), g.ink);
    g.line([[-4.4, 5.8], [0.4, 6.7], [5, 5.4]], 1.2, { a: 0.8 }); g.line([[12, 5], [14, 5.5], [16.2, 4.1]], 1.1, { a: 0.8 });
  } else if (mood === 'effort') {
    g.flat(smooth([[9.8, 0.6, 1], [6, -3.6], [-0.4, -5.8], [-8, -6.2, 1], [-11, -11.6, 1], [0, -11.6], [9.6, -7.6, 1]]), 'makeup'); g.flat(smooth([[9.9, 0, 1], [13.4, -4], [18.8, -6.2, 1], [20, -10.6, 1], [10.6, -7.2, 1]]), 'makeup');
    g.flat(smooth([[10.2, 2.2, 1], [6.4, -3.2], [0, -6], [-6, -6.4], [-10.8, -8], [-17.4, -13.4, 1], [-14, -6], [-8.4, -2.2, 1], [-6, -4], [-0.4, -3.6], [5, -0.8]]), g.ink);
    g.flat(smooth([[10, 1.4, 1], [12.8, -4], [17, -6.4], [22.6, -11.2, 1], [19.8, -5], [17, -3.8], [13.2, -1]]), g.ink);
    g.line([[-4.4, 5.6], [0.4, 6.5], [5.2, 5]], 1.4, { a: 0.9 }); g.line([[12, 4.8], [14, 5.3], [16.6, 3.7]], 1.3, { a: 0.9 });
  } else if (mood === 'hurt') {
    g.flat(smooth([[8.8, -5, 1], [0, -4.4], [-9, 1.6, 1], [-3, 4.8], [4, 2.6]]), 'makeup'); g.flat(smooth([[10.6, -4.8, 1], [15, -4], [19, 1.6, 1], [14.6, 2.8]]), 'makeup');
    g.line([[9, -4.4], [5.6, 1], [0, 3.6], [-6, 3.6], [-12, 6.2]], 3, EVEN); g.line([[10.2, -4.2], [12.6, 0.6], [15.4, 2.6], [20.4, 3.6]], 2.5, EVEN);
    g.line([[-5.6, 3.6], [-6.6, 7]], 1.8, INK); g.line([[0.2, 4], [0.2, 7.4]], 1.8, INK); g.line([[15.6, 3], [16.2, 6]], 1.5, INK);
  } else if (mood === 'ko') {
    // Whirlpools.
    for (const [x, y, w] of [[0.8, -1.2, 1], [14.2, -1.4, 0.64]]) {
      g.flat(ellipse(x, y, 7.8 * w, 7.4), WHITE);
      const p = []; for (let i = 0; i <= 22; i++) { const a = i * 0.62, r = 0.5 + i * 0.32; p.push([x + Math.cos(a) * r * w, y + Math.sin(a) * r]); }
      g.line(p, 2, { a: 1, ends: [0.6, 1] });
    }
  } else {
    g.flat(smooth([[8.6, 0.6, 1], [4.6, -7], [-0.4, -9.2], [-5.6, -6.4], [-8.8, 0.4, 1], [-3, -3.6], [3, -3.8]]), 'makeup'); g.flat(smooth([[10.4, 0.2, 1], [12.4, -6.4], [14.8, -8.2], [17.6, -5.2], [18.8, 0.2, 1], [14.8, -3.2]]), 'makeup');
    g.flat(smooth([[9.4, 2, 1], [5.6, -4.6], [0.2, -6.8], [-5, -4], [-8.8, 0.2], [-15.4, -2, 1], [-11.2, 2.6], [-7.8, 3.2, 1], [-4.4, -0.2], [0.4, -3.4], [5, -1.6]]), g.ink);
    g.flat(smooth([[10, 1.4, 1], [12.2, -4.2], [14.8, -6.2], [17.4, -3.6], [21.8, -2.8, 1], [19, 1], [16.6, -0.8], [14.6, -3], [12.4, -1]]), g.ink);
  }
  const [near, far] = BROWS[mood];
  g.line(near, mood === 'effort' ? 3 : 2.4, INK); g.line(far, mood === 'effort' ? 2.5 : 2.1, INK);
}
const BROWS = {
  neutral: [[[-9.8, -11.4], [-4, -15.4], [4.6, -13.4]], [[12.2, -12], [15.4, -12.6], [18.4, -10.4]]],
  effort: [[[-9.4, -13.6], [-1, -12.2], [7.4, -6.4]], [[11.4, -6.8], [15, -10.6], [19.2, -12.4]]],
  hurt: [[[-10.2, -5.4], [-3, -10.4], [5.6, -13.8]], [[11.4, -13], [15.4, -10.4], [18.8, -5.6]]],
  ko: [[[-8, -10.8], [-1.8, -13.6], [4.4, -13]], [[12, -12], [15.2, -12], [18.2, -9.4]]],
  happy: [[[-9.4, -11.4], [-3, -15.8], [5, -14.4]], [[11.8, -13.4], [15, -14.4], [18.4, -11.4]]],
};

// ── The hat: a tricorne whose brim is a wave. It breaks over her forehead and runs out behind ───────────────────────────────────────────────

/** Several overlapping forms with one common contour. */
function union(g, shapes, color, o = {}) {
  const { ctx } = g; ctx.strokeStyle = g.ink; ctx.lineWidth = (o.line ?? 1.4) * 2; ctx.lineJoin = 'round';
  for (const s of shapes) ctx.stroke(s.path);
  for (const s of shapes) g.form(s, color, { cel: 1.4, rim: 0, volume: 0.2, ...o, line: 0 });
}

/** An anchor that points up: ring at the bottom, flukes at the top. Centred, `s` = half its height. */
function emblem(g, x, y, s, deg, color = 'trim') {
  g.at(x, y, deg, () => {
    const p = v => v * s;
    const shank = poly([[p(-0.13), p(0.62)], [p(-0.13), p(-0.62)], [p(0.13), p(-0.62)], [p(0.13), p(0.62)]]), stock = poly([[p(-0.46), p(0.34)], [p(0.46), p(0.34)], [p(0.42), p(0.12)], [p(-0.42), p(0.12)]]);
    const arms = smooth([[0, p(-1.06), 1], [p(0.3), p(-0.66)], [p(0.66), p(-0.5)], [p(0.8), p(-0.1)], [p(1.04), p(-0.2), 1], [p(0.92), p(0.34), 1], [p(0.5), p(0), 1], [p(0.62), p(-0.1)], [p(0.36), p(-0.36)], [0, p(-0.44)], [p(-0.36), p(-0.36)], [p(-0.62), p(-0.1)], [p(-0.5), p(0), 1], [p(-0.92), p(0.34), 1], [p(-1.04), p(-0.2), 1], [p(-0.8), p(-0.1)], [p(-0.66), p(-0.5)], [p(-0.3), p(-0.66)]]);
    const ring = ellipse(0, p(0.8), p(0.3), p(0.3));
    union(g, [ring, shank, stock, arms], color, { line: 1.2, cel: s * 0.06 });
    g.flat(ellipse(0, p(0.8), p(0.13), p(0.13)), g.ink);
  });
}

const RIM = [[-51, -32], [-41, -29.4], [-27, -33.4], [-10, -36.6], [8, -34.8], [23, -33.4], [33, -38], [41, -46.4], [50, -46], [56, -38]];
function drawHat(g) {
  // Far side of the brim, showing its lining.
  g.form(smooth([[-42, -30, 1], [-28, -40], [-8, -47], [12, -47], [28, -42], [42, -45, 1], [34, -31], [-24, -26]]), 'lining', { cel: 5, rim: 0, shadow: shade(g.P.lining, 0.7) });
  g.form(smooth([[-20, -24], [-19.4, -37], [-11, -46.6], [2, -49.4], [13.4, -45.4], [19.4, -35], [19, -24]]), 'hat', { cel: 5, line: 1.5 });
  g.shine([[-13.4, -39], [-7, -44], [0, -46]], 2.2, { a: 0.4 });
  // Coral that has grown there since the ship left.
  union(g, [taper(-19, -30, 3.6, -25, -48, 3, 0.6), taper(-24.4, -46, 2.8, -22, -60, 2.6), taper(-25, -48, 2.8, -35.4, -56, 2.5), taper(-22, -39, 2.8, -12.6, -50, 2.5), taper(-32, -53, 2.2, -32.6, -62, 2.2), taper(-23, -52, 2.2, -16.4, -58.6, 2.1)], 'coral', { cel: 1.3, line: 1.5 });
  for (const [x, y] of [[-21.6, -42], [-24, -52.4], [-29.4, -52.4], [-17, -45.6]]) g.flat(ellipse(x, y, 0.9, 0.9), tint(g.P.coral, 0.6));
  // Near side: one long wave with a gold crest.
  const flap = smooth([[-51, -32, 1], [-41, -29.4], [-27, -33.4], [-10, -36.6], [8, -34.8], [23, -33.4], [33, -38], [41, -46.4], [50, -46], [56, -38, 1], [48.4, -40], [43, -36.4], [37, -28.4], [25, -22.4], [9, -19.4], [-8, -17.6], [-22, -16], [-36, -18.6]]);
  g.form(flap, 'hat', { cel: 5, line: 1.5, rim: 0 });
  g.form(stroke(RIM, 4.6, [0.5, 0.7]), 'trim', { cel: 1.2, line: 1.2, rim: 0 });
  g.line([[-38, -21.6], [-20, -19.6], [0, -20.8], [20, -24.4]], 1.2, { a: 0.5 });
  emblem(g, 5, -27.4, 8.6, -7);
}

// ── Hands: long fingers, painted nails. +x runs along the fingers, for 'grip' along the handle ─────────────────────────────────────────────

const PALM = smooth([[-7, -4.4], [-2, -6.2], [3.2, -6], [5, -1], [4, 5], [-2, 6.2], [-7, 4.4]]);
const finger = (g, pts, cel = 1) => g.form(smooth(pts), 'skin', { cel, line: 1.2, rim: 0 });
const nail = (g, x, y, deg) => g.flat(ellipse(x, y, 1.7, 1.1, deg), 'lips');
function drawHand(g, shape) {
  if (shape === 'grip') {
    g.form(smooth([[-6, -6.4], [2, -7], [6.4, -4.8], [7.4, 1], [5.4, 5], [-5, 5], [-7.4, 0]]), 'skin', { cel: 2 });
    for (const x of [-4.4, -0.2, 4]) finger(g, [[x - 2.1, 1.2], [x + 1.8, 1], [x + 2.4, 5.4], [x + 0.4, 8.6], [x - 1.9, 7.2]]);
    finger(g, [[0.6, -6.2], [6, -6.2], [9.6, -3.4], [8, -1.2], [2.6, -2.2]]);
  } else if (shape === 'fist') {
    for (const y of [-3.8, 0, 3.8]) finger(g, [[2, y - 2.3], [7, y - 2.5], [9.2, y], [7.6, y + 2.1], [2, y + 2.1]]);
    g.form(PALM, 'skin', { cel: 2.4, line: 1.2 });
    finger(g, [[-2, 1.4], [3.4, 0.6], [6.4, 2.6], [4.6, 5.2], [-1, 5.8]]);
  } else if (shape === 'open') {
    finger(g, [[2, -6], [9, -10], [15, -11.8], [15.8, -9.8], [10.4, -6.2], [4, -2.6]]); finger(g, [[3, -3.2], [11, -3.8], [17.8, -3], [17.8, -0.8], [11, 0.4], [3, 1.2]]); finger(g, [[2, 1], [9, 3.4], [14, 7.4], [12.8, 9.4], [7.2, 7.2], [1, 5]]);
    finger(g, [[-3.6, -4.4], [-2.6, -10], [0.4, -13.6], [2.6, -12.2], [2, -6]]);
    nail(g, 14.2, -10.6, -20); nail(g, 16.4, -1.9, 4); nail(g, 12.4, 7.5, 42);
    g.form(PALM, 'skin', { cel: 2.4, line: 1.2 });
  } else if (shape === 'point') {
    finger(g, [[2, -5.8], [10, -6.2], [18.4, -5.2], [18.4, -2.8], [10, -2], [2, -1.8]]); nail(g, 17, -4, 4);
    finger(g, [[2, -1.8], [7, -2], [9, 0.4], [7.4, 2.4], [2, 2.2]]); finger(g, [[1, 1.8], [6, 1.8], [7.8, 4], [6.2, 6], [1, 6]]);
    g.form(PALM, 'skin', { cel: 2.4, line: 1.2 });
    finger(g, [[-2, 0.6], [3.4, -0.6], [6, 1.2], [4.2, 3.6], [-1, 4.4]]);
  } else {
    // At rest the fingers fall one after the other, like the last bar of a song.
    finger(g, [[2, -5.4], [9, -5], [14.6, -1.4], [13.2, 1], [7.6, -1], [2, -1]]); finger(g, [[2, -2], [8.6, -0.8], [12.8, 4], [11, 6], [6, 2.8], [1, 2.4]]); finger(g, [[1, 1], [6, 2.8], [8.6, 7.6], [6.6, 9], [2.6, 6], [-1, 5]]);
    g.form(PALM, 'skin', { cel: 2.4, line: 1.2 });
    finger(g, [[-3, -4.6], [1, -6.4], [6, -5.2], [5.6, -3], [1, -2.8]]);
  }
}

// ── Uniform ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A gold shoulder board with fringe, drawn as if the arm hung straight down. */
function drawEpaulette(g) {
  union(g, [-8.4, -4.8, -1.2, 2.4, 6, 9.2].map((x, i) => taper(x, 0, 1.9, x * 1.16, 7.4 - Math.abs(i - 2.5) * 0.8, 1.6)), 'fringe', { cel: 0.8, line: 1.3 });
  g.form(smooth([[-10.8, 1.4, 1], [-10.6, -3.6], [-6, -7], [2, -8], [9, -5.8], [12, -0.4], [11, 2, 1], [0, 0.6]]), 'trim', { cel: 2, line: 1.4 });
  g.line([[-8, -1.4], [0, -3.6], [8.6, -1.6]], 1.1);
}
/** Lace at the throat, held by a coral brooch. */
function drawJabot(g) {
  g.form(smooth([[-5, 3], [5, 3], [7.4, 10], [3.6, 11.4], [6, 16.6], [0.4, 20, 1], [-5.4, 16.4], [-3.4, 11.4], [-7.4, 10]]), 'lace', { cel: 1.8, line: 1.3, rim: 0 });
  g.form(smooth([[-6, -3], [6, -3], [8.6, 4], [3.6, 6.4], [0, 5.4], [-3.6, 6.4], [-8.6, 4]]), 'lace', { cel: 1.8, line: 1.3, rim: 0 });
  g.line([[-2, 6.6], [-3, 12], [-1.4, 16]], 1.1); g.line([[2.4, 6.6], [2.6, 11], [1.4, 15.4]], 1.1);
  g.form(ellipse(0, -0.6, 3.4, 3.6), 'coral', { cel: 1, line: 1.3, rim: 0 }); g.shine([[-1.4, -2], [0, -2.6]], 1.1);
}
/** A collar that stands like the sides of a boat. */
function drawCollar(g) {
  g.form(smooth([[-9, 5], [-15.4, -3], [-19, -14.4, 1], [-9, -9], [2, -6], [11, -9.6, 1], [12.4, -1], [7, 6], [-1, 7.4]]), 'coat', { cel: 3, line: 1.4 });
  g.line([[-18, -13], [-9, -7.4], [2, -4.4], [10.4, -7.8]], 2, { color: g.P.trim, a: 1, ends: [0.6, 0.6] });
}
/** Belt buckle: her flag. */
function drawBuckle(g) {
  g.form(smooth([[-8, -7.4], [0, -8.6], [8, -7.4], [9, 0], [7.4, 7.4], [0, 8.8], [-7.4, 7.4], [-9, 0]]), 'trim', { cel: 2, line: 1.4 });
  g.form(smooth([[-5.6, -5.4], [0, -6.2], [5.6, -5.4], [6.4, 0], [5.2, 5.4], [0, 6.4], [-5.2, 5.4], [-6.4, 0]]), 'hat', { cel: 0, volume: 0, rim: 0, line: 1 });
  emblem(g, 0, 0, 5.2, 0);
}
/** A tuft of the plume on both sides of the shaft. +x runs toward its tip. */
function drawBarb(g) {
  g.form(smooth([[-9, 0], [-5, -5], [3, -8.4], [14, -9.4, 1], [10.4, -4.6], [17, -2, 1], [8, 0], [-2, 1]]), 'plume', { cel: 1.2, rim: 0, line: 1.1 });
  g.form(smooth([[-9, 0], [-5, 6.4], [3, 11.4], [14.6, 14, 1], [11.6, 8.4], [19, 6.6, 1], [9, 1], [-2, -1]]), 'plume', { cel: 2.4, rim: 0, line: 1.1 });
}
/** One gold ring of a braid. +x runs along the braid. */
const drawRing = g => { g.form(smooth([[-2.6, -5.8], [2.2, -6], [3, 0], [2.2, 6], [-2.6, 5.8], [-1.8, 0]]), 'trim', { cel: 1.6, line: 1.3, rim: 0 }); g.shine([[-0.6, -4], [0.3, -2], [0.3, 0]], 1, { a: 0.8 }); };
/** Brass collar of the diving boot, with bolts. +x runs down the shin. */
function drawBolts(g) {
  g.form(smooth([[-4.4, -10, 1], [4, -9.6, 1], [5, 0], [4, 9.6, 1], [-4.4, 10, 1], [-3.4, 0]]), 'brass', { cel: 3, line: 1.4 });
  for (const y of [-5.8, 0.2, 6]) g.form(ellipse(0.4 + (y * y < 1 ? 0.6 : 0), y, 1.9, 1.9), 'brass2', { cel: 0.6, line: 1, rim: 0 });
}

// ── Her own weapons. Grip at the origin, +x along the weapon; sizes are fixed by WEAPON_GEO ──────────────────────────────────────────────────

/** The crack of light every Echo carries: an ink slot with a glow inside. The outlines are those of the default art, where the engine adds the glow. */
function crack(g, shape) { g.ctx.strokeStyle = g.ink; g.ctx.lineWidth = 2.8; g.ctx.lineJoin = 'round'; g.ctx.stroke(shape.path); g.flat(shape, 'glow'); }
/** Rope wound around a shaft from x0 to x1, half width h. */
function rope(g, x0, x1, h) {
  g.form(smooth([[x0, -h, 1], [(x0 + x1) / 2, -h - 0.5], [x1, -h, 1], [x1 + 0.6, 0], [x1, h, 1], [(x0 + x1) / 2, h + 0.5], [x0, h, 1], [x0 - 0.6, 0]]), 'rope', { cel: h * 0.5, line: 1.2, rim: 0 });
  for (let x = x0 + 2.6; x < x1 - 0.4; x += 3) g.line([[x - 1.2, h], [x + 1, -h]], 1, { ends: [0.8, 0.8], a: 0.7 });
}

/** The harpoon: her anchor, pointing the way her ship went. Two flukes to hook with, a ring at the butt, the line coiled around the shaft. */
function drawHarpoon(g) {
  g.form(ellipse(-55.6, 0, 6.4, 6.4), 'accent', { cel: 1.6, line: 1.3, rim: 0 }); g.flat(ellipse(-55.6, 0, 3, 3), g.ink);
  g.form(poly([[-50, -2.9], [53, -3.4], [53, 3.4], [-50, 2.9]]), 'dark', { cel: 2, rim: 0 });
  g.shine([[12, -1.6], [38, -1.8]], 1.1, { a: 0.4 }); g.shine([[-19, -1.4], [-10, -1.5]], 1.1, { a: 0.4 });
  g.form(smooth([[-51, -4.6, 1], [-43, -4.4, 1], [-42, 0], [-43, 4.4, 1], [-51, 4.6, 1]]), 'accent', { cel: 1.6, line: 1.2, rim: 0 });
  rope(g, -35, -21, 3.7); rope(g, -8, 8, 3.8);
  for (let i = 0; i < 5; i++) { const x = 20 + i * 3.5, h = 5.6 + Math.sin(i * 0.8) * 1.2; g.form(smooth([[x - 1.6, -h], [x + 1.6, -h - 0.4], [x + 2.8, 0], [x + 1.6, h + 0.4], [x - 1.6, h], [x - 0.4, 0]]), 'rope', { cel: 1.4, line: 1.1, rim: 0 }); }
  const half = [[97, 0, 1], [88.4, -8], [78, -15], [66, -19.6], [57, -19.6], [45, -25, 1], [49.6, -12.4, 1], [57, -13.2], [66, -11.8], [73, -7.6]];
  const arms = smooth([...half, [76, 0], ...half.slice(1).reverse().map(([x, y, k]) => (k ? [x, -y, 1] : [x, -y]))]);
  const shank = smooth([[49, -4.8, 1], [64, -6], [82, -4.6], [86, 0], [82, 4.6], [64, 6], [49, 4.8, 1]]);
  union(g, [arms, shank], 'metal', { line: 1.4, cel: 0, volume: 0.4, inside: () => {
    g.flat(smooth([[40, 2], [60, 8], [97, -1, 1], [97, 30, 1], [40, 30, 1]]), shade(g.P.metal, 0.34));
    g.flat(smooth([[97, 1.4, 1], [88, 8.4], [78, 14.6], [66, 18.8], [56, 18.6], [44, 24, 1], [57, 24], [80, 20]]), tint(g.P.metal, 0.7));
    g.flat(smooth([[97, -1, 1], [87.4, -8.6], [77.6, -15], [66, -19.6], [56, -19.8], [45, -25, 1], [56.6, -17.4], [67, -16.8], [78, -12]]), '#FFFDF4', 0.85);
  } });
  crack(g, poly([[56.6, -2.4], [79, -1.1], [84.5, 0], [79, 1.1], [56.6, 2.4], [60, 0]]));
  g.form(smooth([[39.4, -10.6], [44, -12.4], [46.4, -8], [46.6, 0], [46.4, 8], [44, 12.4], [39.4, 10.6], [40.6, 0]]), 'accent', { cel: 2, line: 1.4, rim: 0 });
  g.shine([[42, -8.4], [43.4, -4], [43.6, 0]], 1.3, { a: 0.8 });
}

/** Two ribs of her ship, each with a plank of the painted hull still on it. Arrows leave toward +y; the string is rope. */
function drawBow(g) {
  const { ctx } = g;
  for (const s of [1, -1]) {
    ctx.save(); ctx.scale(s, 1);
    // the scroll of the stem at the end of the rib
    g.form(smooth([[31, -11, 1], [39.6, -12], [47.4, -18.6], [47, -27], [39.6, -29.6], [35.6, -25], [38.6, -20.6], [42, -23, 1], [40.4, -17.6], [34, -17.6, 1]]), 'accent', { cel: 1.6, line: 1.3, rim: 0 });
    // a plank that stayed on when the rest of the hull left: broken off at both ends
    const plank = smooth([[8, 8.6, 1], [13.4, 15.6, 1], [15.4, 12, 1], [19, 17, 1], [33.4, 5.6, 1], [33, 1.6, 1], [37.6, -0.6, 1], [33.6, -5.8, 1], [24, 3.6]]);
    g.form(plank, 'coat', { cel: 2.4, line: 1.4, rim: 0, inside: () => g.flat(smooth([[10, 13], [21, 10.6], [36, -5], [38.6, -2.2], [23, 14], [12, 16.6]]), 'accent') });
    g.form(smooth([[4, -3.4, 1], [14, -0.8], [22, -4], [27.6, -9.6], [29.8, -18.6, 1], [37.6, -17, 1], [36.4, -7], [28.6, 3.4], [17.4, 9], [4, 8.8, 1]]), 'metal', { cel: 2.6, line: 1.4, inside: () => {
      g.line([[4, -0.4], [14.6, 1.8], [24, -1.6], [30.4, -8.6], [32.6, -16]], 1.1, { a: 0.4 }); g.line([[5, 6.6], [17, 7], [27, 2]], 1, { a: 0.3 });
    } });
    crack(g, svg('M13 3.4 Q21 3.6 27.4 -1 Q23.6 4.8 13 5.6 Z', [13, -1, 27.4, 5.6]));
    g.form(ellipse(32.8, -8, 2.1, 2.1), 'accent', { cel: 0.6, line: 1, rim: 0 });
    g.at(33.8, -14.8, -78, () => rope(g, -3.4, 3.4, 4.4));
    ctx.restore();
  }
  g.form(smooth([[-9, -4.6, 1], [0, -6], [9, -4.6, 1], [11, 9.4, 1], [0, 13], [-11, 9.4, 1]]), 'dark', { cel: 2, line: 1.3 });
  rope(g, -5, 5, 5.8);
  emblem(g, 0, 9.4, 7, 180, 'accent');
}

// ── Props ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Spyglass, held by its barrel, looking along +x. `out`: pulled apart or pushed together. */
function drawSpyglass(g, out) {
  const e = out ? -28 : -16;
  if (out) g.form(poly([[e, -2.8], [-15, -3], [-15, 3], [e, 2.8]]), 'strap', { cel: 1.4, line: 1.2 });
  g.form(poly([[out ? -18 : -14, -3.8], [-4, -4.2], [-4, 4.2], [out ? -18 : -14, 3.8]]), 'brass', { cel: 1.8, line: 1.2 });
  g.form(poly([[-7, -5.2], [14, -6], [14, 6], [-7, 5.2]]), 'strap', { cel: 2.4, line: 1.2 });
  g.form(poly([[e - 3, -4.2], [e + 1, -3.6], [e + 1, 3.6], [e - 3, 4.2]]), 'brass', { cel: 1.4, line: 1.2 });
  g.form(smooth([[12, -7, 1], [17, -7.6, 1], [18.2, 0], [17, 7.6, 1], [12, 7, 1]]), 'brass', { cel: 2.2, line: 1.2 }); g.shine([[-4, -3], [10, -3.6]], 1.3, { a: 0.5 });
}
/** The hat in her hand, held by the crown: the origin is where the fingers are, the brim lies across the arm. */
const drawHatOff = g => g.at(17, 2, 94, () => g.at(0, 30, 0, () => {
  g.at(-13, -39, 196, () => { for (const [x, k] of [[56, 0.7], [44, 0.92], [32, 1], [20, 0.86]]) g.at(x, 0, 0, () => drawBarb(g), k); g.form(smooth([[0, -1.6], [20, -4.4], [50, -4], [72, 0, 1], [50, 5], [20, 5]]), 'plume', { cel: 1.4, rim: 0 }); g.flat(smooth([[0, -0.8], [56, 0, 1], [0, 1]]), 'fringe'); });
  drawHat(g);
}));

/** Her sea chest: brass corners and the flag of a ship that is merely elsewhere. The origin is the sole of the foot that stands on it. */
function drawChest(g) {
  g.form(poly([[-33, 11], [37, 11], [35, 33], [-31, 33]]), 'strap', { cel: 6, line: 1.5 });
  g.form(smooth([[-34, 12.6, 1], [-32.4, 4], [-27, 0], [30, 0], [36, 4], [38, 12.6, 1]]), 'strap', { cel: 4, line: 1.5 });
  for (const x of [-26, 20.6]) { g.form(smooth([[x, 33, 1], [x - 0.4, 12], [x + 2, 0.4, 1], [x + 7.4, 0.4, 1], [x + 9, 12], [x + 8, 33, 1]]), 'brass', { cel: 2.4, line: 1.3, rim: 0 }); for (const y of [5.6, 17, 27]) g.flat(ellipse(x + 4.4, y, 1.2, 1.2), g.ink, 0.8); }
  g.form(poly([[-34.6, 9.6], [38.6, 9.6], [38.2, 13.4], [-34.2, 13.4]]), 'brass', { cel: 1.2, line: 1.3, rim: 0 });
  g.form(smooth([[-7, 6.6], [10, 6.6], [11.6, 14], [9.6, 23], [1.6, 27], [-6.4, 23], [-8.4, 14]]), 'trim', { cel: 2.2, line: 1.4 });
  g.form(smooth([[-4.4, 9], [7.6, 9], [8.8, 14.4], [7.2, 21], [1.6, 24], [-4, 21], [-5.6, 14.4]]), 'hat', { cel: 0, volume: 0, rim: 0, line: 1 });
  emblem(g, 1.6, 16, 6.2, 0);
}
/** The wheel of her ship. It is not there, strictly speaking. */
function drawWheel(g) {
  const { ctx } = g, ring = (r, w, c) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(0, 0, r, 0, PI * 2); ctx.stroke(); }, glow = tint(g.P.ghost, 0.55);
  for (const [w, c] of [[8.4, g.P.ghost], [4.6, glow]]) { for (let i = 0; i < 8; i++) g.at(0, 0, i * 45, () => { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(-w * 0.3, -30.5 - w * 0.2, w * 0.6, 30, w * 0.3); ctx.fill(); }); ring(20, w, c); ring(6.5, w * 0.8, c); }
}
/** The rope of her anchor, up and out of the picture. A part of its own: in one picture with the flukes it would be mostly empty memory.
 * Drawn around its own middle, HAWSER above the sole (the baker finds nothing that lies completely off the origin). */
const HAWSER = 156;
function drawHawser(g) {
  g.form(poly([[-2.6, -60], [2.6, -60], [2.8, 60], [-2.8, 60]]), 'rope', { cel: 1.6, line: 0, rim: 0 });
  for (let y = -56; y < 58; y += 6) g.line([[-2.6, y + 3], [2.6, y]], 1, { ends: [0.8, 0.8], a: 0.6 });
}
/** The anchor she comes aboard on. The origin is the sole on its crown. */
function drawAnchor(g) {
  g.form(ellipse(0, -88, 9, 9), 'trim', { cel: 2, line: 1.5 }); g.flat(ellipse(0, -88, 4.6, 4.6), g.ink);
  const half = [[0, 16, 1], [13, 11], [28, 0], [36, -14], [43.4, -12, 1], [38, -34, 1], [21.4, -19, 1], [27, -16.4], [18, -5], [4.6, 1.4]];
  union(g, [poly([[-4, -80], [4, -80], [5, 4], [-5, 4]]), smooth([...half, ...half.slice(1).reverse().map(([x, y, k]) => (k ? [-x, y, 1] : [-x, y]))])], 'trim', { line: 1.5, cel: 2.4 });
  g.form(smooth([[-22, -70], [-18, -74], [0, -72], [18, -74], [22, -70], [18, -65.6], [0, -67], [-18, -65.6]]), 'strap', { cel: 1.8, line: 1.4 });
}

// ── Acting ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const { PI, abs, atan2, cos, max, min, sin, sqrt } = Math;
const RAD = PI / 180;
const wrap = a => { a %= 2 * PI; return a > PI ? a - 2 * PI : a < -PI ? a + 2 * PI : a; };
const mixed = (a, b, k) => a + (b - a) * k;
const smoothstep = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/**
 * The shapes her braids like, per mood: direction of every segment from the root to the tip, 0 forward, 90 down, 180 back, 270 up. `pull`: how
 * firmly they hold it, `sway` degrees of the wave that runs through them, `beat` its speed.
 */
const BRAIDS = {
  neutral: { near: [128, 114, 102, 100, 122, 166, 226], far: [112, 102, 94, 96, 120, 166, 222], lock: [116, 108, 96, 74, 30, -30], pull: 0.2, sway: 9, beat: 0.05 },
  effort: { near: [196, 206, 200, 182, 150, 104, 50], far: [214, 224, 216, 196, 160, 112, 56], lock: [124, 130, 140, 156, 180, 210], pull: 0.3, sway: 6, beat: 0.22 },
  hurt: { near: [150, 136, 118, 104, 96, 90, 88], far: [136, 122, 106, 96, 92, 90, 90], lock: [104, 98, 94, 90, 90, 90], pull: 0.05, sway: 4, beat: 0.3 },
  ko: { near: [120, 110, 100, 94, 92, 90, 90], far: [110, 100, 94, 92, 90, 90, 90], lock: [100, 94, 90, 90, 90, 90], pull: 0, sway: 0, beat: 0 },
  happy: { near: [150, 128, 104, 70, 10, 300 - 360, 220 - 360], far: [134, 116, 94, 60, 0, -70, -140], lock: [116, 106, 88, 48, -20, -90], pull: 0.26, sway: 14, beat: 0.2 },
};
/** Coat-tails at rest; in flight, degrees away from the direction in which the air blows. */
const TAILS = { near: [138, 120, 108, 108, 126, 152], far: [124, 106, 96, 97, 114, 140], flightN: [-40, -22, -12, -6, -2, 4], flightF: [-14, 6, 16, 16, 10, 4] };
/**
 * What the braids do when the clip gives them a part (see PROPS in the clips). Directions as above; `c` beats between -1 and 1.
 *   clap   behind her back they rise and applaud. Somebody has to
 *   back   the same, but below the brim, when the hat is on
 *   scope  one of them goes up behind the hat like a periscope: it knows where the ship is
 */
const GESTURES = {
  clap: { near: [[232, 246, 262, 280, 300, 320, 336], [0, 0, 2, 9, 18, 26, 32]], far: [[304, 290, 276, 262, 246, 228, 212], [0, 0, -2, -9, -18, -26, -32]], beat: 0.44 },
  back: { near: [[164, 172, 184, 200, 216, 230, 242], [0, 0, 2, 7, 13, 19, 24]], far: [[206, 202, 194, 180, 164, 150, 138], [0, 0, -2, -7, -13, -19, -24]], beat: 0.44 },
  scope: { near: [[222, 258, 272, 271, 270, 300, 356], [0, 1, 2, 3, 4, 8, 14]], far: null, beat: 0.09 },
};
const PLUME = { neutral: [212, 200, 186, 172, 164, 172], effort: [196, 190, 184, 180, 178, 182], hurt: [196, 176, 152, 128, 112, 104], ko: [190, 168, 146, 126, 110, 100], happy: [226, 216, 202, 186, 172, 176] };

/**
 * Braids, plume and coat-tails act. This item has no picture of its own. It steps in behind the physics of the chains and bends them toward the
 * shape they have in mind: braids hang in lazy S-curves and give away what she feels, the coat-tails follow her speed like a wake.
 */
class Acting {
  constructor() {
    this.mood = 'neutral'; this.part = null; this.wired = false;
    this.speed = 0; this.flow = 0; this.wind = 150;              // how fast she is, how much of that shows, and where the air blows (degrees)
    this.sole = NaN; this.low = NaN; this.level = 0; this.floor = NaN;
    this.goal = new Float64Array(8);
    /** Eased shapes, so that a change of mood travels through a braid instead of snapping. */
    this.ease = { braidN: Float64Array.from(BRAIDS.neutral.near), braidF: Float64Array.from(BRAIDS.neutral.far), lock: Float64Array.from(BRAIDS.neutral.lock), plume: Float64Array.from(PLUME.neutral) };
    this.pull = 0.2;
  }

  build(f) {
    this.mood = BRAIDS[f.face] ? f.face : 'neutral'; this.part = bareheaded(f) ? GESTURES.clap : encore(f) ? GESTURES.back : onGlass(f) ? GESTURES.scope : null;
    if (!this.wired) this.wire(f);
  }
  ink() {}
  fill() {}

  /** The floor is where the lower sole has kept its height for a moment. */
  stand(near, far) {
    const low = max(near, far);
    this.level = abs(low - this.low) >= 1.9 ? 0 : this.level + (Number.isNaN(this.low) ? 6 : 1);
    this.low = low;
    if (this.level >= 6) this.floor = low; else if (low > this.floor + 4) this.floor = NaN;
  }

  /** Turn every segment of a chain toward `goal`, root first. `k0`, `k1`: how firmly at the root and at the tip. */
  bend(c, face, scale, k0, k1) {
    const { x, y, px, py, n } = c, len = c.spec.len * scale;
    let ox = x[0], oy = y[0];
    for (let i = 1; i <= n; i++) {
      const a = atan2(y[i] - oy, (x[i] - ox) * face), b = a + wrap(this.goal[i - 1] * RAD - a) * (k0 + (k1 - k0) * (i - 1) / (n - 1));
      ox = x[i]; oy = y[i];
      const nx = x[i - 1] + cos(b) * len * face, ny = y[i - 1] + sin(b) * len, mx = nx - x[i], my = ny - y[i];
      x[i] = nx; y[i] = ny; px[i] += mx * 0.86; py[i] += my * 0.86;
    }
  }
  /** Nothing hangs through the floor. */
  clear(c, room) {
    const floor = this.floor - room;
    for (let i = 1; i <= c.n; i++) if (c.y[i] > floor) { c.y[i] = c.py[i] = floor; c.px[i] += (c.x[i] - c.px[i]) * 0.5; }
  }

  wire(f) {
    this.wired = true;
    const hook = (name, after, before) => {
      const c = f.chain(name).chain, step = c.update;
      c.spec.stiff = c.spec.stiffTip = 0; // from here on the shape is made in bend()
      c.update = (rx, ry, angle, face, scale, wind, tick) => { before?.(c.spec, rx - c.x[0], ry - c.y[0], ry, face); step.call(c, rx, ry, angle, face, scale, wind, tick); after?.(c, face, scale, angle, tick); };
    };
    hook('soleN', null, (s, vx, vy, y) => { this.sole = y; });
    hook('soleF', null, (s, vx, vy, y) => this.stand(this.sole, y));

    // Speed first: the tails come before the braids in the list of chains.
    const tail = (shape, flight, phase) => (c, face, scale, angle, t) => {
      const k = this.flow;
      for (let i = 0; i < c.n; i++) this.goal[i] = mixed(shape[i] + angle * 0.5 + 3 * sin(t * 0.05 + phase - i * 0.6), this.wind + flight[i] + angle * 0.2 + (3 + 3.4 * i) * sin(t * 0.42 + phase - i * 1.05), k);
      this.bend(c, face, scale, mixed(0.16, 0.22, k), mixed(0.05, 0.12, k)); this.clear(c, 7);
    };
    hook('tailN', tail(TAILS.near, TAILS.flightN, 0), (s, vx, vy, y, face) => {
      const speed = this.speed = sqrt(vx * vx + vy * vy), want = min(1, max(0, speed - 1.8) / 5.5);
      // The air comes from where she goes. It swings around behind her back (180) and never all the way up, or it would hide there.
      if (speed > 2) { let a = atan2(-vy, -vx * face) / RAD; if (a < -60) a += 360; this.wind += (min(238, max(75, a)) - this.wind) * 0.22; }
      this.flow += (want - this.flow) * (want > this.flow ? 0.28 : 0.12);
      s.gravity = mixed(0.6, 0.16, this.flow); s.drag = speed > 4 ? 0.1 : 0.16;
    });
    hook('tailF', tail(TAILS.far, TAILS.flightF, 1.6), s => { s.gravity = mixed(0.6, 0.16, this.flow); s.drag = this.speed > 4 ? 0.1 : 0.16; });

    const braid = (name, key, phase) => (c, face, scale, angle, t) => {
      const m = BRAIDS[this.mood], shape = m[key], now = this.ease[name], k = this.flow * (key === 'lock' ? 0.5 : 0.85), turned = abs(wrap(angle * RAD)) / RAD, rel = mixed(0.55, 1, smoothstep((turned - 25) / 45)) * angle;
      const act = this.part?.[key];
      if (act) {
        const beat = sin(t * this.part.beat);
        for (let i = 0; i < c.n; i++) { now[i] += (act[0][i] - now[i]) * 0.14; this.goal[i] = now[i] + act[1][i] * beat; }
        this.bend(c, face, scale, 0.46, 0.4); return;
      }
      for (let i = 0; i < c.n; i++) {
        now[i] += (shape[i] - now[i]) * (0.16 - 0.012 * i);
        this.goal[i] = mixed(now[i] + rel + m.sway * sin(t * m.beat + phase - i * 0.8), this.wind - 4 + angle * 0.2 + (3 + 3.4 * i) * sin(t * 0.36 + phase - i), k);
      }
      const pull = this.pull += (m.pull - this.pull) * 0.06;
      if (pull > 0.01) this.bend(c, face, scale, mixed(pull * 1.3, 0.22, k), mixed(pull * 1.15, 0.14, k));
      this.clear(c, 5);
    };
    const hang = s => { s.gravity = mixed(this.mood === 'hurt' || this.mood === 'ko' ? 0.6 : 0.3, 0.14, this.flow); };
    hook('braidN', braid('braidN', 'near', 0), hang); hook('braidF', braid('braidF', 'far', 1.7), hang); hook('lock', braid('lock', 'lock', 0.6), hang);
    hook('plume', (c, face, scale, angle, t) => {
      const shape = PLUME[this.mood], now = this.ease.plume;
      for (let i = 0; i < c.n; i++) { now[i] += (shape[i] - now[i]) * 0.14; this.goal[i] = now[i] + angle + 2.4 * sin(t * 0.07 - i * 0.7) + this.flow * 4 * sin(t * 0.5 - i * 0.9); }
      this.bend(c, face, scale, 0.5, 0.24);
    });
  }
}
const acting = { make: () => new Acting() };
/**
 * The hat. At speed the air gets under the brim: the wave in front rises, and the whole brim flaps around the crown. The finished picture is
 * sheared and stretched a little, nothing is drawn twice.
 */
const hat = { make: s => {
  const it = part('hat', { when: hatted }).make(s), { build } = it, captain = s.groups.back.find(i => i instanceof Acting);
  it.build = f => {
    build.call(it, f);
    const k = captain.flow;
    if (!it.baked || k < 0.02) return;
    const { m } = it, beat = f.tick * 0.62, tilt = -k * (0.035 + 0.05 * sin(beat)), grow = 1 + k * 0.08 * sin(beat + 1.9), lift = 30 * (grow - 1);
    m[4] += m[2] * lift; m[5] += m[3] * lift;
    m[0] += m[2] * tilt; m[1] += m[3] * tilt; m[2] *= grow; m[3] *= grow;
  };
  return it;
} };

// ── Switches. A pose has no channel for props, so the stretch of the weapon lends a hand; the values are in src/anim/clips/oriane.js ─────────────

const prop = (...values) => f => values.some(v => abs(f.stretch - v) < 6e-5);
const bareheaded = prop(PROPS.hat), encore = prop(PROPS.encore), hatted = f => !bareheaded(f), onGlass = prop(PROPS.glass, PROPS.glassN);
/** A soft form that is only there while `when` says so. */
const only = (when, item) => ({ make: s => {
  const it = item.make(s), { build, ink, fill } = it; let on = false;
  it.build = f => { on = when(f); if (on) build.call(it, f); };
  it.ink = (p, width, paint, layer) => { if (on) ink.call(it, p, width, paint, layer); };
  it.fill = (p, f) => { if (on) fill.call(it, p, f); };
  return it;
} });
/** The phantom wheel stands in front of her, seen from the side. `stretch` tells how far it is turned: 1.006 to 1.007 is a third of a turn. */
const wheel = { make: s => {
  const it = part('wheel', { bone: 'hips', when: f => f.stretch > HELM - 2e-5 && f.stretch < HELM + 0.00102, alpha: f => 0.58 + 0.1 * sin(f.tick * 0.11) }).make(s), { build } = it;
  it.build = f => {
    build.call(it, f);
    if (!it.baked) return;
    const { m } = it, a = ((f.stretch - HELM) * 1000 - 0.5) * 120 * RAD, k = f.scale * 1.2, flat = 0.5;
    m[0] = cos(a) * flat * k; m[1] = sin(a) * k; m[2] = -sin(a) * flat * k; m[3] = cos(a) * k; m[4] = 28; m[5] = -80;
  };
  return it;
} };
/** Where the anchor of her entrance touches down, wu behind her, and how far the ship pulls it up again. */
const MOORING = -46, HAUL = 420;
/** The anchor and its rope: first it carries the brass boot, then it stays where it landed, then it goes home. It never tilts with the foot. */
const moored = (name, up = 0) => ({ make: s => {
  const it = part(name, { bone: 'footN', y: 6, when: f => prop(PROPS.anchor)(f) || (f.stretch > RISE - 2e-5 && f.stretch < RISE + 0.00102) }).make(s), { build } = it;
  it.build = f => {
    build.call(it, f);
    if (!it.baked) return;
    const { m } = it, u = max(0, (f.stretch - RISE) * 1000), k = f.scale;
    m[0] = m[3] = k; m[1] = m[2] = 0;
    if (f.stretch > RISE - 2e-5) { m[4] = MOORING; m[5] = -16 * k - u * HAUL; }
    m[5] -= up * k;
  };
  return it;
} });

// ── Assembly ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Layers that lie inside another one need no outer contour of their own. `more`: those that do, besides the first. */
const inner = (item, more = []) => ({ make: s => { const it = item.make(s), shapes = [0, ...more].map(i => it.layers[i].c); it.ink = (p, width, paint) => { for (let i = 0; i < shapes.length; i++) p.grow(shapes[i], width, paint); }; return it; } });

const braid = (chain, far, k) => inner(strand(chain, {
  color: 'tent', far, line: far ? 0 : 1.4, cap: ['round', 'round'], w: [[0, 5.6 * k], [0.25, 6.2 * k], [0.55, 5 * k], [0.8, 3.6 * k], [1, 2.2 * k]],
  layers: [{ u: [0.15, 1], color: 'belly', cap: ['round', 'round'], w: [[0.15, 0.2, 3.4 * k], [0.5, 0.2, 3.6 * k], [0.8, 0.2, 2.7 * k], [1, 0.6, 1.8 * k]], rim: 0 }],
}));
const rings = (chain, side, at) => at.map(([i, scale]) => part('ring', { bone: `~${chain}:${i}`, x: 3, side, scale }));

/** Coat-tail: gold piping all around, dark cloth, and the lining where it turns over. Broad and round at the end, like a wave that runs out. */
const tail = (chain, far) => inner(strand(chain, {
  color: 'trim', far, line: far ? 0 : 1.5, cap: ['round', 'round'], cel: 0.3, rim: 0, w: [[0, 6, 7], [0.2, 8, 8.6], [0.5, 10, 11], [0.8, 10.6, 13], [0.94, 8.4, 11.6], [1, 6.4, 9.6]],
  layers: [
    { u: [0, 1], color: 'coat', cap: ['round', 'round'], w: [[0, 5.8, 6.8], [0.2, 6.6, 7.2], [0.5, 8.4, 9.4], [0.8, 8.8, 11.2], [0.94, 6.2, 9.4], [1, 3.4, 6.4]], rim: 0, line: far ? 0 : 1.1 },
    { u: [0, 1], color: 'lining', cap: ['round', 'round'], w: [[0, -0.4, 5.8], [0.3, -1, 7], [0.6, -3, 9.6], [0.8, -4.6, 11], [0.94, -4, 9.2], [1, -2.6, 6]], rim: 0, line: 1.2 },
  ],
}));

/** The far arm does without rim light and fine lines: it lies in shadow, and nobody misses them. */
const arm = side => { const near = side === 'N'; return inner(limb('arm', side, [
  { color: 'coat', u: [0, 0.82], w: [[0, 7.4], [0.2, 7.2], [0.5, 6.2], [0.82, 6.6]], cap: ['round', 'flat'], line: near ? 1.5 : 0, shine: [0.1, 0.3, 2] },
  { color: 'lace', u: [0.82, 1.03], w: [[0.82, 5], [0.95, 6.6], [1.03, 7.4]], cap: ['flat', 'flat'], line: 1.3, rim: 0 },
  { color: 'lining', u: [0.6, 0.9], w: [[0.6, 7.6], [0.9, 9.4]], cap: ['flat', 'flat'], line: 1.4, rim: near ? undefined : 0 },
  { color: 'trim', u: [0.84, 0.91], w: [[0.84, 9.2], [0.91, 9.8]], cap: ['flat', 'flat'], line: near ? 1.2 : 0, rim: 0 },
]), [1, 2]); };
const leg = side => limb('leg', side, [
  { color: 'breeches', u: [0, 0.84], w: [[0, 10, 10.8], [0.2, 9.4, 9.8], [0.42, 6.8, 6.4], [0.5, 6.2, 5.6], [0.62, 5.6, 6.4], [0.84, 4.8, 5.2]], line: 1.4, cap: ['round', 'flat'] },
  ...(side === 'F' ? [{ color: 'bootF', u: [0.56, 1], w: [[0.56, 6.8, 7], [0.74, 6, 7], [1, 5, 5]], cap: ['flat', 'flat'], line: 1.4 }, { color: 'cuffF', u: [0.54, 0.66], w: [[0.54, 8.6, 9], [0.66, 7.6, 8]], cap: ['flat', 'flat'], line: 1.4, rim: 0 }] : [{ color: 'strap', u: [0.66, 1], w: [[0.66, 6.4, 6.8], [1, 6, 6.4]], cap: ['flat', 'flat'], line: 1.4 }]),
]);

/** Far side: a tall leather boot. */
const boot = [
  blob({ color: 'bootF', far: true, depth: 9, points: [
    { at: 'shinF', x: 16, y: 5.6 }, { at: 'shinF', x: 16, y: -5.4 }, { at: 'footF', x: 6.6, y: -4 }, { at: 'toeF', x: 1.6, y: -4.8 }, { at: 'toeF', x: 8, y: -1.8 }, { at: 'toeF', x: 10, y: 1.8 },
    { at: 'toeF', x: 1, y: 2.7 }, { at: 'footF', x: 2, y: 4 }, { at: 'footF', x: -4, y: 6 }, { at: 'footF', x: -8.4, y: 6, sharp: 1 }, { at: 'footF', x: -7.6, y: -1 } ] }),
  blob({ color: 'soleF', far: true, depth: 3, rim: 0, line: 1.2, points: [
    { at: 'footF', x: -8.4, y: 2.4 }, { at: 'footF', x: -3.4, y: 2.8 }, { at: 'footF', x: 2, y: 3.6 }, { at: 'toeF', x: 0, y: 0.8 }, { at: 'toeF', x: 10.4, y: 0.8 }, { at: 'toeF', x: 9.6, y: 3.2, sharp: 1 }, { at: 'toeF', x: 0, y: 3.2 }, { at: 'footF', x: -2, y: 6.4, sharp: 1 }, { at: 'footF', x: -8.6, y: 6.4, sharp: 1 } ] }),
];
/** Near side: the brass diving boot. It is twice as big as a boot should be, and it clanks. */
const diver = [
  blob({ color: 'brass', depth: 13, points: [
    { at: 'shinN', x: 15, y: 8.4 }, { at: 'shinN', x: 15, y: -8 }, { at: 'footN', x: 9, y: -6.4 }, { at: 'toeN', x: 2, y: -9 }, { at: 'toeN', x: 10, y: -6.6 }, { at: 'toeN', x: 14, y: -1 }, { at: 'toeN', x: 12, y: 2.4 },
    { at: 'toeN', x: 1, y: 2.7 }, { at: 'footN', x: 2, y: 6 }, { at: 'footN', x: -8.6, y: 6 }, { at: 'footN', x: -11, y: 0 } ] }),
  blob({ color: 'brass2', depth: 8, line: 1.4, rim: 0, points: [
    { at: 'toeN', x: 2.6, y: -8.8 }, { at: 'toeN', x: 10, y: -6.6 }, { at: 'toeN', x: 14, y: -1 }, { at: 'toeN', x: 12, y: 2.4 }, { at: 'toeN', x: 3.4, y: 1.6 }, { at: 'toeN', x: 5, y: -3.4 } ] }),
  blob({ color: 'lead', depth: 4, rim: 0, line: 1.3, points: [
    { at: 'footN', x: -11.4, y: 1.6 }, { at: 'footN', x: 1, y: 2 }, { at: 'toeN', x: 0, y: -0.8 }, { at: 'toeN', x: 14.8, y: -0.6 }, { at: 'toeN', x: 13.6, y: 3.4, sharp: 1 }, { at: 'toeN', x: 0, y: 3.4 }, { at: 'footN', x: 2, y: 6.6 }, { at: 'footN', x: -10.6, y: 6.6, sharp: 1 } ] }),
];

export default {
  palettes: [
    { // High Tide: noon, flags out
      skin: '#3DBFB2', belly: '#A6EBD4', freckle: '#12767E', fin: '#4FD0C0', tent: '#1C8A96', blush: '#F0806A', lips: '#E2504C', makeup: '#F08A5C', iris: '#B85A12', iris2: '#FFC545', pearl: '#FFF6E6', coat: '#2F4190', trim: '#FFC24D', fringe: '#E39A34', lining: '#D9473F', hat: '#27347C',
      coral: '#FF8068', plume: '#FFF4DC', lace: '#FFF9EA', vest: '#FFE9BE', breeches: '#F3E3C2', boot: '#74402F', cuff: '#A65B3C', sole: '#3B2338', strap: '#7A4534', brass: '#EDAA3E', brass2: '#FFCB62', lead: '#4C5580', rope: '#E8CB92',
      ghost: '#22C2C0',
      weapon: { lance: { metal: '#CFE3EE', dark: '#7A4534', accent: '#FFC24D', glow: '#5FF2DC' }, bow: { metal: '#C98B57', dark: '#5B3440', accent: '#FFC24D', glow: '#FFE7A6' } },
    },
    { // Red Tide: the evening the lamps on deck were lit and nobody went below
      skin: '#F28A70', belly: '#FFD9B8', freckle: '#B23A4C', fin: '#FFA98A', tent: '#B32E4C', blush: '#D93A5C', lips: '#8E1B46', makeup: '#6B2358', iris: '#0F7F86', iris2: '#4FE0CC', pearl: '#FFF1DE', coat: '#8A1F3E', trim: '#FFD98E', fringe: '#E5A65C', lining: '#3B1B45', hat: '#5E1636',
      coral: '#FFF0DA', plume: '#FF6E55', lace: '#FFEFD9', vest: '#F6CFA4', breeches: '#5C2B55', boot: '#33183A', cuff: '#6B2E4C', sole: '#200F26', strap: '#5B2433', brass: '#D98B4A', brass2: '#F5B36C', lead: '#4B3A5C', rope: '#E9C79C',
      ghost: '#FF6656',
      weapon: { lance: { metal: '#F2DCD2', dark: '#4A2030', accent: '#FFD98E', glow: '#FF7A66' }, bow: { metal: '#9C4A3C', dark: '#33183A', accent: '#FFD98E', glow: '#FFD9A0' } },
    },
    { // Abyss: down where everything brings its own light
      skin: '#B4A2EA', belly: '#E4DAFF', freckle: '#4ADCFF', fin: '#8FE9FF', tent: '#5A489F', blush: '#7F6BF0', lips: '#5C2E96', makeup: '#3FC3F0', iris: '#0E6FA6', iris2: '#7DF3FF', pearl: '#DFFBFF', coat: '#262145', trim: '#6FE3F5', fringe: '#3A9DC4', lining: '#1F6E9C', hat: '#1E1A3A',
      coral: '#5CE6FF', plume: '#8C7BE2', lace: '#DAD6F7', vest: '#453C75', breeches: '#4A4080', boot: '#1F1B38', cuff: '#37306A', sole: '#141128', strap: '#37306A', brass: '#7F93BE', brass2: '#AFC3E6', lead: '#2B2B52', rope: '#A9B4DA',
      ghost: '#4ADCFF',
      weapon: { lance: { metal: '#B9C6E8', dark: '#2B2650', accent: '#6FE3F5', glow: '#7DF3FF' }, bow: { metal: '#574A8E', dark: '#1E1A3A', accent: '#6FE3F5', glow: '#B8F6FF' } },
    },
    { // Lagoon: shore leave in dress whites
      skin: '#86DDB6', belly: '#E2FBDD', freckle: '#E07A3C', fin: '#B4F0CE', tent: '#2FA98C', blush: '#FF8A5C', lips: '#E8603A', makeup: '#FFA24A', iris: '#7A3FB0', iris2: '#D69BFF', pearl: '#FFF6E6', coat: '#FBF3E2', trim: '#FF9A36', fringe: '#E27A24', lining: '#FF8A38', hat: '#FFF6E4',
      coral: '#FF6F5E', plume: '#FFB84A', lace: '#FFFFFF', vest: '#2F8C94', breeches: '#2C6A80', boot: '#A0502E', cuff: '#D07A3E', sole: '#4A2436', strap: '#8A4A34', brass: '#F2B34A', brass2: '#FFD57A', lead: '#3E6478', rope: '#F0D7A0',
      ghost: '#FFA03C',
      weapon: { lance: { metal: '#E6F4F0', dark: '#B5673A', accent: '#FF9A36', glow: '#FFC45C' }, bow: { metal: '#E9B878', dark: '#8A4A34', accent: '#FF9A36', glow: '#FFF0B0' } },
    },
  ].map(p => ({ ...p, bootF: shade(p.boot, 0.36), cuffF: shade(p.cuff, 0.3), soleF: shade(p.sole, 0.3) })), // dark leather needs help to fall back
  chains: {
    // Two threads that hold nothing: they tell the cloth where her soles are. Then the tails, which measure her speed, then everything that uses it.
    soleN: { bone: 'toeN', y: 2.7, n: 1, len: 1, gravity: 0, wind: 0 }, soleF: { bone: 'toeF', y: 2.7, n: 1, len: 1, gravity: 0, wind: 0 },
    tailN: { bone: 'hips', x: -8, y: -8, yaw: 4, n: 6, len: 9.8, angle: 130, curl: -2, stiff: 0.09, stiffTip: 0.04, gravity: 0.6, drag: 0.16, wind: 0.6 },
    tailF: { bone: 'hips', x: -6, y: -8, yaw: -4, n: 6, len: 10, angle: 114, curl: -2, stiff: 0.09, stiffTip: 0.04, gravity: 0.6, drag: 0.16, wind: 0.6 },
    plume: { bone: 'head', x: -13, y: -39, n: 6, len: 11.4, angle: 212, curl: -9, stiff: 0.5, stiffTip: 0.3, gravity: 0.1, drag: 0.22, wind: 0.6 },
    braidF: { bone: 'head', x: -13, y: 5, n: 7, len: 10, angle: 104, curl: 8, stiff: 0.2, stiffTip: 0.16, gravity: 0.3, drag: 0.15, wind: 0.5 },
    braidN: { bone: 'head', x: -18, y: 3, n: 7, len: 11, angle: 112, curl: 9, stiff: 0.2, stiffTip: 0.16, gravity: 0.3, drag: 0.15, wind: 0.5 },
    lock: { bone: 'head', x: -14, y: -5, n: 6, len: 7.6, angle: 116, curl: -16, stiff: 0.24, stiffTip: 0.2, gravity: 0.3, drag: 0.15, wind: 0.5 },
  },
  parts: {
    head: { bone: 'head', draw: drawHead },
    nape: { bone: 'head', draw: drawNape },
    temple: { bone: 'head', inkless: true, draw: drawTemple },
    fin: { bone: 'head', draw: drawFin },
    face: { bone: 'head', variants: 'face', inkless: true, turn: 3, draw: drawFace },
    lids: { bone: 'head', variants: 'face', inkless: true, turn: 3, draw: drawLids },
    crown: { bone: 'head', draw: drawCrown },
    hat: { bone: 'head', draw: drawHat }, hatOff: { draw: drawHatOff },
    glass: { rot: 90, y: 7, draw: g => drawSpyglass(g, true) }, glassShut: { rot: 90, y: 5, draw: g => drawSpyglass(g, false) },
    chest: { bone: 'footN', y: 6, draw: drawChest }, anchor: { draw: drawAnchor }, hawser: { draw: drawHawser }, wheel: { inkless: true, draw: drawWheel },
    hand: { variants: 'hand', draw: drawHand },
    epaulette: { swing: 0.4, y: -1, draw: drawEpaulette },
    jabot: { bone: 'neck', wrap: { r: 6, az: 30 }, y: 3, draw: drawJabot },
    collar: { bone: 'neck', draw: drawCollar },
    buckle: { bone: 'hips', wrap: { r: 9, az: 42 }, y: -8, draw: drawBuckle },
    ring: { draw: drawRing }, barb: { draw: drawBarb },
    bolts: { bone: 'shinN', x: 11, draw: drawBolts },
  },
  groups: [
    { id: 'back', items: [acting, braid('braidF', true, 0.92), ...rings('braidF', 'F', [[1, 0.94], [3, 0.8]])] },
    { id: 'anchor', items: [moored('hawser', HAWSER), moored('anchor')] },
    { id: 'chest', items: [part('chest', { when: f => bareheaded(f) || encore(f) })] },
    { id: 'tailF', items: [tail('tailF', true)] },
    { id: 'armF', items: [arm('F'), part('epaulette', { bone: 'armF', side: 'F' }), part('hand', { bone: 'handF', side: 'F' })] },
    { id: 'legF', items: [leg('F'), ...boot] },
    { id: 'legN', items: [trunk([{ color: 'breeches', rim: 0, cel: 0.2, w: [[-0.24, 7, 8, 9], [-0.06, 9.6, 10.6, 13], [0.2, 8, 8, 10.4]], cap: ['round', 'flat'] }]), leg('N'), ...diver, part('bolts')] },
    { id: 'tailN', items: [tail('tailN', false)] },
    { id: 'body', items: [
      trunk([
        { color: 'coat', w: [[-0.16, 10.4, 11.6, 14.8], [0.02, 9.8, 10.4, 13.2], [0.24, 7.4, 7.6, 10], [0.5, 10.6, 8.4, 12.4], [0.7, 12.2, 8.8, 13.4], [0.88, 9, 8.6, 12.2], [1, 5.2, 6, 7.4]], cap: ['flat', 'round'], line: 1.5,
          panels: [{ az: [-30, 40], u: [0.2, 0.85], color: 'vest', line: 1.4 }, { az: [38, 62], u: [0.38, 0.85], color: 'lining', line: 1.3 }] },
        { color: 'lining', u: [0.08, 0.24], w: [[0.08, 9.8, 10.2, 13.2], [0.24, 8.2, 8.4, 11]], cap: ['flat', 'flat'], line: 1.4, rim: 0, cel: 0.26 },
      ]),
      part('buckle'), part('collar'), part('jabot'),
    ] },
    { id: 'head', items: [
      ...[[4, 0.7], [3, 0.92], [2, 1], [1, 0.86]].map(([i, scale]) => part('barb', { bone: `~plume:${i}`, scale, when: hatted })),
      only(hatted, inner(strand('plume', { color: 'plume', line: 0, w: [[0, 1.4], [0.25, 3.4, 4.4], [0.6, 3.6, 5], [0.85, 3, 4], [1, 1.2]], cap: ['round', 'point'], rim: 0, layers: [{ u: [0, 0.8], color: 'fringe', cap: ['round', 'point'], w: [[0, 1.2], [0.8, 0.5]], rim: 0, cel: 0 }] }))),
      part('nape'), braid('braidN', false, 1), ...rings('braidN', 'N', [[1, 1.04], [3, 0.9]]), part('head'), part('face'),
      eyes({ turn: 3, color: 'iris', shine: 0, list: [{ x: 1.2, y: -0.6, r: 5.5, w: 0.9, reach: 0.9 }, { x: 14.7, y: -0.8, r: 5.1, w: 0.56, reach: 0.6 }] }),
      eyes({ turn: 3, color: 'iris2', shine: 0, list: [{ x: 1.2, y: 1.3, r: 3.4, w: 1.1, reach: 0.9 }, { x: 14.7, y: 1.1, r: 3.1, w: 0.72, reach: 0.6 }] }),
      eyes({ turn: 3, shine: 0.46, list: [{ x: 1.4, y: -0.6, r: 3, w: 0.9, reach: 1.1 }, { x: 14.9, y: -0.8, r: 2.8, w: 0.6, reach: 0.8 }] }),
      part('lids'), part('crown', { when: bareheaded }), part('temple'), part('fin'), strand('lock', { color: 'tent', line: 1.4, w: [[0, 4], [0.25, 4.6], [0.6, 3.8], [0.85, 2.8], [1, 1.9]], cap: ['round', 'round'] }), part('ring', { bone: '~lock:2', x: 2, scale: 0.8 }), hat,
    ] },
    { id: 'brim', items: [part('glass', { bone: 'handF', when: prop(PROPS.glass) }), part('glassShut', { bone: 'handF', when: prop(PROPS.glassShut) }), part('hand', { bone: 'handF', side: 'F', when: f => f.farArm > 0.5 && f.offHand < 0.5 })] }, // one hand for the hat
    { id: 'wheel', items: [wheel] },
    { id: 'armN', items: [part('hatOff', { bone: 'handN', when: bareheaded }), part('glass', { bone: 'handN', when: prop(PROPS.glassN) }), part('glassShut', { bone: 'handN', when: prop(PROPS.glassShutN) }), arm('N'), part('epaulette', { bone: 'armN', x: -1, scale: 0.94 }), part('hand', { bone: 'handN', side: 'N' })] },
  ],
  weapons: { lance: drawHarpoon, bow: drawBow },
  order: ['anchor', 'back', 'chest', 'tailF', 'weaponBack', 'belt', 'armF', 'legF', 'legN', 'tailN', 'body', 'armFront', 'head', 'brim', 'wheel', 'weapon', 'armN'],
};
