// How Echoes, loose and thrown weapons, gadgets and arrows look. All functions draw into a world-space context and only read the simulation.
// What the states of an item mean: src/sim/items.js.
//
//   setItemLooks(looks)           once per match, so that a thrown weapon looks like it did in the hand. looks[fighterId] = { art, color }:
//                                 `art` is the WeaponArt of his view (view.skin.weapons), `color` the player or team colour that marks his live
//                                 gadgets. Without an `art`, `palette` colours the default weapons. Call it with [] when the match ends: it also
//                                 releases all pictures.
//   drawItem(ctx, item, tick, alpha)
//   itemInFront(item)             true for a bomb that clings to a fighter. Draw those after the fighters, all other items before them
//   drawGadget(g, what, size)     a gadget at rest around the origin, for hands, belts and menus
//   drawProjectile(ctx, p, alpha)
//
// Everything rigid is painted once into a picture and stamped from then on. Sparks and wicks are drawn live. The shards of an Echo have a new shape
// in every frame and are put together from stretched pictures of triangles, see stampShards.

import { T } from '../data/tuning.js';
import { itemRadius, spinRate } from '../sim/items.js';
import { drawArrow, drawBowString, drawWeapon, WEAPON_PALETTES, WEAPON_PARTS } from './weapons.js';

const INK = '#1A1333', CREAM = '#FFF4DC';
const TAU = Math.PI * 2, RAD = Math.PI / 180;
const DETAIL = 2.5; // picture pixels per wu: crisp up to 1440p at the closest zoom

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = t => t * t * (3 - 2 * t);
const backOut = t => { const u = t - 1; return 1 + u * u * (2.7 * u + 1.7); };
const lerp = (a, b, t) => a + (b - a) * t;

// --------------------------------------------------------------------------------------------------------------- pictures

/** @typedef {{ canvas: HTMLCanvasElement, half: ?HTMLCanvasElement, x: number, y: number, w: number, h: number, glow: string }} Picture  Placed around its origin, in wu */

let looks = [];
/** Every canvas alive, and the pictures by what they show. */
let canvases = [], shared = {}, loose = {}, lights = new Map(), arrows = new Map();

export function setItemLooks(list = []) {
  looks = list;
  for (const c of canvases) c.width = 0; // frees the pixels now instead of at some garbage collection
  canvases = []; shared = {}; loose = {}; lights = new Map(); arrows = new Map();
}

/** @returns {Picture} what `paint` draws inside the box, in wu */
function picture([x0, y0, x1, y1], paint, glow = '') {
  const w = Math.ceil((x1 - x0) * DETAIL), h = Math.ceil((y1 - y0) * DETAIL);
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = canvas.getContext('2d');
  g.scale(DETAIL, DETAIL); g.translate(-x0, -y0);
  paint(g);
  canvases.push(canvas);
  return { canvas, half: null, x: x0, y: y0, w: w / DETAIL, h: h / DETAIL, glow };
}
/**
 * Is the item so small on the screen that half the pixels are enough? Then a half-size copy is stamped, made once. Never ask the canvas to smooth
 * ('medium', 'high') what is drawn every frame: the GPU then computes smaller versions of each picture in each frame and has to put the big one
 * aside every time. Twelve stamps of one Snapbloom cost a quarter of all frames that way, without a trace in the JavaScript time.
 */
let tiny = false;
function measureScale(ctx) { const { a, b } = ctx.getTransform(); tiny = Math.hypot(a, b) < DETAIL * 0.56; }
function halve(c) {
  const half = Object.assign(document.createElement('canvas'), { width: Math.ceil(c.width / 2), height: Math.ceil(c.height / 2) }), g = half.getContext('2d');
  g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, half.width, half.height);
  canvases.push(half);
  return half;
}
const stamp = (ctx, p) => ctx.drawImage(tiny ? p.half ??= halve(p.canvas) : p.canvas, p.x, p.y, p.w, p.h);
/** A picture that looks the same for every owner; `name` is a key of SHARED. */
const part = name => shared[name] ??= picture(SHARED[name][0], SHARED[name][1]);

/** Soft light of a colour, stretched over the ellipse (rx, ry) around (x, y). */
function shine(ctx, color, x, y, rx, ry, alpha) {
  if (alpha <= 0.01) return;
  let p = lights.get(color);
  if (!p) {
    lights.set(color, p = picture([-32, -32, 32, 32], g => {
      const grad = g.createRadialGradient(0, 0, 0, 0, 0, 32);
      for (const [o, a] of [[0, 'ff'], [0.25, 'a8'], [0.55, '40'], [1, '00']]) grad.addColorStop(o, color + a);
      g.fillStyle = grad; g.fillRect(-32, -32, 64, 64);
    }));
  }
  const before = ctx.globalAlpha;
  ctx.globalAlpha = before * alpha;
  ctx.drawImage(p.canvas, x - rx, y - ry, rx * 2, ry * 2);
  ctx.globalAlpha = before;
}
/** Pool of light on the floor below a hovering item. */
const groundGlow = (ctx, it, color, k) => shine(ctx, color, 0, itemRadius(it), 38, 8, 0.6 * k);

// For painting pictures. Shapes are SVG path strings.
function fill(g, d, color, alpha = 1) { g.globalAlpha = alpha; g.fillStyle = color; g.fill(new Path2D(d)); g.globalAlpha = 1; }
function line(g, d, color, width, alpha = 1) {
  g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(new Path2D(d)); g.globalAlpha = 1;
}
function inside(g, d, paint) { g.save(); g.clip(new Path2D(d)); paint(); g.restore(); }

