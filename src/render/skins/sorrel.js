// Sorrel Windear, courier of the Upside-Down Roads. Darts and crescents: enormous fennec ears, a scarf with two tails that the wind never lets go,
// a brush tail. Her emblem, an envelope with ears and a red wax seal, comes back on her satchel, on the flap at her collar and in the guard of her blade.
import { blob, eyes, limb, part, strand, trunk } from '../fighter/skin.js';
import { ellipse, poly, shade, smooth, svg, tint } from '../fighter/shapes.js';
import { PROPS } from '../../anim/clips/sorrel.js';

// ── Head. Drawn around the centre of the skull, looking to the right at a three-quarter angle ──────────────────────────────────────────────

const SKULL = smooth([
  [0, -19.4], [9, -18.2], [15.8, -12.8], [18.9, -5], [18.9, 2], [17.6, 9], [12.4, 14], [4.4, 16.8], [-4, 16.4],
  [-11.4, 22.4, 1], [-13.8, 14.6], [-25.6, 14.2, 1], [-20.2, 4.4], [-20.8, -5], [-16, -13.6], [-8, -18.4],
]);
/** Cream cheeks. */
const MASK = smooth([[24, 2.4], [16, 2], [10.6, 5], [5, 8.6], [-2, 8.6], [-9, 5.4], [-14.4, -0.6], [-24, -5, 1], [-32, 14, 1], [-18, 26, 1], [-4, 26, 1], [14, 20, 1], [26, 12, 1]]);
const MUZZLE = smooth([[9, 4.8], [13.4, 2], [18.6, 2], [22.6, 4.4], [22.4, 8.2], [17.8, 12], [11.4, 13.4], [6, 11.8], [5.8, 7.8]]);
const BRIDGE = smooth([[7.8, -7], [12.4, -7], [16, -1], [21.4, 1.4, 1], [18.2, 3.6], [13.2, 3], [9.2, 4], [8.2, -1]]);

function drawHead(g) {
  g.form(SKULL, 'fur', { cel: 4, rim: 1, line: 1.5, inside: () => g.flat(MASK, 'cream') });
  g.form(MUZZLE, 'cream', { cel: 2.2, rim: 0.8 });
  g.flat(BRIDGE, 'fur');
  g.line([[-11.4, 9.6], [-12.2, 13], [-15.4, 15]], 1.3);
  g.form(smooth([[19, 0.8], [22.2, -0.2], [25, 1.4], [24.6, 4], [22, 5.2], [19.6, 3.4]]), 'nose', { cel: 0.9, rim: 0 });
  g.shine([[20.6, 1.4], [22, 0.9], [23.4, 1.5]], 1.1);
}

/** The forelock: one gust of wind, whipping back at the crown and falling over the far temple. */
function drawHair(g) {
  g.form(smooth([
    [-8.6, -16.4, 1], [-10, -20.6], [-16.4, -25, 1], [-8.4, -25.4], [-7.4, -33, 1], [-1.6, -27.4], [4.6, -31.6, 1], [8.4, -25.2], [16, -20.4], [21.4, -13.6], [23.4, -4.4, 1], [18.8, -12], [13, -15.6], [6.6, -16.2], [1.4, -14.6, 1], [0, -17.4], [-4, -17.6],
  ]), 'mane', { cel: 2.4, line: 1.5, rim: 0 });
  g.shine([[0, -23.8], [8, -22.4], [15, -17.4]], 2, { a: 0.42, color: '#FFE3B8' });
  g.line([[-9.4, -22], [-5, -21.4], [-1.6, -19.8]], 1.2);
}
/** Fluff inside the ear. +x runs along the ear; its root disappears behind the skull. */
const drawFluff = g => g.form(smooth([[-4, -7.6], [6, -6.6], [17, -5.8, 1], [12, -2.2], [23.6, 0.2, 1], [12, 2.6], [16.6, 6, 1], [6, 6.4], [-4, 6.4]]), 'cream', { cel: 1.2, rim: 0, line: 1.2 });

const EYE_N = smooth([[-6, 0.6], [-5.4, -6], [-0.6, -9.6], [5, -9], [8, -4], [7.4, 2], [3.4, 5.6], [-2.2, 5]]);
const EYE_F = smooth([[10.9, 1], [11.2, -5.4], [14, -9.2], [17, -7.8], [18.5, -3], [17.6, 2.2], [14.4, 4.8]]);
const INK = { a: 1 }, EVEN = { a: 1, ends: [0.7, 0.7] };
const WHITE = '#FFFAEC', GUMS = '#7A2238', TONGUE = '#F0808A';

/** An open mouth: dark inside, tongue, upper teeth with one fang, ink around it. */
function mouth(g, points, { tongue = null, teeth = null, fang = null }) {
  const shape = smooth(points);
  g.flat(shape, GUMS);
  g.within(shape, () => { if (tongue) g.flat(tongue, TONGUE); if (teeth) g.flat(teeth, WHITE); if (fang) g.flat(poly(fang), WHITE); });
  g.line([...points, points[0]], 1.6, { a: 1, ends: [0.8, 0.8] });
}

