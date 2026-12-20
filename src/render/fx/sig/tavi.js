// Tavi's own effects: everything is a star or a zigzag, and whatever is electric is cut anew every second tick, like frames of a hand-made film.
// Names start with their id; clips call them with `fx` events. How to compose: docs/FX_GUIDE.md. Owner: D.
//
// One idea per signature:
//   Static Crown    a crown of lightning, held up by the fist
//   Skipping Bolt   the way they came is one big bolt, with a picture of them on every corner
//   Grounded!       the sky answers the wave; the current runs away along the floor as a row of spikes
//   Kite String     a rotor of lightning overhead, the wind under it
//   Yo-Yo Storm     a spinning star at the end of the string
//   Jump Rope       a flat ring under the feet, sparks where the blade kisses the floor
import { RAD, cos, inQuad, outBack, outCubic, rnd, rnd2, sin, span } from '../pen.js';

/** Lightning per palette: [core, light, mid, edge]. The middle is the accent of src/render/fx/palette.js, the edge a colour of its own. */
const THUNDER = [['#FFFFFF', '#FFF27A', '#FFC61A', '#7A4DFF'], ['#FFFFFF', '#FFC9F4', '#FF4FD6', '#5A22C8'], ['#FFFFFF', '#C6FFEE', '#2FD6B6', '#A0482C'], ['#FFFFFF', '#D6F0FF', '#5FC0FF', '#2F4CC8']];
const thunder = c => THUNDER[(c.f?.color ?? 0) & 3];
/** Widths and tones of the three sheets every electric shape is cut from. */
const SHEET = [1, 0.62, 0.26], TONE = [3, 2, 0];
/** New cut every two ticks. */
const cutOf = e => e.seed + (e.t >> 1) * 131;

/** Half a crown: spikes that stand on an ellipse. The far half is drawn behind the fighter, the near one in front. */
const CROWN = {
  life: 26, layer: 'both',
  draw(pen, e) {
    const grow = outBack(span(e.t, -1, 4)), out = span(e.t, 14, 26), seed = cutOf(e) + (e.back ? 57 : 0), from = e.back ? 180 : 0, R = 58 * grow * (1 + 0.25 * out), w = (e.t < 2 ? 17 : 12) * (1 - out), H = 46 * grow * (1 - out);
    if (w < 0.6) return;
    for (let pass = 0; pass < 3; pass++) {
      const g = SHEET[pass];
      pen.begin();
      for (let j = 0; j <= 10; j++) {
        const a = (from + j * 18) * RAD, x = cos(a) * R, y = sin(a) * R * 0.3;
        // The white core is a wire inside the gold: needles instead of teeth.
        if (j & 1) {
          const tx = x * 1.16 + 3 * rnd2(seed, j), ty = y - H * (0.72 + 0.5 * rnd(seed, j)) * (0.4 + 0.6 * g) - 4;
          if (pass === 2) { pen.l(x - 3, y - 4); pen.l(tx, ty); pen.l(x + 3, y - 4); } else pen.l(tx, ty);
        } else if (j) pen.l(x, y - w * 0.5 * g); else pen.m(x, y - w * 0.5 * g);
      }
      for (let j = 10; j >= 0; j--) { const a = (from + j * 18) * RAD; pen.l(cos(a) * R, sin(a) * R * 0.3 + w * 0.5 * g + (j & 1 ? 3 * g : 0)); }
      if (pass === 0) pen.edge(2.4 * (1 - out)); pen.fill(e.c[TONE[pass]]);
    }
  },
};

