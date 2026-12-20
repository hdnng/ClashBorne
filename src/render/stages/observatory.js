// Drowned Observatory. A still night over flooded ruins: a full moon on the left, a broken orrery that keeps turning on the right.
// Light: the moon, from the upper left. The calm water right behind the floor is the quiet backdrop of the fight.
//
// The water is a real plane. Its horizon stays at one height on the screen, and every row lies at its own depth, so that it opens up and closes like water
// does when the camera climbs, sinks, pans or zooms. Everything that stands in it uses the same formula for its waterline (`rowY`).
import { VIEW_H, VIEW_W } from '../camera.js';
import { frame, line, moteField, pin, put, stamp, unpin } from './live.js';
import { enterLayer, layerZoom } from './parallax.js';
import {
  INK, PAPER, TAU, Rng, alpha, band, blit, blocks, bolt, box, clamp, column, crags, curve, cut, disc, innerLine, lerp, lin, mix, moved, poly,
  rad, sheet, slab, smooth, stroke, tuft,
} from './paint.js';

const { sin, cos, PI, abs, min, max } = Math;

const SKY = 0.05, FAR = 0.1, ORRERY = 0.2, MID = 0.42;
const HORIZON = -40, SEA = 620;                 // screen height of the horizon; height of the water in the plane of the fight
const MOON = { x: -226, y: -172, r: 92 };
const ORB = { x: 262, y: -168, r: 214 };        // centre and size of the orrery
const DEEPEST = 1.3, ROWS = 30, TEX = 1300;     // the water texture covers -TEX..TEX
const DEEP = '#1C4464';

/** Waterline of a thing at depth p, in the coordinates of its layer. */
const rowY = p => HORIZON * (1 - p) + SEA * p;
const screenY = (cam, p) => VIEW_H / 2 + (rowY(p) - p * cam.y) * layerZoom(cam.zoom, p);

const STONE = ['#152C4C', '#1E405E', '#2B5A70', '#3F7886', '#629C9A', '#9CCFBC'];
const BRASS = { body: '#B08A52', lit: '#F4D893', dark: '#5E5A5C' };

export default {
  light: { key: '#F0F6D6', ambient: '#4C7C9E', rim: '#86F0E0' },
  thumb: { x: 0, y: -120, zoom: 0.66 },

  paint(b) {
    const planet = (r, colors, ring) => [-r * 2, -r * 1.5, r * 2, r * 1.5, g => paintPlanet(g, r, colors, ring)];
    const hoops = RINGS.flatMap(({ k, flat, w, gap }, i) => [0, 1].map(near => {
      const a = ORB.r * k, h = a * flat;
      return [`hoop${i}${near}`, [-a - 8, near ? -8 : -h - 8, a + 8, near ? h + 8 : 8, g => paintHoop(g, a, h, w, near, gap)]];
    }));
    return {
      sky: b.layer(SKY, 1, paintSky, { opaque: true }),
      water: b.sprite(-TEX, HORIZON, TEX, rowY(DEEPEST), 0.8, paintWater, { opaque: true, tooth: 0 }),
      far: b.layer(FAR, 1.3, paintFar, { y0: -190, y1: rowY(FAR) + 3 }),
      mirror: b.layer(FAR, 0.7, paintMirror, { y0: rowY(FAR), y1: rowY(FAR) + 130, tooth: 0 }),
      tower: b.sprite(ORB.x - 170, ORB.y + 10, ORB.x + 170, rowY(ORRERY) + 90, 1.3, paintTower),
      dome: b.sprite(-1010, -250, -430, rowY(MID) + 100, 1.2, paintDome),
      gazer: b.sprite(470, -240, 1010, rowY(MID) + 100, 1.2, paintGazer),
      orrery: b.atlas(1.5, {
        ...Object.fromEntries(hoops),
        rays: [-56, -56, 56, 56, paintRays], ball: [-32, -32, 32, 32, paintBall],
        planet0: planet(25, ['#5F8F92', '#CFE0B4', '#31596E'], false),
        planet1: planet(18, ['#A98D6C', '#F1D9A0', '#5B5566'], true),
        planet2: planet(11, ['#7DA99B', '#D9EFCB', '#3A6674'], false),
      }),
      shard: b.sprite(-700, -110, 700, 640, 1.5, paintShard, { half: true }),
      bits: b.atlas(2, {
        pointer: [-42, -9, DIAL.r - 14, 9, paintPointer],
        fall: [-34, -4, 34, SEA - 186, paintFall],
        drop: [-3, 0, 3, 60, paintDrop], foam: [-18, -12, 18, 3, paintFoam],
        ripple: [-60, -12, 60, 12, paintRipple],
        glint: [-30, -5, 30, 5, g => { g.fillStyle = '#F0FAE0'; g.fill(poly([[-30, 0], [-3, -4.6], [30, 0], [3, 3.4]])); }],
        glow: [-16, -16, 16, 16, paintGlow],
      }, { tooth: 0 }),
      left: b.sprite(0, 0, 220, 190, 1.25, g => paintCorner(g, 220, 190, 3)),
      right: b.sprite(0, 0, 190, 150, 1.25, g => { g.translate(190, 0); g.scale(-1, 1); paintCorner(g, 190, 150, 8); }),
      flies: moteField(26, 14),
      glitter: moteField(44, 21),
    };
  },

  back(ctx, v, cam) {
    const { s, t } = v;
    enterLayer(ctx, cam, SKY);
    blit(ctx, s.sky);
    ctx.restore();
    water(ctx, v, cam);

    enterLayer(ctx, cam, FAR);
    reflection(ctx, s.mirror, t);
    blit(ctx, s.far);
    ctx.restore();

    glitter(ctx, v, cam);

    enterLayer(ctx, cam, ORRERY);
    blit(ctx, s.tower);
    orrery(ctx, s.orrery, t);
    ctx.restore();

    enterLayer(ctx, cam, MID);
    blit(ctx, s.dome);
    blit(ctx, s.gazer);
    ctx.restore();
    fireflies(ctx, v, cam, 0.3, 0.75);
  },

  stage(ctx, v, cam) {
    const { s, t } = v;
    blit(ctx, s.shard, cam.zoom * v.px);
    pin(ctx);
    stamp(ctx, s.bits.pointer, DIAL.x, DIAL.y, -2.2 + t * 0.0008);                      // it still follows the moon
    for (const [x, , w] of SPOUTS) ripples(ctx, s.bits, x, w, t);
    ripples(ctx, s.bits, 60, 26, t * 0.6);                                              // the deepest rock just touches the water
    unpin(ctx);
    for (const [x, y, w, l] of SPOUTS) spout(ctx, s.bits, x, y, w, l, t);
  },

  front(ctx, v, cam) {
    if (!v.low) fireflies(ctx, v, cam, 1.05, 1.3);
    v.corners(ctx, cam, v.s.left, v.s.right);
  },
};

// ── Sky ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