/** Everything below the pupils: eye whites, mouth, blush. */
function drawFace(g, mood, { blink }) {
  g.flat(ellipse(-6.8, 8.2, mood === 'happy' ? 4.6 : 3.8, mood === 'happy' ? 2.8 : 2.2), 'blush', mood === 'happy' ? 0.75 : 0.5);
  if ((mood === 'neutral' || mood === 'effort') && !blink) for (const e of [EYE_N, EYE_F]) { g.flat(e, WHITE); g.within(e, () => g.flat(ellipse(e === EYE_N ? 1 : 14.6, -10, 9, 6), '#B9B4D8', 0.6)); }
  if (mood === 'neutral') {
    // A smirk that climbs the near cheek, with one fang.
    g.line([[20.8, 6.8], [17.6, 9.8], [13, 10.6], [8.6, 9], [5.8, 5.4]], 1.8, INK);
    g.line([[4, 6.6], [5.8, 5], [7.4, 4.6]], 1.3, INK);
    g.flat(poly([[10.4, 9.6], [13, 10.4], [12, 13.4]]), g.ink); g.flat(poly([[11, 10.2], [12.6, 10.8], [12, 12.4]]), WHITE);
  } else if (mood === 'effort') {
    const teeth = smooth([[5.6, 5.4, 1], [13, 8], [20.6, 5.8, 1], [19.6, 10.4], [13.4, 12.8], [7.2, 10.8]]);
    g.flat(teeth, WHITE); g.within(teeth, () => g.line([[5, 8.4], [13, 10.4], [21, 8.4]], 1.1));
    g.line([[5, 4.6], [6.4, 6], [13, 8], [20.8, 5.8], [19.6, 10.4], [13.4, 12.8], [7.2, 10.8], [5.6, 5.4]], 1.7, EVEN);
    g.flat(poly([[8.6, 10.6], [11.6, 11.6], [9.8, 14.6]]), g.ink); g.flat(poly([[9.2, 10.4], [11, 11], [9.9, 13.2]]), WHITE);
  } else if (mood === 'hurt') {
    mouth(g, [[7.4, 9.4], [12, 6.6], [17.6, 7.6], [18.8, 10.6], [14.4, 14], [8.8, 13.4]], { tongue: ellipse(13.4, 14, 4.4, 2.8), teeth: poly([[6, 4], [20, 4], [20, 8.4], [6, 9.6]]) });
    g.form(smooth([[-10.6, -3.4, 1], [-8, 0.6], [-9.2, 3.4], [-12, 3.2], [-12.8, 0.4]]), '#CFF3FF', { cel: 0.8, line: 1.1, rim: 0 });
  } else if (mood === 'ko') {
    mouth(g, [[7.6, 9.6], [12, 7.4], [18, 8], [17.6, 11.6], [12.6, 13.2], [8.4, 12.4]], { teeth: poly([[6, 5], [20, 5], [20, 8.8], [6, 10]]) });
    g.form(smooth([[10.6, 10.4], [15.6, 10], [16.8, 15.4], [14.8, 18.6], [11.8, 18], [10.4, 14.4]]), TONGUE, { cel: 1.2, line: 1.3, rim: 0 });
    g.line([[13.2, 11.4], [13.8, 15.4]], 1.1);
  } else {
    mouth(g, [[4.6, 4.4, 1], [12.4, 8], [21, 5.6, 1], [19.4, 11], [13.6, 15], [7.6, 12]], { tongue: ellipse(13.6, 15.2, 5, 3.6), teeth: smooth([[4, 4, 1], [12.4, 7.6], [22, 5, 1], [21, 8], [12.6, 10.4], [5, 7]]), fang: [[7.6, 8.4], [10.8, 9.6], [9.4, 12.4]] });
    g.line([[3, 6], [4.6, 4.2], [6.4, 3.6]], 1.4, INK);
  }
}

/** Everything above the pupils: lids, lashes, brows. */
function drawLids(g, mood, { blink }) {
  if (blink) {
    g.flat(smooth([[8.8, -1.4, 1], [3.4, 3.4], [-2, 3.4], [-6, 1.2], [-11, 2.4, 1], [-7.6, -0.8], [-10.4, -2.6, 1], [-5.4, -1.8], [-1.6, 0.6], [3, 0.8]]), g.ink);
    g.flat(smooth([[11, -1, 1], [14.4, 3], [18, 1.4], [21.4, 1.6, 1], [19, -1.8, 1], [17, -0.4], [14.6, 0.4]]), g.ink);
  } else if (mood === 'neutral') {
    g.flat(smooth([[9.2, -2.6, 1], [6.4, -8.8], [0, -11.2], [-5.6, -8.4], [-11, -8.8, 1], [-7.4, -5.6], [-10, -3.6, 1], [-5.8, -3], [-4.4, -5.6], [0, -8], [5, -7]]), g.ink);
    g.flat(smooth([[10.2, -4, 1], [13.4, -10.2], [17.2, -9.4], [21.4, -9.6, 1], [19.4, -6], [17.2, -6.4], [14.2, -7.4], [12, -4.8]]), g.ink);
    g.line([[-3.4, 5.6], [1, 6.6], [5.2, 5]], 1.2, { a: 0.8 }); g.line([[12.4, 4.8], [14.6, 5.4], [16.8, 4]], 1.1, { a: 0.8 });
  } else if (mood === 'effort') {
    // The inner corners come down; skin covers what the lid hides of the iris.
    g.flat(smooth([[9.6, -0.6, 1], [5.4, -4.4], [0, -7], [-7, -7.4, 1], [-6, -12, 1], [9.6, -11, 1]]), 'fur'); g.flat(smooth([[9.8, -1, 1], [13.4, -4.6], [19.4, -7.6, 1], [18.6, -11, 1], [10.6, -10, 1]]), 'fur');
    g.flat(smooth([[10.4, 0.8, 1], [6.4, -5.2], [0, -8.4], [-6, -8.8], [-12, -10.4, 1], [-8.6, -7], [-11, -4.4, 1], [-6, -5], [-0.4, -5.8], [5, -2.6]]), g.ink);
    g.flat(smooth([[9.8, 0, 1], [12.8, -5.6], [17.4, -8.6], [22, -11, 1], [20.4, -7], [17.8, -5.8], [13.8, -3]]), g.ink);
    g.line([[-3.4, 5.4], [1, 6.4], [5.6, 4.8]], 1.4, { a: 0.9 }); g.line([[12.2, 4.6], [14.6, 5.2], [17, 3.8]], 1.3, { a: 0.9 });
  } else if (mood === 'hurt') {
    g.line([[-6.6, -7.2], [-1, -4.6], [6.4, -1.2], [-0.6, 1.4], [-5.8, 4.4]], 2.8, EVEN); g.line([[19, -6.4], [15.4, -4.2], [11.4, -1.4], [15, 0.8], [18.2, 3]], 2.4, EVEN);
  } else if (mood === 'ko') {
    g.line([[-4.4, -7], [0.8, -1.6], [6, 3.4]], 3, EVEN); g.line([[5.4, -7.4], [0.8, -1.6], [-3.8, 3.8]], 3, EVEN);
    g.line([[11.6, -6.4], [14.8, -2], [17.8, 2.6]], 2.5, EVEN); g.line([[17.8, -6.6], [14.8, -2], [11.6, 2.8]], 2.5, EVEN);
  } else {
    g.flat(smooth([[9, 2, 1], [5.8, -4.6], [1, -7.6], [-4, -4.4], [-7.4, 0.4], [-11.4, 0, 1], [-8.4, 3.4, 1], [-4.8, 1.6], [-1.6, -2.8], [1.4, -4.2], [4.6, -1.8]]), g.ink);
    g.flat(smooth([[10.4, 1.2, 1], [12.4, -4.6], [15, -7.2], [17.6, -4.4], [19.4, 0.8, 1], [16.6, -1.6], [14.8, -3.6], [12.8, -1.4]]), g.ink);
  }
  const [near, far] = BROWS[mood];
  g.line(near, mood === 'effort' ? 2.8 : 2.2, INK); g.line(far, mood === 'effort' ? 2.4 : 2, INK);
}
const BROWS = {
  neutral: [[[-7, -13], [-1.6, -15.4], [4.6, -13.8]], [[12.6, -12.8], [16, -13.4], [19.2, -11.6]]],
  effort: [[[-8.6, -14.2], [-1, -13.4], [7.4, -7.4]], [[11.4, -7.6], [15.4, -12], [20, -14]]],
  hurt: [[[-7.4, -11], [-1.6, -14.4], [4.6, -15.2]], [[12, -13.6], [16, -12.6], [19.6, -9.4]]],
  ko: [[[-6.6, -11.6], [-1, -14.4], [4.4, -14.2]], [[12.4, -12.8], [16, -12.6], [19, -10]]],
  happy: [[[-7, -11.8], [-1.6, -15.8], [5, -14.6]], [[12.2, -13.4], [15.6, -14.6], [19.2, -12]]],
};

