// Gale Foundry. Storm blue against furnace orange.
// Light: the great kiln on the left. Everything that looks left is warm, everything else belongs to the storm.
//
// The stage is one machine: an overhead beam carries the trolley of the sliding gantry and the hoist of the lift, so both moving platforms hang from something.
// Wind is the rule of this place, so it has to be visible: socks, wind wheel, rain, smoke and sparks all follow it, and the warning lamps and the socks
// announce a gust before it blows.
import { GUST } from '../../data/stages/foundry.js';
import { VIEW_H, VIEW_W } from '../camera.js';
import { blitAt, frame, kites, line, moteField, motes, pin, put, stamp, unpin } from './live.js';
import { enterLayer } from './parallax.js';
import {
  INK, PAPER, TAU, Rng, alpha, band, blit, bolt, box, cloudShape, crags, curve, cut, disc, innerLine, lerp, lin, mix, moved, poly, rad,
  sheet, slab, smooth, stroke,
} from './paint.js';

const { sin, cos, PI, abs, min, max, floor, atan2 } = Math;

const SKY = 0.05, FAR = 0.15, MID = 0.4;
const KILN = { x: -566, y: 34 };                 // middle of its mouth
const WHEEL = { x: 596, y: -136, r: 118 };       // the wind wheel
const BEAM = { x0: -500, x1: 826, y: -516, h: 46 };
const GLOW = '#FF8A3C', EMBER = '#FFC75E';

const STEEL = { body: '#566A8C', lit: '#F2B184', dark: '#333F63', edge: '#8FA3BC' };
const ROCK = ['#20264A', '#2E3860', '#44527A', '#62708F', '#94939B', '#D9A88C'];
const HAZE = '#7F93A8';

/** Wind as the socks feel it: they start to pull during the warning, before anything else moves. */
function tug(v) {
  const { gustAt, gustDir } = v.stage.vars, t = v.t - gustAt;
  return v.gust + (t > 0 && t < GUST.warn ? gustDir * smooth(t / 30) * (0.55 + 0.2 * sin(t * 0.5)) : 0);
}
/** 0..1 while the warning lamps should burn. */
function alarm(v) {
  const t = v.t - v.stage.vars.gustAt;
  return t > 0 && t < GUST.warn + GUST.blow ? 0.5 + 0.5 * cos(t * 0.3) : 0;
}

export default {
  light: { key: '#FFC896', ambient: '#556892', rim: '#8CC6F5' },
  thumb: { x: 60, y: -140, zoom: 0.64 },

  paint(b) {
    return {
      sky: b.layer(SKY, 1, paintSky, { opaque: true }),
      far: b.layer(FAR, 1.2, paintFar, { y0: -260, y1: 330 }),
      kiln: b.sprite(-990, -400, -380, 420, 1.2, paintKiln),
      tower: b.sprite(420, -250, 990, 440, 1.2, paintTower),
      crane: [b.sprite(140, -420, 570, -310, 1.2, paintJib), b.sprite(430, -340, 506, 196, 1.2, paintMast)],
      smog: b.layer(MID, 1, paintSmog, { y0: 176 }),
      beam: b.sprite(BEAM.x0 - 10, BEAM.y - 34, BEAM.x1 + 10, BEAM.y + BEAM.h + 12, 1.3, paintBeam, { half: true }),
      legs: [b.sprite(-500, BEAM.y + BEAM.h - 2, -392, 4, 1.3, g => paintLeg(g, -446)), b.sprite(392, BEAM.y + BEAM.h - 2, 640, 4, 1.3, g => paintLeg(g, 446))],
      shard: b.sprite(-520, -90, 520, 640, 1.5, paintShard, { half: true }),
      gantry: b.sprite(-124, -6, 124, 50, 2, g => paintPlate(g, 110, true), { half: true }),
      lift: b.sprite(-114, -6, 114, 50, 2, g => paintPlate(g, 100, false), { half: true }),
      bits: b.atlas(1.6, {
        wheel: [-122, -122, 122, 122, paintWheel], grate: [KILN.x - 80, 16, KILN.x + 80, 132, paintGrate],
        lattice: [0, 64, 208, 232, paintLattice],
        gear0: [-64, -64, 64, 64, g => paintGear(g, 50, 12)], gear1: [-46, -46, 46, 46, g => paintGear(g, 34, 8)], shade: [-52, -52, 52, 52, paintGearShade],
        trolley: [-44, -14, 44, 26, paintTrolley], hook: [-30, 0, 30, 66, paintHook],
        strike0: [-90, -150, 90, 150, g => paintStrike(g, 3)], strike1: [-90, -150, 90, 150, g => paintStrike(g, 9)],
        puff: [-40, -40, 40, 40, paintPuff], flame: [-13, -64, 13, 2, paintFlame],
        ...Object.fromEntries(CUFFS.map((name, i) => [name, [-4, -17, 22, 17, g => paintCuff(g, i)]])),
        burst0: [-8, -8, 8, 2, g => paintBurst(g, 0.25)], burst1: [-8, -8, 8, 2, g => paintBurst(g, 0.6)], burst2: [-8, -8, 8, 2, g => paintBurst(g, 0.95)],
        sliver: [-100, -8, 100, 8, paintSliver], drop: [-8, -16, 8, 12, paintDrop],
        ...kites(EMBER),
      }),
      // Light and weather are soft: a canvas of their own, without paper grain.
      air: b.atlas(1, {
        heat: [-64, -64, 64, 64, g => { g.fillStyle = rad(g, 0, 0, 0, 64, [[0, '#FFB45CE0'], [0.35, '#FF8A3C80'], [1, '#FF6A2A00']]); g.fillRect(-64, -64, 128, 128); }],
        alarm: [-46, -46, 46, 46, paintAlarm],
        ...Object.fromEntries(CLUMPS.map((name, i) => [name, [0, 0, CLUMP.w, CLUMP.h, g => paintClump(g, i)]])),
      }, { tooth: 0 }),
      left: b.sprite(0, 0, 230, 170, 1.25, g => paintCorner(g, 230, 170, 4)),
      right: b.sprite(0, 0, 190, 150, 1.25, g => { g.translate(190, 0); g.scale(-1, 1); paintCorner(g, 190, 150, 9); }),
      embers: moteField(32, 5),
      rain: moteField(40, 6),
      dust: moteField(16, 7),
    };
  },

  back(ctx, v, cam) {
    const { s, t } = v;
    enterLayer(ctx, cam, SKY);
    blit(ctx, s.sky);
    lightning(ctx, v);
    ctx.restore();

    enterLayer(ctx, cam, FAR);
    if (!v.low) for (const [x, y, k, o] of CHIMNEYS) smoke(ctx, v, x, y, k, o, 0.62, 5);
    blit(ctx, s.far);
    ctx.restore();
    rain(ctx, v, cam, 0.45, 0, v.low ? 12 : 26, 0.85, 0.62);

    enterLayer(ctx, cam, MID);
    smoke(ctx, v, -640, -372, 1.5, 0, 0.8, 7);
    smoke(ctx, v, -482, -262, 1.0, 0.4, 0.7, 6);
    blit(ctx, s.kiln);
    blit(ctx, s.crane[1]);
    blit(ctx, s.tower);
    pin(ctx);
    stamp(ctx, s.bits.wheel, WHEEL.x, WHEEL.y, t * 0.005 + v.drift * 0.05);             // lazy most of the time, furious in a gust
    flames(ctx, s.bits.flame, KILN.x, 129, 6, 22, 1, t, 0);
    unpin(ctx);
    blit(ctx, s.bits.grate);
    blit(ctx, s.crane[0]);
    swingingHook(ctx, v);
    kilnGlow(ctx, v);
    blit(ctx, s.smog);
    ctx.restore();

    ctx.globalAlpha = 0.9;
    motes(ctx, s.bits, s.embers, cam, t, { p0: 0.35, p1: 0.9, vx: 0.25, vy: -0.9, sway: 30, size: 2.9, spin: 0.08, carry: v.drift * 7 });
    ctx.globalAlpha = 1;
  },

  stage(ctx, v, cam) {
    const { s, t } = v, { bits } = s, px = cam.zoom * v.px;
    blit(ctx, s.beam, px);
    blit(ctx, s.legs[0]);
    blit(ctx, s.legs[1]);
    const slide = v.platform(1), gx = (slide.x0 + slide.x1) / 2, gy = slide.y, hoist = v.platform(2), lx = (hoist.x0 + hoist.x1) / 2, ly = hoist.y, top = BEAM.y + BEAM.h;
    for (let pass = 0; pass < 2; pass++) {                                              // cables: a dark line with a light one on top
      ctx.strokeStyle = pass ? '#9FB1C6' : '#39466B'; ctx.lineWidth = pass ? 1 : 3;
      for (let d = -1; d < 2; d += 2) { line(ctx, gx + d * 92, gy + 4, gx + d * 26, top + 14); line(ctx, lx + d * 84, ly + 4, lx + d * 84, top); }
    }
    put(ctx, bits.trolley, gx, top + 6, 88, 40);

    blit(ctx, s.shard, px);
    pin(ctx);
    for (let i = 0; i < 2; i++) {
      const [x, y, r, dir] = GEARS[i];
      stamp(ctx, i ? bits.gear1 : bits.gear0, x, y, t * 0.011 * dir + v.drift * 0.02 * dir);
      stamp(ctx, bits.shade, x, y, 0, r / 50);
    }
    flames(ctx, bits.flame, FIRE.x, FIRE.y + FIRE.h - 2, 6, FIRE.w * 0.15, 1.35, t, v.gust);
    unpin(ctx);
    blit(ctx, bits.lattice);
    glows(ctx, v);
    if (!v.low) drip(ctx, bits, t);

    for (const [sp, x, y] of [[s.gantry, gx, gy], [s.lift, lx, ly]]) { ctx.save(); ctx.translate(x, y); blit(ctx, sp, px); ctx.restore(); }
    const w = tug(v), a = alarm(v);
    pin(ctx);
    for (const [x, y, l, k] of SOCKS) sock(ctx, bits, x, y, l, t + k, w);
    unpin(ctx);
    if (a > 0.05) { ctx.globalAlpha = a; for (const [x, y] of LAMPS) blitAt(ctx, s.air.alarm, x, y); ctx.globalAlpha = 1; }
    if (!v.low) splashes(ctx, bits, t, gx, gy, lx, ly);
  },

  front(ctx, v, cam) {
    rain(ctx, v, cam, 1.15, 26, v.low ? 4 : 9, 1.5, 0.42);
    streaks(ctx, v);
    v.corners(ctx, cam, v.s.left, v.s.right);
  },
};

