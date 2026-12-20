// Oriane's own effects: the sea, in the accent colour of her palette (red water for Red Tide), and a little fire. Names start with her id; clips
// call them with `fx` events. How to compose: docs/FX_GUIDE.md. Owner: D.
//
// One idea per signature:
//   Breach          the spout is a whale: two flukes of water open on top of it
//   Ramming Speed   a wave that carries her, and breaks when it has put her down
//   Drop Anchor     a phantom chain out of the sky; what hangs on it follows
//   Flare           a rocket, a star, and for a moment her emblem in sparks over the battlefield
//   Broadside       cannon smoke, and three harpoon lines running out
//   Depth Charge    two fountains, and the pressure wave between them
import { RAD, cos, inQuad, lerp, outBack, outCubic, outQuint, rnd, rnd2, sin, span } from '../pen.js';

const FOAM = '#FFF9EA';
/** Fire is fire, in every palette. */
const POWDER = ['#FFFDF0', '#FFE08A', '#FF6A4A', '#A81E50'];

/**
 * The flukes of the whale, on the crown of a `waterSpout` of the same `len`, `size` and `dur` that started on the same tick: height and sway follow
 * the formulas of that element. They rise folded, open, and are the last thing that goes under.
 */
const FLUKES = {
  life: 34, layer: 'behind', len: 218,
  draw(pen, e) {
    const { t, life, len: L, c, seed } = e, out = span(t, life * 0.6, life), W = 35 * (1 - out) ** 0.9, top = L * (0.3 + 0.7 * outQuint(span(t, 0, 8))) * (1 - 0.35 * inQuad(out)), x = W * 0.34 * sin(6.5 - t * 0.42);
    const open = outBack(span(t, 0.5, 7)) * (1 - span(t, life * 0.72, life)), S = 88 * open, lift = 36 * open + 4 * sin(t * 0.3);
    if (open < 0.06) return;
    for (let pass = 0; pass < 3; pass++) {
      // Three sheets: dark water, the body, the light that comes through the thin edge.
      const g = pass * 4.4, w = 15 - g * 0.8, y = -top + 8, R = S - g * 2.2;
      pen.begin();
      pen.m(x - w, y + 30 - g);
      pen.q(x - w - 2, y + 6, x - R * 0.42, y + 1 - g * 0.6);
      pen.q(x - R * 0.8, y - 4 - g * 0.6, x - R, y - lift * 0.62 + g * 0.4);          // along the front edge to the left tip
      pen.q(x - R * 0.7, y - lift * 0.64 + g, x - R * 0.4, y - lift * 0.98 + g);       // hollow behind the tip, then the full lobe
      pen.q(x - R * 0.14, y - lift * 1.22 + g, x, y - lift * 0.36 + g * 0.6);          // the notch
      pen.q(x + R * 0.14, y - lift * 1.22 + g, x + R * 0.4, y - lift * 0.98 + g);
      pen.q(x + R * 0.7, y - lift * 0.64 + g, x + R, y - lift * 0.62 + g * 0.4);       // right tip
      pen.q(x + R * 0.8, y - 4 - g * 0.6, x + R * 0.42, y + 1 - g * 0.6);
      pen.q(x + w + 2, y + 6, x + w, y + 30 - g);
      pen.z();
      if (!pass) pen.edge(3 * open); pen.fill(c[3 - pass]);
    }
    // Water runs off both tips.
    pen.begin();
    for (let i = -1; i <= 1; i += 2) for (let j = 0; j < 3; j++) { const h = (t * 0.07 + j / 3 + 0.2 * rnd(seed, j)) % 1; pen.drop(x + i * S * (0.5 + 0.22 * j), -top + 8 - lift * (0.5 + 0.2 * j) + 60 * h * h, 90, 15 * (1 - h) * open, 3.4 * (1 - h) * open); }
    pen.edge(1.2, c[3]); pen.fill(FOAM);
  },
};

/** Distance between two links of the phantom chain, wu. */
const LINK = 23;
/**
 * A chain that hangs out of the sky, hooked by the harpoon. It stays taut for as long as she holds the charge and runs out when she hauls.
 * Its angle leans with her weight.
 */