// ── Hands: fingerless gloves, three fingers and a thumb. +x runs along the fingers, for 'grip' along the handle ────────────────────────────

const PALM = smooth([[-7.6, -4.6], [-2, -6.6], [3.6, -6.4], [5.4, -1], [4.4, 5.4], [-2, 6.8], [-7.6, 4.8]]);
const finger = (g, pts, cel = 1) => g.form(smooth(pts), 'fur', { cel, line: 1.2, rim: 0 });
function drawHand(g, shape, { far }) {
  const leather = far ? 'gloveF' : 'glove';
  if (shape === 'grip') {
    g.form(smooth([[-6, -6.6], [2, -7.2], [6.6, -5], [7.6, 1], [5.6, 5], [-5, 5], [-7.6, 0]]), leather, { cel: 2 });
    for (const x of [-4.4, -0.2, 4]) finger(g, [[x - 2.2, 1.4], [x + 1.8, 1.2], [x + 2.4, 5.4], [x + 0.4, 8.4], [x - 2, 7]]);
    if (!far) finger(g, [[0.6, -6.4], [6, -6.4], [9.4, -3.6], [8, -1.2], [2.6, -2.2]]);
  } else if (shape === 'fist') {
    for (const y of [-3.8, 0, 3.8]) finger(g, [[2, y - 2.4], [7, y - 2.6], [9.2, y], [7.6, y + 2.2], [2, y + 2.2]]);
    g.form(PALM, leather, { cel: 2.4, line: 1.2 });
    finger(g, [[-2, 1.4], [3.4, 0.6], [6.4, 2.6], [4.6, 5.2], [-1, 5.8]]);
  } else if (shape === 'open') {
    finger(g, [[2, -6], [8.6, -9.4], [13, -10], [13.4, -7.6], [9, -5], [4, -2.6]]); finger(g, [[3, -3], [10, -3], [15, -2], [14.6, 0.6], [9, 0.8], [3, 1.4]]); finger(g, [[2, 1], [8.4, 3], [12, 5.6], [10.4, 7.6], [6, 6.4], [1, 5]]);
    finger(g, [[-3.6, -4.6], [-1.6, -10], [1.6, -12.4], [3.4, -10.6], [2.4, -5.6]]);
    g.form(PALM, leather, { cel: 2.4, line: 1.2 });
  } else if (shape === 'point') {
    // Index and middle finger together: pointing, and her salute.
    finger(g, [[2, -2.6], [9, -2.6], [16, -2], [16, 0.8], [9, 1.4], [2, 1.6]]); finger(g, [[2, -6], [10, -6.4], [17.4, -5.6], [17.2, -2.8], [9, -2.2], [2, -2]]);
    finger(g, [[1, 1.6], [6, 1.4], [7.8, 3.8], [6.2, 6], [1, 6]]);
    g.form(PALM, leather, { cel: 2.4, line: 1.2 });
    finger(g, [[-2, 1.4], [3, 0.6], [5.6, 2.4], [3.8, 4.8], [-1, 5.4]]);
  } else {
    finger(g, [[2, -5.4], [8, -4.6], [12.6, -0.6], [11, 1.6], [6.6, -0.6], [2, -1]]); finger(g, [[2, -2], [8, -0.8], [11.4, 3.4], [9.6, 5.2], [5.6, 2.6], [1, 2.4]]); finger(g, [[1, 1], [6, 2.6], [8, 6.4], [6, 7.8], [2.6, 5.8], [-1, 5]]);
    g.form(PALM, leather, { cel: 2.4, line: 1.2 });
    finger(g, [[-3, -4.8], [1, -6.6], [5.6, -5], [5.2, -2.8], [1, -3]]);
  }
}

// ── Courier's kit ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A letter: cream paper, flap, striped edge. Centre at the origin. */
function letter(g, w, h) {
  g.form(poly([[-w, -h], [w, -h], [w, h], [-w, h]]), 'paper', { cel: 0, volume: 0.3, rim: 0, line: 1.2, inside: () => {
    for (let i = 0; i < 6; i++) g.flat(poly([[-w + i * 5, -h], [-w + i * 5 + 2.4, -h], [-w + i * 5 + 1, -h + 2.2], [-w + i * 5 - 1.4, -h + 2.2]]), i % 2 ? 'seal' : 'air');
  } });
  g.line([[-w, -h + 2], [0, h * 0.3], [w, -h + 2]], 1.1);
}

/** The letter of her taunt, pinched between thumb and fingers. It is stamped when `stamped` is set. */
function drawLetter(g, stamped) {
  g.form(poly([[2, -15], [27, -15], [27, 3], [2, 3]]), 'paper', { cel: 2, volume: 0.3, rim: 0, inside: () => {
    for (let i = 0; i < 9; i++) for (const y of [-15, 0.8]) g.flat(poly([[2 + i * 3.4, y], [3.8 + i * 3.4, y], [2.8 + i * 3.4, y + 2.2], [1 + i * 3.4, y + 2.2]]), i % 2 ? 'seal' : 'air');
  } });
  g.line([[2.6, -12.6], [14.5, -4], [26.4, -12.6]], 1.4);
  if (stamped) { g.form(ellipse(14.5, -5.4, 5, 5), 'seal', { cel: 1.4, line: 1.2, rim: 0 }); g.flat(poly([[14.5, -8.2], [17, -5.4], [14.5, -2.6], [12, -5.4]]), 'paper', 0.9); }
}

