// Tavi Sparkstep, the Thunder's Apprentice. Stars and zigzags everywhere: three locks of hair that are bolts of lightning, a stripe around the chest,
// the teeth of the gauntlets, the stars in their eyes. The emblem, a bolt in a star of thunder, closes the belt. What hangs next to it is lunch. Owner: D.
//
// The parts are ordinary ones. Four items are not in the library and live here: `Bolt` (a lock of hair), `Acting` (hair and headband have moods),
// `Arcs` (sparks that jump between the locks) and `Zigzag` (the stripe). `Dumpling` is a prop, see SNACK in src/anim/clips/tavi.js.
import { blob, eyes, limb, part, strand, trunk } from '../fighter/skin.js';
import { ellipse, poly, shade, smooth, stroke, svg, tint } from '../fighter/shapes.js';
import { INK } from '../fighter/color.js';
import { solid } from '../fighter/painter.js';
import { Contour } from '../fighter/soft.js';
import { SNACK } from '../../anim/clips/tavi.js';

// ── Head. Drawn around the centre of the skull, looking to the right at a three-quarter angle ──────────────────────────────────────────────

const SKULL = smooth([
  [0, -21.4], [9.6, -19.8], [16.4, -14.4], [19, -7], [18.4, -1.8], [19.7, 4.4], [18.4, 10.4], [14.6, 17], [8.6, 19.8], [0.8, 18.2], [-6.6, 13.6], [-12, 9], [-17.6, 5], [-20.8, -3], [-20.4, -11], [-15, -18.2], [-7.8, -21],
]);
/** Shaved sides: the dark roots show from the temple to the nape. */
const ROOTS = smooth([[-3, -24, 1], [-4, -10], [-5, -2], [-5.6, 3.6, 1], [-9, 1], [-13.4, 8], [-17, 15, 1], [-30, 8, 1], [-30, -24, 1]]);

function drawHead(g) {
  g.form(SKULL, 'skin', { cel: 3.6, rim: 1, line: 1.5, inside: () => g.flat(ROOTS, 'roots') });
  // Nose, ear, and a copper ring in it.
  g.line([[9.8, 7.2], [12.4, 9.4], [16, 8]], 1.5);
  g.form(smooth([[-13, 0.2], [-10, -3.2], [-6, -2], [-5.2, 2.4], [-7.4, 7.4], [-10.4, 8.4], [-12.8, 5]]), 'skin', { cel: 1.6, rim: 0, line: 1.4 });
  g.line([[-11, 1], [-9, -0.8], [-7.4, 1], [-9.4, 4.2]], 1.3);
  g.form(ellipse(-8.8, 9.6, 2.5, 2.9), 'copper', { cel: 0.8, rim: 0, line: 1.2 }); g.flat(ellipse(-8.8, 9.6, 0.9, 1.3), g.ink);
}

const HAIR = smooth([
  [18, -17.6, 1], [20.8, -24], [15, -30.4], [5.4, -33.6], [-6.4, -38.6, 1], [-3.4, -32], [-11, -31], [-21.6, -32.6, 1], [-17.4, -25.4], [-29, -21, 1], [-20.6, -16.4], [-23, -8, 1], [-12, -13], [0, -17.4], [10, -19],
]);
function drawHair(g) {
  g.form(HAIR, 'hair', { cel: 3.2, line: 1.5, rim: 0, shadow: g.P.hairLo });
  g.flat(smooth([[19.4, -22.4, 1], [14, -29], [5, -31.8], [-1.6, -33.4, 1], [4, -29.6], [12, -26]]), 'tips', 0.85);
  g.line([[-15, -19], [-6, -22.4], [2.6, -23]], 1.3); g.line([[-10, -26.4], [-4, -27.6], [1, -27.4]], 1.2);
}
/** The headband: higher in front than at the back, with the knot behind the ear. Nine stitches, one for every strike. */
function drawBand(g) {
  g.form(smooth([[18, -21, 1], [19.4, -15.4, 1], [10, -15.6], [-2, -13.2], [-13, -8.4], [-20.8, -3, 1], [-21.6, -9, 1], [-12, -14.6], [0, -19.2], [10, -21.2]]), 'band', { cel: 1.6, line: 1.4, rim: 0 });
  for (let i = 0; i < 9; i++) { const x = -17.4 + i * 1.45, y = -8.4 - i * 0.68; g.line([[x - 0.5, y - 1.6], [x + 0.5, y + 1.6]], 0.9, { ends: [1, 1], a: 0.75 }); }
  g.form(ellipse(-20.6, -5.8, 3.4, 4.2, 24), 'band', { cel: 1.4, line: 1.4, rim: 0 });
}

const EYE_N = smooth([[-5.4, 0.8], [-5, -5.4], [-0.6, -9.4], [4.6, -9], [8, -4.4], [7.6, 1.6], [3.8, 5.4], [-1.6, 5]]);
const EYE_F = smooth([[11.2, 0.4], [11.5, -5.8], [14.2, -9.2], [16.8, -7.6], [18, -2.8], [17, 2.4], [14.4, 4.4], [12, 3.4]]);
const BOLD = { a: 1 }, EVEN = { a: 1, ends: [0.7, 0.7] };
const WHITE = '#FFF8E6', GUMS = '#6E1B36', TONGUE = '#F0707E';

/** An open mouth: dark inside, tongue, teeth with the gap in front, ink around it. */
function mouth(g, points, { tongue = null, teeth = null, gap = null }) {
  const shape = smooth(points);
  g.flat(shape, GUMS);
  g.within(shape, () => { if (tongue) g.flat(tongue, TONGUE); if (teeth) g.flat(teeth, WHITE); if (gap) g.flat(poly(gap), GUMS); });
  g.line([...points, points[0]], 1.7, { a: 1, ends: [0.8, 0.8] });
}
/** A five-pointed star. */
const star = (x, y, r, deg = 0, inner = 0.46) => poly(Array.from({ length: 10 }, (_, i) => { const a = (deg - 90 + i * 36) * Math.PI / 180, d = i % 2 ? r * inner : r; return [x + Math.cos(a) * d, y + Math.sin(a) * d]; }));
/** The line of a spiral, for eyes that go round and round. */
const spiral = (x, y, rx, ry) => Array.from({ length: 13 }, (_, i) => { const a = i * 0.98 - 0.6, d = i / 12; return [x + Math.cos(a) * rx * d, y + Math.sin(a) * ry * d]; });