const CHAIN = {
  life: 110, layer: 'behind',
  update(e, fx) {
    const move = fx.m?.fighters?.[e.owner]?.move;
    if (e.a < 0.75) e.a = 0; // not let go yet
    if (e.a === 0 && (!move || move.phase > 0 || move.pt >= move.len[0] - 4)) { e.a = 1; e.life = Math.min(e.life, e.age + 4); }
  },
  draw(pen, e) {
    const born = outCubic(span(e.t, -1, 7)), gone = e.a === 1 ? span(e.t, e.life - 4, e.life) : 0, s = 1 - gone, hum = e.a === 1 ? 0 : 1.2 * sin(e.t * 1.9);
    if (s < 0.05) return;
    pen.at(e.X, e.Y, -74, e.face);
    for (let pass = 0; pass < 2; pass++) {
      const g = pass ? 0.46 : 1;
      pen.begin();
      for (let i = 0; i < 13; i++) {
        const x = 10 + i * LINK + (1 - born) * 260 + gone * 190, flat = i & 1 ? 0.42 : 1, w = 8.4 * flat * g * s, l = 13 * (pass ? 0.62 : 1) * s, y = hum * sin(i * 1.3);
        pen.slab(x - l, y - w, x + l, y + w, 2.4 * flat);
      }
      if (!pass) pen.edge(2.3, e.c[3]); pen.fill(e.c[pass ? 1 : 2]);
    }
  },
};

/** Ticks the rocket needs to the place where it bursts, and how far that is above the bow, wu. */
const FUSE = 6, ZENITH = 124;
/** The rocket: a comet with a crooked tail of sparks. */
const ROCKET = {
  life: 11, layer: 'front',
  draw(pen, e) {
    const h = outCubic(span(e.t, -1, FUSE)) * ZENITH, tail = lerp(0, h, inQuad(span(e.t, 2, 10))), w = 9 * (1 - span(e.t, FUSE - 1, 11));
    if (w < 0.4) return;
    for (let pass = 0; pass < 3; pass++) {
      const g = pass === 0 ? 1 : pass === 1 ? 0.62 : 0.28;
      pen.begin();
      pen.m(-2, -tail);
      pen.via(-w * g - 3 + 4 * sin(e.t), -lerp(tail, h, 0.6), -w * g, -h + 4); pen.l(0, -h - 20 * g); pen.l(w * g, -h + 4);
      pen.via(w * g - 3 + 4 * sin(e.t), -lerp(tail, h, 0.6), -2, -tail); pen.z();
      if (!pass) pen.edge(2.6); pen.fill(e.c[pass === 0 ? 2 : pass === 1 ? 1 : 0]);
    }
  },
};
/** Her emblem, an anchor that points up, written into the sky by the burst: it swells, hangs there, and crumbles from below. */
const SIGNAL = {
  life: 34, layer: 'front',
  draw(pen, e) {
    const s = outBack(span(e.t, 0, 7)), gone = span(e.t, 18, 34), w = (1 - gone) ** 0.8;
    if (s < 0.1 || w < 0.05) return;
    pen.at(e.X, e.Y, 3 * sin(e.t * 0.2), e.face, e.size * s, e.size * s);
    for (let pass = 0; pass < 2; pass++) {
      const g = (pass ? 0.44 : 1) * w;
      pen.begin();
      pen.slab(-4.6 * g, -40, 4.6 * g, lerp(44, -30, gone)); pen.slab(-20 * (1 - gone), 26 - 3.6 * g, 20 * (1 - gone), 26 + 3.6 * g);
      pen.crescent(0, -4, 41, -90, 78 * (1 - gone * 0.6), 13 * g);
      for (let i = -1; i <= 1; i += 2) pen.shard(i * 38, 8, 90 - i * 24, -30 * w, 9 * g, 0.4);
      pen.shard(0, -36, -90, 22 * w, 9 * g, 0.4);
      if (gone < 0.3) pen.brokenRing(0, 52, 9, 6 * g, 1, 0, 3, -0.6);
      if (!pass) pen.edge(2.4 * w); pen.fill(e.c[pass ? 0 : 2]);
    }
    pen.begin();
    for (let i = 0; i < 5; i++) { const a = (i * 72 + 20) * RAD, r = 62 + 10 * rnd(e.seed, i), on = 0.5 + 0.5 * sin(e.t * 0.9 + i * 2.1); pen.glint(cos(a) * r, sin(a) * r, 11 * on * w, 0); }
    pen.edge(1); pen.fill(e.c[1]);
  },
};