// ── Sky ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A cloud that hangs down from above. */
function ceiling(g, r, x, y, w, h, bumps, { body, lit, dark }) {
  const p = new Path2D();
  p.addPath(cloudShape(r, 0, 0, w, h, bumps, r.range(-0.4, 0.4)), new DOMMatrix([1, 0, 0, -1, x, y]));
  g.fillStyle = body; g.fill(p);
  band(g, p, -w * 0.03, -h * 0.14, lit);                                              // from below: the lower edge is the bright one
  band(g, p, w * 0.03, h * 0.2, dark);
}

function paintSky(g, b) {
  const r = new Rng(61), w = b.x1 - b.x0, h = b.y1 - b.y0, all = () => g.fillRect(b.x0, b.y0, w, h);
  g.fillStyle = lin(g, 0, -400, 0, 390, [[0, '#2E3C61'], [0.26, '#455B82'], [0.46, '#7389A2'], [0.55, '#94A5B2'], [0.66, '#6F83A0'], [1, '#3D4A70']]); all();
  // The furnace lights the storm from the left.
  g.fillStyle = rad(g, -560, 30, 0, 620, [[0, '#FFA865B8'], [0.3, '#F08F5E70'], [0.65, '#D07A6020'], [1, '#D07A6000']]); all();
  // A pale hole in the weather, right of the middle.
  g.fillStyle = rad(g, 250, -60, 0, 420, [[0, '#C4D2D8A0'], [0.5, '#AFC0CB40'], [1, '#AFC0CB00']]); all();

  // Curtains of distant rain
  for (const [x, w0, w1, a] of [[-120, 90, 180, 0.16], [120, 50, 130, 0.2], [330, 120, 210, 0.16], [520, 60, 120, 0.2], [-330, 60, 130, 0.1]]) {
    g.globalAlpha = a; g.fillStyle = lin(g, 0, -230, 0, 90, [[0, '#33436A'], [0.7, '#4D6288'], [1, '#4D628800']]);
    g.fill(poly([[x, -240], [x + w0, -240], [x + w1 - 60, 100], [x - 90, 100]]));
  }
  g.globalAlpha = 1;

  // Heavy ceilings, the far ones lighter. Those near the furnace carry its light on their bellies.
  const rows = [
    [
      -236, 92, 8, { body: '#60759A', lit: '#93A6B8', dark: '#4F6389' },
    ], [-282, 108, 7, { body: '#4B5E87', lit: '#7489A6', dark: '#3C4D76' }], [-338, 118, 7, { body: '#38486F', lit: '#5B6F94', dark: '#2C395E' }],
  ];
  rows.forEach(([y, size, bumps, tone], i) => {
    sheet(g, s => {
      for (let x = b.x0 - 40; x < b.x1 + 100; x += r.range(170, 270)) {
        const warm = smooth(1 - abs(x + 560) / 420);
        ceiling(
          s, r, x, y - 30, r.range(260, 420), size * r.range(0.6, 1.15), r.between(bumps - 2, bumps + 1),
          { body: mix(tone.body, '#8A6A80', warm * 0.55), lit: mix(tone.lit, '#F0A074', warm * 0.8), dark: tone.dark },
        );
      }
      s.fillStyle = tone.body; s.fillRect(b.x0, b.y0 - 10, w, y - 30 - b.y0 + 12);
    }, {
      tone: s => { s.fillStyle = lin(s, 0, y - 70, 0, y + 10, [[0, rows[min(i + 1, 2)][3].dark], [1, `${tone.body}00`]]); s.fillRect(b.x0, b.y0, w, h); },
      shadow: [0, 5, 16, '#1C274A50'],
    });
  });
}

function paintStrike(g, seed) {
  const r = new Rng(seed), path = [[-10, -150], [26, -86], [-18, -30], [30, 36], [4, 92], [26, 146]];
  g.save(); g.shadowColor = '#DCEBFF'; g.shadowBlur = 22 * g.getTransform().a; g.fillStyle = '#E9F1FF'; g.fill(bolt(path, r, 8, 0.6)); g.restore();
}

/** A bolt far away every ten seconds or so. Only the bolt: the sky itself does not flash. */
function lightning(ctx, v) {
  const turn = floor(v.t / 640), u = v.t - turn * 640 - 200 - (turn * 97) % 240;
  if (u < 0 || u > 26) return;
  ctx.globalAlpha = 0.8 * (u < 3 ? u / 3 : u < 8 ? 0.35 : u < 11 ? 1 : 1 - (u - 11) / 15);
  blitAt(ctx, turn % 2 ? v.s.bits.strike1 : v.s.bits.strike0, 90 + (turn * 173) % 440, -118);
  ctx.globalAlpha = 1;
}

// ── Far works ─────────────────────────────────────────────────────────────────────────────────────────────────────────

const FAR_TONE = { body: '#6A7F9C', lit: '#B9B4AE', dark: '#556A8C' };
/** Chimneys that smoke: [x, y, size, offset]. */
const CHIMNEYS = [[-214, -118, 0.62, 0.1], [-176, -86, 0.5, 0.55], [84, -152, 0.7, 0.3], [126, -108, 0.5, 0.8], [352, -120, 0.66, 0.45], [702, -90, 0.6, 0.2]];

function paintFar(g, b) {
  const r = new Rng(67), tone = { lit: FAR_TONE.lit, dark: FAR_TONE.dark };
  const stack = (s, x, y, w, h) => {
    slab(s, poly([[x - w * 0.62, y], [x - w * 0.42, y - h], [x + w * 0.42, y - h], [x + w * 0.62, y]]), FAR_TONE.body, { ...tone, l: 1.4, d: w * 0.4 });
    s.fillStyle = FAR_TONE.dark;
    s.fillRect(x - w * 0.5, y - h, w, 3);
    s.fillRect(x - w * 0.5, y - h * 0.72, w, 2);
  };
  const hall = (s, x, y, w, h, n) => {                                                 // saw-tooth roof
    const pts = [[x, y], [x, y - h]];
    for (let i = 0; i < n; i++) pts.push([x + w * i / n + 2, y - h - w / n * 0.55], [x + w * (i + 1) / n, y - h]);
    slab(s, poly([...pts, [x + w, y]]), FAR_TONE.body, { ...tone, l: 1.4, d: 6 });
    for (let i = 0; i < n * 2; i++) if (r.chance(0.6)) { s.fillStyle = '#F5B277'; s.fillRect(x + 6 + i * (w - 10) / (n * 2), y - h * 0.62, 3.4, 5); }
  };
  const rock = ['#4F6488', '#5D7293', '#6D829E', '#8496AC', '#A9AEB4'];
  sheet(g, s => {
    for (const [x, y, w, h] of [[-190, 62, 250, 90], [100, 44, 260, 100], [370, 70, 210, 80], [690, 60, 260, 100], [-480, 60, 180, 70]]) {
      crags(
        s, r,
        [
          { x: x - w * 0.22, y, w: w * 0.5, h: h * 0.7, rows: 4 }, { x: x + w * 0.24, y, w: w * 0.48, h: h * 0.62, rows: 4 }, { x, y, w: w * 0.56, h, rows: 4, lean: 8 },
        ],
        { colors: rock, line: 0, seam: 0 },
      );
      s.fillStyle = '#8E9FB2';
      s.fill(poly(cut([[x - w / 2, y + 4], [x - w * 0.47, y - 3], [x + w * 0.47, y - 3], [x + w / 2, y + 4], [x + w * 0.3, y + 8], [x - w * 0.3, y + 8]], r, 40, 1)));
    }
    stack(s, -214, 60, 17, 178); stack(s, -176, 60, 14, 146); hall(s, -290, 60, 70, 30, 3); hall(s, -160, 60, 76, 42, 3);
    stack(s, 84, 42, 20, 194);
    stack(s, 126, 42, 14, 150);
    hall(s, 0, 42, 72, 36, 3);
    hall(s, 142, 42, 80, 28, 4);
    slab(s, disc(46, 4, 19, 17), FAR_TONE.body, { ...tone, l: 1.6, d: 8 });
    s.fillStyle = FAR_TONE.dark;
    for (const dx of [-13, 0, 13]) s.fillRect(46 + dx - 1, 14, 2, 28);
    stack(s, 352, 68, 18, 188); hall(s, 280, 68, 60, 40, 2); hall(s, 372, 68, 86, 30, 4);
    stack(s, 702, 58, 18, 148); hall(s, 600, 58, 90, 38, 4);
    // Cables between the islands
    for (const [x0, y0, x1, y1] of [[-84, 24, 0, 8], [222, 16, 280, 30], [458, 40, 600, 22]]) {
      const c = new Path2D();
      c.moveTo(x0, y0);
      c.quadraticCurveTo((x0 + x1) / 2, max(y0, y1) + 16, x1, y1);
      stroke(s, c, FAR_TONE.dark, 1.3);
    }
  }, { tone: s => { s.fillStyle = lin(s, 0, -160, 0, 130, [[0, `${HAZE}40`], [0.6, `${HAZE}90`], [1, `${HAZE}F0`]]); s.fillRect(b.x0, -400, 2000, 900); } });
  // Smoke bank that the islands stand in
  sheet(g, s => {
    for (let x = b.x0 - 60; x < b.x1 + 120; x += r.range(100, 160)) {
      const p = cloudShape(r, x, 150, r.range(240, 350), r.range(40, 72), r.between(6, 9));
      const warm = smooth(1 - abs(x + 520) / 420);
      s.fillStyle = mix('#7086A0', '#B9837B', warm);
      s.fill(p);
      band(s, p, 4, 7, mix('#9FB0BF', '#F0AC80', warm));
    }
    s.fillStyle = lin(s, -700, 0, -100, 0, [[0, '#B9837B'], [0.3, '#B9837B'], [1, '#7086A0']]); s.fillRect(b.x0, 138, 2000, 300);
  }, { tone: s => { s.fillStyle = lin(s, 0, 120, 0, 330, [[0, '#5B6F9400'], [1, '#3D4A70']]); s.fillRect(b.x0, 60, 2000, 400); }, shadow: [0, -4, 14, '#2A375C50'] });
}