/** A day's work, to stand on. The origin is the sole of the far foot, on the upper parcel; the near foot stands 16 lower. */
function drawParcels(g) {
  const box = (x, y, w, h, color) => {
    g.form(poly([[x, y], [x + w, y], [x + w - 1.4, y + h], [x + 1.4, y + h]]), color, { cel: w * 0.12, line: 1.5 });
    g.flat(poly([[x + w * 0.42, y], [x + w * 0.56, y], [x + w * 0.55, y + h], [x + w * 0.43, y + h]]), 'scarf'); g.line([[x + w * 0.42, y], [x + w * 0.43, y + h]], 1.2, { ends: [1, 1] }); g.line([[x + w * 0.56, y], [x + w * 0.55, y + h]], 1.2, { ends: [1, 1] });
  };
  box(-19, 0, 38, 17, 'parcel2'); box(-60, 16, 82, 27, 'parcel');
  g.form(poly([[-48, 22], [-32, 22], [-32, 33], [-48, 33]]), 'paper', { cel: 0, line: 1.2, rim: 0 }); g.line([[-45.6, 25.6], [-35, 25.6]], 1.1); g.line([[-45.6, 29], [-38, 29]], 1.1);
  g.form(ellipse(10, 29.6, 4.4, 4.4), 'seal', { cel: 1.2, line: 1.2, rim: 0 }); g.flat(poly([[10, 27.4], [12, 29.6], [10, 31.8], [8, 29.6]]), 'paper', 0.9);
  g.line([[-11, 0.4], [-7.4, -5], [-2.4, -3.4], [-1.8, 0.4], [2, -4], [7, -4.6], [8.4, 0.4]], 2, { color: g.P.scarf, a: 1, ends: [1, 1] });
}

/** The satchel, upright, hanging from the origin: a red envelope with ears of mail. */
function drawBag(g) {
  g.at(-6, -0.5, -20, () => letter(g, 6.6, 8)); g.at(5, -2, 13, () => letter(g, 7, 9));
  g.form(smooth([[-12, 0, 1], [12, 0, 1], [13.4, 10], [11, 18], [0, 19.4], [-11, 18], [-13.4, 10]]), 'bag', { cel: 4 });
  g.form(smooth([[-12.8, -0.8, 1], [12.8, -0.8, 1], [12, 3.4], [2, 11.6], [-2, 11.6], [-12, 3.4]]), 'bag', { cel: 1.6, line: 1.4, rim: 0 });
  g.shine([[-9.4, 1.6], [-3, 1.8], [2, 1.6]], 1.6, { a: 0.4 });
  g.form(ellipse(0, 10.8, 3.8, 3.8), 'gold', { cel: 1, line: 1.3, rim: 0 });
  g.flat(poly([[0, 8.8], [2, 10.8], [0, 12.8], [-2, 10.8]]), g.ink, 0.8);
}

/** The loop of the scarf around her neck. */
function drawLoop(g) {
  g.form(smooth([[-13.6, -3], [-8, -8], [2, -8.4], [11.6, -6], [14, -1], [10.4, 4.6], [1.6, 7.4], [-8, 6], [-13.4, 2]]), 'scarf', { cel: 2.6, line: 1.4 });
  g.line([[-11, -1], [-2, 2.6], [8, 1.4], [13, -2]], 1.5); g.line([[-9, 2.6], [-4, 4.4], [1, 4.8]], 1.2);
  g.shine([[-8, -4.6], [-1, -3.2], [6, -4]], 1.8, { a: 0.45 });
}
/** The flap of the envelope on her chest, closed with red wax. */
function drawFlap(g) {
  g.form(smooth([[-10, -3, 1], [10, -3, 1], [8, 3], [1.4, 12.6], [-1.4, 12.6], [-8, 3]]), 'scarf', { cel: 2.6, line: 1.4 });
  g.form(ellipse(0, 11, 4.2, 4.2), 'seal', { cel: 1.2, line: 1.3, rim: 0 });
  g.flat(poly([[0, 8.8], [2.2, 11], [0, 13.2], [-2.2, 11]]), '#FFF1D6', 0.85);
}
/** Wings at the ankle, for a courier who is never late. Three feathers, swept back. */
function drawWing(g) {
  g.form(smooth([[4, 3], [4.6, -2.6], [-1, -7.4], [-9, -12.4], [-17.6, -14.6, 1], [-12.6, -8.4], [-17.4, -6.8, 1], [-10.4, -2.8], [-13.4, 0.4, 1], [-5, 3.4]]), 'trim', { cel: 2.2 });
  g.line([[-11.4, -8.4], [-5.4, -5.2], [-1, -2.4]], 1.2); g.line([[-9.4, -2.8], [-4.6, -1], [-0.6, 0.2]], 1.2);
}

// ── Her own weapons. Grip at the origin, +x along the weapon; sizes are fixed by WEAPON_GEO ──────────────────────────────────────────────────

/** The crack of light every Echo carries: an ink slot with a glow inside. The outlines are those of the default art, where the engine adds the glow. */
function crack(g, shape) { g.ctx.strokeStyle = g.ink; g.ctx.lineWidth = 2.8; g.ctx.lineJoin = 'round'; g.ctx.stroke(shape.path); g.flat(shape, 'glow'); }
const BLADE_CRACK = poly([[12.4, 1], [30, -2.9], [28.4, -0.8], [49, -1.5], [27, 2.7], [28.6, 0.6]]);

/** A courier's sabre, shaped like a letter opener. The guard is her emblem: two ears and a wax seal. The cutting edge is on the +y side. */
function drawBlade(g) {
  g.form(smooth([[6, 7, 1], [5, 12], [-3, 15.4], [-12, 12.6], [-17.4, 4, 1], [-11.4, 8.6], [-3, 11], [2.4, 7, 1]]), 'accent', { cel: 1, rim: 0 });
  g.form(smooth([[-13, -3.4, 1], [4, -3.6, 1], [4, 3.6, 1], [-13, 3.4, 1]]), 'dark', { cel: 1.8, rim: 0 });
  for (const x of [-10.4, -6.2, -2]) g.line([[x - 1.6, 3.2], [x + 1.6, -3.2]], 1.3);
  const steel = smooth([[6, -4.2, 1], [22, -6.2], [42, -9], [58, -10.4], [73, -8.4, 1], [64, 0.6], [48, 6.4], [32, 7.8], [21, 6], [18, 10.6, 1], [13.8, 5.2], [6, 4.6, 1]]);
  g.form(steel, 'metal', { cel: 0, rim: 0, volume: 0.4, line: 1.2, inside: () => {
    g.flat(smooth([[4, 1.4], [24, 2], [44, 0.6], [58, -3.6], [74, -8.6, 1], [64, 12], [4, 12]]), shade(g.P.metal, 0.3));
    g.flat(smooth([[21, 6, 1], [40, 4.8], [56, -0.6], [73.4, -8.6, 1], [64, 3], [44, 11]]), tint(g.P.metal, 0.75));
    g.flat(poly([[51, -12], [56, -12], [45, 12], [40, 12]]), '#FFFDF4', 0.6); g.flat(poly([[59, -12], [61, -12], [50, 12], [48, 12]]), '#FFFDF4', 0.6);
  } });
  g.line([[8, -2.8], [26, -4.8], [44, -7.2], [58, -8.4], [68, -7.8]], 1.4, { color: '#FFFDF4', a: 0.9 });
  crack(g, BLADE_CRACK);
  for (const s of [-1, 1]) g.form(smooth([[2.4, 2.6 * s, 1], [1.6, 9 * s], [8, 18.4 * s, 1], [12, 10 * s], [9.6, 2.6 * s, 1]]), 'accent', { cel: 1.6, line: 1.3, rim: 0 });
  g.form(ellipse(5.8, 0, 5.2, 5.2), 'seal', { cel: 1.4, line: 1.3, rim: 0 });
  g.flat(poly([[5.8, -2.8], [8.4, 0], [5.8, 2.8], [3.2, 0]]), 'paper', 0.9);
  g.form(smooth([[-12, -4.4], [-17.6, -4.2], [-21.4, 0, 1], [-17.6, 4.2], [-12, 4.4]]), 'accent', { cel: 1.4, line: 1.2, rim: 0 });
}