/** Everything below the pupils: eye whites, mouth, blush. */
function drawFace(g, mood, { blink }) {
  g.flat(ellipse(-2.6, 8.8, mood === 'happy' ? 4.4 : 3.8, mood === 'happy' ? 2.8 : 2.2), 'blush', mood === 'happy' ? 0.8 : 0.5);
  if ((mood === 'neutral' || mood === 'effort') && !blink) for (const e of [EYE_N, EYE_F]) { g.flat(e, WHITE); g.within(e, () => g.flat(ellipse(e === EYE_N ? 1 : 14.6, -10.4, 9, 5.6), '#B9B4D8', 0.65)); }
  if (mood === 'neutral') {
    // A grin that climbs one cheek, and the gap in it.
    mouth(g, [[2.4, 10, 1], [10.4, 13], [18.4, 9.6, 1], [16.2, 15.2], [10.6, 17.4], [5.4, 15]], { teeth: poly([[0, 6], [20, 6], [20, 15], [10, 15.8], [0, 14.4]]), gap: [[10.4, 11], [12.6, 11], [12.2, 15], [10.8, 15]] });
    g.line([[0.6, 11.2], [2.2, 9.6], [4.2, 9]], 1.4, BOLD);
  } else if (mood === 'effort') {
    // They call out every move while they do it.
    mouth(g, [[2.6, 10.6, 1], [10.4, 11.6], [18.4, 8.8, 1], [18, 14.4], [13, 18.6], [6.2, 17.4]], { tongue: ellipse(12.6, 19, 5, 3.2), teeth: poly([[0, 6], [20, 6], [20, 11.6], [10, 14], [0, 13]]), gap: [[10.2, 10], [12.4, 10], [12, 14.4], [10.6, 14.4]] });
  } else if (mood === 'hurt') {
    // Teeth clenched in a zigzag.
    const bite = smooth([[3.2, 12.6], [6, 9.8], [17.2, 8.6], [19, 11], [17.4, 15.4], [6, 17], [3.4, 15.4]]);
    g.flat(bite, WHITE); g.line([[3.2, 12.6], [6, 9.8], [17.2, 8.6], [19, 11], [17.4, 15.4], [6, 17], [3.4, 15.4], [3.2, 12.6]], 1.6, EVEN);
    g.flat(poly([[3.6, 13.2], [6.4, 11.8], [8.4, 14.2], [11, 11], [13.2, 13.6], [15.6, 10.6], [18.4, 12.2], [18.2, 13.4], [15.8, 12.4], [13.4, 15.4], [11, 12.8], [8.4, 16], [6.2, 13.6], [3.8, 14.8]]), g.ink);
  } else if (mood === 'ko') {
    mouth(g, [[5.4, 12.4], [10, 10.8], [16.6, 11.4], [16, 15], [10.8, 16.8], [6.4, 15.8]], { teeth: poly([[4, 8], [20, 8], [20, 12.6], [4, 13.4]]) });
    g.form(smooth([[9, 14], [14, 13.6], [15.4, 18.6], [13.4, 22], [10.4, 21.4], [8.8, 17.8]]), TONGUE, { cel: 1.2, line: 1.3, rim: 0 });
    g.line([[11.8, 15], [12.4, 18.8]], 1.1);
  } else {
    mouth(g, [[0.6, 9, 1], [10, 12], [19, 8, 1], [18, 14.4], [12.4, 19], [5.4, 16.8]], { tongue: ellipse(12, 19.4, 5.6, 3.8), teeth: poly([[-1, 5], [21, 5], [21, 11.2], [10, 14.2], [-1, 12]]), gap: [[9.8, 10], [12, 10], [11.7, 15], [10.3, 15]] });
    g.line([[-1, 10.4], [0.6, 8.6], [2.6, 7.8]], 1.5, BOLD);
  }
}

/** Everything above the pupils: lids, brows, and the plaster across the nose. */
function drawLids(g, mood, { blink }) {
  if (blink) {
    g.line([[-7.4, -4.4], [-2.6, -1], [3, -1], [8, -4]], 2.8, BOLD); g.line([[10.8, -4.2], [14.4, -1.6], [18.4, -4.6]], 2.5, BOLD); // above the plaster
  } else if (mood === 'neutral') {
    g.flat(smooth([[9, -3, 1], [6, -8.6], [0.4, -11.2], [-4.8, -8.8], [-8.6, -3.8, 1], [-5, -5.8], [-0.6, -8.2], [4.4, -7.4]]), g.ink);
    g.flat(smooth([[10.4, -4, 1], [13.2, -10], [17, -9.4], [19.8, -5, 1], [17.2, -6.6], [14.4, -7.4]]), g.ink);
    g.line([[-3, 5.4], [1, 6.6], [5, 5.4]], 1.2, { a: 0.8 });
  } else if (mood === 'effort') {
    // The inner corners come down; skin covers what the lid hides of the iris.
    g.flat(smooth([[9.4, -1.2, 1], [5.4, -4.8], [0, -7.2], [-7, -7.4, 1], [-6, -12, 1], [9.4, -11.2, 1]]), 'skin'); g.flat(smooth([[10, -1.4, 1], [13.4, -4.8], [19, -7.8, 1], [18.2, -11.4, 1], [10.6, -10, 1]]), 'skin');
    g.flat(smooth([[10.2, 0.2, 1], [6.2, -5.6], [0, -8.6], [-8.8, -9, 1], [-0.4, -6], [4.8, -3.2]]), g.ink);
    g.flat(smooth([[9.8, -0.4, 1], [12.8, -6], [20.2, -9.8, 1], [17.6, -6], [13.8, -3.4]]), g.ink);
    g.line([[-3, 5.2], [1, 6.4], [5, 5]], 1.3, { a: 0.9 });
  } else if (mood === 'hurt') {
    g.line([[-6.6, -7.4], [-1, -4.6], [6.4, -1.2], [-0.6, 1.4], [-5.8, 4.4]], 2.8, EVEN); g.line([[19, -6.6], [15.4, -4.2], [11.4, -1.4], [15, 0.8], [18.2, 3]], 2.4, EVEN);
  } else if (mood === 'ko') {
    g.flat(ellipse(1, -2, 6.6, 7), WHITE); g.flat(ellipse(14.8, -2.4, 3.9, 6.4), WHITE);
    g.line(spiral(1, -2, 6.8, 7.2), 1.9, { a: 1, ends: [0.9, 0.9] }); g.line(spiral(14.8, -2.4, 4.1, 6.6), 1.7, { a: 1, ends: [0.9, 0.9] });
  } else {
    // Stars in their eyes.
    g.flat(ellipse(1.2, -2, 7.2, 8), g.ink); g.flat(ellipse(14.8, -2.4, 4.3, 7.2), g.ink);
    g.flat(star(1.4, -1.8, 6.8, -6), 'spark'); g.at(14.9, -2.2, 4, () => g.flat(star(0, 0, 6.2), 'spark'), 0.62, 1);
    g.flat(ellipse(-1.6, -5.6, 1.6, 1.8), WHITE); g.flat(ellipse(13.4, -5.6, 1, 1.5), WHITE);
  }
  const [near, far] = BROWS[mood];
  g.line(near, 3.6, { a: 1, ends: [0.7, 0.2], color: g.P.brow }); g.line(far, 3.1, { a: 1, ends: [0.7, 0.2], color: g.P.brow });
  g.at(12, 3.6, -11, () => {
    g.form(smooth([[-6.4, -0.8], [-5, -2.4], [4.4, -2.4], [5.8, -0.8], [5.8, 0.9], [4.4, 2.4], [-5, 2.4], [-6.4, 0.9]]), 'plaster', { cel: 0.7, rim: 0, line: 1.3 });
    g.flat(poly([[-2, -2.3], [1.6, -2.3], [1.6, 2.3], [-2, 2.3]]), '#FFFAEC', 0.8);
  });
}
const BROWS = {
  neutral: [[[6, -12.6], [-0.6, -15.4], [-7.2, -12.2]], [[11.6, -13], [15, -16.2], [19, -13.6]]],
  effort: [[[8.8, -6.8], [0, -12.2], [-8.4, -12.8]], [[11, -7.2], [15.2, -11.8], [20, -13.4]]],
  hurt: [[[5.6, -15], [-0.8, -13.2], [-7.4, -9.6]], [[12, -14], [16, -12], [19.4, -8.8]]],
  ko: [[[5.6, -15], [-0.8, -13.8], [-6.8, -11]], [[12.2, -13.8], [16, -12.8], [19, -10.4]]],
  happy: [[[6, -14.2], [-0.8, -17], [-7.4, -13]], [[12, -14.6], [15.4, -16.8], [19.2, -13.4]]],
};