function paintPuff(g) {
  const r = new Rng(12), p = cloudShape(r, 0, 25, 50, 48, 6);
  g.fillStyle = '#7C8FA8'; g.fill(p); band(g, p, 6, 8, '#A6B2BF'); band(g, p, -7, -8, '#5F7392');
}

/** Puffs that climb, swell and lean with the wind. */
function smoke(ctx, v, x, y, size, offset, opacity, n) {
  const { puff } = v.s.bits, { t, gust } = v;
  for (let i = 0; i < n; i++) {
    const u = (t * 0.0026 + i / n + offset) % 1, d = size * (24 + 92 * u);
    ctx.globalAlpha = opacity * min(1, u * 8) * (1 - u) ** 0.8;
    put(ctx, puff, x + size * (46 * u + 150 * gust * u * u + sin(u * 9 + i) * 6), y - size * 150 * u * (1 - 0.45 * abs(gust) * u), d, d);
  }
  ctx.globalAlpha = 1;
}

// ── Near works ────────────────────────────────────────────────────────────────────────────────────────────────────────

const MID_TONE = { body: '#4A5C82', lit: '#E8A27C', dark: '#33416A' };
const MID_ROCK = ['#2C385F', '#3A4870', '#4D5E84', '#6D7B98', '#B08F90'];

function rivets(g, x0, y0, x1, y1, step, r, color) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = max(1, Math.round(d / step));
  g.fillStyle = color; g.beginPath();
  for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), y = lerp(y0, y1, i / n); g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); }
  g.fill();
}

/** A pipe along a polyline, round in the corners, with its light along the upper left. */
function pipe(g, pts, w, { body, lit, dark }, line = INK) {
  const p = poly(pts, false);
  g.save(); g.lineJoin = 'round'; g.lineCap = 'butt';
  if (line) stroke(g, p, line, w + 3.4);
  stroke(g, p, dark, w);
  g.translate(-w * 0.1, -w * 0.12); stroke(g, p, body, w * 0.68);
  g.translate(-w * 0.1, -w * 0.12); stroke(g, p, lit, w * 0.14);
  g.restore();
}

/** Kilns have faces if you look at them long enough. This one is proud of it. */
function paintKiln(g) {
  const r = new Rng(73), { x, y } = KILN, tone = MID_TONE;
  sheet(g, s => {
    crags(
      s, r,
      [{ x: x - 150, y: 168, w: 260, h: 150, rows: 4 }, { x: x + 110, y: 168, w: 230, h: 130, rows: 4 }, { x: x - 10, y: 168, w: 330, h: 220, rows: 5, lean: 20 }],
      { colors: MID_ROCK, line: 0, seam: 1 },
    );
    // Chimneys behind
    for (const [cx, top, w] of [[-640, -366, 46], [-482, -256, 32]]) {
      slab(
        s, poly([[cx - w * 0.8, 120], [cx - w / 2, top], [cx + w / 2, top], [cx + w * 0.8, 120]]),
        lin(s, cx - w, 0, cx + w, 0, [[0, '#7E7C92'], [0.4, tone.body], [1, tone.dark]]), { ...tone, l: 2.6, d: w * 0.34 },
      );
      for (let yy = top + 34; yy < 60; yy += 46) {
        s.fillStyle = tone.dark;
        s.fillRect(cx - w * 0.72, yy, w * 1.44, 6);
        s.fillStyle = '#9AA3B2';
        s.fillRect(cx - w * 0.7, yy, w * 1.2, 1.6);
      }
      slab(s, poly([[cx - w * 0.72, top - 4], [cx - w * 0.6, top + 12], [cx + w * 0.6, top + 12], [cx + w * 0.72, top - 4]]), '#60719A', { ...tone, l: 2.4, d: 6 });
    }
    // Body
    const body = curve([
      [x - 46, -236], [x - 62, -170], [x - 118, -92], [x - 148, 10], [x - 140, 110], [x - 126, 170], [x + 126, 170], [x + 140, 110], [x + 148, 10], [x + 118, -92],
      [x + 62, -170], [x + 46, -236],
    ]);
    slab(s, body, lin(s, x - 150, -60, x + 150, 60, [[0, '#8C7F92'], [0.35, '#5E6C92'], [0.7, tone.body], [1, '#2F3B63']]), { ...tone, l: 5, d: 26 });
    s.save(); s.clip(body);
    for (const yy of [-166, -86, -62, 128]) {
      s.fillStyle = tone.dark;
      s.fillRect(x - 170, yy, 340, 9);
      s.fillStyle = '#B99A93';
      s.fillRect(x - 170, yy, 300, 2);
      rivets(s, x - 150, yy + 5, x + 150, yy + 5, 16, 1.7, '#9AA3B2');
    }
    s.restore();
    slab(s, poly([[x - 58, -250], [x - 50, -232], [x + 50, -232], [x + 58, -250]]), '#60719A', { ...tone, l: 2.6, d: 7 });
    // Dampers for eyes
    for (const d of [-1, 1]) {
      const ex = x + d * 52; slab(s, disc(ex, -24, 21), '#60719A', { ...tone, l: 3, d: 6 });
      s.fillStyle = '#3A1F3E';
      s.fill(disc(ex, -24, 14));
      s.fillStyle = '#FF9A4A';
      s.fill(disc(ex, -22, 11));
      s.fillStyle = '#3A1F3E';
      for (const q of [-5, 1, 7]) s.fillRect(ex - 15, -26 + q, 30, 2.6);
      s.save(); s.translate(ex, -46); s.rotate(d * 0.24); slab(s, box(-25, -5, 50, 10), '#60719A', { ...tone, l: 2, d: 3 }); s.restore();
    }
    // Mouth with a grate
    const mouth = arch(x, 22, 156, 108), lip = arch(x, 8, 190, 130);
    slab(s, lip, '#60719A', { ...tone, l: 4, d: 9 }); rivets(s, x - 86, 70, x - 86, 130, 16, 2, '#B9BCC2'); rivets(s, x + 86, 70, x + 86, 130, 16, 2, '#7D8BA5');
    s.fillStyle = rad(s, x, 112, 0, 130, [[0, '#FFE7A0'], [0.35, '#FFB24E'], [0.75, '#F06A32'], [1, '#8E2F3C']]); s.fill(mouth); band(s, mouth, 7, 8, '#7A2A40B0');
    // Pipes and a catwalk
    pipe(s, [[x + 136, 60], [x + 176, 60], [x + 176, -40], [x + 120, -40]], 17, tone, '#26325A');
    pipe(s, [[x - 120, -120], [x - 176, -120], [x - 176, 90], [x - 138, 90]], 20, tone, '#26325A');
    s.fillStyle = tone.dark; s.fillRect(x - 176, 168, 352, 8); s.fillStyle = '#E8A27C'; s.fillRect(x - 176, 168, 260, 2);
    for (let i = -8; i <= 8; i++) { s.fillStyle = i < 0 ? '#8E7F90' : tone.dark; s.fillRect(x + i * 21 - 1.2, 140, 2.4, 28); }
    s.fillStyle = '#8E7F90';
    s.fillRect(x - 172, 140, 344, 2.6);
  }, {
    tone: s => { s.fillStyle = lin(
      s, 0, -380, 0, 300, [[0, `${HAZE}66`], [0.5, `${HAZE}24`], [0.82, `${HAZE}40`], [1, '#5B6F94E0']],
    ); s.fillRect(-1100, -500, 900, 1100); },
    shadow: [6, 7, 16, '#1C274A55'],
  });
}

/** The bars stand in front of the fire, so they are a piece of their own. */
function paintGrate(g) {
  g.save(); g.clip(arch(KILN.x, 22, 156, 108)); g.fillStyle = '#4A2A48';
  for (let i = -3; i <= 3; i++) g.fillRect(KILN.x + i * 22 - 3, 0, 6, 140);
  g.fillRect(KILN.x - 90, 74, 180, 5); g.restore();
}

function arch(x, y, w, h) {
  const p = new Path2D();
  p.moveTo(x - w / 2, y + h);
  p.lineTo(x - w / 2, y + w * 0.42);
  p.bezierCurveTo(x - w / 2, y - w * 0.04, x + w / 2, y - w * 0.04, x + w / 2, y + w * 0.42);
  p.lineTo(x + w / 2, y + h);
  p.closePath();
  return p;
}