function paintSky(g, b) {
  const r = new Rng(5), w = b.x1 - b.x0, h = b.y1 - b.y0, { x: mx, y: my, r: mr } = MOON;
  const all = () => g.fillRect(b.x0, b.y0, w, h);
  g.fillStyle = lin(g, 0, -400, 0, 20, [[0, '#224A66'], [0.4, '#2F6A80'], [0.75, '#55968F'], [1, '#93C4B4']]);
  all();
  g.fillStyle = rad(g, mx, my, 0, 480, [[0, '#E4F5D6A0'], [0.22, '#BFE5CC70'], [0.6, '#8FCBC020'], [1, '#8FCBC000']]);
  all();

  // A star chart, cut into the sky around the orrery.
  g.strokeStyle = '#CDEBD6';
  for (const [R, a, lw] of [[150, 0.1, 1], [250, 0.13, 1.6], [262, 0.07, 1], [370, 0.1, 1], [510, 0.09, 1.6], [522, 0.05, 1], [690, 0.07, 1]]) {
    g.globalAlpha = a;
    stroke(g, disc(ORB.x, ORB.y, R), '#CDEBD6', lw);
  }
  g.globalAlpha = 0.14; g.lineWidth = 1; g.beginPath();
  for (let i = 0; i < 72; i++) {
    const a = i / 72 * TAU, l = i % 6 ? 6 : 13;
    g.moveTo(ORB.x + cos(a) * 262, ORB.y + sin(a) * 262);
    g.lineTo(ORB.x + cos(a) * (262 + l), ORB.y + sin(a) * (262 + l));
  }
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU + 0.13;
    g.moveTo(ORB.x + cos(a) * 280, ORB.y + sin(a) * 280);
    g.lineTo(ORB.x + cos(a) * 690, ORB.y + sin(a) * 690);
  }
  g.stroke();
  g.globalAlpha = 1;

  // Stars are small paper kites. Constellations: the Anvil, the Two Roads, the Last Bell.
  const star = (x, y, s, a) => {
    g.globalAlpha = a;
    g.beginPath();
    g.moveTo(x, y - s * 1.5);
    g.lineTo(x + s * 0.34, y - s * 0.34);
    g.lineTo(x + s, y);
    g.lineTo(x + s * 0.34, y + s * 0.34);
    g.lineTo(x, y + s * 1.5);
    g.lineTo(x - s * 0.34, y + s * 0.34);
    g.lineTo(x - s, y);
    g.lineTo(x - s * 0.34, y - s * 0.34);
    g.fill();
    g.globalAlpha = 1;
  };
  g.fillStyle = '#E6F7DD';
  for (let i = 0; i < 150; i++) {
    const x = r.range(b.x0, b.x1), y = b.y0 + (r.next() ** 1.4) * (HORIZON - 50 - b.y0);
    if (Math.hypot(x - mx, y - my) > mr + 34) star(x, y, r.range(1, 2.5), r.range(0.15, 0.55));
  }
  for (const pts of [
    [[-600, -300], [-540, -318], [-470, -296], [-486, -250], [-560, -246], [-600, -300]], [[-20, -330], [36, -290], [20, -236], [84, -210], [120, -262]],
    [[520, -300], [560, -330], [604, -296], [618, -236], [506, -232], [520, -300]],
  ]) {
    stroke(g, poly(pts, false), '#E6F7DD3A', 1.2);
    for (const [x, y] of pts) star(x, y, 4, 0.85);
  }

  // The moon: a pale disc with a torn halo and seas of flat paper.
  for (const [R, a] of [[mr + 46, 0.1], [mr + 24, 0.16], [mr + 9, 0.26]]) {
    g.globalAlpha = a;
    g.fillStyle = '#E9F7DA';
    g.fill(poly(Array.from({ length: 40 }, (_, i) => { const q = i / 40 * TAU, d = R * (1 + (i % 2 ? 0.018 : -0.018)); return [mx + cos(q) * d, my + sin(q) * d]; })));
  }
  g.globalAlpha = 1;
  const face = disc(mx, my, mr);
  g.fillStyle = lin(g, mx - mr, my - mr, mx + mr, my + mr, [[0, '#EEF4D8'], [0.6, '#D5E9CC'], [1, '#B2D6C4']]); g.fill(face);
  g.save(); g.clip(face);
  for (const [x, y, w2, h2, q] of [
    [-34, -30, 34, 24, 0.5], [18, -46, 22, 14, -0.3], [24, 8, 30, 36, 0.2], [-30, 30, 24, 16, -0.4], [8, 54, 30, 12, 0.1], [-62, 2, 12, 20, 0],
  ]) {
    const p = poly(cut(
      Array.from(
        { length: 9 }, (_, i) => { const a = i / 9 * TAU; return [mx + x + cos(a + q) * w2 * r.range(0.8, 1.1), my + y + sin(a + q) * h2 * r.range(0.8, 1.1)]; },
      ),
      r, 14, 1.4,
    ));
    g.fillStyle = '#C4DFC8'; g.fill(p); band(g, p, 2.5, 2.5, '#AFD1BF');
  }
  band(g, face, -16, -12, '#A9CFC08C');
  g.restore();

  // Thin clouds. Two of them cut across the moon.
  for (const [x, y, l, d] of [
    [-330, -138, 250, 9], [-150, -112, 210, 8], [-420, -96, 300, 10], [60, -84, 260, 7], [420, -92, 330, 10], [560, -128, 190, 7], [-600, -150, 180, 8],
    [230, -60, 420, 9], [-250, -66, 380, 8],
  ]) {
    const p = poly(cut(
      [
        [x - l / 2, y], [x - l * 0.2, y - d * 0.7], [x + l * 0.16, y - d], [x + l / 2, y - d * 0.2], [x + l * 0.2, y + d * 0.5], [x - l * 0.22, y + d * 0.4],
      ], r, 60, 1.4,
    ));
    g.globalAlpha = 0.85; g.fillStyle = '#6FAAA4'; g.fill(p); band(g, p, 0, d * 0.5, '#C4E4CF'); g.globalAlpha = 1;
  }
  // Haze on the horizon.
  g.fillStyle = lin(g, 0, -150, 0, HORIZON, [[0, '#A9D3C000'], [1, '#B5DAC5C8']]); g.fillRect(b.x0, -150, w, 115);
}

// ── Water ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The surface at zoom 1: flat bands of colour and long paper cuts that grow toward the viewer. */
function paintWater(g) {
  const r = new Rng(17), y1 = rowY(DEEPEST);
  g.fillStyle = lin(g, 0, HORIZON, 0, y1, [[0, '#A3CFBF'], [0.06, '#86BAB0'], [0.2, '#5B9A9D'], [0.42, '#39758A'], [0.7, '#275A76'], [1, DEEP]]);
  g.fillRect(-TEX, HORIZON, TEX * 2, y1 - HORIZON);
  for (let i = 0; i < 1500; i++) {
    const p = 0.012 + (r.next() ** 1.7) * (DEEPEST - 0.02), y = rowY(p), x = r.range(-TEX, TEX), l = (16 + 260 * p) * r.range(0.4, 1.3),
      d = (0.8 + 9 * p) * r.range(0.5, 1.2), up = r.chance(0.55);
    g.globalAlpha = r.range(0.12, 0.4); g.fillStyle = up ? '#B5DDCB' : '#1F4F6C';
    g.beginPath();
    g.moveTo(x - l / 2, y);
    g.quadraticCurveTo(x - l * 0.1, y - d, x + l / 2, y + (r.next() - 0.5) * d);
    g.quadraticCurveTo(x, y + d * 0.35, x - l / 2, y);
    g.fill();
  }
  g.globalAlpha = 1;
  g.fillStyle = lin(g, 0, rowY(0.95), 0, y1, [[0, `${DEEP}00`], [0.9, DEEP]]); g.fillRect(-TEX, rowY(0.95), TEX * 2, 400); // the last rows sink into plain deep water
}

/** Lay the water down in strips. Each strip slides at the speed of its own depth and sways a little. */
function water(ctx, v, cam) {
  const { water: tex } = v.s, { t } = v, n = v.low ? ROWS / 2 : ROWS;
  let p0 = 0, y0 = VIEW_H / 2 + HORIZON;
  for (let i = 1; i <= n; i++) {
    const p1 = DEEPEST * (i / n) ** 1.7, y1 = screenY(cam, p1), p = (p0 + p1) / 2;
    if (y1 > 0 && y0 < VIEW_H) {
      const k = layerZoom(cam.zoom, p), reach = v.data.camera.r * p + VIEW_W / 2 * (1 - p) + 60, squeeze = min(1, (TEX - 4) / reach);
      const sway = sin(t * 0.021 + i * 0.9) * (1.5 + p * 26) + sin(t * 0.013 - i * 0.6) * (1 + p * 12);
      const x = (cam.x * p + sway - VIEW_W / 2 / k) * squeeze, w = VIEW_W / k * squeeze;
      // One extra px hides the seam between strips.
      ctx.drawImage(
        tex.c, clamp((x + TEX) * tex.k, 0, tex.c.width - w * tex.k), (rowY(p0) - HORIZON) * tex.k, w * tex.k, max(1, (rowY(p1) - rowY(p0)) * tex.k), 0, y0, VIEW_W,
        y1 - y0 + 1,
      );
    }
    p0 = p1; y0 = y1;
    if (y0 > VIEW_H) break;
  }
  if (y0 >= VIEW_H) return;
  // Closer than the texture reaches: deep water with a few long gleams.
  ctx.fillStyle = DEEP; ctx.fillRect(0, y0, VIEW_W, VIEW_H - y0 + 1);
  const { glitter: f, bits } = v.s;
  for (let i = 0; i < 18; i++) {
    const p = 1.12 + f[i * 5] * 1.1, y = screenY(cam, p);
    if (y < y0 - 8 || y > VIEW_H + 4) continue;
    const x = ((f[i * 5 + 1] * 2000 - cam.x * p + t * 0.3) % 1700 + 1700) % 1700 - 200;
    ctx.globalAlpha = 0.07 + 0.07 * sin(t * 0.02 + i * 2); put(ctx, bits.glint, x, y, 160 + 200 * f[i * 5 + 2], 7);
  }
  ctx.globalAlpha = 1;
}