// ---------------------------------------------------------------------------------------------------------------- weapons

/**
 * Per weapon: the point on its axis around which it turns, resting angle and size while it hovers over the ground, and how far the picture
 * reaches from that point to the back, to the front and to the sides.
 */
const REST = {
  blade: { mid: 27, angle: -58, size: 1, back: 48, front: 49, side: 16 }, hammer: { mid: 34, angle: -62, size: 0.88, back: 74, front: 54, side: 27 },
  lance: { mid: 20, angle: -56, size: 0.8, back: 80, front: 81, side: 19 }, fists: { mid: 0, angle: -14, size: 1, back: 32, front: 30, side: 26 },
  bow: { mid: 0, angle: -72, size: 0.95, back: 44, front: 44, side: 20 }, scythe: { mid: 8, angle: -48, size: 0.95, back: 40, front: 52, side: 29 },
};
/** How far a weapon turned by `a` radians reaches down. */
const reachDown = (w, a) => Math.max(Math.sin(a) * w.front, -Math.sin(a) * w.back) + Math.abs(Math.cos(a)) * w.side;

function paletteOf(weapon, owner) {
  const look = looks[owner];
  return look?.art ? look.art.palette(weapon) : { ...WEAPON_PALETTES[weapon], ...look?.palette };
}

/** A whole weapon in the colours of its owner, with its turning point at the origin. */
function weaponPicture(weapon, owner) {
  const list = loose[weapon] ??= [];
  return list[owner + 1] ??= picture([-86, -44, 86, 44], g => paintWeapon(g, weapon, owner), paletteOf(weapon, owner).glow);
}
function paintWeapon(g, weapon, owner) {
  const art = looks[owner]?.art, palette = paletteOf(weapon, owner);
  const paint = () => {
    if (!art) { drawWeapon(g, weapon, palette); return; }
    for (const [name, x] of WEAPON_PARTS[weapon]) {
      const b = art.part(name, weapon);
      if (b.outlined) g.drawImage(b.ink, b.x + x, b.y, b.w, b.h);
      g.drawImage(b.image, b.x + x, b.y, b.w, b.h);
    }
  };
  if (weapon === 'fists') {
    for (const [x, y, a] of [[-9, -10, -10], [9, 10, 8]]) { g.save(); g.translate(x, y); g.rotate(a * RAD); paint(); g.restore(); }
    return;
  }
  g.translate(-REST[weapon].mid, 0);
  if (weapon === 'bow') drawBowString(g, 0, palette);
  paint();
}

function drawWeaponItem(ctx, it, tick, alpha) {
  const p = weaponPicture(it.what, it.owner), rate = spinRate(it), angle = it.spin + rate * (alpha - 1);
  if (it.state === 'ground') { drawResting(ctx, it, p, tick, alpha); return; }
  if (it.state === 'fly') {
    // Two fading copies behind it show the spin and the way it flies.
    const before = ctx.globalAlpha;
    for (let i = 2; i > 0; i--) {
      const back = i * 0.45;
      ctx.save();
      ctx.globalAlpha = before * (i === 2 ? 0.16 : 0.3);
      ctx.translate(-it.vx * back, -it.vy * back); ctx.rotate((angle - rate * back) * RAD); ctx.scale(1, it.face);
      stamp(ctx, p);
      ctx.restore();
    }
    shine(ctx, p.glow, 0, 0, 52, 52, 0.35);
  }
  ctx.rotate(angle * RAD);
  ctx.scale(1, it.face);
  stamp(ctx, p);
}

/** On the ground: it comes down spinning, hops once, swings into its resting angle and hovers there. */
function drawResting(ctx, it, p, tick, alpha) {
  const w = REST[it.what], t = it.t + alpha, k = clamp01(t / 16), rest = it.face < 0 ? -180 - w.angle : w.angle;
  const swing = ((rest - it.spin) % 360 + 540) % 360 - 180, angle = (it.spin + swing * ease(k)) * RAD, scale = lerp(1, w.size, k);
  const lift = (reachDown(w, angle) * scale - itemRadius(it) + 5) * backOut(clamp01((t + 1) / 8)); // it may touch the floor but never sinks in
  groundGlow(ctx, it, p.glow, k);
  ctx.translate(0, -lift - Math.sin(tick * 0.07 + it.uid) * 3 * k);
  shine(ctx, p.glow, 0, 0, 46, 46, 0.3 * k);
  ctx.rotate(angle);
  ctx.scale(scale, scale * it.face);
  stamp(ctx, p);
}

// ------------------------------------------------------------------------------------------------------------------- Echo

const ECHO = { tones: ['#FFFBEA', '#FFDF7E', '#F79A3C', '#8457F0'], glow: '#FFC94D' };

/**
 * The shards of an Echo cannot agree on a shape: they drift from one weapon to the next. Each row is one shard as
 * [x, y, direction in degrees, half length, half width], in the same order in every formation, so that shards travel between them.
 */