/** Barbed heads on the arrows of the salvo, and the lines that run out behind them until they tear off. Sticks to the bow. */
const LINES = {
  life: 15, layer: 'front',
  draw(pen, e, fx) {
    const list = fx.m?.projectiles, a = Math.max(0, Math.min(1, e.t - e.age + 1)), torn = span(e.t, 5, 13);
    if (!list) return;
    for (let pass = 0; pass < 2; pass++) {
      pen.begin();
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        if (p.owner !== e.owner || p.stuck || p.t > 16) continue;
        const x = p.px + (p.x - p.px) * a, y = p.py + (p.y - p.py) * a, v = Math.sqrt(p.vx * p.vx + p.vy * p.vy) || 1, ux = p.vx / v, uy = p.vy / v, deg = Math.atan2(uy, ux) / RAD, tx = x - ux * 46, ty = y - uy * 46;
        pen.put(0, 0);
        if (torn < 1) pen.lens(lerp(e.X, tx, torn), lerp(e.Y, ty, torn), tx, ty, pass ? 1 : 2.3, (9 + 7 * rnd2(e.seed, i)) * (0.4 + torn) * (i & 1 ? 1 : -1), 0.5);
        pen.at(x, y, deg);
        const g = pass ? 0.5 : 1;
        pen.m(13 * (pass ? 0.8 : 1), 0); pen.l(-7 * g - 2, -12 * g); pen.l(-2, -3 * g); pen.l(-16 * g, 0); pen.l(-2, 3 * g); pen.l(-7 * g - 2, 12 * g); pen.z();
      }
      if (!pass) pen.edge(2.2); pen.fill(e.c[pass ? 0 : 2]);
    }
  },
};

/**
 * A fountain from a palace garden: five jets out of one mouth that part like the leaves of a palm and drop pearls from their tips. Slim, so that
 * whoever conducts it stays in sight; it leans forward a little, away from her. Origin on the ground, `len` tall.
 */
const FOUNTAIN = {
  life: 29, layer: 'front', len: 132,
  draw(pen, e) {
    const { t, c, seed } = e, out = span(t, 10, 29), H = e.len * outBack(span(t, -1.6, 4)) * (1 - 0.92 * inQuad(out)), w = 13 * (1 - out) ** 0.7;
    if (H < 6) return;
    for (let pass = 0; pass < 2; pass++) {
      const g = pass ? 0.46 : 1;
      pen.begin();
      for (let i = -2; i <= 2; i++) {
        const u = i / 2, l = H * (1.04 - 0.3 * u * u) * (0.92 + 0.14 * rnd(seed, i + 2)) + 5 * sin(t * 0.7 + i * 1.7), bend = 0.06 + u * (0.36 + 0.22 * out), deg = -83 + u * 12, a = deg * RAD;
        if (l < 4) continue;
        pen.thorn(u * 7, 5, deg, l * (pass ? 0.84 : 1), (w - 3 * u * u) * g, bend);
        if (pass) continue;
        const tx = u * 7 + cos(a) * l - sin(a) * bend * l, ty = 5 + sin(a) * l + cos(a) * bend * l, fall = (t * 0.06 + 0.3 * rnd(seed, i + 9)) % 1;
        pen.disc(tx, ty, w * 0.4);
        pen.drop(tx + u * 26 * fall, ty + 78 * fall * fall, 90, 13 * (1 - fall) * (1 - out), 3.6 * (1 - fall) * (1 - out));
      }
      if (!pass) pen.edge(2.5 * (1 - out * 0.6)); pen.fill(c[pass ? 0 : 2]);
    }
    pen.begin();
    for (let i = 0; i < 5; i++) pen.puff((i - 2) * 13, -1, (10 - 2 * Math.abs(i - 2)) * (1 - out) * (1 + 0.12 * sin(t * 0.8 + i * 2)), i * 70, 0);
    pen.edge(2, c[3]); pen.fill(FOAM);
  },
};