/** Corners of a flash step: where they were on active ticks 0, 3, 6 and 9, and what they looked like. */
const SKIP = {
  life: 30, layer: 'behind',
  start(e) { e.style = { x: new Float64Array(5), y: new Float64Array(5), n: 0, ghosts: [] }; },
  update(e, fx) {
    const s = e.style, f = fx.m?.fighters?.[e.owner];
    if (!f || e.age > 10 || e.age % 3 !== 1 || s.n > 3) return;
    s.x[s.n] = f.x; s.y[s.n++] = f.y - 54;
    const view = fx.views?.[e.owner];
    if (view?.ghost && s.n < 4) s.ghosts.push(view.ghost(e.c[s.n === 2 ? 1 : 2]));
  },
  draw(pen, e, fx) {
    const s = e.style, f = fx.m?.fighters?.[e.owner], seed = cutOf(e);
    for (let i = 0; i < s.ghosts.length; i++) { const a = 1 - span(e.t, 5 + i * 3, 14 + i * 3); if (a > 0.02) { s.ghosts[i].draw(pen.ctx, 0.5 * a); pen.paths++; } }
    pen.put(0, 0);
    for (let i = 0; i < s.n; i++) {
      const last = i === s.n - 1, x0 = s.x[i], y0 = s.y[i], x1 = last && f ? f.x : s.x[i + 1], y1 = last && f ? f.y - 54 : s.y[i + 1], w = 32 * (1 - span(e.t, 8 + i * 3, 19 + i * 3));
      if (w < 0.8 || (last && e.t > 13) || (x1 - x0) * (x1 - x0) < 200) continue;
      for (let pass = 0; pass < 3; pass++) { pen.begin(); pen.bolt(x0, y0, x1, y1, w * SHEET[pass], 4, 11, seed + i * 7); if (pass === 0) pen.edge(2.4); pen.fill(e.c[TONE[pass]]); }
    }
  },
};

/** A row of spikes that runs away along the floor, tallest at its head. `len` is how far it gets. One per side. */
const CURRENT = {
  life: 24, layer: 'front', len: 132,
  draw(pen, e) {
    const head = e.len * outCubic(span(e.t, -0.6, 7)), out = span(e.t, 9, 24), tail = e.len * 0.9 * inQuad(out), seed = cutOf(e), n = 7, step = (head - tail) / n;
    if (step < 1.5) return;
    for (let pass = 0; pass < 3; pass++) {
      const g = SHEET[pass];
      pen.begin(); pen.m(tail, 3);
      for (let j = 1; j <= n; j++) {
        const u = j / n, h = (16 + 46 * u * u) * (0.7 + 0.6 * rnd(seed, j)) * (1 - out) * (0.25 + 0.75 * g);
        if (pass === 2) pen.l(tail + step * (j - 0.74), -1);
        pen.l(tail + step * (j - 0.62), -h); pen.l(tail + step * (j - (pass === 2 ? 0.5 : 0.3)), pass === 2 ? -1 : -h * 0.22 * (j < n ? 1 : 0) - 1);
      }
      pen.l(head + 16 * g, 2); pen.l(tail, pass === 2 ? 2 : 5);
      if (pass === 0) pen.edge(2.4 * (1 - out)); pen.fill(e.c[TONE[pass]]);
    }
  },
};

/** A star with eight teeth that spins like a saw, for as long as the blade is out there. */
const STORM = {
  life: 22, layer: 'behind',
  draw(pen, e) {
    const seed = cutOf(e), grow = outBack(span(e.t, -1, 4)), out = span(e.t, e.life - 6, e.life), r = 50 * grow * (1 - out);
    if (r < 2) return;
    for (let pass = 0; pass < 3; pass++) { const g = pass ? 1 - 0.27 * pass : 1; pen.begin(); pen.burst(0, 0, 8, r * 1.2 * g, r * 0.62 * g, seed + pass, e.t * 23); if (pass === 0) pen.edge(2.6 * (1 - out)); pen.fill(e.c[pass === 2 ? 0 : 3 - pass]); }
  },
};