const FORMS = [
  [[0, 14, 90, 27, 8.5], [-14, -17, 190, 9.5, 5], [14, -17, -10, 9.5, 5], [0, -28, -90, 9, 4.4], [0, -41, -90, 3.4, 3.2], [0, -17, 90, 5, 4]],         // blade
  [[0, 16, 90, 24, 4.6], [-14, -19, 180, 13, 11.5], [14, -19, 0, 13, 11.5], [0, -36, -90, 5.6, 5], [0, 44, 90, 3.2, 3.2], [0, -19, -90, 8.5, 4.6]], // hammer
  [[0, 18, 90, 25, 4], [-10, -11, 222, 8.5, 4], [10, -11, -42, 8.5, 4], [0, -28, -90, 17, 8], [0, 46, 90, 3, 3], [0, -8.5, -90, 4.4, 4.4]],         // lance
  [[-19, 1, -84, 15, 12.5], [19, -9, -96, 15, 12.5], [20, 12, 90, 4.6, 9.5], [-20, 22, 90, 4.6, 9.5], [1, -25, -80, 6, 3.6], [-1, 20, 100, 6, 3.6]], // fists
  [[-2, 0, 0, 24, 3.4], [3, 20, 112, 19, 5.6], [3, -20, -112, 19, 5.6], [27, 0, 0, 7, 6], [-27, 0, 180, 4, 4.4], [10.5, 0, 90, 5, 4.4]],            // bow
  [[-10, 18, 118, 20, 4.4], [9, 0, -35, 7.5, 5], [23, -9, -80, 12, 6.5], [15, -28, -145, 13, 6.5], [-6, -37, 188, 9, 4], [-20, 39, 118, 3.2, 3.2]], // scythe
];
const HOLD = 74, MORPH = 34; // ticks in one shape, ticks to the next
const SHARDS = 6;
const CORNERS = new Float64Array(SHARDS * 10); // per shard: tail, left, tip, right, and the spot on the ridge between left and right
const RIMS = new Float64Array(SHARDS * 8);     // per shard: tail, left, tip, right of its outline
const TONES = new Uint8Array(SHARDS * 4);      // per shard: tail-left, tail-right, tip-left, tip-right, as an index into ECHO.tones

/** Lay out the shards at time t, as far apart as `loose` says. They change shape in a half turn and sway a little in between. */
function arrangeShards(t, loose) {
  const n = Math.floor(t / (HOLD + MORPH)), k = ease(clamp01((t - n * (HOLD + MORPH) - HOLD) / MORPH)), burst = Math.sin(k * Math.PI);
  const from = FORMS[n % FORMS.length], to = FORMS[(n + 1) % FORMS.length], spread = 1 + loose + burst * 0.35;
  let turn = Math.cos((n + k) * Math.PI + Math.sin(t * 0.03) * 0.5);
  if (Math.abs(turn) < 0.12) turn = turn < 0 ? -0.12 : 0.12; // edge-on there would be nothing left to see
  for (let i = 0, o = 0; i < SHARDS; i++, o += 10) {
    const a = from[i], b = to[i], bend = b[2] - a[2], dir = (a[2] + (bend - 360 * Math.round(bend / 360)) * k) * RAD;
    const x = lerp(a[0], b[0], k) * spread * turn, y = lerp(a[1], b[1], k) * spread + Math.sin(t * 0.05 + i * 2.1) * 0.8;
    const half = lerp(a[3], b[3], k) * (1 - burst * 0.18), wide = lerp(a[4], b[4], k), ridge = Math.sin(t * 0.035 + i * 1.7) * 0.55;
    const ax = Math.cos(dir) * turn, ay = Math.sin(dir), len = Math.sqrt(ax * ax + ay * ay) || 1, nx = -ay / len, ny = ax / len;
    const wx = x - ax * half * 0.34, wy = y - ay * half * 0.34; // the widest point lies behind the middle, as on a blade
    CORNERS[o] = x - ax * half; CORNERS[o + 1] = y - ay * half; CORNERS[o + 2] = wx + nx * wide; CORNERS[o + 3] = wy + ny * wide;
    CORNERS[o + 4] = x + ax * half; CORNERS[o + 5] = y + ay * half; CORNERS[o + 6] = wx - nx * wide; CORNERS[o + 7] = wy - ny * wide;
    CORNERS[o + 8] = wx + nx * wide * ridge; CORNERS[o + 9] = wy + ny * wide * ridge;
    outline(i * 8, x, y, ax / len, ay / len, half * len, wide);
    for (let f = 0; f < 4; f++) {
      const side = f & 1 ? -1 : 1, end = f < 2 ? -0.7 : 0.35; // the facet looks sideways, and a bit toward its end
      const lit = -(nx * side + ax / len * end) * 0.55 - (ny * side + ay / len * end) * 0.8 - side * ridge * 0.35;
      TONES[i * 4 + f] = lit > 0.62 ? 0 : lit > 0.02 ? 1 : lit > -0.6 ? 2 : 3;
    }
  }
}

/** Corners of a shard that is RIM wider on all sides. (ux, uy) is its direction, `half` its half length, `wide` its half width. A thin point ends early. */
const RIM = 2.5, SPIKE = 9;
function outline(o, x, y, ux, uy, half, wide) {
  const front = half * 1.34, back = half * 0.66, a = Math.hypot(front, wide), b = Math.hypot(back, wide); // the two edges of one side
  const tip = half + Math.min(SPIKE, RIM * a / wide), tail = half + Math.min(SPIKE, RIM * b / wide);
  const k = RIM / (1 + (front * back - wide * wide) / (a * b)), u = (wide / a - wide / b) * k - half * 0.34, v = (front / a + back / b) * k + wide;
  RIMS[o] = x - ux * tail; RIMS[o + 1] = y - uy * tail; RIMS[o + 2] = x + ux * u - uy * v; RIMS[o + 3] = y + uy * u + ux * v;
  RIMS[o + 4] = x + ux * tip; RIMS[o + 5] = y + uy * tip; RIMS[o + 6] = x + ux * u + uy * v; RIMS[o + 7] = y + uy * u - ux * v;
}