/** "Airmail": cream limbs with the striped edge of an airmail envelope, feathers at the tips. Arrows leave toward +y. */
function drawBow(g) {
  const { ctx } = g;
  for (const s of [1, -1]) {
    ctx.save(); ctx.scale(s, 1);
    g.form(smooth([[32, -7, 1], [40, -11], [49, -13.6, 1], [44.4, -4.4], [35, 0.6, 1]]), 'accent', { cel: 1.6, line: 1.3 });
    g.form(smooth([[31, -8, 1], [35, -18], [43, -28, 1], [43, -16.4], [38, -6, 1]]), 'accent', { cel: 1.6, line: 1.3 });
    g.line([[35, -9], [38.4, -16], [41.4, -23]], 1.1);
    g.form(smooth([[4, -2, 1], [14, 0.8], [23, -2.6], [29.6, -8.6], [32.4, -17, 1], [37.4, -15.4, 1], [36, -6], [28.6, 2.8], [17, 8], [4, 7.4, 1]]), 'metal', { cel: 1.8, inside: () => {
      [11, 16.6, 22.2, 27.8].forEach((x, i) => g.at(x, i < 2 ? 3 : 1 - (i - 1) * 3.4, i < 2 ? 78 - i * 6 : 52 - (i - 2) * 16, () => g.flat(poly([[-12, -1.5], [12, -1.5], [12, 1.5], [-12, 1.5]]), i % 2 ? 'air' : 'seal', 0.95)));
    } });
    crack(g, svg('M13 3.4 Q21 3.6 27.4 -1 Q23.6 4.8 13 5.6 Z', [13, -1, 27.4, 5.6]));
    ctx.restore();
  }
  g.form(smooth([[-8.6, -3.6, 1], [0, -5.4], [8.6, -3.6, 1], [10.4, 8.4, 1], [0, 11.4], [-10.4, 8.4, 1]]), 'dark', { cel: 2, line: 1.3 });
  for (const x of [-6.4, 6.4]) g.line([[x, -4.4], [x * 1.16, 9]], 1.3);
  g.form(ellipse(0, 3.4, 4.2, 4.2), 'gold', { cel: 1.2, line: 1.2, rim: 0 });
  g.flat(poly([[0, 1.2], [2.2, 3.4], [0, 5.6], [-2.2, 3.4]]), g.ink, 0.8);
}

// ── Acting ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * How she carries ears and tail in every mood. near, far: rest angle of the ears · stiff, weight: how firmly they stand · tail, curl: added to
 * the relaxed curve of the tail.
 */
const MOODS = {
  neutral: { near: -112, far: -66, stiff: 0.6, weight: 0.05, tail: 0, curl: 0 },
  effort: { near: -146, far: -108, stiff: 0.58, weight: 0.06, tail: 30, curl: -9 },
  hurt: { near: -184, far: -150, stiff: 0.34, weight: 0.5, tail: -10, curl: -6 },
  ko: { near: -158, far: -24, stiff: 0.05, weight: 0.4, tail: -16, curl: -12 },
  happy: { near: -104, far: -74, stiff: 0.6, weight: 0.04, tail: 42, curl: -4 },
};
/** A short bump once every `every` ticks: 0 .. 1 .. 0 within `long` ticks. */
const bump = (tick, every, at, long) => { const t = (tick + at) % every; return t < long ? Math.sin(t / long * Math.PI) : 0; };
const mixed = (a, b, k) => a + (b - a) * k;

/** Sharpest bend between two segments of the scarf (cosine). A ribbon curls, it does not crumple. */
const BEND = 0.5;
/** Height of the lower parcel of her victory pose: the floor is that much further down than her foot, wu. */
const PARCEL = 27;

/**
 * Ears, tail and scarf talk. This item has no picture of its own. It steps in front of the physics of the chains and changes their rest shapes
 * once per tick: ears prick up, scan and twitch when she is calm, lie back when she attacks and fold down when she is hurt; the tail swishes,
 * or wags; scarf and tail stream with her speed and sink when she stands. The scarf is longer than she is, so it also has to mind the floor,
 * stay behind her back, and never fold into a knot.
 */
class Acting {
  constructor() {
    this.mood = MOODS.neutral; this.wired = false; this.lift = 0;
    this.near = MOODS.neutral.near; this.far = MOODS.neutral.far; this.tail = 0; this.curl = 0;   // eased values of the mood
    this.speed = 0; this.peak = 0; this.flow = 0;                                                 // how fast she is, was, and how much of that shows
    this.sole = NaN; this.low = NaN; this.level = 0; this.floor = NaN;                            // see stand()
  }