/** Upside-down ruins that break up along the ripples. */
function reflection(ctx, m, t) {
  const n = 14, sh = m.c.height / n, dh = m.h / n;
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < n; i++) ctx.drawImage(m.c, 0, i * sh, m.c.width, sh, m.x + sin(t * 0.04 + i * 1.3) * (0.6 + i * 0.42), m.y + i * dh, m.w, dh + 0.6);
  ctx.globalAlpha = 1;
}

/** Moonlight on the water: paper lenses that open and close, gathered under the moon. */
function glitter(ctx, v, cam) {
  const { glitter: f, bits } = v.s, { t } = v, mx = VIEW_W / 2 + (MOON.x - cam.x * SKY) * layerZoom(cam.zoom, SKY), n = f.length / 5;
  for (let i = 0; i < n; i++) {
    const j = i * 5, open = sin(t * (0.03 + f[j + 2] * 0.05) + f[j + 3] * TAU);
    if (open < -0.35) continue;
    const p = 0.008 + f[j] ** 1.8 * 0.62, y = screenY(cam, p);
    if (y > VIEW_H) continue;
    const w = (5 + 90 * p) * (0.35 + 0.65 * abs(open)) * (0.5 + f[j + 4]), d = 0.9 + 6 * p * (0.5 + open * 0.5);
    ctx.globalAlpha = i % 2 ? 0.85 : 0.5;
    put(ctx, bits.glint, mx + (f[j + 1] - 0.5) * (46 + 300 * p) + sin(t * 0.02 + i) * 8 * p, y, w * 2, d * 2.4);
  }
  ctx.globalAlpha = 1;
}

// ── The drowned town ──────────────────────────────────────────────────────────────────────────────────────────────────

const FAR_TONE = { body: '#5F9AA0', lit: '#B4DDC9', dark: '#447F90' };

/** [x, width, height, roof] of everything that still looks out of the water. */
const TOWN = [
  [-690, 60, 46, 'dome'], [-622, 22, 92, 'spire'], [-590, 44, 30, 'flat'], [-452, 30, 58, 'spire'], [-414, 70, 34, 'arch'], [-356, 20, 40, 'broken'],
  [-96, 34, 26, 'flat'], [-60, 22, 70, 'spire'], [-30, 56, 36, 'dome'], [22, 26, 22, 'broken'],
  [150, 30, 30, 'flat'], [404, 24, 62, 'broken'], [452, 78, 48, 'dome'], [508, 26, 104, 'spire'], [548, 60, 30, 'arch'], [640, 34, 66, 'broken'], [690, 40, 40, 'flat']];

function town(g, r, base, dir) {
  for (const [x, w, h, roof] of TOWN) {
    const top = base - h * dir, y = min(base, top), H = h, p = new Path2D();
    if (roof === 'arch') {
      p.addPath(poly([
        [x - w / 2, base], [x - w / 2, top], [x + w / 2, top], [x + w / 2, base], [x + w * 0.26, base], [x + w * 0.26, base - h * 0.4 * dir],
        [x + w * 0.1, base - h * 0.68 * dir], [x - w * 0.1, base - h * 0.68 * dir], [x - w * 0.26, base - h * 0.4 * dir], [x - w * 0.26, base],
      ]));
    } else if (roof === 'broken') p.addPath(poly([
      [x - w / 2, base], [x - w / 2, top], [x - w * 0.1, base - h * 1.12 * dir], [x + w * 0.12, base - h * 0.82 * dir], [x + w / 2, base - h * 0.7 * dir],
      [x + w / 2, base],
    ]));
    else p.rect(x - w / 2, y, w, H);
    slab(g, p, FAR_TONE.body, { lit: FAR_TONE.lit, dark: FAR_TONE.dark, l: 1.6, d: w * 0.42 });
    if (roof === 'dome') {
      const d = new Path2D();
      d.ellipse(x, top, w * 0.46, w * 0.46, 0, dir > 0 ? PI : 0, dir > 0 ? TAU : PI);
      d.closePath();
      slab(g, d, '#6FA8A6', { lit: FAR_TONE.lit, dark: FAR_TONE.dark, l: 2, d: w * 0.3 });
      g.fillStyle = FAR_TONE.body;
      g.fillRect(x - 1.2, top - dir * w * 0.46 - (dir > 0 ? 12 : 0), 2.4, 12);
    }
    if (roof === 'spire') {
      slab(g, poly([[x - w * 0.64, top], [x, top - w * 1.9 * dir], [x + w * 0.64, top]]), '#6FA8A6', { lit: FAR_TONE.lit, dark: FAR_TONE.dark, l: 1.6, d: w * 0.6 });
    }
    if (dir > 0 && roof !== 'arch') {
      g.fillStyle = '#3E778A';
      for (let i = 0; i < 3; i++) if (r.chance(0.7)) g.fillRect(x - w * 0.22 + (i % 2) * w * 0.28, top + 8 + i * 11, 2.6, 5.5);
    }
  }
}

function paintFar(g, b) {
  const r = new Rng(29), base = rowY(FAR);
  sheet(g, s => town(s, r, base, 1), { tone: s => { s.fillStyle = lin(s, 0, -130, 0, base, [[0, '#A9D3C02A'], [1, '#A9D3C0D0']]); s.fillRect(b.x0, -300, 2000, 400); } });
  g.fillStyle = '#D9F0DC'; g.globalAlpha = 0.5;                                      // the waterline catches the light
  for (const [x, w] of TOWN) g.fillRect(x - w * 0.6, base - 0.5, w * 1.2, 1.3);
  g.globalAlpha = 1;
}

function paintMirror(g, b) {
  const r = new Rng(29), base = rowY(FAR);
  sheet(g, s => town(s, r, base, -1), { tone: s => { s.fillStyle = '#3F7C8C90'; s.fillRect(b.x0, -300, 2000, 800); } });
  g.save();
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = lin(g, 0, base, 0, base + 120, [[0, '#000000FF'], [1, '#00000000']]);
  g.fillRect(b.x0, base, 2000, 200);
  g.restore();
}

// ── Orrery ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const GOLD = { deep: '#3C6676', body: '#A5A37E', lit: '#EFE8B4' };

/** What is left of the tower that carries it. */
function paintTower(g) {
  const r = new Rng(33), { x, y } = ORB, base = rowY(ORRERY) + 88, tone = { body: '#447F8D', lit: '#A5D6C5', dark: '#2E6279' };
  sheet(g, s => {
    const shaft = poly(cut(
      [[x - 62, base], [x - 46, y + 120], [x - 50, y + 112], [x - 40, y + 98], [x + 40, y + 98], [x + 48, y + 112], [x + 44, y + 120], [x + 60, base]], r, 70, 1.2,
    ));
    slab(s, shaft, lin(s, x - 60, 0, x + 60, 0, [[0, '#5C9A9E'], [0.5, tone.body], [1, '#33687D']]), { ...tone, l: 2.4, d: 20 });
    s.save();
    s.clip(shaft);
    blocks(
      s, r, x - 64, y + 118, x + 64, base, { row: 17, col: 30, spots: [[x - 36, y + 170, 60], [x + 20, y + 220, 60]], lit: tone.lit, dark: tone.dark, depth: 0.7 },
    );
    s.restore();
    for (const dx of [-22, 14]) {
      const p = new Path2D();
      p.moveTo(x + dx - 7, y + 186);
      p.lineTo(x + dx - 7, y + 156);
      p.arc(x + dx, y + 156, 7, PI, 0);
      p.lineTo(x + dx + 7, y + 186);
      p.closePath();
      s.fillStyle = '#28586F';
      s.fill(p);
    }
    slab(s, poly([[x - 78, y + 96], [x - 62, y + 112], [x + 62, y + 112], [x + 78, y + 96]]), '#5A979B', { ...tone, l: 2, d: 8 });
    for (let i = -4; i <= 4; i++) if (i !== 2 && i !== 3) slab(s, box(x + i * 17 - 2.5, y + 78, 5, 18), tone.body, { ...tone, l: 1.2, d: 2 });
    slab(s, poly([[x - 76, y + 74], [x - 76, y + 79], [x + 26, y + 79], [x + 21, y + 74]]), tone.body, { ...tone, l: 1.4, d: 2 });
    // Brass cradle
    slab(
      s,
      poly([[x - 30, y + 98], [x - 10, y + 40], [x - 5, y + 30], [x + 5, y + 30], [x + 10, y + 40], [x + 30, y + 98], [x + 16, y + 98], [x, y + 58], [x - 16, y + 98]]),
      GOLD.body, { lit: GOLD.lit, dark: '#6B807A', l: 1.8, d: 5 },
    );
  }, {
    tone: s => { s.fillStyle = lin(s, 0, y + 60, 0, base, [[0, '#8FC2B500'], [0.6, '#8FC2B570'], [1, '#7DB3ACD8']]); s.fillRect(x - 300, y - 100, 600, 700); },
    shadow: [4, 4, 12, '#1F4F6C40'],
  });
  g.save();
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = lin(g, 0, base - 34, 0, base, [[0, '#00000000'], [1, '#000000FF']]);
  g.fillRect(x - 200, base - 34, 400, 60);
  g.restore();
}