/** One tongue of fire with a bright core, its root at the origin. */
function paintFlame(g) {
  for (const [k, color] of [[1, '#FFB54A'], [0.56, '#FFF2BC']]) {
    const p = new Path2D(); p.moveTo(-11 * k, 1); p.quadraticCurveTo(-13 * k, -30 * k, 1.5, -62 * k); p.quadraticCurveTo(13 * k, -28 * k, 11 * k, 1); p.closePath();
    g.fillStyle = color; g.fill(p);
  }
}

/** A row of flames around x that stand on y. They lean with the wind. */
function flames(ctx, s, x, y, n, step, size, t, gust) {
  for (let i = 0; i < n; i++) {
    stamp(
      ctx, s, x + (i - (n - 1) / 2) * step, y, sin(t * 0.12 + i) * 0.09 + gust * 0.2, size * (0.9 + 0.14 * sin(t * 0.23 + i * 1.3)),
      size * (0.78 + 0.3 * sin(t * 0.19 + i * 2.1) + 0.18 * sin(t * 0.33 + i * 3.7)),
    );
  }
}

/** All additive light of the background in one go: changing the blend mode is what costs. */
function kilnGlow(ctx, v) {
  const { heat } = v.s.air, { t } = v, { x } = KILN, f = 0.72 + 0.16 * sin(t * 0.13) + 0.12 * sin(t * 0.31 + 1);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = f * 0.75; put(ctx, heat, x, 70, 340, 300);
  ctx.globalAlpha = f * 0.5; put(ctx, heat, x - 52, -24, 80, 80); put(ctx, heat, x + 52, -24, 80, 80);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

/** The tower of the wind wheel, and the pump house it drives. */
function paintTower(g) {
  const r = new Rng(79), { x, y } = WHEEL, tone = { body: '#50648A', lit: '#B7B3B4', dark: '#384770' };
  sheet(g, s => {
    crags(
      s, r,
      [{ x: x - 40, y: 176, w: 240, h: 150, rows: 4 }, { x: x + 170, y: 176, w: 280, h: 170, rows: 4 }, { x: x + 60, y: 176, w: 300, h: 210, rows: 5, lean: -16 }],
      { colors: ['#2C385F', '#3A4870', '#4D5E84', '#6D7B98', '#9AA3B2'], line: 0, seam: 1 },
    );
    slab(
      s, poly([[x - 52, 178], [x - 22, y + 20], [x + 22, y + 20], [x + 52, 178]]), lin(s, x - 50, 0, x + 50, 0, [[0, '#6E80A0'], [0.5, tone.body], [1, '#384770']]),
      { ...tone, l: 3, d: 18 },
    );
    for (let yy = y + 60; yy < 170; yy += 44) { s.fillStyle = tone.dark; s.fillRect(x - 46, yy, 92, 5); }
    slab(s, poly([[x - 34, y + 24], [x - 30, y - 22], [x, y - 40], [x + 30, y - 22], [x + 34, y + 24]]), '#5C7096', { ...tone, l: 3, d: 13 });
    for (const [dx, w, h] of [[62, 130, 86], [196, 90, 130], [290, 110, 60]]) {
      slab(s, box(x + dx, 178 - h, w, h), tone.body, { ...tone, l: 2.4, d: 12 });
      for (let i = 0; i < 4; i++) if (r.chance(0.65)) { s.fillStyle = '#F0A972'; s.fillRect(x + dx + 14 + i * (w - 24) / 4, 178 - h + 18, 7, 11); }
    }
    slab(s, poly([[x + 190, 48], [x + 240, 26], [x + 294, 48]]), '#5C7096', { ...tone, l: 2.4, d: 10 });
    stroke(s, disc(x, y, WHEEL.r * 0.8), '#4C5F86', 5);
    pipe(s, [[x + 40, 120], [x + 100, 120], [x + 100, 40], [x + 196, 40]], 13, tone, '#26325A');
    s.fillStyle = tone.dark; s.fillRect(x - 76, 176, 480, 7); s.fillStyle = '#9AA3B2'; s.fillRect(x - 76, 176, 480, 1.8);
  }, {
    tone: s => { s.fillStyle = lin(
      s, 0, -260, 0, 340, [[0, `${HAZE}58`], [0.6, `${HAZE}48`], [0.86, `${HAZE}60`], [1, '#4B5E87E8']],
    ); s.fillRect(300, -400, 900, 1000); },
    shadow: [5, 6, 14, '#1C274A50'],
  });
}

/** Ten folded sails around a hub. */
function paintWheel(g) {
  const { r } = WHEEL, w = r * 0.17;
  for (let i = 0; i < 10; i++) {
    g.save(); g.rotate(i / 10 * TAU);
    g.fillStyle = '#5A6E93'; g.fill(poly([[r * 0.2, 0], [r * 0.82, 0], [r, 0], [r * 0.82, w]]));
    g.fillStyle = '#8496AE'; g.fill(poly([[r * 0.2, 0], [r * 0.82, -w], [r, 0]]));
    g.restore();
  }
  g.fillStyle = '#4C5F86'; g.fill(disc(0, 0, r * 0.2)); g.fillStyle = '#9FAEBF'; g.fill(disc(0, 0, r * 0.13));
}

const CRANE_Y = -352, HOOK_X = 214, MAST_X = 468, CRANE_TONE = { body: '#50648A', lit: '#B7B3B4', dark: '#3C4B74' };

/** A tower crane: the long arm with the hook, the short one with the counterweight, and the cab where they meet. */
function paintJib(g) {
  const tone = CRANE_TONE, y = CRANE_Y;
  sheet(g, s => {
    s.lineJoin = 'round';
    const bars = new Path2D(); bars.moveTo(150, y - 14); for (let i = 0; i < 18; i++) bars.lineTo(160 + i * 22, i % 2 ? y - 14 : y + 14);
    stroke(s, bars, tone.dark, 3.4);
    slab(s, box(144, y - 18, 416, 7), tone.body, { ...tone, l: 1.6, d: 2 }); slab(s, box(150, y + 10, 410, 7), tone.body, { ...tone, l: 1.6, d: 2 });
    for (const x of [230, 552]) stroke(s, poly([[MAST_X, y - 54], [x, y - 16]], false), tone.dark, 2.4);
    slab(s, poly([[MAST_X - 13, y - 14], [MAST_X - 4, y - 60], [MAST_X + 4, y - 60], [MAST_X + 13, y - 14]]), tone.body, { ...tone, l: 2, d: 5 });
    slab(s, box(518, y + 2, 38, 34), '#465A82', { ...tone, l: 2.4, d: 8 });
    slab(s, box(MAST_X - 34, y + 12, 34, 26), '#5C7096', { ...tone, l: 2.2, d: 6 }); s.fillStyle = '#F0A972'; s.fillRect(MAST_X - 29, y + 18, 14, 9);
    slab(s, box(HOOK_X - 24, y + 14, 48, 15), tone.body, { ...tone, l: 2, d: 4 });
  }, { tone: s => { s.fillStyle = lin(s, 140, 0, 570, 0, [[0, `${HAZE}90`], [1, `${HAZE}50`]]); s.fillRect(0, -500, 700, 300); } });
}

function paintMast(g) {
  const tone = CRANE_TONE, w = 17, top = CRANE_Y + 14;
  sheet(g, s => {
    const bars = new Path2D(); bars.moveTo(MAST_X - w, top); for (let i = 1; top + i * 34 < 190; i++) bars.lineTo(MAST_X + (i % 2 ? w : -w), top + i * 34);
    stroke(s, bars, tone.dark, 3.4);
    for (const d of [-1, 1]) slab(s, box(MAST_X + d * w - 3.6, top, 7.2, 540), tone.body, { ...tone, l: 1.6, d: 2.4 });
  }, { tone: s => { s.fillStyle = lin(s, 0, top, 0, 190, [[0, `${HAZE}58`], [0.6, `${HAZE}66`], [1, `${HAZE}C0`]]); s.fillRect(400, -500, 200, 800); } });
}

function paintHook(g) {
  const tone = { lit: '#C9B9B2', dark: '#33416A' };
  slab(g, box(-12, 0, 24, 20), '#5A6E93', { ...tone, l: 2.4, d: 5 });
  g.lineCap = 'round';
  const p = new Path2D(); p.moveTo(0, 18); p.lineTo(0, 32); p.arc(-3, 44, 12, -1.3, 2.6);
  stroke(g, p, '#33416A', 9); stroke(g, p, '#6E80A0', 5.4);
}

function swingingHook(ctx, v) {
  const { hook } = v.s.bits, l = 92;
  pin(ctx);
  frame(ctx, HOOK_X, CRANE_Y + 28, sin(v.t * 0.019) * 0.09 - v.gust * 0.34);
  ctx.strokeStyle = '#4C5F86'; ctx.lineWidth = 2; line(ctx, -5, 0, -5, l); line(ctx, 5, 0, 5, l);
  blitAt(ctx, hook, 0, l);
  unpin(ctx);
}

/** Below everything: smoke, lit from the left. */
function paintSmog(g, b) {
  const r = new Rng(83), w = b.x1 - b.x0;
  for (const [y, k, cool, warm, lit] of [[300, 1, '#4F628A', '#8E6A80', '#7D90A8'], [420, 1.4, '#3A4870', '#5F5077', '#5B6E94']]) {
    sheet(g, s => {
      for (let x = b.x0 - 80; x < b.x1 + 160; x += r.range(140, 220) * k) {
        const h = smooth(1 - abs(x + 560) / 460), p = cloudShape(r, x, y + 30 * k, r.range(320, 460) * k, r.range(56, 100) * k, r.between(6, 9));
        s.fillStyle = mix(cool, warm, h);
        s.fill(p);
        band(s, p, 6 * k, 10 * k, mix(lit, '#E29A7C', h));
        band(s, p, -9 * k, -12 * k, mix(cool, '#2A355E', 0.5));
      }
      s.fillStyle = lin(s, -1000, 0, 0, 0, [[0, warm], [0.45, warm], [0.9, cool], [1, cool]]); s.fillRect(b.x0, y + 15 * k, w, 400);
    }, {
      tone: s => { s.fillStyle = lin(s, 0, y - 10, 0, y + 110 * k, [[0, `${cool}00`], [1, mix(cool, '#2E3A62', 0.8)]]); s.fillRect(b.x0, y - 120, w, 800); },
      shadow: [0, -5, 18, '#1C274A60'],
    });
  }
}

// ── The machine overhead ──────────────────────────────────────────────────────────────────────────────────────────────

const BACK_TONE = { body: '#566B90', lit: '#C6A89C', dark: '#3F5079' };

function paintBeam(g) {
  const { x0, x1, y, h } = BEAM, tone = BACK_TONE, bars = new Path2D();
  sheet(g, s => {
    bars.moveTo(x0 + 8, y + h - 6); for (let i = 1; x0 + 8 + i * 34 < x1; i++) bars.lineTo(x0 + 8 + i * 34, i % 2 ? y + 6 : y + h - 6);
    stroke(s, bars, tone.dark, 6); stroke(s, moved(bars, -1, -1), '#62779B', 2.6);
    slab(s, box(x0, y, x1 - x0, 11), tone.body, { ...tone, l: 2.4, d: 4 }); slab(s, box(x0, y + h - 12, x1 - x0, 12), tone.body, { ...tone, l: 2.4, d: 4 });
    rivets(s, x0 + 10, y + h - 5, x1 - 10, y + h - 5, 34, 1.8, '#93A4BA');
    for (const x of [606, 774]) { slab(s, disc(x, y + h + 1, 11), '#62779B', { ...tone, l: 2, d: 5 }); s.fillStyle = tone.dark; s.fill(disc(x, y + h + 1, 4)); }
    slab(s, poly([[560, y], [566, y - 28], [640, y - 28], [646, y]]), tone.body, { ...tone, l: 2.6, d: 9 });
  }, { tone: s => { s.fillStyle = `${HAZE}4A`; s.fillRect(x0 - 50, y - 60, 1500, 200); } });
}

function paintLeg(g, x) {
  const y0 = BEAM.y + BEAM.h, tone = BACK_TONE, w = 17;
  sheet(g, s => {
    const bars = new Path2D(); bars.moveTo(x - w, y0); for (let i = 1; y0 + i * 38 < 0; i++) bars.lineTo(i % 2 ? x + w : x - w, y0 + i * 38);
    stroke(s, bars, tone.dark, 5); stroke(s, moved(bars, -1, -1), '#62779B', 2.2);
    if (x > 0) { const br = poly([[x + 12, -318], [614, y0 + 2]], false); stroke(s, br, tone.dark, 12); stroke(s, moved(br, -1.5, -1.5), tone.body, 7); }
    for (const d of [-1, 1]) slab(s, box(x + d * w - 4.5, y0, 9, -y0), tone.body, { ...tone, l: 2, d: 3.4 });
    slab(s, poly([[x - 36, 2], [x - 28, -16], [x + 28, -16], [x + 36, 2]]), tone.body, { ...tone, l: 2.4, d: 6 });
    // A pole for the wind sock and the lamp
    if (x < 0) slab(s, box(x - 44, -260, 30, 6), tone.body, { ...tone, l: 1.6, d: 2 });
  }, { tone: s => { s.fillStyle = lin(s, 0, -470, 0, 0, [[0, `${HAZE}4A`], [0.7, `${HAZE}58`], [1, `${HAZE}40`]]); s.fillRect(x - 200, -600, 500, 700); } });
  if (x < 0) paintLamp(g, LAMPS[0][0], LAMPS[0][1]);
}

function paintTrolley(g) {
  const tone = { lit: '#F2B184', dark: '#333F63' };
  for (const x of [-24, 24]) { stroke(g, disc(x, -2, 8), INK, 4); slab(g, disc(x, -2, 8), '#7387A5', { ...tone, l: 2, d: 4 }); }
  const p = poly([[-36, 2], [36, 2], [30, 20], [-30, 20]]); stroke(g, p, INK, 4); slab(g, p, STEEL.body, { ...tone, l: 2.4, d: 5 });
}

/** A moving platform: bright plate, ink line, girder. `slide` = the gantry with its motor, else the lift with its counterweight. */
function paintPlate(g, half, slide) {
  const r = new Rng(slide ? 5 : 6), tone = { lit: STEEL.lit, dark: STEEL.dark };
  if (slide) {
    const m = poly([[-44, 14], [44, 14], [34, 40], [-30, 40]]); stroke(g, m, INK, 5); slab(g, m, '#465878', { ...tone, l: 3, d: 8 });
    for (const x of [-18, 0, 18]) { g.fillStyle = INK; g.fillRect(x - 4, 22, 8, 10); g.fillStyle = GLOW; g.fillRect(x - 3, 25, 6, 6); }
  } else for (const x of [-58, 58]) {
    const m = poly([[x - 22, 14], [x + 22, 14], [x + 12, 34], [x - 12, 34]]);
    stroke(g, m, INK, 5);
    slab(g, m, '#465878', { ...tone, l: 3, d: 7 });
  }
  const p = box(-half, 0, half * 2, 16);
  slab(g, p, lin(g, -half, 0, half, 0, [[0, '#A58E92'], [0.4, '#6B7F9F'], [1, '#4A5C80']]), { dark: '#3B4A70', d: 3 });
  g.save(); g.clip(p); g.fillStyle = '#F0B04E';
  for (const d of [-1, 1]) for (let i = 0; i < 4; i++) { const x = d * (half - 8 - i * 12); g.fill(poly([[x - 5, 18], [x, 6], [x + 5, 6], [x, 18]])); }
  g.restore();
  innerLine(g, p, INK, 2);
  edge(g, r, -half, half, 6);
  for (const d of [-1, 1]) {
    const c = poly([[d * (half - 18) - 6, 1], [d * (half - 18) - 4, -5], [d * (half - 18) + 4, -5], [d * (half - 18) + 6, 1]]);
    g.fillStyle = INK;
    g.fill(c);
  }
}

function edge(g, r, x0, x1, h) {
  g.fillStyle = lin(g, 0, 0, 0, h, [[0, '#FFF0D6'], [0.55, '#FFF0D6'], [0.56, '#F4B983'], [1, '#F4B983']]); g.fillRect(x0, 0, x1 - x0, h);
  g.fillStyle = PAPER; g.fillRect(x0, 0, x1 - x0, 2);
  g.fillStyle = INK; g.fillRect(x0, h, x1 - x0, h > 8 ? 3 : 2);
  for (let x = x0 + 60; x < x1 - 20; x += r.range(90, 130)) g.fillRect(x, h - 3, 1.6, 4);  // plate joints
}

// ── The shard ─────────────────────────────────────────────────────────────────────────────────────────────────────────

const FIRE = { x: -150, y: 76, w: 158, h: 150 }, PORT = [[322, 152, 40], [428, 196, 24]], SPOUT = { x: -372, y: 408 };
/** [x, y, radius, direction and ratio] */
const GEARS = [[62, 158, 50, 1], [139, 122, 34, -1.5]];

function paintShard(g) {
  const r = new Rng(91), tone = { lit: STEEL.lit, dark: STEEL.dark };
  behindTheEdge(g, r);

  // Underside: rock that the machine has grown into, a hopper on the left, an engine bell on the right.
  const deep = { colors: ['#1D2346', '#283157', '#364269', '#4A587D'] };
  crags(g, r, [
    { x: -120, y: 200, w: 300, h: 300, lean: -20, ...deep }, { x: 130, y: 200, w: 320, h: 350, lean: 30, ...deep },
    { x: 300, y: 220, w: 200, h: 210, lean: 10, ...deep }, { x: -260, y: 220, w: 200, h: 200, lean: 10, ...deep },
    { x: -190, y: 200, w: 200, h: 250, lean: 20 }, { x: 230, y: 200, w: 210, h: 290, lean: -24 }, { x: 30, y: 200, w: 290, h: 410, lean: -36, rows: 7 },
  ], { colors: ROCK, rim: '#F2B18470' });
  hopper(g); engine(g);
  chains(g);

  // Hull
  const hull = poly([
    [-480, 0], [480, 0], [480, 280], [396, 280], [386, 262], [250, 262], [236, 276], [60, 276], [44, 252], [-36, 252], [-52, 280], [-260, 280], [-274, 266],
    [-400, 266], [-410, 280], [-480, 280],
  ]);
  g.save(); g.clip(hull);
  g.fillStyle = lin(g, -480, 0, 480, 120, [[0, '#8B7F95'], [0.22, '#5F7092'], [0.6, '#4A5B80'], [1, '#364469']]); g.fillRect(-480, 0, 960, 280);
  g.fillStyle = lin(g, 0, 40, 0, 280, [[0, '#1F284D00'], [1, '#1F284D88']]); g.fillRect(-480, 0, 960, 280);
  plates(g, r);
  g.restore();

  boiler(g, -404, 60, 104, 196);
  furnace(g);
  well(g);
  for (const [x, y, q] of PORT) port(g, x, y, q);
  const p = { body: '#7387A5', lit: '#F2B184', dark: '#3B4A70' };
  pipe(g, [[222, 46], [222, 108], [262, 108], [262, 214], [300, 214]], 18, p);
  pipe(g, [[470, 92], [392, 92], [392, 66], [300, 66], [300, 88]], 14, p);
  pipe(g, [[-330, 236], [-262, 236], [-262, 180]], 16, p);
  for (const [x, y, w, h] of [[213, 70, 18, 7], [253, 140, 18, 7], [340, 58, 7, 16], [430, 84, 7, 16], [-271, 206, 18, 7]]) {
    const f = box(x - 2, y, w + 4, h);
    stroke(g, f, INK, 3);
    slab(g, f, '#8497B2', { lit: '#FFC79A', dark: '#3B4A70', l: 1.6, d: 3 });
  }
  valve(g, 262, 176, 17);
  gauge(g, -404, 116, 19, 0.8); gauge(g, 455, 130, 13, 2.4);

  // Rim beam with rivets, hazard paint at both ends
  const rim = box(-480, 10, 960, 36);
  g.fillStyle = lin(g, -480, 0, 480, 0, [[0, '#C79A8E'], [0.2, '#8192AC'], [0.6, '#667A9B'], [1, '#4F618A']]); g.fill(rim);
  g.save(); g.clip(rim);
  for (const d of [-1, 1]) {
    g.fillStyle = '#F0B04E';
    g.fillRect(d > 0 ? 388 : -480, 10, 92, 36);
    g.fillStyle = '#2A2450';
    for (let i = -1; i < 6; i++) { const x = d > 0 ? 388 + i * 24 : -480 + i * 24; g.fill(poly([[x, 48], [x + 24, 10], [x + 36, 10], [x + 12, 48]])); }
  }
  g.restore();
  g.fillStyle = '#FFD9AC'; g.fillRect(-480, 13, 960, 2); g.fillStyle = '#333F63'; g.fillRect(-480, 38, 960, 3);
  rivets(g, -374, 27, 374, 27, 22, 2.6, '#333F63'); rivets(g, -374.8, 26, 373.2, 26, 22, 1.7, '#C9D0D6');
  g.fillStyle = INK; g.fillRect(-480, 45, 960, 2); for (const x of [-388, 386]) g.fillRect(x, 10, 2, 36);
  g.fillStyle = '#141A3F59'; g.fillRect(-480, 47, 960, 12); g.fillStyle = '#141A3F2B'; g.fillRect(-480, 59, 960, 8);

  innerLine(g, hull, INK, 3);
  edge(g, r, -480, 480, 10);

  // The Breaking went through the rock here as well.
  const path = [[26, 290], [52, 340], [14, 392], [40, 452], [8, 540]];
  g.save(); g.shadowColor = '#FFB04A'; g.shadowBlur = 24 * g.getTransform().a; g.fillStyle = '#FFB94E'; g.fill(bolt(path, new Rng(8), 9)); g.restore();
  g.fillStyle = '#FFF0C0'; g.fill(bolt(path, new Rng(8), 4, 0));
}

/** Plate joints and their rivets: whole clusters on the left, only hints on the right. */
function plates(g, r) {
  for (const [x, y, w, h] of [
    [-480, 48, 62, 90], [-480, 138, 62, 70], [-344, 48, 90, 60], [-336, 108, 76, 100], [-60, 48, 60, 92], [-60, 140, 60, 116], [208, 112, 60, 96], [276, 208, 110, 60],
    [386, 48, 94, 76], [386, 224, 94, 56],
  ]) {
    g.fillStyle = r.chance(0.5) ? '#FFFFFF10' : '#141A3F24'; g.fillRect(x, y, w, h);
    g.fillStyle = '#1F284DB0'; g.fillRect(x, y + h - 2, w, 2); g.fillRect(x + w - 2, y, 2, h);
    g.fillStyle = '#C6A89C70'; g.fillRect(x, y, w - 2, 1.4);
    rivets(g, x + 7, y + 8, x + w - 9, y + 8, 18, 1.6, '#1F284D90'); rivets(g, x + 7, y + h - 9, x + w - 9, y + h - 9, 18, 1.6, '#1F284D90');
  }
}

function boiler(g, x, y, w, h) {
  const tone = { lit: '#FFC79A', dark: '#333F63' }, p = new Path2D(); p.roundRect(x - w / 2, y, w, h, [34, 34, 12, 12]);
  g.fillStyle = '#141A3F50'; g.fill(moved(p, 9, 7));
  slab(g, p, lin(g, x - w / 2, 0, x + w / 2, 0, [[0, '#B58F8E'], [0.35, '#7A8BA8'], [0.75, '#52658A'], [1, '#3D4D74']]), { ...tone, l: 4, d: 14 });
  g.save(); g.clip(p);
  for (const yy of [y + 26, y + 92, y + h - 34]) {
    g.fillStyle = '#3B4A70';
    g.fillRect(x - w, yy, w * 2, 9);
    g.fillStyle = '#E9BFA0';
    g.fillRect(x - w, yy, w * 1.4, 1.8);
    rivets(g, x - w / 2 + 8, yy + 5, x + w / 2 - 8, yy + 5, 14, 1.7, '#C9D0D6');
  }
  g.restore();
  stroke(g, p, alpha(INK, 0.9), 2);
}

function furnace(g) {
  const { x, y, w, h } = FIRE, tone = { lit: '#FFC79A', dark: '#333F63' }, lip = arch(x, y - 14, w + 40, h + 14), hole = arch(x, y, w, h);
  g.fillStyle = '#141A3F50'; g.fill(moved(lip, 9, 7));
  slab(g, lip, lin(g, x - 100, 0, x + 100, 0, [[0, '#A58E92'], [0.5, '#6B7F9F'], [1, '#4A5C80']]), { ...tone, l: 4, d: 10 });
  for (let i = 0; i < 11; i++) {
    const a = PI + (i + 0.5) / 11 * PI, rx = (w + 20) / 2, yy = y + w * 0.4 + sin(a) * w * 0.44;
    g.fillStyle = INK;
    g.fill(disc(x + cos(a) * rx, yy, 3.4));
    g.fillStyle = '#D9D3D0';
    g.fill(disc(x + cos(a) * rx - 0.8, yy - 0.8, 2));
  }
  stroke(g, lip, alpha(INK, 0.9), 2);
  g.fillStyle = rad(g, x, y + h - 16, 0, h * 1.1, [[0, '#FFEFB0'], [0.28, '#FFC05A'], [0.62, '#F0702F'], [1, '#7A2440']]); g.fill(hole);
  band(g, hole, 10, 10, '#5A1E44C0');
  stroke(g, hole, INK, 2.4);
  // Doors stand open on both sides
  for (const d of [-1, 1]) {
    const q = poly([[x + d * (w / 2 + 2), y + 52], [x + d * (w / 2 + 30), y + 42], [x + d * (w / 2 + 30), y + h - 4], [x + d * (w / 2 + 2), y + h - 12]]);
    slab(g, q, d < 0 ? '#8C8398' : '#5A6C8F', { lit: d < 0 ? '#FFC79A' : '#FF9A5A', dark: '#333F63', l: 2.6, d: 5 });
    stroke(g, q, INK, 2);
    rivets(g, x + d * (w / 2 + 17), y + 60, x + d * (w / 2 + 17), y + h - 22, 18, 2, '#1F284D');
  }
  const sill = poly([[x - w / 2 - 24, y + h - 2], [x + w / 2 + 24, y + h - 2], [x + w / 2 + 16, y + h + 12], [x - w / 2 - 16, y + h + 12]]);
  slab(g, sill, '#8192AC', { lit: '#FFD9AC', dark: '#333F63', l: 2.4, d: 5 });
  stroke(g, sill, INK, 2);
}

/** Where the gears run. The bars in front of them are a sprite of their own. */
function well(g) {
  const p = box(4, 68, 200, 160);
  g.fillStyle = '#8192AC'; g.fill(box(-2, 62, 212, 172)); band(g, box(-2, 62, 212, 172), 2.4, 2.4, '#F2B184'); stroke(g, box(-2, 62, 212, 172), INK, 2);
  g.fillStyle = lin(g, 0, 68, 0, 228, [[0, '#171C40'], [1, '#2C2A54']]);
  g.fill(p);
  g.fillStyle = rad(g, 4, 210, 0, 170, [[0, '#FF7A3466'], [1, '#FF7A3400']]);
  g.fill(p);
  stroke(g, p, INK, 2);
}

function paintLattice(g) {
  const bars = new Path2D(); for (const [a, b, c, d] of [[4, 68, 72, 228], [72, 228, 138, 68], [138, 68, 204, 228]]) { bars.moveTo(a, b); bars.lineTo(c, d); }
  g.save(); g.beginPath(); g.rect(4, 68, 200, 160); g.clip();
  stroke(g, bars, INK, 13); stroke(g, bars, '#52658A', 8); g.translate(-1.6, -1.6); stroke(g, bars, '#8FA0B8', 2);
  g.restore();
  for (const [x, y] of [[72, 222], [138, 74], [8, 74], [200, 222]]) {
    const n = poly([[x - 13, y - 8], [x + 13, y - 8], [x + 9, y + 8], [x - 9, y + 8]]);
    stroke(g, n, INK, 3);
    slab(g, n, '#667A9B', { lit: '#F2B184', dark: '#333F63', l: 1.8, d: 3 });
  }
}

function paintGear(g, r, teeth) {
  const step = TAU / teeth, pts = [];
  for (let i = 0; i < teeth; i++) {
    for (const [k, q] of [[-0.3, 1], [-0.2, 1.2], [0.2, 1.2], [0.3, 1]]) pts.push([cos((i + k) * step) * r * q, sin((i + k) * step) * r * q]);
  }
  const p = poly(pts);
  stroke(g, p, INK, 5); g.fillStyle = '#B07A62'; g.fill(p);
  stroke(g, disc(0, 0, r * 0.84), '#8A5560', 2.4);
  g.fillStyle = '#4A3356'; for (let i = 0; i < 5; i++) g.fill(disc(cos(i / 5 * TAU) * r * 0.55, sin(i / 5 * TAU) * r * 0.55, r * 0.2));
  g.fillStyle = '#E9A06C'; g.fill(disc(0, 0, r * 0.2)); g.fillStyle = INK; g.fill(disc(0, 0, r * 0.09));
}

/** Light does not turn with the wheel: it lies on top as a fixed sheet. */
function paintGearShade(g) {
  const p = disc(0, 0, 50); band(g, p, -16, -13, '#33205A59'); band(g, p, 3.4, 3.4, '#FFC48A8C');
}

function port(g, x, y, r) {
  const tone = { lit: '#F2B184', dark: '#333F63' };
  g.fillStyle = '#141A3F50'; g.fill(disc(x + 6, y + 6, r + 10));
  slab(g, disc(x, y, r + 10), '#6B7F9F', { ...tone, l: 3, d: 7 }); stroke(g, disc(x, y, r + 10), INK, 2);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.2; g.fillStyle = '#D9D3D0'; g.fill(disc(x + cos(a) * (r + 5), y + sin(a) * (r + 5), 1.9)); }
  const hole = disc(x, y, r);
  g.fillStyle = rad(g, x, y + r * 0.4, 0, r * 1.5, [[0, '#FFE7A0'], [0.4, '#FF9C42'], [1, '#8A2C40']]);
  g.fill(hole);
  band(g, hole, 5, 6, '#5A1E44A0');
  g.save(); g.clip(hole); g.fillStyle = INK; for (let i = -2; i <= 2; i++) g.fillRect(x + i * r * 0.4 - 2, y - r, 4, r * 2); g.restore();
  stroke(g, hole, INK, 2.4);
}

