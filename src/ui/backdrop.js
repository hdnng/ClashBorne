// The living background behind every menu: the sky of Aurel, a cracked sun, shards of the broken continent drifting
// upward, paper clouds. Everything is cut from flat tones and baked once; a frame is about a dozen image draws.
//
// All screens share one instance. Each screen names a pose (`backdrop.go('menu')`) and the view glides there, so moving
// through the menus feels like moving through one place.
import { C, SLANT, Spring, fade, makeCanvas, seeded } from './theme.js';

const W = 1280, H = 720, TAU = Math.PI * 2;

/** Where the sun stands, how far the view has panned, and how high the clouds reach, per screen. */
const POSES = {
  title: { sunX: 640, sunY: 300, sun: 1.12, pan: 0, rise: 0 },
  menu: { sunX: 930, sunY: 320, sun: 1.2, pan: 150, rise: 26 },
  settings: { sunX: 1060, sunY: 210, sun: 0.86, pan: 290, rise: 64 },
  select: { sunX: 640, sunY: 170, sun: 0.9, pan: 380, rise: 48 },
  results: { sunX: 400, sunY: 320, sun: 1.2, pan: 220, rise: 10 },
};

const path = (g, pts) => { g.beginPath(); for (let i = 0; i < pts.length; i += 2) if (i) g.lineTo(pts[i], pts[i + 1]); else g.moveTo(pts[0], pts[1]); g.closePath(); };
const fillPoly = (g, pts, color) => { path(g, pts); g.fillStyle = color; g.fill(); };

// ---------------------------------------------------------------------------------------------------------------- sky

function bakeSky(scale) {
  const { canvas, g } = makeCanvas(W, H, scale);
  const sky = g.createLinearGradient(W * 0.18, -60, W * 0.18 + H * SLANT * 1.6, H + 20);
  for (const [at, c] of [[0, '#2A1E66'], [0.26, '#4A2F97'], [0.5, '#8F4A9F'], [0.7, '#DF6A72'], [0.86, '#FF9A62'], [1, '#FFC173']]) sky.addColorStop(at, c);
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  // Long torn strips of high cloud, lighter than the sky on their upper edge.
  const rnd = seeded(5);
  for (let i = 0; i < 9; i++) {
    const y = 60 + i * 52 + rnd() * 26, x = rnd() * W - 200, w = 340 + rnd() * 520, h = 7 + rnd() * 15;
    const color = i < 5 ? '#7C62C9' : '#FFB98F';
    const pts = [x, y];
    for (let k = 1; k < 7; k++) pts.push(x + w * k / 7, y - h * (0.4 + rnd() * 0.7));
    pts.push(x + w, y - 2);
    for (let k = 6; k > 0; k--) pts.push(x + w * k / 7 - 12, y + h * (0.1 + rnd() * 0.5));
    fillPoly(g, pts, fade(color, i < 5 ? 0.2 : 0.26));
  }
  // Stars where the sky is dark enough: small four-pointed cuts.
  for (let i = 0; i < 46; i++) {
    const x = rnd() * W, y = rnd() * rnd() * 300, r = 1.2 + rnd() * 2.6;
    fillPoly(g, [x, y - r * 1.9, x + r * 0.5, y - r * 0.5, x + r * 1.5, y, x + r * 0.5, y + r * 0.5, x, y + r * 1.9, x - r * 0.5, y + r * 0.5, x - r * 1.5, y, x - r * 0.5, y - r * 0.5], fade(C.paper, 0.25 + rnd() * 0.4));
  }
  return canvas;
}

// ---------------------------------------------------------------------------------------------------------------- sun

const SUN_R = 226;
/** The bolt that split the sun, in sun coordinates. The same gesture as the crack in the logo. */
const SUN_CRACK = [[96, -262], [58, -150], [92, -128], [-8, -18], [36, 6], [-62, 108], [-28, 132], [-104, 262]];