function paintPlanet(g, r, [body, lit, dark], ring) {
  const halo = front => {
    g.save(); g.rotate(-0.35); g.lineWidth = r * 0.26;
    g.strokeStyle = front ? GOLD.lit : '#7D8F7C';
    g.beginPath();
    g.ellipse(0, 0, r * 1.7, r * 0.5, 0, front ? 0.1 : PI + 0.1, front ? PI - 0.1 : TAU - 0.1);
    g.stroke();
    g.restore();
  };
  if (ring) halo(false);
  const p = disc(0, 0, r);
  g.fillStyle = body; g.fill(p);
  g.save(); g.clip(p); g.globalAlpha = 0.5; g.fillStyle = dark; g.rotate(-0.35);
  for (const y of [-0.45, 0.1, 0.5]) g.fillRect(-r, y * r, r * 2, r * 0.14);
  g.restore();
  band(g, p, -r * 0.5, -r * 0.4, dark);
  band(g, p, r * 0.14, r * 0.16, lit);
  if (ring) halo(true);
}

/**
 * The rings: size and flatness of the ellipse, tilt at the start, how fast the tilt itself turns, thickness, planet with its speed and start, and
 * where the ring is broken: [from, to] in radians along it.
 */
const RINGS = [
  { k: 1, flat: 0.3, tilt: -0.24, turn: 0.0007, w: 8.5, speed: 0.0032, at: 2.1, gap: [0.12, 0.92] },
  { k: 0.72, flat: 0.62, tilt: 0.46, turn: -0.0011, w: 6.5, speed: -0.0049, at: 4.4, gap: null },
  { k: 0.45, flat: 0.34, tilt: -0.95, turn: 0.0019, w: 5, speed: 0.0078, at: 0.7, gap: null },
];

/** One half of a ring lying flat: the far half (y < 0) or the near one. */
function paintHoop(g, a, b, w, near, gap) {
  const lo = near ? 0 : PI, parts = near && gap ? [[lo, gap[0]], [gap[1], PI]] : [[lo, lo + PI]], p = new Path2D();
  for (const [q0, q1] of parts) { p.moveTo(a * cos(q0), b * sin(q0)); p.ellipse(0, 0, a, b, 0, q0, q1); }
  stroke(g, p, GOLD.deep, w + 3);
  stroke(g, p, near ? GOLD.body : '#7F9683', w);
  if (near) { g.translate(-0.8, -w * 0.3); stroke(g, p, GOLD.lit, w * 0.24); }
}

function paintRays(g) {
  g.fillStyle = GOLD.body; g.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU, l = i % 2 ? 42 : 54;
    g.moveTo(cos(a - 0.15) * 28, sin(a - 0.15) * 28);
    g.lineTo(cos(a) * l, sin(a) * l);
    g.lineTo(cos(a + 0.15) * 28, sin(a + 0.15) * 28);
  }
  g.fill();
}

/** The old sun in the middle. */
function paintBall(g) {
  g.fillStyle = GOLD.deep; g.fill(disc(0, 0, 30));
  const p = disc(-0.5, -0.5, 27.5);
  g.fillStyle = '#C9C08C'; g.fill(p);
  band(g, p, -13, -10, '#7F957F'); band(g, p, 3, 3, GOLD.lit);
  g.fillStyle = GOLD.lit; g.fill(disc(-11, -12, 7, 4.5, -0.8));
}

const HOOPS = RINGS.map((_, i) => [`hoop${i}0`, `hoop${i}1`]), PLANETS = ['planet0', 'planet1', 'planet2'];

/**
 * It has been turning since the sky broke, a little out of true. Rings slowly change their tilt, planets run along them, rivets mark the way.
 * First everything behind the old sun is drawn, then the sun, then everything in front.
 */
function orrery(ctx, s, t) {
  const R = ORB.r;
  pin(ctx);
  for (let near = 0; near < 2; near++) {
    if (near) { stamp(ctx, s.rays, ORB.x, ORB.y, t * 0.002); stamp(ctx, s.ball, ORB.x, ORB.y); }
    for (let i = 0; i < 3; i++) {
      const { k, flat, tilt, turn, w, speed, at } = RINGS[i], a = R * k, b = a * flat, rot = tilt + t * turn, c = cos(rot), n = sin(rot);
      stamp(ctx, s[HOOPS[i][near]], ORB.x, ORB.y, rot);
      ctx.fillStyle = GOLD.deep;
      for (let j = 0, m = 10 + i * -2; j < m; j++) {                                     // rivets in this half
        const q = ((j / m + t * speed * 0.16) % 1 + 1) % 1 * PI + (near ? 0 : PI), x = a * cos(q), y = b * sin(q);
        if (near && i === 0 && q < 1.05) continue;                                       // not across the gap
        ctx.fillRect(x - 1.4, y - w * 0.28, 2.8, w * 0.56);
      }
      const q = (((t * speed + at) % TAU) + TAU) % TAU;
      if ((q < PI) !== (near === 1)) continue;
      const x = a * cos(q), y = b * sin(q), z = 1 + 0.16 * sin(q), px = ORB.x + x * c - y * n, py = ORB.y + x * n + y * c;
      ctx.strokeStyle = GOLD.deep; ctx.lineWidth = 3.6; line(ctx, x * 0.22, y * 0.22, x, y);
      ctx.strokeStyle = GOLD.body; ctx.lineWidth = 1.8; line(ctx, x * 0.22, y * 0.22, x, y);
      stamp(ctx, s[PLANETS[i]], px, py, 0, z);
    }
  }
  // A lost moon still hangs from the broken end of the great ring.
  const { flat, tilt, turn, gap } = RINGS[0], rot = tilt + t * turn, x = R * cos(gap[1]), y = R * flat * sin(gap[1]), c = cos(rot), n = sin(rot),
    swing = sin(t * 0.031) * 0.2;
  frame(ctx, ORB.x + x * c - y * n, ORB.y + x * n + y * c, swing);
  ctx.strokeStyle = GOLD.deep; ctx.lineWidth = 1.8; line(ctx, 0, 0, 0, 44);
  put(ctx, s.planet2, 0, 52, 36, 27);
  unpin(ctx);
}

// ── Near ruins ────────────────────────────────────────────────────────────────────────────────────────────────────────

const MID_TONE = { body: '#37748A', lit: '#92CDBF', dark: '#235571' };

/** Mist over the waterline, and below it the mirror image, broken by ripples. Whatever was painted under water is thrown away first. */
function settle(g, x0, x1, p) {
  const y = rowY(p), w = x1 - x0, h = g.canvas.height, m = g.getTransform(), line = (y * m.d + m.f), depth = 96;
  g.save();
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = lin(g, 0, y - 330, 0, y, [[0, '#7FB5AC14'], [0.55, '#7FB5AC50'], [1, '#8FC2B5D0']]); g.fillRect(x0, y - 600, w, 600);
  g.restore();
  g.clearRect(x0, y, w, 400);
  g.save();
  g.setTransform(1, 0, 0, -1, 0, 2 * line);
  g.beginPath(); g.rect(0, line - depth * m.d, g.canvas.width, depth * m.d); g.clip();
  g.drawImage(g.canvas, 0, 0, g.canvas.width, h);
  g.restore();
  g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#4F8F9A66'; g.fillRect(x0, y, w, depth); g.restore();
  g.save();
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = lin(g, 0, y, 0, y + depth, [[0, '#00000078'], [1, '#000000FF']]);
  g.fillRect(x0, y, w, depth + 2);
  // Gaps between the ripples: wider the closer they are
  const r = new Rng(x0 | 0);
  g.fillStyle = '#000000B0'; g.beginPath();
  for (let i = 0; i < 60; i++) {
    const u = r.next(), yy = y + 4 + u * depth, l = r.range(20, 120) * (0.5 + u), x = r.range(x0, x1 - 60), d = 1 + u * 3;
    g.moveTo(x, yy);
    g.lineTo(x + l * 0.4, yy - d);
    g.lineTo(x + l, yy);
    g.lineTo(x + l * 0.5, yy + d);
  }
  g.fill();
  g.restore();
  g.globalAlpha = 0.55; g.fillStyle = '#C4E6D2';
  for (let i = 0; i < 22; i++) {
    const l = r.range(16, 90), x = r.range(x0 + 40, x1 - 100), d = r.range(0.8, 2.2), yy = y + r.next() ** 2 * 30;
    g.beginPath();
    g.moveTo(x, yy);
    g.lineTo(x + l * 0.4, yy - d);
    g.lineTo(x + l, yy);
    g.lineTo(x + l * 0.5, yy + d * 0.7);
    g.fill();
  }
  g.globalAlpha = 1;
}