/** A triangle with the right angle in the corner, in the colour of the outline and in every tone. Its long side reaches a little over, or seams would show. */
const CELL = 28, GAP = 4, COLORS = [INK, ...ECHO.tones];
function paintTriangles() {
  const canvas = Object.assign(document.createElement('canvas'), { width: COLORS.length * (CELL + GAP), height: CELL }), g = canvas.getContext('2d');
  COLORS.forEach((color, i) => {
    g.save(); g.translate(i * (CELL + GAP), 0); g.beginPath(); g.rect(0, 0, CELL, CELL); g.clip();
    g.beginPath(); g.moveTo(-1, -1); g.lineTo(CELL * 1.06 + 1, -1); g.lineTo(-1, CELL * 1.06 + 1); g.fillStyle = color; g.fill(); g.restore();
  });
  canvases.push(canvas);
  return canvas;
}

/**
 * Six shards out of 36 triangles, each a picture stretched between three points. Do not go back to drawing them as paths: on one evening that made the
 * driver of an Intel UHD 620 reset in more than half of the runs of one scene (GPU page fault), and the game stood still for seconds. Resets still
 * happen on that machine without it, but rarely. Do not paint them on a canvas of the CPU either: handing a new picture to the GPU costs about 1 ms
 * per Echo and frame.
 */
function stampShards(ctx) {
  const pic = shared.triangles ??= paintTriangles(), m = ctx.getTransform(), c = CORNERS, r = RIMS;
  // The picture's corner goes to (x, y), the ends of its two short sides to (x1, y1) and (x2, y2).
  const tri = (color, x, y, x1, y1, x2, y2) => {
    x1 -= x; y1 -= y; x2 -= x; y2 -= y;
    ctx.setTransform(m.a * x1 + m.c * y1, m.b * x1 + m.d * y1, m.a * x2 + m.c * y2, m.b * x2 + m.d * y2, m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f);
    ctx.drawImage(pic, color * (CELL + GAP), 0, CELL, CELL, 0, 0, 1, 1);
  };
  if (ctx.globalAlpha > 0.9) { // when an Echo blinks, the outline would shine through
    for (let o = 0; o < r.length; o += 8) { tri(0, r[o + 2], r[o + 3], r[o], r[o + 1], r[o + 4], r[o + 5]); tri(0, r[o + 6], r[o + 7], r[o], r[o + 1], r[o + 4], r[o + 5]); }
  }
  for (let i = 0; i < TONES.length; i++) {
    const o = (i >> 2) * 10, end = i & 2 ? o + 4 : o, side = i & 1 ? o + 6 : o + 2, over = i & 1 ? 0 : 0.06; // the left half reaches a little under the right one
    tri(TONES[i] + 1, c[end], c[end + 1], c[side], c[side + 1], c[o + 8] + (c[o + 6] - c[o + 2]) * over, c[o + 9] + (c[o + 7] - c[o + 3]) * over);
  }
  ctx.setTransform(m);
}

/** The beam an Echo comes down in: flat rays that fade out above and below. */
function paintBeam(g) {
  const grad = g.createLinearGradient(0, -330, 0, 80);
  for (const [o, a] of [[0, '00'], [0.45, '4a'], [0.8, 'a0'], [0.9, '70'], [1, '00']]) grad.addColorStop(o, `#FFD978${a}`);
  for (const [d, a] of [['M-13 -330 H13 L32 80 H-32 Z', 0.5], ['M-5 -330 H5 L17 80 H-17 Z', 0.75], ['M-1.5 -330 H1.5 L5 80 H-5 Z', 1]]) fill(g, d, grad, a);
}

function drawEcho(ctx, it, tick, alpha) {
  const t = tick + alpha + it.uid * 61, since = it.t + alpha, grounded = it.state === 'ground', k = grounded ? clamp01(since / 18) : 0;
  const beam = grounded ? 1 - clamp01(since / 10) : clamp01(since / 12); // it closes when the Echo touches down
  if (beam > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= beam * 0.8;
    ctx.scale(grounded ? beam : 0.85 + 0.15 * Math.sin(t * 0.21), 1);
    stamp(ctx, part('beam'));
    ctx.restore();
  }
  if (grounded) groundGlow(ctx, it, ECHO.glow, k);
  ctx.translate(0, -34 * backOut(k) - Math.sin(t * 0.06) * 3.5 * k);
  const glow = 62 + 5 * Math.sin(t * 0.11);
  shine(ctx, ECHO.glow, 0, 0, glow, glow, 0.55);
  arrangeShards(t, grounded ? 0.5 * (1 - clamp01(it.life / T.items.blink)) : 0); // when its time runs out it falls apart
  ctx.scale(0.86, 0.86);
  stampShards(ctx);
}

// --------------------------------------------------------------------------------------------------------------- Tar Bomb

const POT = 'M-6 -11.5 Q-14.6 -7.5 -14.6 1.5 Q-14.2 13 0 13.4 Q14.2 13 14.6 1.5 Q14.6 -7.5 6 -11.5 Z';
const TAR = 'M-7.5 -16 H7.5 L7 -11.5 Q12 -9 14 -3 Q14.5 1.5 12 1.5 Q10 1.4 9.8 -1.6 Q9 -4.6 7.4 -3 Q6.8 5.5 4.2 5.8 Q1.6 5.8 1.8 0 Q0.4 -3.6 -1.4 -1.6 Q-1.6 2.6 -4.2 2.4 Q-6.4 2 -6.2 -2.6 Q-8 -5 -9.6 -2 Q-10.2 4.4 -12.4 4 Q-15 3.2 -14 -3.4 Q-12 -9 -7 -11.5 Z';
const SPLAT = 'M-12 -14 Q-17 -16 -21 -20 Q-26 -22.5 -27.5 -18 Q-28 -13.5 -22 -12.5 Q-18 -11 -17 -6 Q-18 -1 -19 2.5 Q-24 5 -27 9 Q-29 14.5 -24 15.5 Q-19 15.5 -17 11 Q-14 12 -12 16 Q-12.5 21 -10.5 27 Q-8 31.5 -5.2 27 Q-4 21 -2 17 Q4 17 8 15.5 Q11 17 13 21 Q16.5 25.5 20 22 Q22 18 17 14 Q15 11 17 7 Q21 4.5 25.5 6 Q31 5.5 30 0.5 Q28 -3.5 23 -2 Q18 -2 17 -6 Q17 -10 20 -13 Q22.5 -18.5 17.5 -19.5 Q13 -19 12 -14 Q6 -17 0 -17 Q-7 -17 -12 -14 Z '
  + 'M-33 -25 A2.4 2.4 0 1 0 -32.9 -25 Z M27 17 A2.1 2.1 0 1 0 27.1 17 Z M-14 32 A1.8 1.8 0 1 0 -13.9 32 Z';