// ── Hair ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const INKED = solid(INK, 0.9);

/** Outline of a lock: [place along the chain 0..1, offset across it in wu], down one flank and back up the other, stepping out and in. */
const LOCK = [[0, -8], [0.52, -11], [0.42, -2.6], [1.06, 1], [0.66, 8.6], [0.74, 2.6], [0.2, 11], [0.28, 5.4], [0, 7]];
/** The bleached end of it. */
const TIP = [[0.8, -0.4], [1.06, 1], [0.8, 5.9], [0.87, 2.6]];

/** A lock of hair: a bolt of lightning that bends. `spark` 0..1 makes it bigger and lets it crackle: it is cut anew every second tick. */
class Bolt {
  constructor({ chain, size = 1, wave = 1 }, skin) {
    this.chain = chain; this.size = size; this.wave = wave; this.lock = new Contour(LOCK.length); this.tip = new Contour(TIP.length);
    this.style = skin.style('hair', false, { rim: 0, shadow: 'hairLo' }); this.bright = skin.style('tips', false, { rim: 0, glow: true });
  }
  build(f) {
    const p = f.chain(this.chain), spark = p.chain.spark ?? 0, k = f.scale * this.size * (1 + 0.16 * spark), cut = spark > 0.05 ? (f.tick >> 1) * 7 + this.wave * 13 : 0;
    this.trace(this.lock, LOCK, p, k, spark, cut); this.lock.close(f.sun, 0.42, 0);
    this.trace(this.tip, TIP, p, k, 0, 0); this.tip.close(f.sun, 0, 0);
  }
  trace(c, outline, p, k, spark, cut) {
    const n = p.n, { x, y } = p;
    c.begin();
    for (let i = 0; i < outline.length; i++) {
      const v = outline[i][1] * k * (cut ? 1 + spark * 0.34 * noise(cut + i) : 1), q = outline[i][0] * n, a = along(x, q - 0.4, n), b = along(y, q - 0.4, n), dx = along(x, q + 0.4, n) - a, dy = along(y, q + 0.4, n) - b, d = Math.sqrt(dx * dx + dy * dy) || 1;
      c.add(along(x, q, n) - dy / d * v, along(y, q, n) + dx / d * v, 9 * k, 1);
    }
    c.clockwise();
  }
  ink(p, width, paint) { p.grow(this.lock, width, paint); }
  fill(p) { p.form(this.lock, this.style); p.grow(this.tip, 0, this.bright.base); }
}
/** A line through the points of a chain, at point number q. It runs on straight beyond both ends. */
const along = (line, q, n) => { const i = Math.max(0, Math.min(n - 1, Math.floor(q))); return line[i] + (line[i + 1] - line[i]) * (q - i); };
/** Stable noise, -1..1. */
const noise = i => { const v = Math.sin(i * 127.1 + 31.7) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
const bolt = spec => ({ make: s => new Bolt(spec, s) });

// ── Acting ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** How the hair feels. lift: degrees up from its rest direction · fan: how far the locks spread · stiff, weight: how firmly they stand. */
const MOODS = {
  neutral: { lift: 0, fan: 1, stiff: 0.46, weight: 0.05 },
  effort: { lift: -8, fan: 0.74, stiff: 0.56, weight: 0.04 },
  hurt: { lift: 30, fan: 1.45, stiff: 0.24, weight: 0.1 },
  ko: { lift: -66, fan: 0.7, stiff: 0.05, weight: 0.6 },
  happy: { lift: 16, fan: 1.3, stiff: 0.5, weight: 0.04 },
};
const mixed = (a, b, k) => a + (b - a) * k;
/** Direction of the middle lock at rest, and what each lock adds to it. 180 is straight back, 270 straight up. */
const SWEPT = 186, LOCKS = { boltA: 28, boltB: 0, boltC: -28 };

/**
 * Hair and headband talk. This item has no picture of its own. It steps in front of the physics of the chains and changes their rest shapes once
 * per tick. The channel `glow` is static electricity: while a signature charges, and whenever a clip says so, the three locks rise to a star and
 * crackle. The tails of the headband stream with speed and hang when they stand.
 */
class Acting {
  constructor() {
    this.mood = MOODS.neutral; this.wired = false; this.glow = 0;
    this.spark = 0; this.lift = 0; this.fan = 1; this.flow = 0;              // eased: static, mood of the hair, and how much of the speed shows
    this.sole = NaN; this.low = NaN; this.level = 0; this.floor = NaN;       // see stand()
  }

  build(f) {
    this.mood = MOODS[f.face] ?? MOODS.neutral; this.glow = f.glow;
    if (!this.wired) this.wire(f);
  }

  /** Where is the floor? Where the lower sole has kept its height for a moment. Nobody knows in the air. */
  stand(near, far) {
    const low = Math.max(near, far);
    this.level = Math.abs(low - this.low) < 1.9 || Number.isNaN(this.low) ? this.level + 1 : 0;
    this.low = low;
    if (this.level >= 5) this.floor = low; else if (!(low <= this.floor + 4 && low > this.floor - 60)) this.floor = NaN;
  }

  wire(f) {
    this.wired = true;
    const hook = (name, before, after) => {
      const c = f.chain(name).chain, step = c.update;
      c.update = (rx, ry, angle, face, scale, wind, tick) => { before(c, tick, rx - c.x[0], ry - c.y[0], ry); step.call(c, rx, ry, angle, face, scale, wind, tick); after?.(c, face); rest(c); };
    };
    /** Nothing hangs through the floor, not even when they lie on it. */
    const rest = (c, thick = 4) => { const { y, py, n } = c, floor = this.floor - thick; for (let i = 1; i <= n; i++) if (y[i] > floor) y[i] = py[i] = floor; };
    hook('soleN', (c, tick, vx, vy, y) => { this.sole = y; });
    hook('soleF', (c, tick, vx, vy, y) => this.stand(this.sole, y));
    hook('snack', () => {}, c => rest(c, 12));
    Object.keys(LOCKS).forEach((name, i) => {
      const len = f.chain(name).chain.spec.len;
      hook(name, (c, tick) => {
        const { mood, spark } = this, s = c.spec, calm = SWEPT + this.lift + LOCKS[name] * this.fan;
        if (i === 0) { // the first lock leads the mood of all three
          this.spark += (Math.min(1, this.glow) - this.spark) * (this.glow > this.spark ? 0.34 : 0.1);
          this.lift += (mood.lift - this.lift) * 0.25; this.fan += (mood.fan - this.fan) * 0.25;
        }
        s.angle = mixed(calm, 226 + LOCKS[name] * 1.4, spark) + (spark > 0.05 ? noise((tick >> 1) * 3 + i * 17) * (4 + 9 * spark) : 0);
        s.stiff = mixed(mood.stiff, 0.66, spark); s.stiffTip = s.stiff * 0.62; s.gravity = mood.weight * (1 - spark); s.len = len * (1 + 0.14 * spark);
        c.spark = spark;
      });
    });
    const tail = (s, hang) => {
      const k = this.flow;
      s.angle = mixed(hang, 184, k); s.curl = mixed(-6, 0, k); s.stiff = mixed(0.1, 0.05, k); s.gravity = mixed(0.62, 0.14, k); s.drag = mixed(0.18, 0.1, k); s.wind = mixed(0.5, 2.4, k);
    };
    hook('tailN', (c, tick, vx, vy) => { const want = Math.min(1, Math.max(0, Math.sqrt(vx * vx + vy * vy) - 1.6) / 5); this.flow += (want - this.flow) * (want > this.flow ? 0.3 : 0.12); tail(c.spec, 130); }, behind);
    hook('tailF', c => tail(c.spec, 112), behind);
  }

  ink() {}
  fill() {}
}
/** The tails of the headband never swing across the face: whatever gets in front of the knot is pushed back. */
function behind(c, face) {
  for (let i = 1; i <= c.n; i++) {
    const front = (c.x[i] - c.x[0]) * face + 1;
    if (front > 0) { c.x[i] -= front * face * 0.7; c.px[i] -= front * face * 0.45; }
  }
}
const acting = { make: () => new Acting() };

/** Little arcs that jump between two points while there is static in the air. `list`: [bone or ~chain, x, y, the same three for the other end]. */
class Arcs {
  constructor(list, skin) { this.list = list; this.X = new Float64Array(6); this.Y = new Float64Array(6); this.light = solid(skin.flat('spark')); this.on = 0; }
  build(f) { this.on = f.ghost ? 0 : f.glow; }
  ink() {}
  fill(p, f) {
    if (this.on < 0.3) return;
    const { list, X, Y } = this, cut = f.tick >> 1, o = f.spot;
    for (let i = 0; i < list.length; i++) {
      if (noise(cut * 5 + i * 3) > this.on * 1.2 - 0.9) continue; // now here, now there
      const e = list[i]; f.place(e[0], e[1], e[2], o);
      const x = o.x, y = o.y; f.place(e[3], e[4], e[5], o);
      const dx = o.x - x, dy = o.y - y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      for (let j = 0; j < 6; j++) {
        const off = j > 0 && j < 5 ? (j & 1 ? 1 : -1) * (3.4 + 2.6 * noise(cut * 11 + i * 7 + j)) * f.scale : 0;
        X[j] = x + dx * j / 5 - dy / d * off; Y[j] = y + dy * j / 5 + dx / d * off;
      }
      p.band(X, Y, 6, 4.6, 4.2, INKED); p.band(X, Y, 6, 2.2, 1.8, this.light);
    }
  }
}
const arcs = list => ({ make: s => new Arcs(list, s) });

// ── Hands: boxing wraps over the palm, three fingers and a thumb. +x runs along the fingers, for 'grip' along the handle ─────────────────────

const PALM = smooth([[-8.2, -5], [-2, -7.2], [4, -7], [5.8, -1], [4.8, 6], [-2, 7.4], [-8.2, 5.2]]);
const finger = (g, pts, cel = 1.1) => g.form(smooth(pts), 'skin', { cel, line: 1.2, rim: 0 });
/** The wrapped palm with the edges of the bandage. */
function palm(g, shape = PALM) {
  g.form(shape, 'wrap', { cel: 2.4, line: 1.2 });
  g.within(shape, () => { g.line([[-6.4, -8], [-4.6, 0], [-6, 8]], 1.1, { ends: [1, 1], a: 0.6 }); g.line([[-1.6, -8], [0.4, 0], [-1, 8]], 1.1, { ends: [1, 1], a: 0.6 }); });
}
function drawHand(g, shape) {
  if (shape === 'grip') {
    palm(g, smooth([[-6.6, -7], [2, -7.6], [7, -5.4], [8.2, 1], [6, 5.4], [-5.4, 5.4], [-8.2, 0]]));
    for (const x of [-4.8, -0.2, 4.4]) finger(g, [[x - 2.4, 1.4], [x + 2, 1.2], [x + 2.6, 5.8], [x + 0.4, 9], [x - 2.2, 7.6]]);
    finger(g, [[0.4, -7], [6.4, -7], [10, -4], [8.4, -1.4], [2.6, -2.4]]);
  } else if (shape === 'fist') {
    for (const y of [-4.2, 0, 4.2]) finger(g, [[2, y - 2.6], [7.6, y - 2.8], [10, y], [8.2, y + 2.4], [2, y + 2.4]]);
    palm(g);
    finger(g, [[-2, 1.6], [3.8, 0.6], [7, 2.8], [5, 5.8], [-1, 6.4]]);
  } else if (shape === 'open') {
    // Spread as wide as it goes: the hand is a star, too.
    finger(g, [[2, -6.4], [7.6, -11], [12.4, -13], [13.4, -10.4], [10, -6.6], [5, -2.6]]); finger(g, [[3, -3], [10.6, -3.4], [16.8, -2.6], [16.6, 0.6], [10.4, 1], [3, 1.6]]); finger(g, [[2, 1], [8.8, 4], [13, 8], [11.2, 10.4], [6.4, 8], [1, 5.4]]);
    finger(g, [[-4.6, -4.6], [-4, -11], [-1.4, -14.4], [1.6, -13], [1.4, -6]]);
    palm(g);
  } else if (shape === 'point') {
    finger(g, [[2, -5.8], [10, -6.2], [18.4, -5.2], [18.4, -2], [10, -1.6], [2, -1.6]]);
    for (const y of [0.6, 4.4]) finger(g, [[2, y - 2.2], [7, y - 2.4], [9, y], [7.4, y + 2.2], [2, y + 2.2]]);
    palm(g);
    finger(g, [[-2, 1.4], [3.4, 0.6], [6, 2.6], [4, 5.2], [-1, 5.8]]);
  } else {
    finger(g, [[2, -5.8], [8.6, -5], [13.6, -0.8], [11.8, 1.8], [7, -0.6], [2, -1]]); finger(g, [[2, -2], [8.6, -0.8], [12.2, 3.6], [10.2, 5.6], [6, 2.8], [1, 2.6]]); finger(g, [[1, 1], [6.4, 2.8], [8.6, 7], [6.4, 8.4], [2.8, 6.2], [-1, 5.4]]);
    palm(g);
    finger(g, [[-3.2, -5.2], [1, -7.2], [6, -5.4], [5.6, -3], [1, -3.2]]);
  }
}

// ── Outfit ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Copper wire around the forearm, five turns, wider toward the elbow. +x runs along the forearm. */
function drawCoil(g) {
  g.flat(smooth([[1.6, -6.4, 1], [18.6, -5, 1], [18.6, 5, 1], [1.6, 6.4, 1]]), g.ink);
  for (let i = 0; i < 5; i++) {
    const x = 2.6 + i * 3.7, r = 7.8 - i * 0.55;
    g.form(stroke([[x - 0.9, -r], [x + 0.7, -r * 0.4], [x + 0.9, r * 0.4], [x - 0.5, r]], 3.9, [0.72, 0.72]), 'copper', { cel: 1.2, line: 1.1, rim: 0.6 });
    g.shine([[x - 0.9, -r + 1.6], [x + 0.2, -r * 0.3]], 1.2, { a: 0.8 });
  }
}

/** Their emblem in the interface: a bolt in a star of thunder. */
const bolted = k => poly([[10, -46], [-25, 7], [-5, 7], [-14, 46], [27, -10], [6, -10], [19, -46]].map(([x, y]) => [x * k, y * k]));
function drawBuckle(g) {
  const burst = (r0, r1) => poly(Array.from({ length: 20 }, (_, i) => { const a = (i / 20 * 360 - 90) * Math.PI / 180, r = i % 2 ? r0 : r1 + (i % 4 ? 0 : 1); return [Math.cos(a) * r, Math.sin(a) * r]; }));
  g.form(burst(6.4, 9.6), 'star', { cel: 1.6, line: 1.4, rim: 0 });
  g.form(bolted(0.15), 'spark', { cel: 0, volume: 0, rim: 0, line: 1 });
}

/** Lunch: a bamboo steamer, two tiers and a lid, tied to the belt. It hangs from the origin. */
function drawSteamer(g) {
  for (const y of [14.4, 8.8]) {
    g.form(smooth([[-12, y, 1], [12, y, 1], [12.2, y + 3], [11.2, y + 6, 1], [-11.2, y + 6, 1], [-12.2, y + 3]]), 'bamboo', { cel: 2.4, line: 1.3, rim: 0 });
    g.line([[-11, y + 1.9], [0, y + 2.5], [11, y + 1.9]], 1.1, { ends: [1, 1], a: 0.6 });
  }
  g.form(smooth([[-13, 9.4, 1], [-11.4, 5.6], [0, 2.6], [11.4, 5.6], [13, 9.4, 1], [0, 10.8]]), 'bamboo', { cel: 1.8, line: 1.3, rim: 0 });
  g.shine([[-8.4, 6.4], [-3.4, 4.9], [1, 4.6]], 1.4, { a: 0.65 });
  // The cord goes around everything and up to the belt.
  g.line([[0.6, -3], [0.2, 8], [0.6, 20.4]], 2.2, { color: g.P.trim, a: 1, ends: [1, 1] }); g.line([[-3.4, 1.4], [0, 3.4], [3.8, 1]], 2, { color: g.P.trim, a: 1, ends: [0.5, 0.5] });
}

/** Toes. The sole is at y = 2.7. */
function drawToes(g) {
  g.line([[8.6, -2.6], [5.4, -1.6], [3.6, 0.6]], 1.4); g.line([[5.6, -4.8], [3.4, -3.4], [2.6, -1.4]], 1.3);
  g.flat(ellipse(8.2, -1.4, 1.6, 1, 34), g.P.tips, 0.55);
}

/** Degrees around the body from one corner of the zigzag to the next. */
const CORNER = 30, RAD = Math.PI / 180;
/** Value between two neighbours of a list. `step` -1 runs backwards. */
const between = (list, i, q, step = 1) => list[i] + (list[i + step] - list[i]) * q;

/**
 * The zigzag around the chest. It is painted on the surface of the trunk: its corners lie at fixed angles around the spine, so the stripe slides
 * when the body twists. It wraps the trunk whose first layer it decorates. `u` height on the trunk, `high` half height of the zigzag, both 0..1.
 */
class Zigzag {
  constructor({ trunk: base, u, high, width, color }, skin) {
    this.base = base.make(skin); this.u = u; this.high = high; this.width = width; this.n = 0; this.X = new Float64Array(9); this.Y = new Float64Array(9);
    this.line = skin.style(color, false, { glow: true }).base;
  }
  build(f) {
    this.base.build(f);
    // From the front edge of the silhouette (0) to the back edge (180), bending at every corner in between.
    const { hipYaw } = f.rig, yaw = hipYaw + (f.rig.yaw - hipYaw) * Math.min(1, this.u * 1.15);
    this.n = 0; this.point(f, yaw, 0);
    for (let t = CORNER * (Math.floor(yaw / CORNER) + 1) - yaw; t < 179; t += CORNER) this.point(f, yaw, t);
    this.point(f, yaw, 180);
  }
  /** The next point of the stripe, `t` degrees around the trunk from the front edge of its silhouette. */
  point(f, yaw, t) {
    const l = this.base.layers[0], { c, at } = l, m = at.length, k = f.scale, turn = (yaw + t) / CORNER, part = turn - Math.floor(turn);
    const u = this.u + ((Math.floor(turn) & 1 ? part : 1 - part) * 2 - 1) * this.high;
    let i = 1; while (i < m - 1 && at[i] > u) i++; // the samples run from the neck down
    const q = (at[i - 1] - u) / (at[i - 1] - at[i]), side = between(l.wide, i - 1, q) * k * Math.sin(yaw * RAD), deep = k * Math.cos(yaw * RAD), a = between(l.front, i - 1, q) * deep, b = between(l.back, i - 1, q) * deep;
    const front = Math.sqrt(a * a + side * side), back = Math.sqrt(b * b + side * side), way = Math.cos(t * RAD), share = (way * (way > 0 ? front : back) + back) / (front + back);
    // Both edges of the trunk at this height, from its contour: down the front, up the back.
    const head = (l.cap0 === 'round' ? 1 : 0) + i - 1, tail = head + 2 * (m - i) + 1 + (l.cap1 === 'round' ? 1 : 0), x = between(c.x, tail, q, -1), y = between(c.y, tail, q, -1);
    this.X[this.n] = x + (between(c.x, head, q) - x) * share; this.Y[this.n++] = y + (between(c.y, head, q) - y) * share;
  }
  ink(p, width, paint) { this.base.ink(p, width, paint); }
  fill(p, f) { const w = this.width * f.scale; this.base.fill(p, f); p.band(this.X, this.Y, this.n, w + 2.4, w + 2.4, INKED); p.band(this.X, this.Y, this.n, w, w, this.line); }
}
const zigzag = spec => ({ make: s => new Zigzag(spec, s) });

// ── Snacks ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A dumpling, 15 wu wide, pleated on top. */
function drawDumpling(g) {
  g.form(smooth([[-7.6, 3.4], [-6.6, -1.4], [-2.6, -4.6], [0, -7.4, 1], [2.8, -4.6], [6.8, -1.4], [7.8, 3.4], [4.6, 6.4], [-4.4, 6.4]]), 'dough', { cel: 2, rim: 0 });
  for (const x of [-3.4, 0, 3.4]) g.line([[x * 0.25, -5], [x * 0.8, -2], [x * 1.1, 1]], 1.1, { a: 0.6 });
}
/** Both cheeks full. Chewing is a step between two pictures. */
function drawMunch(g, step) {
  const d = step === 'b' ? 1.4 : 0;
  g.form(smooth([[-5.4, 12.6 + d], [0, 6.4], [10, 8.4], [19.6, 7.2], [24.6, 11.6 + d], [22.4, 18 + d], [13, 21.4 + d], [2, 20 + d]]), 'skin', { cel: 2.4, rim: 0.8, line: 0 });
  g.flat(ellipse(3.4, 13 + d, 3.6, 2.6), 'blush', 0.7);
  g.line([[12, 13.4 + d], [14.2, 12 + d * 1.6], [16.4, 13.6 + d], [18.8, 12.2 + d]], 1.8, BOLD);
  g.flat(ellipse(18.6, 17.4 + d, 0.9, 0.8), 'dough');
}
const says = code => f => Math.abs(f.draw - code) < 0.004;

/** The dumpling on its way: in the near or the far hand, or tossed from there into the mouth. It stays upright, whatever the hand does. */
class Dumpling {
  constructor(side, skin) {
    const near = side === 'N';
    this.hand = `hand${side}`; this.held = says(near ? SNACK.near : SNACK.far); this.from = near ? SNACK.toss : SNACK.tossFar; this.skin = skin; this.m = new Float64Array(6); this.baked = null;
  }
  build(f) {
    const toss = (f.draw - this.from) / (SNACK.caught - SNACK.toss), flies = toss > -0.01 && toss < 1.01;
    this.baked = flies || this.held(f) ? this.skin.partImage('dumpling', '', false, f.flip) : null;
    if (!this.baked) return;
    const o = f.spot, { m } = this, k = f.scale;
    // On the fingertips, or on top of the gauntlet: where everybody can see it.
    const fists = f.weapon === 'fists';
    f.place(this.hand, fists ? 0 : 13, fists ? 0 : -2, o);
    let x = o.x + (fists ? 3 * k : 0), y = o.y - (fists ? 24 : 8) * k, a = 0;
    if (flies) { f.place('head', 13, 12, o); x += (o.x - x) * toss; y += (o.y - y) * toss - 4 * 62 * toss * (1 - toss) * k; a = toss * Math.PI * 4; }
    m[0] = Math.cos(a) * k; m[1] = Math.sin(a) * k; m[2] = -m[1]; m[3] = m[0]; m[4] = x; m[5] = y;
  }
  ink(p, width, paint, layer) { if (this.baked) p.image(this.baked, layer, this.m); }
  fill(p) { if (this.baked) p.image(this.baked, 'image', this.m); }
}
const dumpling = side => ({ make: s => new Dumpling(side, s) });

// ── Their own weapons. Sizes are fixed by WEAPON_GEO ────────────────────────────────────────────────────────────────────────────────────────

/** The crack of light every Echo carries: an ink slot with a glow inside. The outlines are those of the default art, where the engine adds the glow. */
function crack(g, shape) { g.ctx.strokeStyle = g.ink; g.ctx.lineWidth = 2.8; g.ctx.lineJoin = 'round'; g.ctx.stroke(shape.path); g.flat(shape, 'glow'); }

/** One turn of thick copper wire across +x, `r` high on either side. */
function turn(g, x, r, w) {
  g.form(stroke([[x - 1.6, -r], [x + 0.8, -r * 0.45], [x + 1.2, r * 0.4], [x - 0.8, r]], w, [0.74, 0.74]), 'metal', { cel: 1.5, line: 1.3, rim: 0.8 });
  g.shine([[x - 1.5, -r + 2], [x + 0.2, -r * 0.35]], 1.5, { a: 0.85 });
}
/** Coil gauntlet. The origin is the middle of the hand, +x is the punch, -y is the back of the hand. Rubber inside, copper outside, a row of teeth in front. */
function drawGauntlet(g) {
  g.form(smooth([[-25, -11.6, 1], [-8, -9, 1], [-8, 10, 1], [-25, 12.4, 1]]), 'dark', { cel: 3, rim: 0 });
  turn(g, -21.4, 14.4, 5); turn(g, -16.8, 13.2, 4.8); turn(g, -12.4, 12, 4.6);
  g.form(smooth([[-9.4, -10.6, 1], [0, -14.6], [9, -13.6], [12.6, -4], [12.4, 6], [8, 12.8], [-2, 14], [-9.6, 11.4, 1]]), 'dark', { cel: 3.6, line: 1.4 });
  g.form(smooth([[-9.2, -9.6, 1], [-4, -14.4], [7, -15], [9.4, -7.2, 1], [-1, -3.2], [-9, -1.6, 1]]), 'metal', { cel: 1.8, line: 1.3, rim: 0.8 });
  g.shine([[-7, -10.6], [-2, -13], [5, -13.4]], 1.5);
  crack(g, poly([[-5.6, -6.2], [7.2, -9.2], [6.6, -6.4], [-4.8, -3.4]]));
  g.form(poly([[7, -15], [14.4, -14.6], [12.8, -9.4], [18.4, -7], [14.4, -2.4], [18.8, 1.4], [13.8, 4.6], [15.4, 10], [8, 9.4], [9.6, -3]]), 'accent', { cel: 1.8, line: 1.4, rim: 0 });
  g.shine([[8.8, -12.8], [12, -12.6]], 1.5);
  g.form(smooth([[-7.4, 3], [1, 0.4], [8.6, 2.2], [11.4, 6.6], [7.2, 10.8], [-3, 10.6], [-7.8, 8]]), 'dark', { cel: 2.2, line: 1.4, rim: 0 });
  g.shine([[-4.6, 3.8], [1, 2.2], [6, 3]], 1.4, { a: 0.5 });
}

/** The handle: a rope grip. Its pommel is an old key, for luck; somebody once flew one on a kite. The chain starts at x = 15. */
function drawHandle(g) {
  g.form(smooth([[-22, -3.6, 1], [-4, -4.6], [9, -4, 1], [9, 4, 1], [-4, 4.2], [-22, 3.6, 1]]), 'dark', { cel: 2.2, rim: 0 });
  for (const x of [-17, -11.6, -6.2, -0.8, 4.6]) g.line([[x - 1.8, 4], [x + 1.8, -4]], 1.4, { ends: [1, 1] });
  g.form(poly([[-25, 2], [-20, 2], [-20, 8.6], [-22, 8.6], [-22, 6], [-23.4, 6], [-23.4, 8.6], [-25, 8.6]]), 'accent', { cel: 0.8, line: 1.2, rim: 0 });
  g.form(ellipse(-28, 0, 6.4, 6.8), 'accent', { cel: 1.8, line: 1.3, rim: 0 }); g.form(ellipse(-28.4, 0, 2.6, 2.9), g.ink, { cel: 0, rim: 0, volume: 0 });
  g.form(smooth([[7, -6, 1], [12.4, -7], [17.6, -3.4], [17.6, 3.4], [12.4, 7], [7, 6, 1]]), 'metal', { cel: 2.2, line: 1.3, rim: 0.8 });
  crack(g, poly([[9.6, -1.3], [14, -1.3], [14, 1.3], [9.6, 1.3]]));
}

/** The head: the tip of a lightning rod. A copper spike through a glass ball, and a crescent whose horns are two bolts. The origin is the socket. */
function drawRod(g) {
  g.form(smooth([[-15.4, -24.6, 1], [-5.6, -22.4], [-4.4, -29.6, 1], [10, -27.6], [24, -21.4], [34, -8], [36, 3], [31, 16.4], [19, 26], [4, 30.4, 1], [2, 23], [-9, 24.4, 1], [2.6, 15.8], [12.6, 12.2], [19.4, 3.6], [19, -5], [12.4, -12.4], [-0.6, -15.4]]), 'metal', { cel: 0, rim: 0, volume: 0.4, line: 1.2, inside: () => {
    g.flat(smooth([[2, 34, 1], [44, 34, 1], [44, -10, 1], [31, -8], [30, 6], [20, 18], [2, 24]]), shade(g.P.metal, 0.34));
    g.flat(smooth([[-16, -14, 1], [4, -18.4], [15, -14], [23, -2], [17, 11.4], [4, 18.6, 1], [12, 12], [19, 3], [18, -6], [8, -15], [-16, -10, 1]]), tint(g.P.metal, 0.72));
  } });
  crack(g, svg('M15.6 -21.4 Q29.8 -15 30.4 0 Q30 13 19.6 20.2 Q26 10.8 26 0 Q25.2 -13 15.6 -21.4 Z', [15.6, -21.4, 30.4, 20.2]));
  g.form(smooth([[-6, -3.2, 1], [24, -3.6, 1], [26, -7, 1], [45, 0, 1], [26, 7, 1], [24, 3.6, 1], [-6, 3.2, 1]]), 'rod', { cel: 1.8, line: 1.4, rim: 0 });
  g.shine([[8, -1.8], [24, -2], [36, -1.4]], 1.4);
  g.form(ellipse(3, 0, 8, 8), 'glass', { cel: 2.4, line: 1.4 });
  g.shine([[-1.6, -3.4], [1.4, -5.4], [5, -5.2]], 2);
  g.form(ellipse(-6.4, 0, 4.2, 4.6), 'accent', { cel: 1.2, line: 1.3, rim: 0 }); g.flat(ellipse(-6.6, 0, 1.6, 1.8), g.ink);
}

// ── Assembly ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const foot = side => {
  const f = `foot${side}`, t = `toe${side}`, shin = `shin${side}`, far = side === 'F';
  return [
    blob({ color: 'skin', far, depth: 10, points: [
      { at: shin, x: 16, y: -4.4 }, { at: f, x: 6.6, y: -5 }, { at: t, x: 0, y: -5.4 }, { at: t, x: 6, y: -5.6 }, { at: t, x: 10.4, y: -2.6 }, { at: t, x: 10.6, y: 1 }, { at: t, x: 8, y: 2.7 }, { at: t, x: 0, y: 2.7 }, { at: f, x: 0, y: 6 }, { at: f, x: -7.6, y: 6 }, { at: f, x: -9.6, y: 1.6 }, { at: shin, x: 16, y: 4.8 },
    ] }),
    blob({ color: 'wrap', far, depth: 9, rim: 0, line: 1.3, points: [
      { at: shin, x: 14, y: -5.4, sharp: 1 }, { at: f, x: 5.2, y: -6 }, { at: f, x: 10, y: -5 }, { at: t, x: 1, y: -5.8, sharp: 1 }, { at: t, x: -0.6, y: 2.9, sharp: 1 }, { at: f, x: 3, y: 6.4 }, { at: f, x: -3, y: 6.4, sharp: 1 }, { at: f, x: -6.2, y: 0.6 }, { at: shin, x: 14, y: 6, sharp: 1 },
    ] }),
    part('strap', { bone: f, side }), part('toes', { bone: t, side }),
  ];
};
/** Edges of the bandage over the instep. */
const drawStrap = g => { g.line([[-5.6, -2.6], [1, -1.4], [7, -5.6]], 1.2, { a: 0.6 }); g.line([[-5.8, 1.4], [3, 2.2], [10.4, -4.4]], 1.2, { a: 0.6 }); };