/** The great dome: half its skin is gone, the telescope still looks out. */
function paintDome(g) {
  const r = new Rng(47), x = -716, y = 62, R = 176, base = rowY(MID), tone = MID_TONE;
  sheet(g, s => {
    const drum = poly(cut([[x - 182, base], [x - 182, y], [x + 182, y], [x + 182, base]], r, 80, 1));
    // Telescope behind the ribs
    s.save(); s.translate(x + 34, y - 44); s.rotate(-0.72);
    slab(s, poly([[-60, -26], [120, -22], [120, 22], [-60, 26]]), '#4A8693', { ...tone, l: 4, d: 14 });
    slab(s, poly([[112, -30], [232, -25], [232, 25], [112, 30]]), '#5A979B', { ...tone, l: 5, d: 15 });
    slab(s, box(226, -32, 16, 64), '#A5A37E', { lit: GOLD.lit, dark: '#6B807A', l: 4, d: 12 });
    slab(s, box(104, -33, 12, 66), '#A5A37E', { lit: GOLD.lit, dark: '#6B807A', l: 3, d: 12 });
    s.fillStyle = '#CDEBD6'; s.fill(disc(242, 0, 4, 25));
    s.restore();
    // Skin that is still there, on the left, with a torn edge
    const skin = new Path2D();
    skin.moveTo(x - R, y);
    skin.arc(x, y, R, PI, PI * 1.46);
    for (const [dx, dy] of [[4, -150], [-22, -128], [-6, -104], [-40, -84], [-24, -58], [-52, -38], [-44, 0]]) skin.lineTo(x + dx, y + dy);
    skin.closePath();
    slab(s, skin, lin(s, x - R, y - R, x, y, [[0, '#5A979B'], [0.6, tone.body], [1, '#2B6079']]), { ...tone, l: 3, d: 12 });
    // Ribs
    for (const q of [0, 0.3, 0.58, 0.84, 1.14, 1.42]) {
      const rib = new Path2D(), k = cos(q) * R;
      rib.ellipse(x, y, abs(k), R, 0, q > PI / 2 ? PI : -PI / 2, q > PI / 2 ? PI * 1.5 : 0);
      stroke(s, rib, tone.dark, 8); stroke(s, rib, '#6FA8A6', 4);
    }
    const hoopTop = new Path2D(); hoopTop.ellipse(x, y, R, R, 0, PI, TAU); stroke(s, hoopTop, tone.dark, 10); stroke(s, hoopTop, '#7FB5AC', 5);
    for (const [k, up] of [[0.86, 0.5], [0.5, 0.86]]) {
      s.fillStyle = tone.dark;
      s.fillRect(x - 10, y - R * up - 2, R * k + 10, 5);
      s.fillStyle = '#7FB5AC';
      s.fillRect(x - 10, y - R * up - 2, R * k + 10, 2);
    }
    slab(s, drum, lin(s, x - 182, 0, x + 182, 0, [[0, '#4F8C98'], [0.5, tone.body], [1, '#28597A']]), { ...tone, l: 3, d: 22 });
    s.save();
    s.clip(drum);
    blocks(
      s, r, x - 182, y + 26, x + 182, base,
      { row: 20, col: 42, spots: [[x + 90, y + 70, 90], [x + 160, y + 130, 70], [x - 60, y + 90, 80]], lit: tone.lit, dark: tone.dark, depth: 0.6 },
    );
    s.restore();
    slab(s, poly([[x - 196, y - 10], [x - 188, y + 14], [x + 188, y + 14], [x + 196, y - 10]]), '#5A979B', { ...tone, l: 3, d: 7 });
    for (const dx of [20, 92]) {
      const p = new Path2D();
      p.moveTo(x + dx - 18, base);
      p.lineTo(x + dx - 18, y + 70);
      p.arc(x + dx, y + 70, 18, PI, 0);
      p.lineTo(x + dx + 18, base);
      p.closePath();
      s.fillStyle = '#22506B';
      s.fill(p);
      band(s, p, -3, 0, tone.lit);
    }
    for (const [px, h, broken] of [[-492, 150, true], [-452, 70, true]]) column(s, r, px, base, h, 28, { ...tone, broken });
  }, { shadow: [5, 6, 14, '#173E5A48'] });
  settle(g, -1010, -430, MID);
}

/** A stone astronomer up to the waist in water, still holding up the ring that measured the sky. */
function paintGazer(g) {
  const r = new Rng(53), x = 662, base = rowY(MID), tone = MID_TONE;
  sheet(g, s => {
    for (const [px, h, broken] of [[846, 250, false], [930, 250, false], [560, 92, true]]) column(s, r, px, base, h, 34, { ...tone, broken });
    slab(s, poly(cut([[812, base - 288], [812, base - 250], [1010, base - 250], [1010, base - 288]], r, 60, 1.4)), tone.body, { ...tone, l: 3, d: 9 });
    // Astrolabe in the raised hand
    const ax = x - 92, ay = -132;
    stroke(s, disc(ax, ay, 44), '#3C6676', 13); stroke(s, disc(ax, ay, 44), '#A5A37E', 8); stroke(s, disc(ax - 1, ay - 1.5, 45), GOLD.lit, 1.8);
    stroke(s, disc(ax, ay, 44, 15, -0.5), '#3C6676', 8); stroke(s, disc(ax, ay, 44, 15, -0.5), '#8F9A7E', 4.5);
    slab(s, disc(ax, ay, 9), '#C9C08C', { lit: GOLD.lit, dark: '#7F957F', l: 2, d: 5 });
    // Arm, robe, head
    slab(s, poly([[x - 34, 12], [x - 88, -64], [x - 98, -84], [x - 84, -94], [x - 72, -82], [x - 8, -22]]), '#4F8C98', { ...tone, l: 4, d: 10 });
    const robe = curve([
      [x - 30, -36], [x - 50, 18], [x - 56, 90], [x - 78, 180], [x - 86, base + 20], [x + 92, base + 20], [x + 84, 170], [x + 62, 80], [x + 52, 6], [x + 26, -40],
    ]);
    slab(s, robe, lin(s, x - 80, 0, x + 80, 0, [[0, '#5A979B'], [0.45, tone.body], [1, '#235571']]), { ...tone, l: 4, d: 24 });
    s.save();
    s.clip(robe);
    s.fillStyle = tone.dark;
    for (const [dx, w] of [[-34, 3], [-12, 4], [12, 3], [34, 5]]) {
      s.fill(poly([[x + dx, 40], [x + dx + w, 40], [x + dx * 1.7 + w * 2, base + 20], [x + dx * 1.7, base + 20]]));
    }
    s.restore();
    slab(s, poly([[x - 40, 46], [x + 50, 34], [x + 52, 46], [x - 42, 60]]), '#4F8C98', { ...tone, l: 3, d: 4 });
    const hood = curve([[x - 30, -44], [x - 34, -74], [x - 14, -104], [x + 18, -100], [x + 34, -70], [x + 28, -34], [x, -24]]);
    slab(s, hood, '#4F8C98', { ...tone, l: 4, d: 14 });
    s.fillStyle = '#1F4A66'; s.fill(curve([[x - 24, -52], [x - 24, -74], [x - 10, -88], [x + 4, -78], [x + 4, -54], [x - 10, -42]]));
    // Weed and a missing piece
    s.fillStyle = '#2F7A72';
    for (const [dx, dy, l] of [[-46, 60, 66], [-30, 58, 44], [44, 40, 80], [56, 42, 52], [-92, -70, 40]]) {
      s.beginPath();
      s.moveTo(x + dx - 4, dy);
      s.quadraticCurveTo(x + dx + 8, dy + l * 0.5, x + dx - 2, dy + l);
      s.quadraticCurveTo(x + dx + 1, dy + l * 0.5, x + dx + 5, dy);
      s.fill();
    }
  }, { shadow: [5, 6, 14, '#173E5A48'] });
  settle(g, 470, 1010, MID);
}