/** A five-pointed star that opens and is gone. */
const STAR = {
  life: 15, layer: 'behind',
  draw(pen, e) {
    const r = 92 * outCubic(span(e.t, -1, 7)), out = span(e.t, 4, 15), w = 1 - out;
    if (w < 0.04) return;
    for (let pass = 0; pass < 2; pass++) {
      const R = r * (pass ? 0.86 : 1), hole = r * (0.3 + 0.66 * out) * (pass ? 1.06 : 1);
      pen.begin();
      // One closed band: out along the star, back along a smaller one inside it.
      for (let i = 0; i <= 10; i++) { const a = (e.t * 4 - 90 + i * 36) * RAD, d = i & 1 ? R * 0.46 : R; if (i) pen.l(cos(a) * d, sin(a) * d); else pen.m(cos(a) * d, sin(a) * d); }
      for (let i = 10; i >= 0; i--) { const a = (e.t * 4 - 90 + i * 36) * RAD, d = (i & 1 ? hole * 0.46 : hole); pen.l(cos(a) * d, sin(a) * d); }
      if (!pass) pen.edge(2.2 * w); pen.fill(e.c[pass ? 1 : 2]);
    }
  },
};

/** Where both palms land: a star that points forward. */
const PALMS = {
  life: 17, layer: 'front',
  draw(pen, e) {
    const out = span(e.t, 3, 17), r = 74 * (1 - inQuad(out)), seed = cutOf(e);
    if (r < 3) return;
    pen.at(e.X, e.Y, -8, e.face, e.size, e.size);
    for (let pass = 0; pass < 3; pass++) { const g = SHEET[pass] * 0.5 + 0.5; pen.begin(); pen.burst(10 * out, 0, 9, r * g, r * 0.36 * g, seed, 0, 0.9); if (pass === 0) pen.edge(2.8 * (1 - out)); pen.fill(e.c[e.t < 1.4 ? 0 : TONE[pass]]); }
  },
};

/** The elbow hits the floor: a low star behind them. */
const SPLASH = {
  life: 14, layer: 'behind',
  draw(pen, e) {
    const out = span(e.t, 2, 14), r = 96 * (1 - inQuad(out)), seed = cutOf(e);
    if (r < 3) return;
    pen.at(e.X, e.Y, 0, e.face, e.size, e.size * 0.7);
    for (let pass = 0; pass < 3; pass++) { const g = pass === 2 ? 0.46 : 1 - pass * 0.2; pen.begin(); pen.burst(0, 0, 11, r * g, r * 0.4 * g, seed); if (pass === 0) pen.edge(2.8 * (1 - out)); pen.fill(e.c[TONE[pass]]); }
  },
};

/** Loose sparks, and what is left when they go out. Spread them into the options of a burst. */
const SPARKS = { n: 8, shape: 'spark', angle: -90, spread: 120, speed: 12, size: 6, life: 20, gravity: 0.3, drag: 0.93, floor: true };
const SMOKE = { n: 4, shape: 'puff', angle: -90, spread: 34, speed: 2.6, size: 8, life: 38, gravity: -0.05, drag: 0.95, colors: 'steam' };
/** Where the rope kisses the floor: [x, delay]. */
const ROPE = [[-52, 0], [50, 6]];