/** A clay pot full of tar. `hot`: just before it bursts. */
function paintPot(g, hot) {
  line(g, POT, INK, 5.6); line(g, TAR, INK, 5.6);
  fill(g, POT, hot ? '#FF8B2E' : '#D8693B');
  inside(g, POT, () => {
    fill(g, 'M-16 -14 H2 Q-9 -4 -7 14 H-16 Z', hot ? '#FFC24A' : '#F2955A', 0.9);
    fill(g, 'M16 -12 Q12 10 -8 14 H16 Z', hot ? '#D8372C' : '#8E3A48');
    line(g, 'M-15 4.6 L-10.6 8 L-6.2 4.6 L-1.8 8 L2.6 4.6 L7 8 L11.4 4.6 L16 8', hot ? '#FFF4C0' : '#FFE3B0', 2.2);
    line(g, 'M-16 11 H16', hot ? '#FFF4C0' : '#FFE3B0', 1.4, 0.75);
  });
  if (hot) line(g, 'M-9 -2 L-5.5 2 L-8 6 M6 -4 L9.5 1 L6.5 4 L9 9 M-1 6 L1.5 9.5 L-0.5 13', '#FFF6D0', 1.5);
  line(g, POT, INK, 1.5);
  fill(g, TAR, hot ? '#6E1F45' : '#33204F');
  inside(g, TAR, () => {
    fill(g, 'M-16 -18 H16 V-13 H-16 Z', hot ? '#E0542F' : '#553A7C');
    fill(g, 'M-12 -8 Q-9 -12 -4 -12 L-5 -9.6 Q-9 -9 -11 -4 Z', hot ? '#FFC58A' : '#A98BE0');
    fill(g, 'M3 -9.6 H8 L7.4 -8 H3 Z', hot ? '#FF9A4A' : '#7A5AB8');
  });
  line(g, TAR, INK, 1.4);
}
function paintSplat(g) {
  line(g, SPLAT, INK, 4.6); fill(g, SPLAT, '#33204F');
  line(g, 'M-24.5 -18.5 Q-22 -17.5 -20 -15.5 M-24.5 10 Q-22.5 7.5 -20.5 6 M22.5 0.2 Q25 -0.4 27 0.8 M15 -13 Q16 -16 17.5 -17', '#8E6BCB', 1.8);
}

/** 1 when the fuse has just ticked, falling to 0 within 9 ticks. The same beats are heard as GADGET 'tick' events. */
function fuseBeat(life) {
  let last = T.items.bombFuse;
  for (const at of T.items.bombTicks) if (life <= at) last = at;
  const k = 1 - clamp01((last - life) / 9);
  return k * k;
}

function drawBomb(ctx, it, tick, alpha) {
  const fuse = T.items.bombFuse, t = it.t + alpha, flying = it.state === 'fly', stuck = it.state === 'stuck', lit = stuck || (flying && it.life < fuse);
  const life = it.life - alpha, burn = lit ? 1 - clamp01(life / fuse) : 0, beat = lit ? fuseBeat(life) : 0;
  if (lit) { const r = 34 + beat * 20 + burn * 14; shine(ctx, '#FF7A2E', 0, 0, r, r, 0.3 + burn * 0.6); }
  if (stuck) {
    const k = 0.94 * backOut(clamp01(t / 7));
    ctx.save(); ctx.scale(it.uid & 1 ? -k : k, k); stamp(ctx, part('splat')); ctx.restore();
    ctx.rotate(it.spin * (1 - backOut(clamp01(t / 9))) * RAD); // the weight of the tar turns it upright
  } else if (flying) ctx.rotate((it.spin + spinRate(it) * (alpha - 1)) * RAD);

  // With every beat it swells, and it stays a little bigger each time. The wick burns down to the neck.
  const swell = 1 + burn * burn * 0.32 + beat * 0.12, left = 1 - burn * 0.85, wx = 9 * left, wy = -16 - 9 * Math.sin(left * 1.9), before = ctx.globalAlpha;
  ctx.scale(swell, swell);
  ctx.beginPath(); ctx.moveTo(0, -14); ctx.quadraticCurveTo(0.5, -16 - 9 * left, wx, wy);
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
  ctx.strokeStyle = '#E9CF9A'; ctx.lineWidth = 2; ctx.stroke();
  stamp(ctx, part('pot'));
  if (burn > 0) {
    ctx.globalAlpha = before * clamp01(burn * 0.9 + beat * 0.5); stamp(ctx, part('potHot'));
    if (beat > 0.2) { ctx.globalAlpha = before * (beat - 0.2) * (0.4 + burn * 0.6); stamp(ctx, part('potFlash')); }
    ctx.globalAlpha = before;
  }
  if (lit || flying) drawSpark(ctx, wx, wy, 6.5 + Math.sin((tick + alpha) * 1.9) * 1.8 + burn * 3, (tick + alpha) * 0.5);
}