// ── The shard ─────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Where water runs out of the wall: [x, y, width, length]. */
const SPOUTS = [[-396, 190, 62, SEA - 190], [402, 190, 62, SEA - 190]];
const DIAL = { x: 0, y: 176, r: 108 };

function paintShard(g) {
  const r = new Rng(71);
  behindTheEdge(g, r);

  const deep = { colors: ['#132A4A', '#1B3A59', '#254F69', '#316478'] };
  crags(g, r, [
    { x: -470, y: 190, w: 320, h: 300, lean: 24, ...deep }, { x: -190, y: 190, w: 380, h: 360, lean: 40, ...deep },
    { x: 190, y: 190, w: 400, h: 408, lean: -60, ...deep }, { x: 500, y: 190, w: 270, h: 280, lean: -26, ...deep },
    { x: -632, y: 336, w: 76, h: 74, lean: 18, rows: 3 }, { x: 632, y: 336, w: 76, h: 92, lean: -20, rows: 3 },
    { x: -556, y: 190, w: 180, h: 250, lean: 20 }, { x: 560, y: 190, w: 180, h: 262, lean: -24 }, { x: -330, y: 190, w: 270, h: 350, lean: -18 },
    { x: 350, y: 190, w: 260, h: 326, lean: 20 },
    { x: 110, y: 190, w: 300, h: 432, lean: -50, rows: 7 }, { x: -110, y: 190, w: 250, h: 322, lean: 16 },
  ], { colors: STONE.slice(0, 5), rim: '#9CCFBC80' });

  const wall = poly([
    [-670, 0], [670, 0], [670, 340], [602, 340],
    ...cut(
      [[600, 306], [510, 284], [430, 300], [330, 276], [220, 296], [120, 312], [0, 304], [-120, 316], [-230, 286], [-330, 300], [-440, 278], [-540, 298], [-600, 292]],
      r, 30, 6, false,
    ),
    [-602, 340], [-670, 340],
  ]);
  g.save();
  g.clip(wall);
  g.fillStyle = lin(g, 0, 0, 0, 340, [[0, '#437E8B'], [0.4, '#2F6277'], [1, '#1C4060']]); g.fillRect(-670, 0, 1340, 340);
  g.fillStyle = lin(g, -670, 0, 670, 80, [[0, '#BFE8CF4A'], [0.35, '#BFE8CF10'], [0.65, '#11224A14'], [1, '#11224A66']]); g.fillRect(-670, 0, 1340, 340);
  blocks(
    g, r, -670, 52, 670, 340,
    {
      row: 30, col: 66, spots: [[-540, 110, 120], [-250, 220, 120], [-210, 80, 90], [220, 100, 100], [250, 240, 110], [560, 190, 130]], lit: '#86BFB2', dark: '#173655',
      depth: 0.8,
    },
  );
  g.restore();

  for (const [x, lit] of [[-636, true], [636, false]]) corner(g, x, lit);
  for (const [x, y, w] of SPOUTS) sluice(g, x, y, w);
  dial(g, r);
  g.save(); g.clip(wall);
  for (const x of [-192, 192, -524, 530]) pilaster(g, r, x, 300);
  tideMark(g, r);
  g.restore();
  gap(g, r);
  weed(g, r);
  frieze(g, r);

  // The Breaking: a thin crack that glows like moonlight, from the dial to the deepest tip.
  const path = [[84, 256], [72, 300], [104, 350], [70, 404], [92, 470], [72, 556]];
  g.save(); g.shadowColor = '#8FFFE4'; g.shadowBlur = 24 * g.getTransform().a; g.fillStyle = '#8CF2DC'; g.fill(bolt(path, new Rng(7), 9)); g.restore();
  g.fillStyle = '#F3FFF0'; g.fill(bolt(path, new Rng(7), 4, 0));

  innerLine(g, wall, INK, 3);
  walkEdge(g, r);
}

function walkEdge(g, r) {
  const x0 = -670, x1 = 670, h = 10;
  g.fillStyle = lin(g, 0, 0, 0, h, [[0, '#EFFFE9'], [0.55, '#EFFFE9'], [0.56, '#A6E2CC'], [1, '#A6E2CC']]); g.fillRect(x0, 0, x1 - x0, h);
  g.fillStyle = PAPER; g.fillRect(x0, 0, x1 - x0, 2);
  g.fillStyle = INK; g.beginPath(); g.moveTo(x0, h);
  for (let x = x0; x < x1; x += r.range(50, 100)) { g.lineTo(x, h + r.range(-0.3, 0.5)); if (r.chance(0.2)) { g.lineTo(x + 3, h - 3.4); g.lineTo(x + 8, h); } }
  g.lineTo(x1, h); g.lineTo(x1, h + 3); g.lineTo(x0, h + 3); g.closePath(); g.fill();
}

/** The frieze shows the moon through a whole month, again and again. */
function frieze(g, r) {
  const p = box(-670, 10, 1340, 42);
  g.fillStyle = lin(g, 0, 10, 0, 52, [[0, '#5C9A9E'], [0.5, '#3F7886'], [1, '#2B5A70']]); g.fill(p);
  g.fillStyle = lin(g, -670, 0, 670, 0, [[0, '#DFF5DF4A'], [0.45, '#DFF5DF00'], [1, '#11224A50']]); g.fill(p);
  for (let i = -14; i <= 14; i++) {
    if (r.chance(0.08)) continue;                                                     // some nights are missing
    const x = i * 46, y = 31, R = 10.5, ph = ((i % 8) + 8) % 8 / 8, m = disc(x, y, R);
    g.fillStyle = '#1D3E5C'; g.fill(m);
    if (ph !== 0.5) {
      // Lit part: a half disc plus or minus an ellipse.
      const k = cos(ph * TAU), side = ph < 0.5 ? 1 : -1, lit = new Path2D();
      lit.arc(x, y, R - 1.4, -PI / 2, PI / 2, side < 0); lit.ellipse(x, y, abs(k) * (R - 1.4), R - 1.4, 0, PI / 2, -PI / 2, (k > 0) === (side > 0)); lit.closePath();
      g.fillStyle = '#EAD9A0'; g.fill(lit);
    }
    stroke(g, disc(x, y, R + 1.6), BRASS.body, 1.6);
  }
  g.fillStyle = BRASS.lit; g.fillRect(-670, 13, 1340, 1.8); g.fillStyle = BRASS.body; g.fillRect(-670, 45, 1340, 2.2);
  g.fillStyle = INK; g.fillRect(-670, 50.5, 1340, 1.8);
  g.fillStyle = '#0F1F4259'; g.fillRect(-670, 52, 1340, 13); g.fillStyle = '#0F1F422B'; g.fillRect(-670, 65, 1340, 9);
}

function corner(g, x, lit) {
  const p = box(x - 34, 50, 68, 290), tone = lit ? { lit: '#CDF0D8', dark: '#2F6277' } : { lit: '#6FA8A6', dark: '#142C4C' };
  slab(
    g, p, lin(
      g, 0, 50, 0, 340, lit ? [[0, '#6FAEA8'], [0.5, '#437E8B'], [1, '#2B5A70']] : [[0, '#376D7F'], [0.5, '#25506A'], [1, '#193A59']],
    ), { ...tone, l: 4, d: 15 },
  );
  for (let y = 98; y < 340; y += 48) { g.fillStyle = '#12284AB0'; g.fillRect(x - 34, y, 68, 2.2); g.fillStyle = `${tone.lit}90`; g.fillRect(x - 34, y + 2.2, 68, 1.6); }
  for (const y of [122, 218]) {
    const s = poly(Array.from({ length: 16 }, (_, i) => { const a = i / 16 * TAU - PI / 2, d = i % 2 ? 5 : i % 4 ? 11 : 17; return [x + cos(a) * d, y + sin(a) * d]; }));
    slab(g, s, BRASS.body, { lit: BRASS.lit, dark: BRASS.dark, l: 1.2, d: 2 });
  }
  g.fillStyle = INK; g.fillRect(x + (lit ? 32.4 : -34), 50, 1.6, 290);
}