function valve(g, x, y, r) {
  stroke(g, disc(x, y, r), INK, 8);
  stroke(g, disc(x, y, r), '#C9543F', 4.6);
  g.strokeStyle = INK;
  g.lineWidth = 6;
  g.beginPath();
  for (let i = 0; i < 3; i++) { const a = i / 3 * PI + 0.4; g.moveTo(x - cos(a) * r, y - sin(a) * r); g.lineTo(x + cos(a) * r, y + sin(a) * r); }
  g.stroke();
  g.strokeStyle = '#C9543F';
  g.lineWidth = 3;
  g.stroke();
  g.fillStyle = INK; g.fill(disc(x, y, 5.4)); g.fillStyle = '#FFC79A'; g.fill(disc(x - 0.8, y - 0.8, 3));
  g.strokeStyle = '#FF9A72'; g.lineWidth = 1.6; g.beginPath(); g.arc(x - 0.6, y - 0.6, r, PI * 0.9, PI * 1.5); g.stroke();
}

function gauge(g, x, y, r, at) {
  stroke(g, disc(x, y, r), INK, 4);
  slab(g, disc(x, y, r), '#A58E92', { lit: '#FFD9AC', dark: '#333F63', l: 2, d: 4 });
  g.fillStyle = '#EFE3CC';
  g.fill(disc(x, y, r * 0.74));
  g.strokeStyle = '#C9543F'; g.lineWidth = r * 0.16; g.beginPath(); g.arc(x, y, r * 0.58, -0.4, 0.7); g.stroke();
  g.strokeStyle = INK;
  g.lineWidth = 1.8;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + cos(at + PI) * r * 0.6, y + sin(at + PI) * r * 0.6);
  g.stroke();
  g.fillStyle = INK;
  g.fill(disc(x, y, 2));
}