  build(f) {
    this.mood = MOODS[f.face] ?? MOODS.neutral;
    this.lift = onParcels(f) ? PARCEL * f.scale : 0;
    if (!this.wired) this.wire(f);
  }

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
      c.update = (rx, ry, angle, face, scale, wind, tick) => { before(c.spec, tick, rx - c.x[0], ry - c.y[0], ry); step.call(c, rx, ry, angle, face, scale, wind, tick); after?.(c, face, scale); };
    };
    hook('soleN', (s, t, vx, vy, y) => { this.sole = y; });
    hook('soleF', (s, t, vx, vy, y) => this.stand(this.sole, y));

    const ear = (s, rest, scan) => { const { stiff, weight } = this.mood; s.angle = rest + scan; s.stiff = stiff; s.stiffTip = stiff * 0.62; s.gravity = weight; };
    const scan = (late, t, slow, twitch) => (this.mood === MOODS.neutral ? slow + twitch : this.mood === MOODS.happy ? 7 * Math.sin(t * 0.5 + late) : 0);
    hook('earN', (s, t) => { this.near += (this.mood.near - this.near) * 0.3; ear(s, this.near, scan(0, t, 7 * Math.sin(t * 0.023), 10 * bump(t, 211, 40, 10) - 24 * bump(t, 211, 60, 16))); });
    hook('earF', (s, t) => { this.far += (this.mood.far - this.far) * 0.3; ear(s, this.far, scan(1.4, t, 6 * Math.sin(t * 0.019 + 2), 22 * bump(t, 167, 0, 18))); });

    hook('tail', (s, t, vx, vy) => {
      const m = this.mood, glad = m === MOODS.happy, w = glad ? 0.46 : 0.055, speed = this.speed = Math.sqrt(vx * vx + vy * vy), want = Math.min(1, Math.max(0, speed - 1.4) / 5);
      // Wind takes hold at once and lets go slowly. `peak` remembers how fast she was, for the brakes of the scarf.
      this.peak = Math.max(speed, this.peak * 0.95);
      this.flow += (want - this.flow) * (want > this.flow ? 0.3 : 0.12);
      this.tail += (m.tail - this.tail) * 0.12; this.curl += (m.curl - this.curl) * 0.12;
      s.angle = mixed(158, 176, this.flow) + this.tail + Math.sin(t * w) * (glad ? 24 : 9);
      s.curl = mixed(15, 4, this.flow) + this.curl + Math.sin(t * w - 1.15) * (glad ? 8 : 4);
      s.stiff = glad ? 0.3 : 0.15;
    }, c => { for (let i = 1; i <= c.n; i++) if (c.y[i] > this.floor + this.lift - 11) c.y[i] = c.py[i] = this.floor + this.lift - 11; });

    const stream = (s, hang, curl) => {
      const k = this.flow, brake = this.peak > 4 ? 1 - this.speed / this.peak : 0;
      s.angle = mixed(hang, 186, k); s.curl = mixed(curl, -1, k); s.stiff = mixed(0.15, 0.045, k); s.stiffTip = mixed(0.012, 0.027, k); s.wind = mixed(0.5, 2.2, k);
      // Cloth that nobody pulls any more is slowed down by the air and drops, or it would overtake her when she stops.
      s.gravity = mixed(0.85, 0.13, k) + 0.7 * brake; s.drag = mixed(0.2, 0.1, Math.min(1, this.speed / 7)) + 0.1 * brake;
    };
    hook('scarfA', s => stream(s, 138, 3), (c, face, scale) => this.behave(c, face, scale));
    hook('scarfB', s => stream(s, 120, 5), (c, face, scale) => this.behave(c, face, scale));
  }

  /** Manners for a long scarf, after the physics of this tick. */
  behave(c, face, scale) {
    const { x, y, px, py, n } = c, len = c.spec.len * scale, floor = this.floor + this.lift - 5.5;
    for (let i = 1; i <= n; i++) {
      let mx = 0, my = 0;
      // Behind her back, the further down the more. Right after a turn it swings around.
      const front = (x[i] - x[0]) * face + 1 + i * i * 0.5;
      if (front > 0) mx = -face * Math.min(front * 0.22, 7);
      if (i > 1) {
        const ax = (x[i - 1] - x[i - 2]) / len, ay = (y[i - 1] - y[i - 2]) / len, bx = (x[i] + mx - x[i - 1]) / len, by = (y[i] - y[i - 1]) / len, lack = BEND - (ax * bx + ay * by);
        if (lack > 0) { const dx = bx + ax * lack, dy = by + ay * lack, d = Math.sqrt(dx * dx + dy * dy) || 1; mx = x[i - 1] + dx / d * len - x[i]; my = y[i - 1] + dy / d * len - y[i]; }
      }
      x[i] += mx; y[i] += my; px[i] += mx * 0.8; py[i] += my * 0.8;
      if (y[i] > floor) { y[i] = py[i] = floor; px[i] += (x[i] - px[i]) * 0.5; }
    }
  }

  ink() {}
  fill() {}
}
const acting = { make: () => new Acting() };

/**
 * Props are switched on by her clips. A pose has no channel for them, so the stretch of the weapon lends a hand: a fifth of a percent cannot be
 * seen on a weapon, and no strike ever rests there. The values are exported as PROPS in src/anim/clips/sorrel.js.
 */
const prop = value => f => Math.abs(f.stretch - value) < 1e-4;
const onParcels = prop(PROPS.parcels);

// ── Assembly ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Layers that lie inside the first one (ear shells, dipped tips) need no outer contour of their own. That saves a quarter of the drawing. */
const inner = item => ({ make: s => { const it = item.make(s), shape = it.layers[0].c; it.ink = (p, width, paint) => p.grow(shape, width, paint); return it; } });

const ear = (chain, far) => inner(strand(chain, {
  color: 'fur', far, line: far ? 0 : 1.5, cap: ['round', 'point'], w: [[0, 6.5, 6], [0.2, 12.4, 9.6], [0.45, 13.4, 10], [0.7, 9.4, 7.4], [0.88, 4.6, 3.8], [1, 1.4, 1.3]],
  layers: [
    { u: [0.2, 0.8], color: 'inner', cap: ['round', 'point'], w: [[0.2, 5.4, 5], [0.45, 9, 6.2], [0.8, 3, 2.4]], rim: 0, line: 1.2 },
    { u: [0.8, 1], color: 'tip', cap: ['flat', 'point'], w: [[0.8, 7, 5.6], [0.88, 4.6, 3.8], [1, 1.4, 1.3]], rim: 0 },
  ],
}));

const ribbon = (chain, far) => inner(strand(chain, { color: 'scarf', far, w: [[0, 2.8], [0.3, 4.4], [0.75, 5.2], [1, 5.8]], cap: ['round', 'notch'], cel: 0.36, layers: [{ u: [0.86, 1], color: 'trim', cap: ['flat', 'notch'], line: 1.3, rim: 0 }] }));
const brush = inner(strand('tail', { color: 'fur', w: [[0, 3.6], [0.17, 6], [0.34, 9.6], [0.5, 12.4], [0.67, 12.6], [0.84, 8], [1, 1.4]], cap: ['round', 'point'], layers: [{ u: [0.67, 1], color: 'tip', cap: ['round', 'point'], rim: 0 }] }));