function bakeSunHalf(side, scale) {
  const S = SUN_R * 2 + 120, { canvas, g } = makeCanvas(S, S, scale);
  g.translate(S / 2, S / 2);
  const edge = SUN_CRACK.map(([x, y]) => [x + side * 5, y + side * 2]).flat();
  g.save();
  path(g, side < 0 ? [-400, 400, -400, -400, ...edge] : [400, 400, 400, -400, ...edge]);
  g.clip();
  // A disc cut by hand: many short cuts, none exactly on the circle.
  const rnd = seeded(31), disc = [];
  for (let i = 0; i < 64; i++) { const a = (i + (rnd() - 0.5) * 0.5) / 64 * TAU, r = SUN_R + (rnd() - 0.5) * 3.4; disc.push(Math.cos(a) * r, Math.sin(a) * r); }
  const face = g.createLinearGradient(-120, -220, 90, 230);
  face.addColorStop(0, '#FFF0C9'); face.addColorStop(0.55, '#FFD58A'); face.addColorStop(1, '#FFA765');
  fillPoly(g, disc, face);
  // Cel shadow on the side away from the light, and three engraved rings: the sound that broke it.
  g.save();
  path(g, disc); g.clip();
  g.beginPath(); g.arc(0, 0, 420, 0, TAU); g.arc(-58, -52, SUN_R + 22, 0, TAU, true); g.fillStyle = 'rgba(240,104,84,.42)'; g.fill();
  g.strokeStyle = 'rgba(226,112,78,.34)';
  for (const [r, w] of [[176, 5], [128, 4], [82, 3]]) { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, side < 0 ? 2.2 : -0.9, side < 0 ? 4.9 : 2); g.stroke(); }
  g.restore();
  g.restore();
  // Splinters that came loose along the crack.
  if (side > 0) {
    for (let i = 0; i < 9; i++) {
      const p = SUN_CRACK[1 + i % 6], x = p[0] + 20 + rnd() * 46, y = p[1] + (rnd() - 0.5) * 60, r = 4 + rnd() * 10, a = rnd() * TAU;
      fillPoly(g, [0, 2.2, 4.1].flatMap((o, k) => [x + Math.cos(a + o) * r * (k ? 1 : 1.8), y + Math.sin(a + o) * r * (k ? 1 : 1.8)]), i % 3 ? '#FFD58A' : '#FF9A62');
    }
  }
  return canvas;
}

// ------------------------------------------------------------------------------------------------------------- shards

/** Colours of the floating land, from far (nearly sky) to near. */
const LAND = [
  { lit: '#B07CC0', rock: '#9468B4', dark: '#7C57A6', top: '#D59CC0', edge: '#EDBBC6' },
  { lit: '#A0609F', rock: '#7A4793', dark: '#5C3583', top: '#D7775F', edge: '#FFB27C' },
  { lit: '#70428F', rock: '#4C2E79', dark: '#362262', top: '#C2554F', edge: '#FF9B63' },
];