const leg = side => limb('leg', side, [
  { color: 'skin', u: [0.4, 1], w: [[0.4, 6, 6], [0.5, 5.6, 5.2], [0.64, 5.2, 6.6], [0.84, 4.4, 4.8], [1, 4.2, 4.4]] },
  { color: 'wrap', u: [0.7, 1.02], w: [[0.7, 6, 7.2], [0.86, 5.4, 6], [1.02, 5.2, 5.6]], cap: ['flat', 'flat'], line: 1.4, rim: 0, marks: [{ u: 0.78 }, { u: 0.86, sag: -1.6 }, { u: 0.93 }] },
  { color: 'shorts', u: [0, 0.455], w: [[0, 12, 12.6], [0.1, 14.4, 15], [0.3, 17, 17.4], [0.4, 13.4, 14], [0.455, 8.4, 9]], cap: ['round', 'flat'], line: 1.5, shine: [0.08, 0.3, 2.6], marks: [{ u: 0.36, f: 0.2, b: 0.72, sag: -3 }] },
  { color: 'trim', u: [0.42, 0.49], w: [[0.42, 8.8, 9.6], [0.49, 8.2, 8.8]], cap: ['flat', 'flat'], line: 1.4, rim: 0 },
]);
const arm = side => limb('arm', side, [{ color: 'skin', w: [[0, 6.4], [0.2, 6.3], [0.36, 5.4], [0.5, 4.8], [0.66, 5.2], [1, 4]] }]);
const bare = f => f.weapon !== 'fists';