function hopper(g) {
  const { x, y } = SPOUT, tone = { lit: '#F2B184', dark: '#29335A' },
    p = poly([[x - 92, 250], [x + 92, 250], [x + 84, 296], [x + 28, y - 34], [x + 24, y - 8], [x - 24, y - 8], [x - 28, y - 34], [x - 84, 296]]);
  stroke(g, p, INK, 6); slab(g, p, lin(g, x - 90, 0, x + 90, 0, [[0, '#A58E92'], [0.4, '#5F7092'], [1, '#364469']]), { ...tone, l: 4, d: 15 });
  g.fillStyle = '#29335A'; g.fillRect(x - 84, 292, 168, 5); g.fillRect(x - 27, y - 36, 54, 4); rivets(g, x - 72, 284, x + 72, 284, 18, 2, '#C9D0D6');
  stroke(g, poly([[x - 40, 300], [x - 12, y - 36]], false), '#29335A', 2); stroke(g, poly([[x + 40, 300], [x + 12, y - 36]], false), '#29335A', 2);
  const m = poly([[x - 28, y - 10], [x + 28, y - 10], [x + 22, y + 6], [x - 22, y + 6]]);
  stroke(g, m, INK, 5);
  slab(g, m, '#FF8E3E', { lit: '#FFE08A', dark: '#B8402F', l: 3, d: 6 });
}