/** Hand-cut spark: an eight-pointed star in two flat tones and ink. */
function drawSpark(ctx, x, y, r, turn) {
  for (let pass = 0; pass < 3; pass++) {
    const R = pass === 0 ? r + 2.2 : pass === 1 ? r : r * 0.55;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = turn + i * TAU / 16, d = i & 1 ? R * 0.42 : i & 2 ? R * 0.72 : R;
      ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.fillStyle = pass === 0 ? INK : pass === 1 ? '#FF9A2E' : '#FFF6CF';
    ctx.fill();
  }
}

// ------------------------------------------------------------------------------------------------------------ Bramble Orb

const BALL = 'M0 -14.5 A14.5 14.5 0 1 1 -0.01 -14.5 Z';
const THORN = 'M-3.8 -13 Q-3 -18.5 3.5 -23.5 Q4.6 -17 4 -12 Z';
const VINES = ['M-15 -5 Q-4 -15 6 -6 Q13 0 14 8', 'M-13 8 Q-8 -4 3 2 Q10 6 4 15', 'M-5 -15 Q-9 -4 -2 5 Q3 10 -6 14', 'M4 -15 Q15 -9 8 2 Q4 9 12 10'];

function paintOrb(g) {
  const thorns = paint => {
    for (let i = 0; i < 9; i++) { const k = i % 3 === 1 ? 0.86 : 1; g.save(); g.rotate(i * TAU / 9 + (i % 2) * 0.12); g.scale(k, k); paint(); g.restore(); }
  };
  thorns(() => line(g, THORN, INK, 5));
  line(g, BALL, INK, 5.6);
  thorns(() => {
    fill(g, THORN, '#F4614F');
    fill(g, 'M0.5 -12 Q1 -18 3.5 -23.5 Q4.6 -17 4 -12 Z', '#A52F4E');
    fill(g, 'M-2.6 -14 Q-1.8 -18 1.6 -20.8 Q-0.6 -17.6 -0.8 -14 Z', '#FFC3A0');
  });
  const core = g.createRadialGradient(0, 0, 1, 0, 0, 15);
  core.addColorStop(0, '#FBFFD8'); core.addColorStop(0.5, '#BDF25A'); core.addColorStop(1, '#3C9A52');
  fill(g, BALL, core);
  inside(g, BALL, () => {
    for (const v of VINES) { line(g, v, INK, 8.4); line(g, v, '#2C7C56', 5.6); line(g, v, '#58B765', 3); }
    for (const v of VINES) line(g, v, '#B9E47C', 0.9, 0.9);
  });
  line(g, BALL, INK, 1.6);
}
/** Light and shadow that stay where they are while the ball rolls below them. */
function paintOrbLight(g) {
  fill(g, 'M14 -4 A14.5 14.5 0 0 1 -12 8.2 Q4 10 14 -4 Z', '#1B1A4E', 0.42);
  fill(g, 'M-10.5 -5.5 Q-7.5 -11.5 -0.5 -12 Q-6.5 -8.5 -8.6 -3.6 Z', '#FFFFF0', 0.8);
}

function drawOrb(ctx, it, tick, alpha) {
  const live = it.state === 'fly', rolling = it.ground >= 0, r = live ? 36 : 28;
  shine(ctx, '#B9F25A', 0, 0, r, r, live ? 0.5 : 0.3 + 0.08 * Math.sin(tick * 0.1));
  ctx.save();
  if (live && rolling) ctx.translate(0, -4); // the thorns, not the ball, touch the floor
  ctx.scale(0.86, 0.86);
  if (live && !rolling) {
    const way = Math.atan2(it.vy, it.vx), k = Math.min(1, Math.sqrt(it.vx * it.vx + it.vy * it.vy) / 26);
    ctx.rotate(way); ctx.scale(1 + k * 0.16, 1 - k * 0.1); ctx.rotate(-way);
  }
  ctx.save();
  ctx.rotate((it.spin + spinRate(it) * (alpha - 1)) * RAD);
  stamp(ctx, part('orb'));
  ctx.restore();
  stamp(ctx, part('orbLight'));
  ctx.restore();
}

// -------------------------------------------------------------------------------------------------------------- Snapbloom

// Jaws and leaves grow to the right from the root at the origin. The left one is the mirrored shape in lighter colours, because the light comes
// from there. All contours lie below all fills, so that the plant has one outline.
const JAW = 'M0 1 Q14.5 -3 14 -17 Q13.4 -28.5 2.5 -35 Q-1 -24 -0.5 -12 Z';
const GUM = 'M0 -1 Q5.5 -9 5 -19 Q4.6 -28 2.5 -35 Q-1.2 -24 -0.6 -12 Z';
const TEETH = 'M4.8 -27 L-5 -26 L4.6 -22 Z M5.2 -20.5 L-5.8 -18.5 L4.8 -15 Z M4.8 -13.5 L-4.6 -11 L3.6 -8.5 Z';
const LEAF = 'M0 0 Q9 -9 23 -4.5 Q15 3.5 0 3 Z';
const BULB = 'M-9.5 -5 Q-12 4 -5 6 H5 Q12 4 9.5 -5 Q0 -10 -9.5 -5 Z';