/** Boot from the calf to the toes in one piece, so that ankle and ball bend without a seam. The sole is a second, darker strip. */
const foot = side => {
  const f = `foot${side}`, t = `toe${side}`, shin = `shin${side}`, far = side === 'F';
  return [
    blob({ color: far ? 'bootF' : 'boot', far, depth: 10, points: [
      { at: shin, x: 11, y: 6.8, sharp: 1 }, { at: shin, x: 11, y: -6.4, sharp: 1 }, { at: shin, x: 18, y: -6, to: f, tx: 5.6, ty: -8, k: 0.35 }, { at: f, x: 7.6, y: -4 }, { at: t, x: 1.6, y: -5.2 }, { at: t, x: 8, y: -2.2 }, { at: t, x: 10, y: 1.8 },
      { at: t, x: 1, y: 2.7 }, { at: f, x: 2, y: 6 }, { at: f, x: -7.4, y: 6 }, { at: f, x: -9, y: 1 }, { at: shin, x: 18, y: 6, to: f, tx: -6, ty: -7, k: 0.4 },
    ] }),
    blob({ color: far ? 'soleF' : 'sole', far, depth: 3, rim: 0, line: 1.2, points: [
      { at: f, x: -9, y: 3.2 }, { at: f, x: 1, y: 3.8 }, { at: t, x: 0, y: 0.4 }, { at: t, x: 10.4, y: 0.6 }, { at: t, x: 9.6, y: 3.2, sharp: 1 }, { at: t, x: 0, y: 3.2 }, { at: f, x: 2, y: 6.4 }, { at: f, x: -8, y: 6.4, sharp: 1 },
    ] }),
  ];
};

const leg = side => limb('leg', side, [
  { color: 'fur', u: [0, 0.74], w: [[0, 9.4, 10], [0.2, 8.8, 9], [0.42, 6.2, 5.8], [0.5, 5.8, 5.2], [0.62, 5.2, 6.2], [0.8, 4.2, 4.6]] },
  { color: 'trim', u: [0.64, 0.76], w: [[0.64, 7.2, 7.5], [0.76, 6.8, 7.1]], cap: ['flat', 'flat'], line: 1.3, rim: 0 },
  { color: 'shorts', u: [0, 0.31], w: [[0, 10.2, 10.8], [0.18, 10.4, 10.4], [0.31, 10.2, 10]], cap: ['round', 'flat'], line: 1.5, shine: [0.06, 0.26, 2] },
]);

const arm = side => limb('arm', side, [
  { color: 'fur', w: [[0, 5.6], [0.25, 5.2], [0.5, 4.4], [0.66, 4.7], [1, 3.6]] },
  { color: side === 'F' ? 'gloveF' : 'glove', u: [0.78, 1.02], w: [[0.78, 5.6], [0.9, 5], [1, 4.8]], cap: ['flat', 'flat'], line: 1.4 },
  { color: 'jacket', u: [0, 0.46], w: [[0, 7], [0.2, 7.2], [0.46, 8]], cap: ['round', 'flat'], line: 1.5, shine: [0.05, 0.28, 2] },
  { color: 'trim', u: [0.39, 0.48], w: [[0.39, 8.2], [0.48, 8.8]], cap: ['flat', 'flat'], line: 1.3, rim: 0 },
]);