/** One island: flat top, hanging rock in lit and shaded planes, a torn rim of grass, and something that once stood there. */
export function bakeShard({ w, seed, tone, ruin }, scale) {
  const p = LAND[tone], rnd = seeded(seed), up = w * 0.62, dn = w * 0.78;
  const { canvas, g } = makeCanvas(w * 1.24, up + dn, scale);
  g.translate(w * 0.62, up);
  g.lineJoin = 'round';
  const half = w / 2, n = 5;
  // Hanging teeth: position, depth.
  const teeth = [];
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, middle = 1 - Math.abs(u * 2 - 1.04);
    teeth.push([-half + w * u + (rnd() - 0.5) * w * 0.06, w * (0.12 + 0.5 * middle ** 1.25 * (0.72 + rnd() * 0.5))]);
  }
  const under = [half, 3, half - w * 0.03, w * 0.06];
  for (let i = n - 1; i >= 0; i--) {
    under.push(teeth[i][0] + w * 0.03, teeth[i][1] * 0.94, teeth[i][0] - w * 0.012, teeth[i][1]);
    if (i) under.push((teeth[i][0] + teeth[i - 1][0]) / 2, Math.min(teeth[i][1], teeth[i - 1][1]) * (0.5 + rnd() * 0.22));
  }
  under.push(-half + w * 0.02, w * 0.055, -half, 3);
  path(g, under); g.fillStyle = p.rock; g.fill();
  g.save(); g.clip();
  for (const [x, d] of teeth) { // each tooth: a lit plane on the left, a shaded one on the right
    fillPoly(g, [x - w * 0.02, d + 4, x - w * 0.13, w * 0.02, x - w * 0.025, w * 0.03, x + w * 0.012, d * 0.45], p.lit);
    fillPoly(g, [x + w * 0.01, d + 4, x + w * 0.014, d * 0.42, x + w * 0.05, w * 0.05, x + w * 0.14, w * 0.04, x + w * 0.07, d * 0.6], p.dark);
  }
  g.strokeStyle = fade(p.dark, 0.7); g.lineWidth = Math.max(1, w * 0.007); // layers of rock
  for (let k = 0; k < 2; k++) { const y = w * (0.1 + k * 0.1); g.beginPath(); g.moveTo(-half, y); for (let i = 1; i <= 6; i++) g.lineTo(-half + w * i / 6, y + (rnd() - 0.5) * w * 0.05); g.stroke(); }
  g.restore();

  RUINS[ruin]?.(g, w, p, rnd);

  // Torn rim of grass hanging over the edge.
  const rim = [-half - 2, -2];
  for (let x = -half; x < half; x += w / 16) rim.push(x + w / 32, -w * 0.012 - rnd() * w * 0.01);
  rim.push(half + 2, -2);
  for (let i = 16; i >= 0; i--) { rim.push(-half + w * i / 16, w * (0.018 + (i % 2) * 0.035 + rnd() * 0.02)); }
  path(g, rim); g.fillStyle = p.top; g.fill();
  g.strokeStyle = p.edge; g.lineWidth = Math.max(1.2, w * 0.011);
  g.beginPath(); g.moveTo(-half - 2, -2); for (let i = 1; i < 17; i++) g.lineTo(rim[i * 2], rim[i * 2 + 1]); g.lineTo(half + 2, -2); g.stroke();
  return { canvas, w: w * 1.24, h: up + dn, ox: w * 0.62, oy: up };
}

/** What stands on an island. Drawn with y = 0 as the ground and `w` as the island's width. */
const RUINS = {
  arch(g, w, p) {
    const s = w * 0.0052, x = -w * 0.12;
    g.save(); g.translate(x, 0); g.scale(s, s);
    fillPoly(g, [-34, 4, -32, -54, -22, -70, -4, -80, 14, -78, 20, -66, 2, -62, -12, -52, -16, -38, -15, 4], p.rock);
    fillPoly(g, [-34, 4, -32, -54, -22, -70, -18, -72, -22, -50, -24, 4], p.lit);
    fillPoly(g, [40, 4, 42, -46, 34, -58, 43, -66, 56, -52, 60, 4], p.rock);
    fillPoly(g, [40, 4, 42, -46, 34, -58, 38, -61, 47, -47, 47, 4], p.lit);
    fillPoly(g, [-38, 4, -37, -4, -11, -4, -10, 4], p.dark);
    g.restore();
    pine(g, w * 0.3, w * 0.16, p); pine(g, w * 0.385, w * 0.1, p);
  },
  tower(g, w, p) {
    const s = w * 0.0056;
    g.save(); g.translate(w * 0.06, 0); g.scale(s, s);
    fillPoly(g, [-17, 4, -14, -78, 14, -78, 17, 4], p.rock);
    fillPoly(g, [-17, 4, -14, -78, -5, -78, -6, 4], p.lit);
    fillPoly(g, [-20, -76, 0, -112, 21, -76], p.top);
    fillPoly(g, [0, -112, 21, -76, 4, -76], p.dark);
    fillPoly(g, [-7, -48, -7, -62, 0, -70, 7, -62, 7, -48], p.dark);          // the opening where a bell hangs
    fillPoly(g, [-4, -51, -3, -58, 0, -61, 3, -58, 4, -51], p.edge);
    fillPoly(g, [17, 4, 17, -22, 33, -18, 36, 4], p.dark);
    g.restore();
    pine(g, -w * 0.27, w * 0.19, p); pine(g, -w * 0.18, w * 0.12, p);
  },
  pines(g, w, p) { pine(g, -w * 0.2, w * 0.17, p); pine(g, -w * 0.06, w * 0.25, p); pine(g, w * 0.13, w * 0.14, p); },
  stones(g, w, p) {
    const s = w * 0.005;
    g.save(); g.scale(s, s);
    for (const [x, h, t] of [[-40, 34, 5], [-12, 52, -3], [20, 40, 7]]) {
      fillPoly(g, [x - 8, 4, x - 6 + t, -h, x + 6 + t, -h - 5, x + 10, 4], p.rock);
      fillPoly(g, [x - 8, 4, x - 6 + t, -h, x - 1 + t, -h - 2, x - 1, 4], p.lit);
    }
    g.restore();
  },
};