export default {
  // ── Twin Fists ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  'tavi.crown': (fx, c) => {
    fx.add(c.at(14, -157, { ...CROWN, colors: thunder(c), follow: c.id, size: 1 + 0.18 * c.charge }));
    fx.ring(c.at(8, -3, { r0: 14, r1: 96, width: 15, squash: 0.2, dur: 15, layer: 'behind', colors: thunder(c) }));
    fx.burst(c.at(14, -40, { ...SPARKS, colors: thunder(c), n: 7 + Math.round(4 * c.charge), spread: 60, speed: 17 }));
    fx.shake(6 + 3 * c.charge, 0, -1);
  },

  'tavi.skip': (fx, c) => {
    fx.add(c.at(0, 0, { ...SKIP, colors: thunder(c) }));
    fx.element('dustWave', c.at(-10, 0, { face: -c.face, size: 0.34, colors: 'stone', layer: 'behind' }));
    fx.shake(4 + 2 * c.charge, 1, 0);
  },
  'tavi.palms': (fx, c) => {
    fx.add(c.at(100, -58, { ...PALMS, colors: thunder(c), follow: c.id, size: 1 + 0.2 * c.charge }));
    fx.element('lightning', c.at(104, -60, { angle: -24, len: 96, size: 0.8 + 0.2 * c.charge, colors: thunder(c) }));
    fx.ring(c.at(92, -58, { r0: 16, r1: 84, width: 17, squash: 1, parts: 6, dur: 14, layer: 'behind', colors: thunder(c) }));
    fx.shake(7 + 3 * c.charge, 1, 0);
  },

  /** The wave: a spark in the palm, and a ring that closes around it. */
  'tavi.hello': (fx, c) => {
    fx.ring(c.at(0, 0, { r0: 46, r1: 10, width: 9, squash: 1, parts: 6, dur: 14, colors: thunder(c) }));
    fx.burst(c.at(0, 0, { ...SPARKS, colors: thunder(c), n: 4, spread: 300, speed: 6, gravity: 0 }));
  },
  /** The answer. It hurts nobody yet: it is on its way down. */
  'tavi.answer': (fx, c) => { fx.element('lightning', c.at(0, -230, { angle: 90, len: 226, size: 0.85, dur: 11, colors: thunder(c) })); },
  'tavi.grounded': (fx, c) => {
    for (const side of [1, -1]) fx.add(c.at(side * 14, 0, { ...CURRENT, face: side * c.face, colors: thunder(c), size: 1 + 0.12 * c.charge, delay: side > 0 ? 0 : 1 }));
    fx.add(c.at(16, -12, { ...SPLASH, colors: thunder(c) }));
    fx.burst(c.at(14, -10, { ...SPARKS, colors: thunder(c), n: 8 + Math.round(4 * c.charge), speed: 14 }));
    fx.shake(8 + 3 * c.charge, 0, 1);
  },

  // ── Chain Scythe ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  /** The kite tugs at its string. */
  'tavi.tug': (fx, c) => { fx.burst(c.at(0, 0, { n: 4, shape: 'glint', angle: 220, spread: 80, speed: 5, size: 11, life: 16, gravity: 0, colors: thunder(c) })); },
  'tavi.kite': (fx, c) => {
    fx.element('lightningRing', c.at(-16, -142, { squash: 0.19, size: 1.12 + 0.12 * c.charge, dur: 22, follow: c.id, colors: thunder(c) }));
    fx.element('windCone', c.at(0, -70, { angle: 90, len: 96, size: 0.9, dur: 24, layer: 'behind', colors: 'wind' }));
    fx.element('dustWave', c.at(0, 0, { both: true, size: 0.4, colors: 'stone', layer: 'behind', delay: 2 }));
    fx.shake(5 + 3 * c.charge, 0, -1);
  },

  'tavi.cast': (fx, c) => { fx.element('chainSpark', c.at(72, -62, { angle: 2, len: 96, dur: 16, colors: thunder(c) })); },
  'tavi.storm': (fx, c) => {
    fx.add(c.at(0, 0, { ...STORM, colors: thunder(c), follow: { id: c.id, point: 'link' }, size: 1 + 0.16 * c.charge, life: 19 }));
    fx.element('lightningRing', c.at(0, 0, { squash: 1, size: 0.5 + 0.08 * c.charge, dur: 24, follow: { id: c.id, point: 'link' }, colors: thunder(c) }));
    fx.shake(5 + 3 * c.charge, 1, 0);
  },
  /** Caught. It had more speed than they have weight. */
  'tavi.home': (fx, c) => {
    fx.ring(c.at(0, 0, { r0: 10, r1: 60, width: 13, squash: 1, parts: 5, dur: 13, colors: thunder(c) }));
    fx.burst(c.at(0, 0, { ...SPARKS, colors: thunder(c), angle: 180, spread: 90, speed: 10 }));
  },

  'tavi.rope': (fx, c) => {
    fx.ring(c.at(0, -4, { r0: 34, r1: 132, width: 22, squash: 0.2, parts: 6, dur: 20, delay: 1, layer: 'behind', colors: thunder(c) }));
    for (const [dx, delay] of ROPE) { fx.element('lightning', c.at(dx, -2, { angle: dx < 0 ? 204 : -24, len: 62, size: 0.62, dur: 11, delay, colors: thunder(c) })); fx.burst(c.at(dx, -4, { ...SPARKS, colors: thunder(c), n: 4, delay, speed: 9 })); }
    fx.shake(5 + 3 * c.charge, 0, 1);
  },

  // ── Gestures ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  /** Wool socks on a carpet. */
  'tavi.static': (fx, c) => {
    fx.ring(c.at(6, -2, { r0: 18, r1: 70, width: 11, squash: 0.18, dur: 12, layer: 'behind', colors: thunder(c) }));
    fx.burst(c.at(-22, -3, { ...SPARKS, colors: thunder(c), n: 5, angle: 200, spread: 50, speed: 9, size: 5 }));
  },
  /** The star of the second jump. */
  'tavi.starburst': (fx, c) => {
    fx.add(c.at(0, 0, { ...STAR, colors: thunder(c), size: 0.8, owner: -1 }));
    fx.burst(c.at(0, 0, { ...SPARKS, colors: thunder(c), n: 5, spread: 360, speed: 8, gravity: 0.1, floor: false }));
  },
  /** Number ten: from the clouds straight into the hair. */
  'tavi.strike': (fx, c) => {
    fx.element('lightning', c.at(6, -620, { angle: 90, len: 610, size: 1, dur: 20, owner: -1, colors: thunder(c) }));
    fx.ring(c.at(0, -3, { r0: 20, r1: 150, width: 22, squash: 0.2, dur: 20, layer: 'behind', delay: 2, colors: thunder(c) }));
    fx.element('dustWave', c.at(0, 0, { both: true, size: 0.5, delay: 2, colors: 'stone', layer: 'behind' }));
    fx.burst(c.at(0, -20, { ...SPARKS, colors: thunder(c), n: 10, speed: 15, delay: 2 }));
    fx.shake(9, 0, 1);
  },
  /** The sky applauds, twice. */
  'tavi.encore': (fx, c) => {
    fx.element('lightning', c.at(-64, -560, { angle: 88, len: 552, size: 1, dur: 18, owner: -1, layer: 'behind', colors: thunder(c) }));
    fx.element('lightning', c.at(74, -540, { angle: 95, len: 534, size: 0.8, dur: 18, delay: 9, owner: -1, layer: 'behind', colors: thunder(c) }));
    fx.ring(c.at(0, -3, { r0: 24, r1: 140, width: 18, squash: 0.2, dur: 18, layer: 'behind', colors: thunder(c) }));
    fx.shake(6, 0, 1);
  },
  /** What is left of a hairdo after a thunderstorm. */
  'tavi.smoke': (fx, c) => { const lying = c.f?.state === 'lose'; fx.burst(c.at(lying ? -66 : -8, lying ? -20 : -128, { ...SMOKE })); },
  /** The lid comes off. */
  'tavi.steam': (fx, c) => { fx.burst(c.at(-18, -50, { ...SMOKE, n: 3, size: 6, life: 26 })); },
  'tavi.crumbs': (fx, c) => { fx.burst(c.at(14, 12, { n: 5, shape: 'scrap', angle: -60, spread: 120, speed: 5, size: 4, life: 22, gravity: 0.4, floor: true, colors: 'paper' })); },
};