export default {
  palettes: [
    { // Dune Post: noon over the sand roads
      fur: '#EBAE66', cream: '#FFF1D6', mane: '#8C4A3A', tip: '#5B3440', inner: '#F28B7C', nose: '#4A2436', blush: '#F0805E', iris: '#0F7F7C', iris2: '#36C9B0', jacket: '#5369BC', trim: '#FFF4DC', scarf: '#1FB5A5', seal: '#E8443F', air: '#3E7FD0',
      paper: '#FFF4DC', gold: '#FFC24D', shorts: '#37417C', boot: '#B9503C', sole: '#4B2A3C', glove: '#925440', bag: '#D8433F', parcel: '#D69A5C', parcel2: '#F0C88E',
      weapon: { blade: { metal: '#D3E2F4', dark: '#2B6A72', accent: '#FFC24D', glow: '#4BEBD2' }, bow: { metal: '#FFF1D6', dark: '#7C4535', accent: '#1FB5A5', glow: '#4BEBD2' } },
    },
    { // Night Mail: lamps out, collar up
      fur: '#767292', cream: '#DAD4E6', mane: '#2E2746', tip: '#2B2340', inner: '#D2566E', nose: '#1F1730', blush: '#D8506C', iris: '#C9711A', iris2: '#FFD257', jacket: '#36406E', trim: '#D9DEEE', scarf: '#DB2E48', seal: '#F2B53C', air: '#DB2E48',
      paper: '#F2E9DA', gold: '#F2B53C', shorts: '#292649', boot: '#8E2740', sole: '#1F1833', glove: '#4A4468', bag: '#4B3A63', parcel: '#7A6A86', parcel2: '#A79AB4',
      weapon: { blade: { metal: '#AEB6D2', dark: '#3A1F33', accent: '#F2B53C', glow: '#FF6F84' }, bow: { metal: '#D6D0E4', dark: '#35304F', accent: '#DB2E48', glow: '#FF6F84' } },
    },
    { // Snowfall: the northern route
      fur: '#DCE7F7', cream: '#FFFBF2', mane: '#5A60C9', tip: '#3B3C98', inner: '#F0A2C0', nose: '#33306B', blush: '#F08CA8', iris: '#7A35B8', iris2: '#D694FF', jacket: '#8DB3EC', trim: '#FFFFFF', scarf: '#4B50D6', seal: '#E85580', air: '#4B50D6',
      paper: '#FFFBF2', gold: '#FFD98A', shorts: '#434A9E', boot: '#6A5BC4', sole: '#2E2D6B', glove: '#5A5EBC', bag: '#E2597F', parcel: '#A9BDE6', parcel2: '#DCE6FA',
      weapon: { blade: { metal: '#E4F2FF', dark: '#3B3C98', accent: '#B9C6F6', glow: '#8FDCFF' }, bow: { metal: '#FBFCFF', dark: '#3B3C98', accent: '#6672FF', glow: '#8FDCFF' } },
    },
    { // Bramble: hedgerows in October
      fur: '#BE5A30', cream: '#F8DDB0', mane: '#57292A', tip: '#3E2028', inner: '#EE9470', nose: '#3A1A22', blush: '#E8663F', iris: '#4C7A24', iris2: '#B4DE4E', jacket: '#3F7F5C', trim: '#F5E4B9', scarf: '#E8AC2C', seal: '#A8305C', air: '#3F7F5C',
      paper: '#F8E9C8', gold: '#F4C95A', shorts: '#4B3A3A', boot: '#8A5C36', sole: '#33221F', glove: '#6E4732', bag: '#8C3862', parcel: '#A8723F', parcel2: '#D3A468',
      weapon: { blade: { metal: '#E6DDC4', dark: '#3F5A36', accent: '#E8AC2C', glow: '#C0F56E' }, bow: { metal: '#EDD6A2', dark: '#5A3B2A', accent: '#E8AC2C', glow: '#C0F56E' } },
    },
  ].map(p => ({ ...p, bootF: shade(p.boot, 0.42), gloveF: shade(p.glove, 0.46), soleF: shade(p.sole, 0.3) })), // dark leather needs help to fall back
  chains: {
    earF: { bone: 'head', x: 9, y: -13.6, n: 5, len: 10.4, angle: -66, curl: 3, stiff: 0.6, stiffTip: 0.38, gravity: 0.05, drag: 0.3 },
    earN: { bone: 'head', x: -10, y: -13.6, n: 5, len: 10.8, angle: -112, curl: -4, stiff: 0.6, stiffTip: 0.38, gravity: 0.05, drag: 0.3 },
    tail: { bone: 'hips', x: -7, y: -1, n: 6, len: 11.5, angle: 158, curl: 15, stiff: 0.16, stiffTip: 0.1, gravity: 0.12, drag: 0.16 },
    scarfA: { bone: 'neck', x: -10, y: -2, n: 8, len: 16.6, angle: 128, curl: 7, stiff: 0.06, gravity: 0.12, drag: 0.09, wind: 0.5 },
    scarfB: { bone: 'neck', x: -8, y: 0, n: 8, len: 15.4, angle: 114, curl: 9, stiff: 0.06, gravity: 0.12, drag: 0.1, wind: 0.5 },
    // Two threads that hold nothing: they tell the scarf where her soles are, in every tick.
    soleN: { bone: 'toeN', y: 2.7, n: 1, len: 1, gravity: 0, wind: 0 }, soleF: { bone: 'toeF', y: 2.7, n: 1, len: 1, gravity: 0, wind: 0 },
    bag: { bone: 'hips', x: -7, y: -5, yaw: 8, n: 2, len: 7, angle: 96, stiff: 0.06, gravity: 0.6, drag: 0.08, wind: 0.3 },
  },
  parts: {
    head: { bone: 'head', draw: drawHead },
    hair: { bone: 'head', draw: drawHair },
    fluff: { inkless: true, draw: drawFluff },
    face: { bone: 'head', variants: 'face', inkless: true, turn: 4, draw: drawFace },
    lids: { bone: 'head', variants: 'face', inkless: true, turn: 4, draw: drawLids },
    hand: { variants: 'hand', draw: drawHand },
    bag: { bone: '~bag:0', rot: -90, draw: drawBag },
    letter: { draw: g => drawLetter(g, false) },
    stamped: { draw: g => drawLetter(g, true) },
    parcels: { bone: 'footF', y: 6, draw: drawParcels },
    loop: { bone: 'neck', draw: drawLoop },
    flap: { bone: 'neck', wrap: { r: 7, az: 26 }, y: 4, draw: drawFlap },
    wing: { x: -3, y: -8, draw: drawWing },
  },
  groups: [
    { id: 'back', items: [acting, brush] },
    { id: 'scarfF', items: [ribbon('scarfB', true)] },
    { id: 'armF', items: [part('letter', { bone: 'handF', when: prop(PROPS.letterF) }), part('stamped', { bone: 'handF', when: prop(PROPS.stampedF) }), arm('F'), part('hand', { bone: 'handF', side: 'F' })] },
    { id: 'legF', items: [leg('F'), ...foot('F'), part('wing', { bone: 'footF', side: 'F' })] },
    { id: 'legN', items: [trunk([{ color: 'shorts', rim: 0, cel: 0.2, w: [[-0.24, 7, 8, 9], [-0.06, 9.6, 10.4, 12], [0.2, 8, 8, 10.4]], cap: ['round', 'flat'] }]), leg('N'), ...foot('N'), part('wing', { bone: 'footN' })] },
    { id: 'body', items: [
      trunk([
        { color: 'jacket', u: [0.16, 1], w: [[0.16, 10, 9.6, 12.4], [0.34, 8.6, 8, 10.6], [0.64, 10.4, 8.6, 12.2], [0.86, 9.2, 8.6, 11.8], [1, 5.6, 6.4, 7.6]], cap: ['flat', 'round'], line: 1.5, seams: [{ az: 20, width: 1.4 }] },
        { color: 'trim', u: [0.14, 0.25], w: [[0.14, 10.6, 10.2, 13], [0.25, 9.8, 9.2, 12]], cap: ['flat', 'flat'], line: 1.4, rim: 0, cel: 0.26 },
      ]),
      part('flap'),
    ] },
    { id: 'scarfN', items: [ribbon('scarfA', false), part('loop')] },
    { id: 'bag', items: [part('bag')] },
    { id: 'head', items: [
      ear('earF', true), part('fluff', { bone: '~earF:0', side: 'F', scale: 0.86 }), ear('earN', false), part('fluff', { bone: '~earN:0' }), part('head'), part('hair'), part('face'),
      eyes({ turn: 4, color: 'iris', shine: 0, list: [{ x: 1.8, y: -1.6, r: 6.2, w: 0.84, reach: 0.9 }, { x: 14.8, y: -2, r: 5.8, w: 0.56, reach: 0.7 }] }),
      eyes({ turn: 4, color: 'iris2', shine: 0, list: [{ x: 1.8, y: 0.6, r: 3.6, w: 1.1, reach: 0.9 }, { x: 14.8, y: 0.2, r: 3.3, w: 0.76, reach: 0.7 }] }),
      eyes({ turn: 4, shine: 0.46, list: [{ x: 2, y: -1.8, r: 3.4, w: 0.84, reach: 1.1 }, { x: 15, y: -2.2, r: 3.2, w: 0.58, reach: 0.9 }] }),
      part('lids'),
    ] },
    { id: 'parcels', items: [part('parcels', { when: onParcels })] },
    { id: 'armN', items: [part('letter', { bone: 'handN', when: prop(PROPS.letter) }), part('stamped', { bone: 'handN', when: prop(PROPS.stamped) }), arm('N'), part('hand', { bone: 'handN', side: 'N' })] },
  ],
  order: ['back', 'parcels', 'scarfF', 'weaponBack', 'belt', 'armF', 'legF', 'legN', 'body', 'scarfN', 'bag', 'armFront', 'head', 'weapon', 'armN'],
  weapons: { blade: drawBlade, bow: drawBow },
};