function pine(g, x, h, p) {
  for (let i = 0; i < 3; i++) {
    const y = -h * (0.16 + i * 0.25), r = h * (0.3 - i * 0.075);
    fillPoly(g, [x - r, y, x, y - h * 0.44, x + r, y], p.dark);
    fillPoly(g, [x - r, y, x, y - h * 0.44, x - r * 0.1, y - h * 0.06], i ? p.lit : p.rock);
  }
  fillPoly(g, [x - h * 0.04, 2, x - h * 0.03, -h * 0.2, x + h * 0.03, -h * 0.2, x + h * 0.04, 2], p.dark);
}

// ------------------------------------------------------------------------------------------------------------- clouds

/** A strip of cumulus that repeats every `w`. Two tones plus a bright torn rim on the side of the sun. */
function bakeClouds({ w, h, seed, body, low, rim, size }, scale) {
  const { canvas, g } = makeCanvas(w, h, scale), rnd = seeded(seed);
  const puffs = [];
  for (let x = 0; x < w;) { const r = size * (0.55 + rnd() * 0.75); puffs.push([x + r * 0.7, size * 1.75 + (rnd() - 0.5) * size * 0.8, r]); x += r * 1.16; }
  const shape = (dx, dy, grow) => {
    g.beginPath();
    for (const [x, y, r] of puffs) for (const wrap of [-w, 0, w]) {
      const R = r + grow, n = 11; // corners instead of circles: scissors, not a brush
      for (let i = 0; i <= n; i++) { const a = Math.PI + i / n * Math.PI, px = x + wrap + dx + Math.cos(a) * R, py = y + dy + Math.sin(a) * R; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
      g.lineTo(x + wrap + R + dx, h + 40); g.lineTo(x + wrap - R + dx, h + 40); g.closePath();
    }
  };
  shape(0, 0, 0); g.fillStyle = rim; g.fill();
  shape(3, 7, -1); g.fillStyle = body; g.fill();
  const deep = g.createLinearGradient(0, h * 0.3, 0, h);
  deep.addColorStop(0, fade(low, 0)); deep.addColorStop(1, low);
  g.globalCompositeOperation = 'source-atop';
  shape(size * 0.34, size * 0.52, -size * 0.1); g.fillStyle = fade(low, 0.55); g.fill();
  g.fillStyle = deep; g.fillRect(0, 0, w, h);
  return { canvas, w, h };
}

// --------------------------------------------------------------------------------------------------------------- scene

const ISLANDS = [
  // x and y are positions in the view at pan 0; `far` scales the pan, `bob` the slow rise and fall.
  { w: 120, seed: 41, tone: 0, ruin: 'stones', x: 300, y: 250, far: 0.22, bob: 5 },
  { w: 92, seed: 12, tone: 0, ruin: 'pines', x: 1010, y: 130, far: 0.18, bob: 4 },
  { w: 150, seed: 29, tone: 0, ruin: 'tower', x: 1420, y: 330, far: 0.26, bob: 6 },
  { w: 230, seed: 8, tone: 1, ruin: 'tower', x: 120, y: 470, far: 0.5, bob: 9 },
  { w: 270, seed: 57, tone: 1, ruin: 'arch', x: 1180, y: 450, far: 0.46, bob: 10 },
  { w: 190, seed: 21, tone: 1, ruin: 'pines', x: 1640, y: 250, far: 0.55, bob: 8 },
];

export class Backdrop {
  constructor() {
    this.t = 0;
    this.scale = 0;
    this.pose = 'title';
    this.s = Object.fromEntries(Object.entries(POSES.title).map(([k, v]) => [k, new Spring(v, 0.016, 0.82)]));
    this.flash = 0;                                       // lightning in the crack, 1 on the first frame
    this.scraps = Array.from({ length: 46 }, (_, i) => { // paper scraps rising like embers
      const r = seeded(i + 300);
      return { x: r() * (W + 200), y: r() * (H + 80), v: 0.35 + r() * 0.9, r: 2 + r() * 5.5, a: r() * TAU, s: (r() - 0.5) * 0.05, c: [C.gold, C.paper, C.coral, '#FFD58A'][i % 4], far: 0.3 + r() * 0.8 };
    });
  }

  /** Bake for `scale` device pixels per logical pixel. Called by the app when the window changes; skipped when nothing changed. */
  prepare(scale) {
    const s = Math.min(1.5, Math.max(0.75, scale));
    if (Math.abs(s - this.scale) < 0.01) return;
    this.scale = s;
    this.sky = bakeSky(s);
    this.sun = [bakeSunHalf(-1, s * 1.1), bakeSunHalf(1, s * 1.1)];
    this.islands = ISLANDS.map(i => ({ ...i, art: bakeShard(i, s) }));
    this.far = bakeClouds({ w: 1500, h: 290, seed: 3, size: 58, body: '#E88C8C', low: '#C96B92', rim: '#FFC79A' }, s * 0.8);
    this.near = bakeClouds({ w: 1700, h: 300, seed: 9, size: 88, body: '#8E4C9C', low: '#4B2E86', rim: '#F08A86' }, s);
  }

  /** Bake again at the same scale. */
  repaint() { const { scale } = this; this.scale = 0; if (scale) this.prepare(scale); }

  /** Glide to another pose, or jump there with `now`. */
  go(pose, now = false) {
    this.pose = pose;
    for (const [k, v] of Object.entries(POSES[pose])) { this.s[k].target = v; if (now) this.s[k].snap(v); }
  }

  update() {
    this.t++;
    for (const k in this.s) this.s[k].update();
    this.flash = this.flash > 0.02 ? this.flash * 0.9 : 0;
    for (const p of this.scraps) { p.y -= p.v; p.a += p.s; if (p.y < -20) p.y += H + 60; }
  }

  /** @param {CanvasRenderingContext2D} ctx in 1280×720 units; covers it completely */
  draw(ctx, alpha = 1) {
    const t = this.t + alpha, v = k => this.s[k].at(alpha), pan = v('pan');
    ctx.drawImage(this.sky, 0, 0, W, H);
    this.drawSun(ctx, v('sunX') + Math.sin(t * 0.004) * 4, v('sunY') + Math.sin(t * 0.006) * 5, v('sun'), t);
    for (const i of this.islands) if (i.tone === 0) this.drawIsland(ctx, i, pan, t);
    const rise = v('rise');
    this.drawStrip(ctx, this.far, 500 - rise * 0.6, t * 0.16 + pan * 0.4);
    for (const i of this.islands) if (i.tone > 0) this.drawIsland(ctx, i, pan, t);
    this.drawScraps(ctx, pan, alpha);
    this.drawStrip(ctx, this.near, 526 - rise, t * 0.34 + pan * 0.9);
  }

  drawSun(ctx, x, y, k, t) {
    // Rays turn slowly behind the disc. Wide flat triangles, barely lighter than the sky.
    ctx.fillStyle = 'rgba(255,214,160,.085)';
    ctx.beginPath();
    for (let i = 0; i < 11; i++) {
      const a = i / 11 * TAU + t * 0.0009, w = 0.075 + (i % 3) * 0.035;
      ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a - w) * 1150, y + Math.sin(a - w) * 1150); ctx.lineTo(x + Math.cos(a + w) * 1150, y + Math.sin(a + w) * 1150); ctx.closePath();
    }
    ctx.fill();
    // Rings of sound travelling outward from the crack.
    for (let i = 0; i < 3; i++) {
      const q = ((t / 420 + i / 3) % 1), r = (SUN_R * 1.04 + q * 260) * k;
      const a = i * 1.3 + t * 0.001, half = 1 + (1 - q) * 2.5; // a filled band: wide curved strokes are slow on the GPU
      ctx.beginPath(); ctx.arc(x, y, r + half, a, a + 4.4); ctx.arc(x, y, r - half, a + 4.4, a, true); ctx.closePath();
      ctx.fillStyle = fade('#FFE2B0', 0.3 * (1 - q) ** 1.5);
      ctx.fill();
    }
    const S = (SUN_R * 2 + 120) * k, gap = 7 + Math.sin(t * 0.012) * 2;
    if (this.flash) { // the crack lights up with the logo
      ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
      path(ctx, [...SUN_CRACK.map(([a, b]) => [a - 22, b]).flat(), ...SUN_CRACK.map(([a, b]) => [a + 22, b]).reverse().flat()]);
      ctx.fillStyle = fade('#BFE6FF', this.flash); ctx.fill(); ctx.restore();
    }
    ctx.drawImage(this.sun[1], x - S / 2 + gap * k, y - S / 2 + gap * 0.8 * k, S, S);
    ctx.drawImage(this.sun[0], x - S / 2 - gap * k, y - S / 2 - gap * 0.4 * k, S, S);
  }

  drawIsland(ctx, i, pan, t) {
    const x = i.x - pan * i.far, y = i.y + Math.sin(t * 0.009 + i.seed) * i.bob, a = i.art;
    if (x < -i.w || x > W + i.w) return;
    ctx.drawImage(a.canvas, x - a.ox, y - a.oy, a.w, a.h);
  }

  drawStrip(ctx, strip, y, shift) {
    let x = -(shift % strip.w);
    if (x > 0) x -= strip.w;
    for (; x < W; x += strip.w) ctx.drawImage(strip.canvas, x, y, strip.w, strip.h);
    if (y + strip.h < H) { ctx.fillStyle = strip === this.near ? '#4B2E86' : '#C96B92'; ctx.fillRect(0, y + strip.h - 1, W, H - y - strip.h + 1); }
  }

  drawScraps(ctx, pan, alpha) {
    for (let c = 0; c < 4; c++) {
      ctx.beginPath();
      for (let i = c; i < this.scraps.length; i += 4) {
        const p = this.scraps[i], y = p.y - p.v * alpha, x = ((p.x - pan * p.far + Math.sin(p.a * 2) * 10) % (W + 200) + W + 200) % (W + 200) - 100;
        const f = Math.cos(p.a * 3), co = Math.cos(p.a) * p.r, si = Math.sin(p.a) * p.r; // f: the scrap tumbles and shows its edge
        ctx.moveTo(x + co * 1.6, y + si * 1.6); ctx.lineTo(x - si * f - co * 0.7, y + co * f - si * 0.7); ctx.lineTo(x + si * f - co * 0.9, y - co * f - si * 0.9); ctx.closePath();
      }
      ctx.fillStyle = this.scraps[c].c;
      ctx.globalAlpha = 0.8;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /** The crack flares: used when the logo lands and whenever its bolt pulses. */
  strike(power = 1) { this.flash = Math.max(this.flash, power); }
}