function pilaster(g, r, x, h) {
  const w = 44, y = 50, p = poly(cut([[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h - 10], [x - w * 0.1, y + h], [x - w / 2, y + h - 22]], r, 60, 1.6));
  g.fillStyle = '#0F1F4250'; g.fill(moved(p, 8, 4));
  slab(g, p, lin(g, x - w / 2, y, x + w / 2, y + h, [[0, '#5C9A9E'], [0.5, '#397083'], [1, '#234C68']]), { lit: '#A9DCC6', dark: '#1F4661', l: 2.6, d: 10 });
  stroke(g, p, alpha(INK, 0.85), 1.8);
  for (const dx of [-8, 4]) { g.fillStyle = '#1F466180'; g.fillRect(x + dx, y + 18, 3.4, h - 56); }
}

/** A stone mouth that lets the sea out. */
function sluice(g, x, y, w) {
  const p = new Path2D(), top = y - 60; p.moveTo(x - w / 2, y + 12); p.lineTo(x - w / 2, top); p.arc(x, top, w / 2, PI, 0); p.lineTo(x + w / 2, y + 12); p.closePath();
  const f = new Path2D();
  f.moveTo(x - w / 2 - 12, y + 12);
  f.lineTo(x - w / 2 - 12, top);
  f.arc(x, top, w / 2 + 12, PI, 0);
  f.lineTo(x + w / 2 + 12, y + 12);
  f.closePath();
  slab(g, f, '#4A8693', { lit: '#A9DCC6', dark: '#1F4661', l: 3, d: 7 });
  for (let i = 0; i < 7; i++) {
    const a = PI + (i + 0.5) / 7 * PI;
    g.strokeStyle = '#173655B0';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(x + cos(a) * (w / 2 + 1), top + sin(a) * (w / 2 + 1));
    g.lineTo(x + cos(a) * (w / 2 + 12), top + sin(a) * (w / 2 + 12));
    g.stroke();
  }
  g.fillStyle = lin(g, 0, top - w / 2, 0, y, [[0, '#0F2342'], [1, '#1D4A63']]); g.fill(p);
  band(g, p, 7, 6, '#0B1936');
  stroke(g, p, alpha(INK, 0.85), 1.8);
}

/** The great dial in the middle of the wall: rings of brass, a star for every hour. Its pointer is drawn live. */
function dial(g, r) {
  const { x, y, r: R } = DIAL, tone = { lit: BRASS.lit, dark: BRASS.dark };
  g.fillStyle = '#0F1F4266'; g.fill(disc(x + 8, y + 9, R + 8));
  slab(g, disc(x, y, R + 8), '#4A8693', { lit: '#B8E5CE', dark: '#1B3D59', l: 3.5, d: 9 });
  const face = disc(x, y, R - 4);
  g.fillStyle = rad(g, x - 30, y - 40, 0, R * 1.5, [[0, '#2F6680'], [0.6, '#1F4663'], [1, '#132C4C']]); g.fill(face);
  band(g, face, 7, 8, '#0F2342B0');
  for (const [q, lw] of [[R - 14, 5], [R - 46, 3], [32, 3]]) {
    stroke(g, disc(x, y, q), '#3A4A58', lw + 2.4);
    stroke(g, disc(x, y, q), BRASS.body, lw);
    g.save();
    g.beginPath();
    g.rect(x - R, y - R, R * 1.15, R * 1.05);
    g.clip();
    stroke(g, disc(x, y, q), BRASS.lit, lw * 0.5);
    g.restore();
  }
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * TAU, big = i % 5 === 0;
    g.strokeStyle = big ? BRASS.lit : '#8E7A58';
    g.lineWidth = big ? 2.2 : 1.2;
    g.beginPath();
    g.moveTo(x + cos(a) * (R - 17), y + sin(a) * (R - 17));
    g.lineTo(x + cos(a) * (R - (big ? 30 : 23)), y + sin(a) * (R - (big ? 30 : 23)));
    g.stroke();
  }
  g.fillStyle = '#E6F7DD';
  for (let i = 0; i < 34; i++) {
    const a = r.range(0, TAU), q = r.range(36, R - 50), s = r.range(0.8, 2.2);
    g.globalAlpha = r.range(0.35, 0.95);
    g.fill(poly([
      [x + cos(a) * q, y + sin(a) * q - s * 1.4], [x + cos(a) * q + s, y + sin(a) * q], [x + cos(a) * q, y + sin(a) * q + s * 1.4], [x + cos(a) * q - s, y + sin(a) * q],
    ]));
  }
  g.globalAlpha = 1;
  stroke(g, disc(x, y, R + 8), alpha(INK, 0.85), 1.8);
  slab(g, disc(x, y, 13), BRASS.body, { ...tone, l: 2.4, d: 5 });
}

/** A piece of the dial fell out when the sky broke. The crack starts here. */
function gap(g, r) {
  const { x, y, r: R } = DIAL;
  const lost = poly(cut(
    [
      [x + R * 0.46, y + R * 0.6], [x + R * 0.72, y + R * 0.5], [x + R * 0.94, y + R * 0.24], [x + R + 16, y + R * 0.34], [x + R + 10, y + R * 0.72],
      [x + R * 0.9, y + R * 1.02], [x + R * 0.5, y + R * 1.16], [x + R * 0.42, y + R * 0.9],
    ],
    r, 18, 4,
  ));
  g.fillStyle = lin(g, x + R * 0.4, y + R * 0.2, x + R, y + R, [[0, '#0F2342'], [1, '#24506A']]);
  g.fill(lost);
  band(g, lost, 6, 7, '#0B1936');
  band(g, lost, -3, -3, '#A9DCC6');
  stroke(g, lost, alpha(INK, 0.9), 1.8);
}

function paintPointer(g) {
  const l = DIAL.r - 20;
  g.fillStyle = INK; g.fill(poly([[-37, 8], [l + 5, 0], [-37, -8]]));
  g.fillStyle = BRASS.lit; g.fill(poly([[-31, 4.4], [l, 0], [-31, 0]])); g.fillStyle = BRASS.body; g.fill(poly([[-31, -4.4], [l, 0], [-31, 0]]));
  g.fill(disc(0, 0, 6));
}

/** For a hundred years the water stood this high: everything below is darker, greener and crusted. */
function tideMark(g, r) {
  const p = poly([
    ...cut([[-670, 236], [-560, 222], [-430, 240], [-300, 226], [-150, 246], [0, 300], [150, 244], [300, 228], [440, 242], [560, 220], [670, 234]], r, 24, 5, false),
    [670, 400], [-670, 400],
  ]);
  g.save();
  g.globalAlpha = 0.5;
  g.fillStyle = lin(g, 0, 220, 0, 330, [[0, '#2A7470'], [1, '#143E58']]);
  g.fill(p);
  g.globalAlpha = 0.8;
  band(g, p, 0, 2.4, '#7FC0A8');
  g.restore();
  g.fillStyle = '#A9DCC6';
  for (let i = 0; i < 70; i++) {
    const x = r.range(-660, 660), y = r.range(248, 300), s = r.range(0.8, 2.6);
    if (sin(x * 0.02) + sin(x * 0.007 + 1) < 0.4) continue;
    g.globalAlpha = r.range(0.25, 0.7);
    g.fill(disc(x, y, s * 1.3, s));
  }
  g.globalAlpha = 1;
}

/** Long weed along the broken foot of the wall, in clusters. */
function weed(g, r) {
  for (const [x0, x1, y, long] of [[-592, -474, 290, 96], [-338, -262, 292, 60], [226, 334, 286, 110], [474, 590, 290, 78]]) {
    for (let x = x0; x < x1; x += r.range(10, 22)) {
      const l = long * r.range(0.35, 1), w = r.range(2.4, 5), b = r.range(-10, 10), p = new Path2D();
      p.moveTo(x - w, y);
      p.bezierCurveTo(x - w + b, y + l * 0.35, x + b * 1.6, y + l * 0.6, x + b * 0.5, y + l);
      p.bezierCurveTo(x + b * 1.6 + w * 1.3, y + l * 0.55, x + w + b, y + l * 0.3, x + w, y - 2);
      p.closePath();
      g.fillStyle = r.pick(['#2A6C72', '#235A68', '#37807B']); g.fill(p); band(g, p, 1.2, 0, '#6FB5A2');
    }
  }
}