function paintJaw(g, left) {
  fill(g, JAW, left ? '#F2548F' : '#D63C7E');
  if (left) fill(g, 'M6.5 -3 Q12 -8 11.6 -17 Q11 -25 5 -31 Q9.5 -24 9 -16 Q8.6 -8 6.5 -3 Z', '#FFB3CF');
  else fill(g, 'M3 0 Q14.5 -3 14 -17 Q13.4 -28.5 2.5 -35 Q10 -27 10 -16 Q9.6 -6 3 0 Z', '#93215F');
  fill(g, GUM, '#7A1B58');
  line(g, TEETH, INK, 1.8); fill(g, TEETH, CREAM);
  line(g, JAW, INK, 1.4);
}
function paintLeaf(g, left) {
  fill(g, LEAF, left ? '#35B27F' : '#1E7F6E');
  line(g, 'M3 1 Q11 -4 20 -4', INK, 1.2, 0.7);
  fill(g, 'M4 -2 Q11 -7 20 -4.6 Q11 -5 5 -0.4 Z', left ? '#A6EE9C' : '#4FC594');
}
function paintBulb(g) {
  fill(g, BULB, '#2C9A78');
  fill(g, 'M1 -8 Q9 -7 9.5 -5 Q12 4 5 6 H1 Q6 0 1 -8 Z', '#17615F');
  fill(g, 'M-8 -4 Q-5 -7 -1 -7 Q-6 -4 -7.6 0 Z', '#A6EE9C');
  line(g, BULB, INK, 1.4);
}

function stampJaws(ctx, left, right, open, stretch) {
  for (let m = -1; m < 2; m += 2) {
    ctx.save();
    ctx.scale(m, 1); ctx.translate(1.2, -4); ctx.rotate(open * 50 * RAD); ctx.scale(1, stretch);
    stamp(ctx, m < 0 ? left : right);
    ctx.restore();
  }
}
function stampLeaves(ctx, left, right, open) {
  for (let m = -1; m < 2; m += 2) { ctx.save(); ctx.scale(m, 1); ctx.rotate((4 - open * 10) * RAD); stamp(ctx, m < 0 ? left : right); ctx.restore(); }
}

/**
 * The plant, growing up from the origin.
 * @param {number} open     0 = shut, 1 = wide
 * @param {number} lure     Brightness of the light between the jaws
 * @param {number} stretch  Length of the jaws
 */
function drawBloom(ctx, open, lure, stretch, color) {
  const y = -10 - 12 * open, baited = open > 0.05;
  if (baited) shine(ctx, color, 0, y, 24 * lure, 24 * lure, 0.9 * Math.min(1, open));
  stampLeaves(ctx, part('leafInk'), part('leafInk'), open); stampJaws(ctx, part('jawInk'), part('jawInk'), open, stretch); stamp(ctx, part('bulbInk'));
  if (baited) {
    ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, y);
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
    ctx.strokeStyle = '#4FB58A'; ctx.lineWidth = 2.2; ctx.stroke();
    disc(ctx, 0, y, 5.2 * open, INK); disc(ctx, 0, y, 3.4 * open, color); disc(ctx, -1, y - 1, 1.3 * open, CREAM);
  }
  stampJaws(ctx, part('jawLeft'), part('jawRight'), open, stretch); stampLeaves(ctx, part('leafLeft'), part('leafRight'), open); stamp(ctx, part('bulb'));
}
function disc(ctx, x, y, r, color) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = color; ctx.fill(); }

function drawMine(ctx, it, _tick, alpha) {
  const t = it.t + alpha, color = looks[it.owner]?.color ?? '#FFD34A', { mineArm, mineDelay, mineRange } = T.items;
  if (it.state === 'fall' || it.state === 'ground' || it.state === 'fly') {
    // A bud to carry around: upright while it waits, tumbling while it flies.
    if (it.state === 'fly') ctx.rotate((it.spin + spinRate(it) * (alpha - 1)) * RAD);
    ctx.translate(0, 12.5); ctx.scale(0.82, 0.82);
    drawBloom(ctx, 0, 0, 1, color);
    return;
  }
  ctx.translate(0, itemRadius(it) - 4);
  if (it.state === 'stuck') {
    // It lands flat, pulls itself up and trembles more and more until it opens.
    const ready = clamp01(t / mineArm), splash = 1 - clamp01(t / 12), size = 0.62 + 0.38 * backOut(ready);
    ctx.rotate(Math.sin(t * 1.1) * 3 * ready * RAD);
    ctx.scale(size * (1 + 0.25 * splash), size * (1 - 0.3 * splash));
    drawBloom(ctx, 0, 0, 1, color);
  } else if (it.state === 'armed') {
    const breath = Math.sin(t * 0.09);
    shine(ctx, color, 0, 3, mineRange, 7, 0.35 + 0.15 * breath); // as wide as it can bite
    drawBloom(ctx, backOut(clamp01(t / 14)) * (0.94 + 0.06 * breath), 1 + 0.25 * Math.sin(t * 0.21), 1, color);
  } else {
    const k = clamp01(t / (mineDelay * 0.75));
    ctx.scale(1.15 - 0.2 * k, 1.05 + 0.5 * Math.sin(k * Math.PI * 0.8));
    drawBloom(ctx, 1.15 * (1 - k * k * k), 1.6, 1.25 - 0.25 * k, color);
  }
}

// ----------------------------------------------------------------------------------------------------------------- public