export default {
  palettes: [
    { // Static: the blue hour, when the hair on your arms stands up
      skin: '#B06E42', blush: '#EA6A45', roots: '#46283A', brow: '#3B2230', hair: '#FFD233', hairLo: '#F29A1F', tips: '#FFF6B8', band: '#5CC6FF', cloth: '#27407E', stripe: '#7FD0FF', shorts: '#4468CF', trim: '#FFC52E', star: '#2B4FD0',
      wrap: '#FFF0D2', plaster: '#FFD2A6', copper: '#E08A4A', spark: '#FFE14D', bamboo: '#DDAA62', dough: '#FFF3DA', iris: '#1B62C9', iris2: '#63CBFF', glass: '#57C4F5', rod: '#E38B45',
      weapon: { fists: { metal: '#E38B45', dark: '#2E3F86', accent: '#FFE08A', glow: '#FFE14D' }, scythe: { metal: '#CFE0F6', dark: '#2E3F86', accent: '#FFC52E', glow: '#FFE14D' } },
    },
    { // Magenta Arc: after midnight, under the neon signs
      skin: '#8C5242', blush: '#E0486E', roots: '#241A30', brow: '#22162B', hair: '#F243AE', hairLo: '#A427A8', tips: '#FFE0F6', band: '#F9C6E4', cloth: '#2A2438', stripe: '#FF4FD6', shorts: '#4A3D6B', trim: '#EC3FA8', star: '#6A2BD0',
      wrap: '#DED4F0', plaster: '#FFE45C', copper: '#A79BD0', spark: '#FF8AE6', bamboo: '#8E7BA8', dough: '#F4E9F6', iris: '#7A22C8', iris2: '#F48CFF', glass: '#B06BFF', rod: '#A79BD0',
      weapon: { fists: { metal: '#A79BD0', dark: '#2E2540', accent: '#FF6FC8', glow: '#FF6FE0' }, scythe: { metal: '#8F87B0', dark: '#2E2540', accent: '#EC3FA8', glow: '#FF6FE0' } },
    },
    { // Copperline: the old wire behind the workshop, gone green in the rain
      skin: '#A4623A', blush: '#E2603C', roots: '#3C2228', brow: '#351E24', hair: '#E67F3A', hairLo: '#AC4630', tips: '#9BF7DE', band: '#FFE7BE', cloth: '#1F7F7E', stripe: '#FFD9A0', shorts: '#F7D9A4', trim: '#C9683A', star: '#0F6468',
      wrap: '#CFEBDD', plaster: '#8FE3CE', copper: '#55B9A2', spark: '#7FF5DA', bamboo: '#B97B42', dough: '#FFEFD0', iris: '#0E7A70', iris2: '#62EACB', glass: '#FFC56B', rod: '#55B9A2',
      weapon: { fists: { metal: '#55B9A2', dark: '#5A3230', accent: '#FFD9A0', glow: '#5CF2D0' }, scythe: { metal: '#E9A066', dark: '#1B5E60', accent: '#FFE0AE', glow: '#5CF2D0' } },
    },
    { // Cloudburst: a white sky and the first drop
      skin: '#965A3C', blush: '#DE5C48', roots: '#2C3A72', brow: '#2A2C54', hair: '#5CBDFF', hairLo: '#3B76E6', tips: '#FFFFFF', band: '#FFD23E', cloth: '#EFF4FB', stripe: '#4AA6F5', shorts: '#C6DAF4', trim: '#FFD23E', star: '#2F72DE',
      wrap: '#AFC4E8', plaster: '#FFE07A', copper: '#D3DDEE', spark: '#BCE8FF', bamboo: '#E2B76E', dough: '#FFF6E6', iris: '#B86A10', iris2: '#FFD84E', glass: '#FFE07A', rod: '#D3DDEE',
      weapon: { fists: { metal: '#D3DDEE', dark: '#3E62B8', accent: '#FFD23E', glow: '#8FDCFF' }, scythe: { metal: '#F4F8FF', dark: '#3E62B8', accent: '#FFD23E', glow: '#7FD4FF' } },
    },
  ],
  chains: {
    // Two threads that hold nothing: they tell the hair where the soles are, in every tick. First in the list, so that the hair knows the floor of this tick and not of the last one.
    soleN: { bone: 'toeN', y: 2.7, n: 1, len: 1, gravity: 0, wind: 0 }, soleF: { bone: 'toeF', y: 2.7, n: 1, len: 1, gravity: 0, wind: 0 },
    boltA: { bone: 'head', x: -8, y: -24, n: 4, len: 13.4, angle: SWEPT + LOCKS.boltA, stiff: 0.46, stiffTip: 0.28, gravity: 0.05, drag: 0.26 },
    boltB: { bone: 'head', x: -14, y: -16, n: 4, len: 14.6, angle: SWEPT + LOCKS.boltB, stiff: 0.46, stiffTip: 0.28, gravity: 0.05, drag: 0.26 },
    boltC: { bone: 'head', x: -13, y: -7, n: 4, len: 11.6, angle: SWEPT + LOCKS.boltC, stiff: 0.46, stiffTip: 0.28, gravity: 0.05, drag: 0.26 },
    snack: { bone: 'hips', x: -10, y: -4, yaw: 8, n: 2, len: 8, angle: 92, stiff: 0.06, gravity: 0.6, drag: 0.08, wind: 0.3 },
    tailN: { bone: 'head', x: -21, y: -5, n: 5, len: 7, angle: 150, curl: -8, stiff: 0.07, gravity: 0.4 },
    tailF: { bone: 'head', x: -20, y: -5, n: 5, len: 6, angle: 132, curl: -8, stiff: 0.07, gravity: 0.4 },
  },
  parts: {
    head: { bone: 'head', draw: drawHead },
    hair: { bone: 'head', draw: drawHair },
    band: { bone: 'head', draw: drawBand },
    face: { bone: 'head', variants: 'face', inkless: true, turn: 4, draw: drawFace },
    lids: { bone: 'head', variants: 'face', inkless: true, turn: 4, draw: drawLids },
    hand: { variants: 'hand', draw: drawHand },
    coil: { draw: drawCoil },
    buckle: { bone: 'hips', wrap: { r: 11.4, az: 46 }, y: -5.4, draw: drawBuckle },
    strap: { inkless: true, draw: drawStrap },
    toes: { inkless: true, draw: drawToes },
    dumpling: { draw: drawDumpling },
    munch: { bone: 'head', turn: 4, variants: f => (f.tick >> 2 & 1 ? 'b' : 'a'), list: ['a', 'b'], when: says(SNACK.chew), draw: drawMunch },
    steamer: { bone: '~snack:0', rot: -90, scale: 0.8, draw: drawSteamer },
  },
  groups: [
    { id: 'back', items: [acting] },
    { id: 'armF', items: [dumpling('F'), arm('F'), part('coil', { bone: 'foreF', side: 'F', when: bare }), part('hand', { bone: 'handF', side: 'F' })] },
    { id: 'legF', items: [leg('F'), ...foot('F')] },
    { id: 'legN', items: [trunk([{ color: 'shorts', rim: 0, w: [[-0.3, 9, 10, 11], [-0.06, 12, 13, 14.4], [0.2, 8.8, 9, 11.2]], cap: ['round', 'flat'] }]), leg('N'), ...foot('N')] },
    { id: 'body', items: [
      zigzag({ u: 0.56, high: 0.1, width: 4, color: 'stripe', trunk: trunk([{ color: 'cloth', u: [0.12, 1], w: [[0.12, 9.6, 9.4, 11.6], [0.34, 8.8, 8.2, 10.8], [0.64, 11, 9.2, 13], [0.86, 9.6, 9, 12.4], [1, 5.4, 6.2, 7.4]], cap: ['flat', 'round'] }]) }),
      trunk([{ color: 'trim', u: [0.08, 0.26], w: [[0.08, 10.8, 10.6, 12.8], [0.26, 9.8, 9.4, 11.8]], cap: ['flat', 'flat'], line: 1.4, rim: 0, cel: 0.26 }]),
      part('buckle'),
    ] },
    { id: 'snack', items: [part('steamer')] },
    { id: 'head', items: [
      strand('tailF', { color: 'band', far: true, w: [[0, 2], [0.5, 2.8], [1, 3.4]], cap: ['round', 'notch'] }),
      bolt({ chain: 'boltC', size: 0.88, wave: 1 }), bolt({ chain: 'boltB', size: 1.06, wave: 2 }), bolt({ chain: 'boltA', size: 0.96, wave: 3 }),
      part('head'), part('hair'), part('band'), strand('tailN', { color: 'band', w: [[0, 2.2], [0.5, 3.1], [1, 3.8]], cap: ['round', 'notch'] }), part('face'), part('munch'),
      eyes({ turn: 4, color: 'iris', shine: 0, list: [{ x: 1.6, y: -1.8, r: 6.2, w: 0.86, reach: 0.9 }, { x: 14.6, y: -2.2, r: 5.8, w: 0.54, reach: 0.7 }] }),
      eyes({ turn: 4, color: 'iris2', shine: 0, list: [{ x: 1.6, y: 0.4, r: 3.7, w: 1.1, reach: 0.9 }, { x: 14.6, y: 0, r: 3.4, w: 0.72, reach: 0.7 }] }),
      eyes({ turn: 4, shine: 0.46, list: [{ x: 1.8, y: -2, r: 3.4, w: 0.86, reach: 1.1 }, { x: 14.8, y: -2.4, r: 3.2, w: 0.56, reach: 0.9 }] }),
      part('lids'),
      arcs([['~boltA', 4, 0, '~boltB', 4, 0], ['~boltB', 4, 0, '~boltC', 4, 0], ['~boltA', 3, 0, '~boltC', 3, 0], ['head', 14, -32, '~boltA', 3, 0]]),
    ] },
    { id: 'armN', items: [dumpling('N'), arm('N'), part('coil', { bone: 'foreN', when: bare }), part('hand', { bone: 'handN', side: 'N' })] },
  ],
  order: ['back', 'weaponBack', 'belt', 'armF', 'legF', 'legN', 'body', 'snack', 'armFront', 'head', 'weapon', 'armN'],
  weapons: { gauntlet: drawGauntlet, scytheHandle: drawHandle, scytheHead: drawRod },
};