/** Behind the fighters, on the far rim of the floor: a low railing, a small telescope, reeds. Hazy, so that it stays behind. */
function behindTheEdge(g, r) {
  const tone = { body: '#4F8C98', lit: '#A5D6C5', dark: '#33687D' };
  sheet(g, s => {
    for (const [x0, x1] of [[-650, -452], [470, 650]]) {
      for (let x = x0 + 8; x <= x1; x += 38) slab(s, poly([[x - 5, 0], [x - 3.5, -34], [x + 3.5, -34], [x + 5, 0]]), tone.body, { ...tone, l: 1.8, d: 3.4 });
      slab(s, poly(cut([[x0, -42], [x0, -34], [x1, -34], [x1 - 6, -42]], r, 60, 0.8)), tone.body, { ...tone, l: 2, d: 3 });
      for (let x = x0 + 8; x <= x1; x += 76) slab(s, disc(x, -48, 6.5), '#A5A37E', { lit: GOLD.lit, dark: '#6B807A', l: 1.8, d: 4 });
    }
    s.save();
    s.translate(-404, -48);
    s.rotate(-0.6);
    slab(s, poly([[-30, -6], [22, -8], [22, 8], [-30, 6]]), '#8F9A7E', { lit: GOLD.lit, dark: '#5F7A7C', l: 2, d: 5 });
    slab(s, box(22, -10, 7, 20), '#A5A37E', { lit: GOLD.lit, dark: '#6B807A', l: 2, d: 5 });
    s.restore();
    stroke(s, poly([[-404, -44], [-420, 0]], false), tone.dark, 4);
    stroke(s, poly([[-404, -44], [-390, 0]], false), tone.body, 4);
    stroke(s, poly([[-404, -44], [-404, 0]], false), tone.dark, 3);
    for (const [x, h, n] of [[-440, 34, 8], [448, 40, 9], [430, 22, 6], [-206, 12, 5], [96, 11, 5], [300, 12, 4]]) {
      tuft(s, r, x, 2, h, n, r.chance(0.5) ? '#5E9A8C' : '#79AE98', 0.6);
    }
  }, { tone: s => { s.fillStyle = '#A9D3C040'; s.fillRect(-800, -200, 1600, 210); } });
}

/** The sheet of falling water: wide at the stone mouth, torn and thin where it meets the sea. */
function paintFall(g) {
  const r = new Rng(19), w = 62, l = SEA - 190, L = [], R = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12, k = w / 2 * (1 - u * 0.42), y = l * u;
    L.push([-k + (i ? r.range(-2.6, 2.6) : 0), y]);
    R.push([k + (i ? r.range(-2.6, 2.6) : 0), y]);
  }
  const p = curve([...L, ...R.reverse()]);
  g.save(); g.beginPath(); g.rect(-40, 0, 80, l); g.clip();
  g.fillStyle = lin(g, 0, 0, 0, l, [[0, '#7CC3BF'], [0.25, '#62ACB0'], [1, '#539CA6E0']]); g.fill(p);
  band(g, p, -12, 0, '#3F8497A0'); band(g, p, 3.4, 0, '#C9F0DF');
  g.restore();
  g.fillStyle = '#E4FBEA'; g.fillRect(-w / 2, -2, w, 3.6);
}
function paintDrop(g) { g.fillStyle = '#EAFCEE'; g.fill(poly([[0, 0], [2.6, 22], [0, 60], [-2.6, 22]])); }
function paintFoam(g) { g.fillStyle = '#EAFCEE'; g.fill(curve([[-17, 2], [-11, -5], [-5, -4], [1, -10], [7, -5], [12, -6], [17, 2]])); }
/** A ring on the water, seen at a flat angle. */
function paintRipple(g) { stroke(g, disc(0, 0, 56, 9), '#DDF7E6', 3.2); }

function spout(ctx, s, x, y, w, l, t) {
  put(ctx, s.fall, x, y - 4 + s.fall.h / 2, s.fall.w, s.fall.h);
  // Bright threads run down faster and faster.
  for (let i = 0; i < 11; i++) {
    const u = (t * (0.011 + (i % 3) * 0.002) + (i * 0.381) % 1 * 3.7) % 1, yy = y + u * u * l, len = min(l * (0.1 + 0.16 * u), y + l - yy), k = 1 - u * u * 0.42;
    if (len > 4) put(ctx, s.drop, x + ((i * 0.618) % 1 - 0.5) * w * 0.8 * k, yy + len / 2, (i % 2 ? 4.4 : 6.6) * (1 - u * 0.4), len);
  }
  for (let i = 0; i < 4; i++) {
    const u = (t * 0.03 + i * 0.37) % 1, k = sin(u * PI);
    put(ctx, s.foam, x + ((i * 0.618) % 1 - 0.5) * w * 0.8, y + l - 4 * k, 30 * k, 12 * k);
  }
}

/** Rings that run outward from where something meets the water. They do not fade, they grow thin. */
function ripples(ctx, s, x, w, t) {
  for (let i = 0; i < 3; i++) {
    const u = (t * 0.012 + i / 3) % 1;
    ctx.globalAlpha = 0.6 * (1 - u);
    stamp(ctx, s.ripple, x, SEA, 0, w * (0.5 + u * 2.6) / 56);
  }
  ctx.globalAlpha = 1;
}

// ── Fireflies ─────────────────────────────────────────────────────────────────────────────────────────────────────────

function paintGlow(g) {
  g.fillStyle = rad(g, 0, 0, 0, 16, [[0, '#F6FFC0'], [0.16, '#E9F99A'], [0.2, '#D4F08A90'], [0.5, '#BFE88A38'], [1, '#BFE88A00']]); g.fillRect(-16, -16, 32, 32);
}

/** They wander in slow loops and breathe their light in and out. */
function fireflies(ctx, v, cam, near, far) {
  const { flies: f, bits } = v.s, { t } = v, n = f.length / 5, front = near > 1, W = 2500, H = 900;
  for (let i = front ? 1 : 0; i < n; i += front ? 5 : 1) {
    if (!front && i % 5 === 1) continue;
    const j = i * 5, p = lerp(near, far, f[j + 2]), k = layerZoom(cam.zoom, p), ph = f[j + 3] * TAU;
    const light = smooth(0.5 + 0.75 * sin(t * (0.02 + f[j + 4] * 0.02) + ph));
    if (light < 0.05) continue;
    let x = f[j] * W + sin(t * 0.009 + ph) * 60 + sin(t * 0.023 + ph * 2) * 22 + v.gust * 30 - cam.x * p,
      y = -380 + f[j + 1] * H + sin(t * 0.013 + ph * 1.3) * 34 - cam.y * p;
    x = ((x % W) + W) % W - W / 2;
    const sx = VIEW_W / 2 + x * k, sy = VIEW_H / 2 + y * k, s = (front ? 34 : 15 + 13 * p) * k;
    if (sx < -s || sx > VIEW_W + s || sy < -s || sy > VIEW_H + s) continue;
    ctx.globalAlpha = light;
    put(ctx, bits.glow, sx, sy, s * 2, s * 2);
  }
  ctx.globalAlpha = 1;
}

// ── Foreground ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Reeds and a drowned capital, almost black against the water. */
function paintCorner(g, w, h, seed) {
  const r = new Rng(seed), dark = '#14223F', rim = '#4F8C98';
  const stone = poly(cut(
    [[0, h], [0, h * 0.62], [w * 0.12, h * 0.58], [w * 0.16, h * 0.68], [w * 0.4, h * 0.7], [w * 0.44, h * 0.8], [w * 0.38, h * 0.84], [w * 0.4, h]], r, 30, 2,
  ));
  slab(g, stone, dark, { lit: rim, l: 2.4 });
  for (let i = 0; i < 15; i++) {
    const x0 = w * r.range(0.02, 0.6), l = h * r.range(0.45, 0.95) * (1 - x0 / w * 0.5), lean = r.range(-0.1, 0.34), x1 = x0 + lean * l, y1 = h - l, p = new Path2D();
    p.moveTo(x0 - 2.6, h + 4);
    p.quadraticCurveTo(x0 + lean * l * 0.2 - 2, h - l * 0.6, x1, y1);
    p.quadraticCurveTo(x0 + lean * l * 0.2 + 3, h - l * 0.5, x0 + 2.6, h + 4);
    p.closePath();
    g.fillStyle = mix(dark, '#24486A', r.next() * 0.7); g.fill(p); band(g, p, 1.2, 0.6, rim);
    if (i % 3 === 0) {
      g.save();
      g.translate(lerp(x0, x1, 0.86), lerp(h, y1, 0.86));
      g.rotate(lean);
      const c = new Path2D();
      c.roundRect(-3.6, -15, 7.2, 30, 3.6);
      slab(g, c, mix(dark, '#3A3A55', 0.5), { lit: rim, l: 1.6 });
      g.restore();
    }
  }
}