function engine(g) {
  const x = 392, tone = { lit: '#E0A287', dark: '#29335A' }, neck = box(x - 44, 258, 88, 40),
    bell = curve([[x - 40, 292], [x - 48, 326], [x - 74, 366], [x - 82, 388], [x + 82, 388], [x + 74, 366], [x + 48, 326], [x + 40, 292]]);
  for (const q of [neck, bell]) {
    stroke(g, q, INK, 6);
    slab(g, q, lin(g, x - 80, 0, x + 80, 0, [[0, '#8C8398'], [0.35, '#5F7092'], [1, '#303D64']]), { ...tone, l: 4, d: 14 });
  }
  g.save();
  g.clip(bell);
  for (const y of [318, 344, 366]) { g.fillStyle = '#29335A'; g.fillRect(x - 100, y, 200, 5); g.fillStyle = '#B99A93'; g.fillRect(x - 100, y, 120, 1.6); }
  g.restore();
  const m = disc(x, 388, 80, 13);
  stroke(g, m, INK, 5);
  g.fillStyle = lin(g, 0, 374, 0, 402, [[0, '#FF8A3C'], [1, '#FFD27A']]);
  g.fill(m);
  g.fillStyle = '#FFF0C0';
  g.fill(disc(x, 391, 46, 6));
}

/** Two chains with their hooks, and one that holds the rock. */
function chains(g) {
  const link = (x, y, a, s) => {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    const q = new Path2D();
    q.roundRect(-s * 0.42, -s * 0.72, s * 0.84, s * 1.44, s * 0.4);
    stroke(g, q, INK, s * 0.62);
    stroke(g, q, '#7387A5', s * 0.3);
    g.restore();
  };
  const run = (pts, s) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a, b] = [pts[i], pts[i + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(d / (s * 1.15)), q = atan2(b[1] - a[1], b[0] - a[0]) + PI / 2;
      for (let k = 0; k < n; k++) link(lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n), q, s);
    }
  };
  run([[-240, 262], [-170, 330], [-60, 372], [60, 376], [180, 336], [262, 262]], 10);
  run([[-462, 280], [-462, 400]], 9); run([[462, 280], [462, 346]], 9);
  for (const [x, y] of [[-462, 400], [462, 346]]) {
    g.lineCap = 'round';
    const h = new Path2D();
    h.moveTo(x, y);
    h.lineTo(x, y + 12);
    h.arc(x - 3, y + 24, 11, -1.3, 2.7);
    stroke(g, h, INK, 10);
    stroke(g, h, '#8497B2', 5.4);
    g.lineCap = 'butt';
  }
}

/** On the far side of the deck: barrels, a railing, the post of a wind sock. */
function behindTheEdge(g, r) {
  const tone = { body: '#5F7396', lit: '#CBA99B', dark: '#455679' };
  sheet(g, s => {
    for (const [x0, x1] of [[-400, -292], [300, 404]]) {
      for (let x = x0; x <= x1; x += 34) slab(s, box(x - 2, -40, 4, 42), tone.body, { ...tone, l: 1.2, d: 1.8 });
      for (const y of [-42, -24]) slab(s, box(x0 - 4, y, x1 - x0 + 10, 4.6), tone.body, { ...tone, l: 1.5, d: 2 });
    }
    for (const [x, y, w, h] of [[-268, 0, 34, 42], [-232, 0, 30, 34], [272, 0, 32, 40]]) {
      const p = new Path2D();
      p.roundRect(x - w / 2, y - h, w, h + 4, 5);
      slab(s, p, tone.body, { ...tone, l: 2.4, d: 8 });
      s.fillStyle = tone.dark;
      s.fillRect(x - w / 2, y - h * 0.72, w, 3);
      s.fillRect(x - w / 2, y - h * 0.34, w, 3);
    }
    slab(s, box(463, -66, 6, 70), tone.body, { ...tone, l: 1.8, d: 2.6 });
  }, { tone: s => { s.fillStyle = `${HAZE}4D`; s.fillRect(-600, -200, 1200, 210); } });
  paintLamp(g, LAMPS[1][0], LAMPS[1][1]);
}

// ── Fire, wind and water ──────────────────────────────────────────────────────────────────────────────────────────────