export default {
  // ── Lance ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  /** The floor begins to turn where the whale will come up. */
  'oriane.boil': (fx, c) => {
    fx.ring(c.at(62, -2, { r0: 70, r1: 14, width: 10, squash: 0.22, parts: 4, dur: 14 }));
    fx.burst(c.at(62, -4, { n: 4, shape: 'drop', angle: -90, spread: 60, speed: 5, size: 5, life: 16, gravity: 0.4, ink: 1.1 }));
  },
  'oriane.breach': (fx, c) => {
    const spout = { len: 196, dur: 34, size: 1 + 0.12 * c.charge, layer: 'behind' };
    fx.element('waterSpout', c.at(62, 0, spout));
    fx.add(c.at(62, 0, { ...FLUKES, ...spout, life: 34 }));
    fx.ring(c.at(62, -3, { r0: 24, r1: 136, width: 20, squash: 0.22, dur: 16, layer: 'behind' }));
    fx.shake(8 + 3 * c.charge, 0, -1);
  },

  'oriane.ramming': (fx, c) => {
    fx.element('wave', c.at(30, 0, { follow: c.id, dur: 27, len: 360, size: 0.54 + 0.08 * c.charge }));
    fx.burst(c.at(-30, -6, { n: 6, shape: 'drop', angle: 200, spread: 50, speed: 15, size: 8, life: 24, gravity: 0.5, floor: true, ink: 1.2 }));
    fx.shake(6 + 3 * c.charge, 1, 0);
  },
  /** It has put her down, and runs out on the beach. */
  'oriane.ashore': (fx, c) => {
    fx.element('splash', c.at(44, 0, { size: 0.62, dur: 24, layer: 'behind' }));
    fx.ring(c.at(20, -3, { r0: 30, r1: 120, width: 12, squash: 0.18, dur: 16, layer: 'behind' }));
  },

  /** `at` is the point of the harpoon. */
  'oriane.hook': (fx, c) => {
    fx.add(c.at(0, 0, { ...CHAIN, follow: { id: c.id, point: 'weaponTip' } }));
    fx.burst(c.at(0, 0, { n: 4, shape: 'glint', angle: -90, spread: 200, speed: 5, size: 12, life: 14, ink: 1 }));
  },
  'oriane.anchor': (fx, c) => { fx.element('anchor', c.at(84, 0, { size: 1 + 0.12 * c.charge })); },

  // ── Longbow. `at` is the place where the arrow leaves the bow ─────────────────────────────────────────────────────────────────────────────

  'oriane.flare': (fx, c) => {
    fx.add(c.at(4, 0, { ...ROCKET, colors: POWDER }));
    fx.burst(c.at(4, -6, { n: 5, shape: 'puff', angle: 90, spread: 150, speed: 6, size: 11, life: 22, colors: 'steam', ink: 1.3, layer: 'behind' }));
    fx.element('flare', c.at(6, -ZENITH, { colors: POWDER, delay: FUSE, len: 84, size: 1 + 0.15 * c.charge }));
    fx.add(c.at(6, -ZENITH - 4, { ...SIGNAL, colors: POWDER, delay: FUSE + 3, size: 0.92 + 0.14 * c.charge }));
    fx.shake(4, 0, -1);
  },

  'oriane.broadside': (fx, c) => {
    fx.add(c.at(0, 0, { ...LINES, follow: { id: c.id, point: 'muzzle' } }));
    fx.ring(c.at(16, 0, { r0: 14, r1: 74, width: 18, squash: 1, parts: 6, dur: 14 }));
    for (let i = -1; i <= 1; i++) fx.burst(c.at(26, i * 13, { n: 3, shape: 'puff', angle: i * 16, spread: 30, speed: 17, size: 17, life: 28, drag: 0.82, colors: 'steam', ink: 1.5 }));
    fx.shake(8 + 3 * c.charge, -1, 0);
  },
  /** The seat of her breeches on the planks. */
  'oriane.recoil': (fx, c) => { fx.element('dustWave', c.at(6, 0, { size: 0.42, colors: 'stone', dur: 22 })); },

  'oriane.depth': (fx, c) => {
    for (let i = -1; i <= 1; i += 2) fx.add(c.at(i * 64, 0, { ...FOUNTAIN, face: i * c.face, size: 1 + 0.14 * c.charge }));
    fx.ring(c.at(0, -3, { r0: 14, r1: 130, width: 20, squash: 0.2, dur: 15, layer: 'behind' }));
    fx.burst(c.at(0, -6, { n: 6, shape: 'drop', angle: -90, spread: 160, speed: 9, size: 7, life: 24, gravity: 0.5, floor: true, ink: 1.2 }));
    fx.shake(7 + 3 * c.charge, 0, 1);
  },

  // ── Gestures ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

  /** The brass boot kicks off the air as if it were water. */
  'oriane.wavekick': (fx, c) => {
    fx.ring(c.at(-4, -2, { r0: 12, r1: 62, width: 12, squash: 0.26, dur: 13, layer: 'behind' }));
    fx.burst(c.at(-4, -6, { n: 6, shape: 'drop', angle: 90, spread: 130, speed: 9, size: 7, life: 22, gravity: 0.5, ink: 1.2 }));
  },
  /** The spyglass snaps open and catches the sun. `at` is the hand. */
  'oriane.glint': (fx, c) => { fx.burst(c.at(14, -4, { n: 1, shape: 'glint', angle: 0, spread: 0, speed: 0.4, size: 22, life: 16, colors: 'sun', ink: 1.2 })); },
  /** The anchor of her entrance touches down behind her. */
  'oriane.moored': (fx, c) => {
    fx.element('dustWave', c.at(-46, 0, { both: true, size: 0.4, colors: 'stone', layer: 'behind' }));
    fx.burst(c.at(-46, -8, { n: 8, shape: 'drop', angle: -90, spread: 120, speed: 10, size: 7, life: 28, gravity: 0.5, floor: true, ink: 1.2 }));
    fx.shake(5, 0, 1);
  },
};