const JAW_BOX = [-9, -41, 20, 7], LEAF_BOX = [-5, -13, 29, 9], BULB_BOX = [-17, -14, 17, 11], POT_BOX = [-24, -28, 24, 22], ORB_BOX = [-27, -27, 27, 27];
/** Pictures that look the same for everyone: [box, paint]. */
const SHARED = {
  beam: [[-34, -330, 34, 80], paintBeam],
  pot: [POT_BOX, g => paintPot(g, false)], potHot: [POT_BOX, g => paintPot(g, true)], potFlash: [POT_BOX, g => { fill(g, POT, '#FFF8E0'); fill(g, TAR, '#FFF8E0'); }],
  splat: [[-40, -32, 36, 38], paintSplat],
  orb: [ORB_BOX, paintOrb], orbLight: [ORB_BOX, paintOrbLight],
  jawInk: [JAW_BOX, g => line(g, JAW, INK, 5.6)], jawLeft: [JAW_BOX, g => paintJaw(g, true)], jawRight: [JAW_BOX, g => paintJaw(g, false)],
  leafInk: [LEAF_BOX, g => line(g, LEAF, INK, 5.2)], leafLeft: [LEAF_BOX, g => paintLeaf(g, true)], leafRight: [LEAF_BOX, g => paintLeaf(g, false)],
  bulbInk: [BULB_BOX, g => line(g, BULB, INK, 5.2)], bulb: [BULB_BOX, paintBulb],
};
const GADGET = { bomb: drawBomb, orb: drawOrb, mine: drawMine };
const HALO = { bomb: '#FF9A4A', orb: '#B9F25A', mine: '#FF86B4' };

/** A bomb on a fighter's back belongs in front of that fighter, everything else lies behind the fighters. */
export const itemInFront = it => it.state === 'stuck' && it.stuckTo >= 0;

/**
 * @param {CanvasRenderingContext2D} ctx  In world units
 * @param {import('../sim/state.js').ItemState} it
 * @param {number} tick    match.tick
 * @param {number} alpha   0..1 between the last two ticks
 */
export function drawItem(ctx, it, tick, alpha) {
  const grounded = it.state === 'ground';
  ctx.save();
  measureScale(ctx);
  ctx.translate(it.px + (it.x - it.px) * alpha, it.py + (it.y - it.py) * alpha);
  if (grounded && it.life < T.items.blink) {
    const beat = it.life < 40 ? 8 : 16;
    if (it.life % beat < beat / 2) ctx.globalAlpha *= 0.28;
  }
  if (it.what === 'echo') drawEcho(ctx, it, tick, alpha);
  else if (it.kind === 'weapon') drawWeaponItem(ctx, it, tick, alpha);
  else {
    if (grounded || it.state === 'fall') { // nobody's yet
      const k = grounded ? clamp01((it.t + alpha) / 16) : 0;
      groundGlow(ctx, it, HALO[it.what], k);
      shine(ctx, HALO[it.what], 0, -12 * k, 40, 40, 0.4);
      if (grounded) ctx.translate(0, -12 * backOut(k) - Math.sin(tick * 0.07 + it.uid) * 2.5 * k);
    }
    GADGET[it.what](ctx, it, tick, alpha);
  }
  ctx.restore();
}

const IDLE = { kind: 'gadget', what: '', state: 'fall', life: 0, t: 0, spin: 0, vx: 0, vy: 0, face: 1, ground: -1, owner: -1, uid: 0 };
/** A gadget at rest, centred on the origin and about `size` wu tall: for hands, belts and menus. */
export function drawGadget(g, what, size = 30) {
  g.save();
  g.scale(size / 34, size / 34);
  measureScale(g);
  IDLE.what = what;
  GADGET[what](g, IDLE, 0, 0);
  g.restore();
}

/** An arrow in the colours of whoever shot it. The picture is a little longer than the part that hurts, because of the feathers. */
function arrowPicture(owner, length) {
  const key = (owner + 1) * 1000 + length;
  let p = arrows.get(key);
  if (!p) {
    const palette = paletteOf('bow', owner);
    arrows.set(key, p = picture([-length - 8, -12, 10, 12], g => drawArrow(g, palette, length), palette.glow));
  }
  return p;
}

/**
 * (x, y) is the tip. In flight an arrow draws a thin wake, in a wall it quivers and fades.
 * @param {CanvasRenderingContext2D} ctx  In world units
 * @param {import('../sim/state.js').ProjectileState} p
 * @param {number} alpha
 */
export function drawProjectile(ctx, p, alpha) {
  const length = Math.round(p.len) + 14, arrow = arrowPicture(p.owner, length);
  ctx.save();
  measureScale(ctx);
  ctx.translate(p.px + (p.x - p.px) * alpha, p.py + (p.y - p.py) * alpha);
  ctx.rotate(Math.atan2(p.vy, p.vx));
  if (p.vx < 0) ctx.scale(1, -1); // the light still comes from above
  const before = ctx.globalAlpha;
  if (p.stuck) {
    const t = p.stuckT + alpha;
    ctx.translate(7, 0); // the head is inside the wall, the tail swings
    ctx.rotate(Math.sin(t * 2.1) * 9 * Math.exp(-t * 0.2) * RAD);
    ctx.globalAlpha = before * clamp01((20 - t) / 7);
  } else {
    const wake = length + Math.min(70, 8 + (p.t + alpha) * 9), power = clamp01(p.charge / T.combat.chargeTicks), wide = 2.6 + power * 3;
    ctx.globalAlpha = before * 0.45;
    ctx.beginPath(); ctx.moveTo(-12, -wide); ctx.lineTo(-wake, 0); ctx.lineTo(-12, wide); ctx.closePath();
    ctx.fillStyle = arrow.glow; ctx.fill();
    ctx.globalAlpha = before;
    shine(ctx, arrow.glow, -8, 0, 20 + 14 * power, 14 + 8 * power, 0.7 * power);
  }
  stamp(ctx, arrow);
  ctx.restore();
}