/** All additive light on the shard in one go. */
function glows(ctx, v) {
  const { heat } = v.s.air, { t } = v, { x, y } = FIRE;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.39 + 0.1 * sin(t * 0.15 + 2) + 0.07 * sin(t * 0.37); put(ctx, heat, x, y + 85, 300, 290);
  for (const [px, py, r] of PORT) { ctx.globalAlpha = 0.3 + 0.16 * sin(t * 0.11 + px); put(ctx, heat, px, py, r * 4, r * 4); }
  ctx.globalAlpha = 0.4 + 0.12 * sin(t * 0.21); put(ctx, heat, 392, 405, 260, 110);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

function paintDrop(g) {
  g.fillStyle = EMBER;
  g.fill(curve([[0, -15], [4, -2], [6.4, 4], [0, 11], [-6.4, 4], [-4, -2]]));
  g.fillStyle = '#FFF0C0';
  g.fill(disc(-1, 4, 2.4, 3));
}

/** Liquid metal leaves the hopper drop by drop, and throws sparks. */
function drip(ctx, s, t) {
  const { x, y } = SPOUT;
  for (let i = 0; i < 2; i++) {
    const u = (t + i * 47) % 94, q = u < 30 ? u / 30 : 1, yy = y + 8 + (u < 30 ? 0 : 0.21 * (u - 30) ** 2);
    if (yy < 850) put(ctx, s.drop, x, yy, 16 * q, 28 * q);
  }
  for (let i = 0; i < 8; i++) {
    const u = (t * 1.2 + i * 13) % 40, a = -0.4 - (i % 5) * 0.55, sp = 1.6 + (i % 3) * 0.7, d = 9 * (1 - u / 40);
    put(ctx, s.kite2, x + cos(a) * sp * u, y + 4 + sin(a) * sp * u + 0.07 * u * u, d, d);
  }
}

/** Where the socks hang, how long they are, and an offset so that they do not flap in step. */
const SOCKS = [[-488, -254, 78, 0], [466, -64, 66, 31], [BEAM.x1 - 6, BEAM.y + 8, 90, 57]];
const LAMPS = [[-446, -278], [466, -72]];
const CUFFS = ['cuff0', 'cuff1', 'cuff2', 'cuff3', 'cuff4'];

/** One ring of a wind sock, 17 long, pointing along +x. Each is narrower than the one before. */
function paintCuff(g, i) {
  const r = q => lerp(13.4, 5.6, q / 5), p = poly([[0, -r(i)], [17.6, -r(i + 1)], [17.6, r(i + 1)], [0, r(i)]]);
  stroke(g, p, INK, 4.4);
  g.fillStyle = i % 2 ? '#FBE6C4' : '#F0703C'; g.fill(p);
  g.save(); g.clip(p); g.fillStyle = i % 2 ? '#C9A79A' : '#B8443F'; g.fill(poly([[0, r(i) * 0.25], [18, r(i + 1) * 0.25], [18, 20], [0, 20]])); g.restore();
}

/** A wind sock in five rings. It hangs in still air, lifts with the wind, and swings through the vertical when the wind turns. */
function sock(ctx, s, x, y, l, t, w) {
  const pull = min(1, abs(w)), aim = atan2(0.7 * (1 - pull) ** 1.5 + 0.07, w + 0.16 * (1 - pull)), k = l / 85;
  let px = x, py = y;
  for (let i = 0; i < 5; i++) {
    const a = aim + sin(t * (0.09 + 0.22 * pull) - i * 0.85) * (0.07 + 0.11 * pull) * (i + 1) * 0.55;
    stamp(ctx, s[CUFFS[i]], px, py, a, k);
    px += cos(a) * 17 * k; py += sin(a) * 17 * k;
  }
}

function paintLamp(g, x, y) {
  g.fillStyle = INK;
  g.fillRect(x - 9, y - 1, 18, 5);
  g.fill(arc(x, y, 8.6));
  g.fillStyle = '#8C4A4A';
  g.fill(arc(x, y - 0.6, 6));
  g.fillStyle = '#C98272';
  g.fill(disc(x - 2, y - 3.4, 1.6, 1.2));
}
const arc = (x, y, r) => { const p = new Path2D(); p.arc(x, y, r, PI, 0); p.closePath(); return p; };
function paintAlarm(g) {
  g.fillStyle = rad(g, 0, -3, 0, 46, [[0, '#FFD27AFF'], [0.12, '#FFB45CC0'], [0.4, '#FF8A3C50'], [1, '#FF6A2A00']]);
  g.fillRect(-46, -46, 92, 92);
  g.fillStyle = '#FFE9B4';
  g.fill(arc(0, -0.6, 6));
}

/** A handful of streaks that fall together. Rain is made of these: one sprite for seven streaks. */
const CLUMPS = ['clump0', 'clump1', 'clump2'], CLUMP = { w: 210, h: 170 };
function paintClump(g, i) {
  const r = new Rng(70 + i);
  for (let k = 0; k < 7; k++) {
    const x = r.range(6, CLUMP.w - 6), y = r.range(4, CLUMP.h - 46), l = r.range(18, 40), w = r.range(0.9, 1.6);
    g.fillStyle = lin(g, 0, y, 0, y + l, [[0, '#D5E3F000'], [1, '#D5E3F0']]);
    g.fillRect(x, y, w, l);
  }
}

/** Rain, slanted by the wind. Uses the clumps from..from + n of the field, so that the sheets behind and before the fighters differ. */
function rain(ctx, v, cam, p, from, n, size, opacity) {
  const { rain: f, air } = v.s, { t } = v, W = 1780, H = 1180, lean = -0.16 + v.gust * 0.85, a = -Math.atan(lean), c = cos(a), s = sin(a), fall = 15 + 9 * size;
  // The whole frame is turned, so that in it the rain falls straight down.
  const mx = cam.x * p * cam.zoom, my = cam.y * p * cam.zoom, ox = c * mx + s * my, oy = -s * mx + c * my;
  pin(ctx); frame(ctx, VIEW_W / 2, VIEW_H / 2, a);
  ctx.globalAlpha = opacity;
  for (let i = 0; i < n; i++) {
    const j = (from + i) * 5, w = CLUMP.w * size, h = CLUMP.h * size;
    let x = f[j] * W - ox, y = f[j + 1] * H + t * fall * (0.9 + 0.2 * f[j + 2]) - oy;
    x = ((x % W) + W) % W - W / 2; y = ((y % H) + H) % H - H / 2;
    put(ctx, air[CLUMPS[i % 3]], x, y, w, h);
  }
  ctx.globalAlpha = 1;
  unpin(ctx);
}

function paintBurst(g, u) {
  g.fillStyle = '#E9F2FA';
  const d = 2 + u * 5, e = u * 8 - u * u * 5, q = 1.5 * (1 - u * 0.6);
  for (const k of [-1, 1]) g.fill(disc(k * d, -e - 1, q));
  if (u < 0.5) g.fillRect(-3, -1.4, 6, 1.6);
}

/** Drops that burst on the deck and on both platforms. */
function splashes(ctx, s, t, gx, gy, lx, ly) {
  ctx.globalAlpha = 0.75;
  for (let i = 0; i < 18; i++) {
    const c = t / 9 + i * 0.377, k = floor(c), h = (k * 0.7548776 + i * 0.5698402) % 1, on = i % 9, step = floor((c - k) * 3);
    const x = on === 7 ? gx - 106 + h * 212 : on === 8 ? lx - 96 + h * 192 : -474 + h * 948, y = on === 7 ? gy : on === 8 ? ly : 0;
    blitAt(ctx, step === 0 ? s.burst0 : step === 1 ? s.burst1 : s.burst2, x, y);
  }
  ctx.globalAlpha = 1;
}

function paintSliver(g) {
  g.fillStyle = '#EEF5FA';
  const p = new Path2D();
  p.moveTo(100, 0);
  p.quadraticCurveTo(40, -7, -100, -5);
  p.quadraticCurveTo(40, 2, 100, 0);
  p.closePath();
  g.fill(p);
}

/** Slivers of torn paper racing across the screen while the gust blows. */
function streaks(ctx, v) {
  const force = abs(v.gust);
  if (force < 0.06) return;
  const { dust: f, bits } = v.s, n = f.length / 5, W = VIEW_W + 700, dir = v.gust > 0 ? 1 : -1;
  pin(ctx);
  ctx.globalAlpha = min(1, force) * 0.5;
  for (let i = 0; i < n; i++) {
    const j = i * 5, x = f[j] * W + v.drift * (26 + f[j + 2] * 16);
    stamp(ctx, bits.sliver, ((x % W) + W) % W - 350, 110 + f[j + 1] * 560 + sin(v.t * 0.05 + i * 2) * 14, 0, dir * (0.6 + f[j + 3] * 1.2) * force, 0.6 + f[j + 4] * 0.9);
  }
  ctx.globalAlpha = 1;
  unpin(ctx);
}

// ── Foreground ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A dark valve and a tangle of pipes. */
function paintCorner(g, w, h, seed) {
  const r = new Rng(seed), dark = { body: '#232A52', lit: '#6E80A0', dark: '#171C40' };
  pipe(g, [[-10, h * 0.5], [w * 0.2, h * 0.5], [w * 0.2, h * 0.82], [w * 0.66, h * 0.82], [w * 0.66, h + 10]], 24, dark, '#10142F');
  pipe(g, [[w * 0.06, h + 10], [w * 0.06, h * 0.22], [w * 0.16, h * 0.22], [w * 0.16, h * 0.1]], 15, dark, '#10142F');
  for (const [x, y, a, b] of [[w * 0.2 - 16, h * 0.62, 32, 10], [w * 0.4, h * 0.82 - 16, 10, 32], [w * 0.06 - 11, h * 0.4, 22, 8]]) {
    slab(g, box(x, y, a, b), '#2E3860', { lit: '#7D90AC', dark: '#171C40', l: 2, d: 3 });
  }
  const x = w * 0.36, y = h * 0.52, R = h * 0.17;
  g.fillStyle = '#171C40'; g.fillRect(x - 4, y, 8, h * 0.3);
  stroke(g, disc(x, y, R, R * 0.36), '#171C40', 12); stroke(g, disc(x, y, R, R * 0.36), '#2E3860', 7.6); stroke(g, disc(x - 1, y - 1.6, R, R * 0.36), '#7D90AC', 1.6);
  g.fillStyle = '#171C40';
  for (let i = 0; i < 3; i++) {
    const cx = w * (0.8 + i * 0.07), l = h * r.range(0.16, 0.34);
    g.fill(poly([[cx - 5, h], [cx - 3, h - l], [cx + 3, h - l - 8], [cx + 6, h]]));
  }
}
