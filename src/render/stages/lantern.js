// Lantern Bridge. A night market on floating islands, in red and violet.
// Light: the Great Lantern in the upper left. Stalls, strings of lanterns and windows only add small warm accents, gathered in clusters.
//
// The rope bridge has no state of its own: its whole collapse (shaking, snapping, swinging against the island, being winched back up plank by plank)
// is a function of the ticks since the first crack. A plank only has a bright top while it can be stood on.
import { BRIDGE } from '../../data/stages/lantern.js';
import { blitAt, frame, kites, line, moteField, motes, pin, put, stamp, unpin } from './live.js';
import { VIEW_H, VIEW_W } from '../camera.js';
import { enterLayer, layerZoom } from './parallax.js';
import {
  INK, PAPER, TAU, Rng, alpha, band, blit, blocks, bolt, box, cloud, crags, curve, cut, disc, innerLine, lerp, lin, mix, moved,
  poly, rad, sheet, slab, smooth, stroke, vine,
} from './paint.js';

const { sin, cos, PI, abs, min, max, floor, exp, round } = Math;

const SKY = 0.05, GREAT = 0.08, FAR = 0.14, MID = 0.42;
const MOONLET = { x: -292, y: -176 };            // the Great Lantern
const STONE = ['#2A1C4E', '#3D2864', '#59397A', '#7F5089', '#AE718E', '#E6A28C'];
const WARM = '#FFC877', HAZE = '#B8627F';

export default {
  light: { key: '#FFD19A', ambient: '#7B539F', rim: '#B59CFF' },
  thumb: { x: -40, y: -130, zoom: 0.6 },

  paint(b) {
    return {
      sky: b.layer(SKY, 1, paintSky, { opaque: true }),
      far: b.layer(FAR, 1.2, paintFar, { y0: -300, y1: 360 }),
      great: b.sprite(-130, -150, 130, 190, 1.4, paintGreat),
      marketL: b.sprite(-1090, -300, -440, 330, 1.2, g => paintMarket(g, 'left')),
      marketR: b.sprite(440, -300, 1090, 330, 1.2, g => paintMarket(g, 'right')),
      mist: b.layer(MID, 1, paintMist, { y0: 88 }),
      west: b.sprite(-940, -120, -290, 640, 1.5, paintWest, { half: true }),
      east: b.sprite(290, -120, 940, 640, 1.5, paintEast, { half: true }),
      raft: b.sprite(-140, -8, 140, 76, 2, paintRaft, { half: true }),
      floor: b.sprite(-HANG - 6, -6, HANG + 6, 44, 2, paintFloor, { half: true }),
      // Everything that hangs, flies or cheers. Lanterns carry their own glow, so no blend mode has to change.
      bits: b.atlas(2, {
        ...Object.fromEntries(LAMPS.map(([w, h, colors], i) => [`lamp${i}`, [-30, -24, 30, h + 26, g => paintLamp(g, w, h, colors, i, true)]])),
        ...Object.fromEntries(BALLOONS.map(([, , w, h, colors], i) => [`balloon${i}`, [-w - 8, -22, w + 8, h + 44, g => paintBalloon(g, w, h, colors, i)]])),
        ...Object.fromEntries(CROWD.flatMap((kind, i) => [0, 1].map(up => [`guest${i}${up}`, [-24, -70, 24, 6, g => paintGuest(g, kind, up)]]))),
        plank: [-17, -3, 17, 15, g => paintPlank(g, false)], bright: [-17, -3, 17, 15, g => paintPlank(g, true)],
        board: [-33, -7, 33, 7, paintBoard], chip0: [-18, -8, 18, 8, g => paintChip(g, 14, 4)], chip1: [-10, -5, 10, 5, g => paintChip(g, 7, 2.4)], cord: [-3, -3, L + 3, 3, paintCord],
        rail: [-348, -74, 348, 14, paintRail], poleS: [-15, -226, 15, 3, g => paintPole(g, 214)], poleL: [-15, -252, 15, 3, g => paintPole(g, 240)],
        ...kites('#FFB97A'),
      }),
      ropes: b.atlas(1, { near: [0, -6, 500, 66, g => paintRope(g, 486, -26, 58)], far: [0, -6, 950, 100, g => paintRope(g, 940, -14, 92)] }, { tooth: 0 }),
      air: b.atlas(1, {
        glow: [-32, -32, 32, 32, g => { g.fillStyle = rad(g, 0, 0, 0, 32, [[0, '#FFC46AC0'], [0.3, '#FF9A4A60'], [1, '#FF7A4400']]); g.fillRect(-32, -32, 64, 64); }],
        steam: [-20, -60, 20, 2, paintSteam],
      }, { tooth: 0 }),
      left: b.sprite(0, 0, 230, 180, 1.25, g => paintCorner(g, 230, 180, 4)),
      right: b.sprite(0, 0, 190, 150, 1.25, g => { g.translate(190, 0); g.scale(-1, 1); paintCorner(g, 190, 150, 9); }),
      confetti: moteField(30, 41),
      floaters: moteField(15, 42),
    };
  },

  back(ctx, v, cam) {
    const { s, t } = v;
    enterLayer(ctx, cam, SKY);
    blit(ctx, s.sky);
    ctx.restore();

    enterLayer(ctx, cam, GREAT);
    greatLantern(ctx, v);
    ctx.restore();

    enterLayer(ctx, cam, FAR);
    blit(ctx, s.far);
    ctx.restore();
    floaters(ctx, v, cam);

    enterLayer(ctx, cam, MID);
    guests(ctx, v, GUESTS_BACK);
    blit(ctx, s.marketL);
    blit(ctx, s.marketR);
    guests(ctx, v, GUESTS_FRONT);
    stallLights(ctx, v);
    festoon(ctx, v, s.ropes.far, -470, -172, 940, -14, 92, 11, 0.9, 0);
    blit(ctx, s.mist);
    ctx.restore();

    if (!v.low) {
      ctx.globalAlpha = 0.8;
      motes(ctx, s.bits, s.confetti, cam, t, { p0: 0.45, p1: 0.95, vx: -0.22, vy: 0.34, sway: 60, size: 3.4, spin: 0.05 });
      ctx.globalAlpha = 1;
    }
  },

  stage(ctx, v, cam) {
    const { s, t } = v, px = cam.zoom * v.px;
    blitAt(ctx, s.bits.poleS, -872, 0); blitAt(ctx, s.bits.poleL, -386, 0); blitAt(ctx, s.bits.poleL, 386, 0); blitAt(ctx, s.bits.poleS, 872, 0);
    festoon(ctx, v, s.ropes.near, -872, -206, 486, -26, 58, 6, 1.25, 1);
    festoon(ctx, v, s.ropes.near, 386, -232, 486, 26, 58, 6, 1.25, 2);
    raft(ctx, v, px);
    const tb = collapse(v);
    rail(ctx, v, tb);
    blit(ctx, s.west, px);
    blit(ctx, s.east, px);
    pin(ctx);
    for (const [x, y, l, kind, k] of UNDER) hangingLamp(ctx, v, x, y, l, kind, 1.3, k);
    unpin(ctx);
    if (tb < 0) blit(ctx, s.floor, px); else brokenBridge(ctx, v, tb);
    repaired(ctx, v, tb);
    if (!v.low) steam(ctx, s.air.steam, t);
  },

  front(ctx, v, cam) {
    v.corners(ctx, cam, v.s.left, v.s.right);
  },
};

// ── Sky ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

function paintSky(g, b) {
  const r = new Rng(101), w = b.x1 - b.x0, h = b.y1 - b.y0, all = () => g.fillRect(b.x0, b.y0, w, h);
  g.fillStyle = lin(g, 0, -400, 0, 390, [[0, '#35286A'], [0.24, '#523580'], [0.42, '#85477F'], [0.55, '#C06A7C'], [0.63, '#B05C7E'], [1, '#4A2C70']]); all();
  g.fillStyle = rad(g, MOONLET.x, MOONLET.y, 0, 560, [[0, '#FFB070C0'], [0.25, '#F0826A70'], [0.6, '#C75C7C28'], [1, '#C75C7C00']]); all();

  // Stars, few and small
  g.fillStyle = '#F7DDE6';
  for (let i = 0; i < 70; i++) {
    const x = r.range(b.x0, b.x1), y = b.y0 + r.next() ** 1.6 * 260, s = r.range(0.8, 2);
    g.globalAlpha = r.range(0.15, 0.5);
    g.beginPath();
    g.moveTo(x, y - s * 1.6);
    g.lineTo(x + s, y);
    g.lineTo(x, y + s * 1.6);
    g.lineTo(x - s, y);
    g.fill();
  }
  g.globalAlpha = 1;

  // Long clouds with rolled ends, cut from one strip of paper each
  const roll = (x, y, l, d, tone) => {
    const p = new Path2D(), s = d;
    p.moveTo(x - l / 2, y);
    p.bezierCurveTo(x - l / 2 - s * 1.6, y, x - l / 2 - s * 1.6, y - s * 1.9, x - l / 2, y - s * 1.9);
    p.bezierCurveTo(x - l / 2 + s * 1.2, y - s * 1.9, x - l / 2 + s * 1.1, y - s * 0.9, x - l / 2 + s * 2, y - s);
    p.lineTo(x - l * 0.08, y - s);
    p.bezierCurveTo(x, y - s, x - s * 0.4, y - s * 2.3, x + s * 1.1, y - s * 2.3);
    p.bezierCurveTo(x + s * 2.6, y - s * 2.3, x + s * 2, y - s, x + s * 3, y - s);
    p.lineTo(x + l * 0.36, y - s);
    p.bezierCurveTo(x + l / 2 + s, y - s, x + l / 2 + s, y, x + l * 0.4, y);
    p.closePath();
    g.fillStyle = tone[0]; g.fill(p); band(g, p, 0, d * 0.22, tone[1]); band(g, p, 0, -d * 0.4, tone[2]);
  };
  for (const [x, y, l, d, k] of [
    [-520, -238, 260, 13, 0.9], [-60, -292, 300, 12, 0.6], [330, -250, 340, 15, 0.35], [560, -186, 280, 12, 0.3], [150, -196, 250, 10, 0.45],
    [-560, -120, 280, 12, 0.8], [60, -118, 240, 8, 0.5], [420, -108, 330, 11, 0.35], [-130, -62, 320, 8, 0.6], [620, -60, 260, 9, 0.4],
  ]) {
    g.globalAlpha = 0.85; roll(x, y, l, d, [mix('#6B4389', '#C66F78', k), mix('#8F5C97', '#F6B48A', k), mix('#533679', '#A0557A', k)]); g.globalAlpha = 1;
  }

  // The skyline of the old town, only paper and haze
  for (const [y, color, lit, size, seed] of [[64, '#A5587F', '#CF7F83', 30, 3], [84, '#8C4A7F', '#B96B82', 44, 9]]) {
    const q = new Rng(seed), p = new Path2D(); p.moveTo(b.x0 - 20, 420); let x = b.x0 - 20; p.lineTo(x, y);
    while (x < b.x1 + 40) {
      const bw = size * q.range(0.6, 1.5), bh = size * q.range(0.3, 1.9);
      p.lineTo(x, y - bh);
      p.lineTo(x - size * 0.12, y - bh);
      p.lineTo(x + bw * 0.3, y - bh - size * 0.34);
      p.lineTo(x + bw * 0.7, y - bh - size * 0.34);
      p.lineTo(x + bw + size * 0.12, y - bh);
      p.lineTo(x + bw, y - bh);
      if (q.chance(0.4)) { p.lineTo(x + bw, y - bh * 0.5); }
      x += bw; p.lineTo(x, y - size * 0.15); x += size * q.range(0.05, 0.5); p.lineTo(x, y - size * 0.15);
    }
    p.lineTo(b.x1 + 40, 420); p.closePath();
    g.fillStyle = color; g.fill(p); band(g, p, 1.4, 1.2, lit);
    g.fillStyle = '#FFCB86';
    for (let i = 0; i < 120; i++) { g.globalAlpha = q.range(0.35, 0.9); g.fillRect(q.range(b.x0, b.x1), y - size * q.range(0.05, 0.9) + 4, 1.8, 2.6); }
    g.globalAlpha = 1;
  }
  g.fillStyle = lin(g, 0, 40, 0, 250, [[0, '#B05C7E00'], [0.4, '#8A4A80C0'], [1, '#4A2C70']]); g.fillRect(b.x0, 40, w, 400);
}

// ── Far islands ───────────────────────────────────────────────────────────────────────────────────────────────────────

const FAR_TONE = { body: '#84497F', lit: '#E79A86', dark: '#613A78' };

/** A house of folded paper: every storey a little smaller, every roof with its corners turned up. */
function house(g, r, x, y, w, storeys, tone, windows, roofTone = tone) {
  let yy = y, ww = w;
  for (let i = 0; i < storeys; i++) {
    const h = ww * r.range(0.42, 0.58);
    slab(g, box(x - ww / 2, yy - h, ww, h + 1), tone.body, { lit: tone.lit, dark: tone.dark, l: max(1, w * 0.03), d: ww * 0.28 });
    const n = max(1, round(ww / (w * 0.26)));
    for (let k = 0; k < n; k++) if (r.chance(0.8)) {
      const cw = ww / n;
      g.fillStyle = windows;
      g.globalAlpha = r.range(0.65, 1);
      g.fillRect(x - ww / 2 + cw * (k + 0.28), yy - h * 0.66, cw * 0.44, h * 0.4);
      g.globalAlpha = 1;
    }
    yy -= h;
    const o = ww * 0.26, rh = ww * 0.3, p = new Path2D();
    p.moveTo(x - ww / 2 - o, yy - rh * 0.34);
    p.quadraticCurveTo(x - ww / 2, yy - rh * 0.02, x - ww * 0.2, yy - rh);
    p.lineTo(x + ww * 0.2, yy - rh);
    p.quadraticCurveTo(x + ww / 2, yy - rh * 0.02, x + ww / 2 + o, yy - rh * 0.34);
    p.lineTo(x + ww / 2 + o * 0.5, yy + 1.5);
    p.lineTo(x - ww / 2 - o * 0.5, yy + 1.5);
    p.closePath();
    slab(g, p, roofTone.roof ?? mix(roofTone.body, '#C0505A', 0.4), { lit: tone.lit, dark: tone.dark, l: max(1.1, w * 0.035), d: ww * 0.26 });
    yy -= rh; ww *= r.range(0.62, 0.74);
  }
  g.fillStyle = tone.dark; g.fillRect(x - 1, yy - w * 0.22, 2, w * 0.22); g.fill(disc(x, yy - w * 0.22, w * 0.04));
}

function paintFar(g, b) {
  const r = new Rng(107), w = b.x1 - b.x0, rock = ['#573472', '#6B3F7B', '#834C80', '#A16182', '#CC8386'];
  sheet(g, s => {
    for (const [x, y, iw, ih] of [[-640, 40, 220, 100], [-100, -34, 130, 74], [130, 52, 300, 120], [440, -46, 200, 100], [690, 64, 240, 100], [-420, 74, 180, 70]]) {
      crags(
        s, r,
        [
          { x: x - iw * 0.22, y, w: iw * 0.5, h: ih * 0.7, rows: 4 }, { x: x + iw * 0.24, y, w: iw * 0.46, h: ih * 0.6, rows: 4 },
          { x, y, w: iw * 0.58, h: ih, rows: 4, lean: r.range(-14, 14) },
        ],
        { colors: rock, line: 0, seam: 0 },
      );
      s.fillStyle = '#D98F86'; s.fill(poly(cut([[x - iw / 2, y + 4], [x - iw * 0.47, y - 3], [x + iw * 0.47, y - 3], [x + iw / 2, y + 4], [x, y + 8]], r, 40, 1)));
    }
    for (const [x, y, hw, n] of [
      [-690, 38, 44, 2], [-640, 38, 56, 3], [-584, 38, 36, 1], [-124, -36, 34, 2], [-82, -36, 40, 1], [34, 50, 42, 2], [88, 50, 62, 3], [152, 50, 46, 2],
      [222, 50, 54, 1], [390, -48, 44, 1], [436, -48, 58, 3], [496, -48, 36, 2], [640, 62, 50, 2], [708, 62, 60, 3], [-420, 72, 50, 2],
    ]) {
      house(s, r, x, y, hw, n, FAR_TONE, WARM);
    }
    // Little bridges with lights between the islands
    for (const [x0, y0, x1, y1, sag] of [[-40, -30, 10, 46, 26], [276, 46, 350, -44, 34], [534, -42, 580, 58, 30], [-536, 42, -500, 70, 12], [-166, -30, -334, 66, 40]]) {
      const q = new Path2D(), mx = (x0 + x1) / 2, my = max(y0, y1) + sag; q.moveTo(x0, y0); q.quadraticCurveTo(mx, my, x1, y1); stroke(s, q, '#5A3574', 2.6);
      for (let i = 1; i < 7; i++) {
        const u = i / 7, x = (1 - u) ** 2 * x0 + 2 * u * (1 - u) * mx + u * u * x1, y = (1 - u) ** 2 * y0 + 2 * u * (1 - u) * my + u * u * y1;
        s.fillStyle = WARM;
        s.fill(disc(x, y + 3.4, 1.7));
      }
    }
  }, {
    tone: s => { s.fillStyle = lin(s, 0, -190, 0, 150, [[0, '#A85B8050'], [0.5, '#B8627F78'], [1, '#93507FE8']]); s.fillRect(b.x0, -500, w, 1000); },
    shadow: [4, 5, 12, '#2E1C5040'],
  });
  sheet(g, s => {
    for (let x = b.x0 - 60; x < b.x1 + 120; x += r.range(100, 160)) {
      cloud(s, r, x, 166, r.range(240, 350), r.range(36, 66), { body: '#84497F', lit: '#C0708A', dark: '#693D7C', bumps: r.between(6, 9) });
    }
    s.fillStyle = '#84497F'; s.fillRect(b.x0, 151, w, 300);
  }, { tone: s => { s.fillStyle = lin(s, 0, 130, 0, 340, [[0, '#6B3F7B00'], [1, '#43286A']]); s.fillRect(b.x0, 60, w, 400); }, shadow: [0, -4, 14, '#2E1C5048'] });
}

// ── The Great Lantern ─────────────────────────────────────────────────────────────────────────────────────────────────

/** A lantern as big as a house. The crack of the Breaking is its emblem. */
function paintGreat(g) {
  const R = 106, H = 112, body = new Path2D(), r = new Rng(3);
  body.moveTo(-46, -H);
  body.bezierCurveTo(-R * 1.28, -H * 0.72, -R * 1.28, H * 0.72, -46, H);
  body.lineTo(46, H);
  body.bezierCurveTo(R * 1.28, H * 0.72, R * 1.28, -H * 0.72, 46, -H);
  body.closePath();
  g.fillStyle = rad(g, -14, 6, 0, 150, [[0, '#FFEDB8'], [0.3, '#FFCB78'], [0.62, '#F98E50'], [1, '#D2504A']]); g.fill(body);
  g.save(); g.clip(body);
  for (let i = -3; i <= 3; i++) {
    const p = new Path2D(), k = i / 3.4;
    p.moveTo(k * 46, -H);
    p.bezierCurveTo(k * R * 1.3, -H * 0.72, k * R * 1.3, H * 0.72, k * 46, H);
    stroke(g, p, '#B23E48', i === 0 ? 1.6 : 2.2);
    g.save();
    g.translate(1.8, 0);
    stroke(g, p, '#FFE3A480', 1.2);
    g.restore();
  }
  for (let i = -4; i <= 4; i++) { const y = i * 25, p = new Path2D(); p.ellipse(0, y, 120, 9, 0, 0, PI); stroke(g, p, '#C9504A70', 1.3); }
  g.restore();
  band(g, body, -20, -10, '#B03A4C66'); band(g, body, 5, 4, '#FFE9B4A0');
  const flash = poly([[26, -70], [-34, 10], [-5, 4], [-24, 72], [36, -16], [6, -9]]);
  g.fillStyle = '#B23544'; g.fill(moved(flash, 3, 3)); g.fillStyle = '#FFF6D6'; g.fill(flash); band(g, flash, -5, -3, '#FFD487');
  // Caps and tassel
  const tone = { lit: '#F3B07A', dark: '#3D2460' };
  for (const [y, s] of [[-H, -1], [H, 1]]) {
    slab(g, poly([[-54, y - 5], [54, y - 5], [46, y + 9 * s + 4], [-46, y + 9 * s + 4]]), '#6B3A6E', { ...tone, l: 2.4, d: 7 });
    slab(g, box(-32, s < 0 ? y - 17 : y + 12, 64, 9), '#7E4674', { ...tone, l: 2, d: 5 });
  }
  stroke(g, poly([[0, -H - 16], [0, -H - 36]], false), '#4A2C66', 3);
  slab(g, disc(0, H + 29, 8), '#E0703F', { lit: '#FFD08A', dark: '#8E3048', l: 2, d: 5 });
  for (let i = -3; i <= 3; i++) {
    g.fillStyle = i % 2 ? '#C4444A' : '#E5714A';
    g.fill(poly([[i * 3 - 2, H + 36], [i * 3 + 2, H + 36], [i * 4.4 + 1.6, H + 70 - abs(i) * 3], [i * 4.4 - 1.6, H + 70 - abs(i) * 3]]));
  }
}

function greatLantern(ctx, v) {
  const { s, t } = v;
  pin(ctx);
  frame(ctx, MOONLET.x, MOONLET.y + sin(t * 0.011) * 7, sin(t * 0.008) * 0.022 + v.gust * 0.05);
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.56 + 0.04 * sin(t * 0.07) + 0.025 * sin(t * 0.17); put(ctx, s.air.glow, 0, 5, 500, 490);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  blit(ctx, s.great);
  unpin(ctx);
}

// ── Lanterns ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/** [half width, height, [light, middle, edge]]. */
const LAMPS = [[12, 19, ['#FFE8AC', '#FF9C4E', '#D3434A']], [8, 25, ['#FFF0C0', '#FFB75C', '#E0703F']], [10, 14, ['#FFE3B8', '#F6788A', '#A8407E']]];

function paintLamp(g, w, h, [light, mid, rim], i, glow = false) {
  if (glow) { g.fillStyle = rad(g, 0, h * 0.5, 0, 30, [[0, '#FFC070A0'], [0.4, '#FF9A5A5C'], [1, '#FF845000']]); g.fillRect(-30, h * 0.5 - 30, 60, 60); }
  const p = new Path2D(), k = w * 0.52;
  if (i === 1) p.roundRect(-w * 0.78, 1, w * 1.56, h - 2, 3); else {
    p.moveTo(-k, 1);
    p.bezierCurveTo(-w * 1.28, h * 0.2, -w * 1.28, h * 0.8, -k, h - 1);
    p.lineTo(k, h - 1);
    p.bezierCurveTo(w * 1.28, h * 0.8, w * 1.28, h * 0.2, k, 1);
    p.closePath();
  }
  stroke(g, p, INK, 2.6);
  g.fillStyle = rad(g, -w * 0.1, h * 0.55, 0, w * 1.3, [[0, light], [0.5, mid], [1, rim]]); g.fill(p);
  g.save();
  g.clip(p);
  g.strokeStyle = `${rim}B0`;
  g.lineWidth = 0.9;
  for (let q = 1; q < 4; q++) { g.beginPath(); g.ellipse(0, h * q / 4, w * 1.1, 1.6, 0, 0, PI); g.stroke(); }
  g.restore();
  band(g, p, -2.4, -1, `${rim}A0`);
  g.fillStyle = INK; g.fillRect(-k - 1, -1.6, k * 2 + 2, 3.4); g.fillRect(-k - 1, h - 1.8, k * 2 + 2, 3.2); g.fillRect(-0.8, -6, 1.6, 5);
  g.fillStyle = '#E0554A'; for (const x of [-2, 0, 2]) g.fillRect(x - 0.6, h + 1, 1.2, 11 - abs(x) * 1.6);
}

const LAMP = ['lamp0', 'lamp1', 'lamp2'];

/** One lantern on a thread, with its own little swing. Needs a pinned context. */
function hangingLamp(ctx, v, x, y, l, kind, size, k) {
  const a = sin(v.t * 0.031 + k * 1.9) * 0.1 + sin(v.t * 0.017 + k) * 0.05 + v.gust * 0.5;
  stamp(ctx, v.s.bits[LAMP[kind]], x - sin(a) * l, y + cos(a) * l, a, size);
  if (l > 8) { ctx.strokeStyle = INK; ctx.lineWidth = 1.6 / size; line(ctx, 0, -l / size, 0, -5); }
}

/** The rope of a festoon: from (0, 0) to (w, drop), sagging. The same curve places the lanterns. */
function paintRope(g, w, drop, sag) { const p = new Path2D(); p.moveTo(0, 0); p.quadraticCurveTo(w / 2, drop / 2 + sag * 2, w, drop); stroke(g, p, '#3A2358', 2.2); }

/** A string of lanterns. The whole string breathes; every lantern swings for itself. */
function festoon(ctx, v, rope, x0, y0, w, drop, sag, n, size, k) {
  const stretch = 1 + sin(v.t * 0.013 + k) * 0.035, push = v.gust * 24;
  pin(ctx);
  if (drop > 0) { frame(ctx, x0 + w, y0 + drop, 0, -1, stretch); } else frame(ctx, x0, y0, 0, 1, stretch);   // one painting serves both slopes
  blit(ctx, rope);
  for (let i = 1; i <= n; i++) {
    const u = i / (n + 1), y = y0 + drop * u + 4 * u * (1 - u) * sag * stretch;
    hangingLamp(ctx, v, x0 + w * u + push * u * (1 - u), y, 5, (i * 2 + k) % 3, size * (0.82 + (i * 7 % 3) * 0.12), i * 1.7 + k * 5);
  }
  unpin(ctx);
}

/** Lanterns that somebody has let go. They climb slowly between the far islands and the stalls. */
function floaters(ctx, v, cam) {
  const { floaters: f, bits } = v.s, { t } = v, n = v.low ? 8 : f.length / 5, H = 1150, W = 1900;
  pin(ctx);
  for (let i = 0; i < n; i++) {
    const j = i * 5, p = 0.18 + f[j + 2] * 0.34, k = layerZoom(cam.zoom, p), y = 430 - ((f[j + 1] * H + t * (0.16 + f[j + 4] * 0.16)) % H),
      fade = smooth((y + 720) / 160) * smooth((330 - y) / 90);
    if (fade <= 0) continue;
    const x = (f[j] - 0.5) * W + sin(t * 0.008 + f[j + 3] * 9) * 26 + v.gust * 60;
    ctx.globalAlpha = 0.9 * fade;
    stamp(ctx, bits[LAMP[i % 3]], VIEW_W / 2 + (x - cam.x * p) * k, VIEW_H / 2 + (y - cam.y * p) * k, sin(t * 0.02 + i) * 0.1, (0.45 + p * 1.5) * 1.05 * k);
  }
  ctx.globalAlpha = 1;
  unpin(ctx);
}

// ── The market ────────────────────────────────────────────────────────────────────────────────────────────────────────

const MID_TONE = { body: '#663A74', lit: '#E8937F', dark: '#46295F' };

/** Awning with scalloped edge and stripes. */
function awning(g, x0, x1, y, d, colors, tone) {
  const n = max(3, round((x1 - x0) / 17)), w = (x1 - x0) / n, p = new Path2D();
  p.moveTo(x0 + d * 0.3, y); p.lineTo(x1 - d * 0.3, y); p.lineTo(x1, y + d);
  for (let i = n; i > 0; i--) p.quadraticCurveTo(x0 + (i - 0.5) * w, y + d + w * 0.75, x0 + (i - 1) * w, y + d);
  p.closePath();
  g.save(); g.clip(p);
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[i % 2];
    g.fill(poly([
      [lerp(x0 + d * 0.3, x1 - d * 0.3, i / n), y], [lerp(x0 + d * 0.3, x1 - d * 0.3, (i + 1) / n), y], [x0 + (i + 1) * w, y + d + w], [x0 + i * w, y + d + w],
    ]));
  }
  g.fillStyle = lin(g, 0, y, 0, y + d + w * 0.4, [[0, '#2A1C4E00'], [1, '#2A1C4E70']]); g.fillRect(x0, y, x1 - x0, d + w);
  g.restore();
  band(g, p, 2, 2.2, tone.lit);
}

/** A sign in the script of the shards: every letter is a ring, a wedge and a stroke in some arrangement. */
function sign(g, r, x, y, w, h, body, ink, tone) {
  slab(g, box(x, y, w, h), body, { lit: tone.lit, dark: tone.dark, l: 1.8, d: 3 });
  const tall = h > w, n = max(1, round((tall ? h / w : w / h) * 1.05)), s = min(w, h) * 0.3;
  g.fillStyle = g.strokeStyle = ink; g.lineWidth = s * 0.34;
  for (let i = 0; i < n; i++) {
    g.save(); g.translate(tall ? x + w / 2 : x + w * (i + 0.5) / n, tall ? y + h * (i + 0.5) / n : y + h / 2); g.rotate(r.int(4) * PI / 2);
    const kind = r.int(4);
    if (kind === 0) {
      g.beginPath();
      g.arc(0, 0, s * 0.8, 0.5, 5.2);
      g.stroke();
      g.fill(disc(0, 0, s * 0.26));
    } else if (kind === 1) {
      g.fill(poly([[-s, s * 0.9], [0, -s], [s * 0.3, -s * 0.2], [-s * 0.3, s * 0.9]]));
      g.fillRect(s * 0.1, s * 0.4, s * 0.9, s * 0.34);
    } else if (kind === 2) {
      g.beginPath();
      g.arc(0, s * 0.3, s * 0.8, PI, TAU);
      g.stroke();
      g.fill(poly([[-s * 0.3, s], [0, s * 0.1], [s * 0.3, s]]));
    } else { g.fill(poly([[s * 0.5, -s], [-s * 0.7, s * 0.2], [-s * 0.05, s * 0.1], [-s * 0.5, s], [s * 0.7, -s * 0.2], [s * 0.05, -s * 0.1]])); }
    g.restore();
  }
}

/** Two storeys of stalls. The upper floor is a balcony, where the guests stand (they are drawn live). */
function paintMarket(g, side) {
  const r = new Rng(side === 'left' ? 113 : 127), k = side === 'left' ? -1 : 1, tone = MID_TONE, X = a => k * a,
    B = (a0, a1, y, h) => box(min(X(a0), X(a1)), y, abs(a1 - a0), h), RED = ['#A8434F', '#D9A18A'], TEAL = ['#5A4B86', '#C98F95'];
  sheet(g, s => {
    crags(
      s, r, [{ x: X(1000), y: 118, w: 260, h: 150, rows: 4 }, { x: X(640), y: 118, w: 250, h: 130, rows: 4 }, { x: X(800), y: 118, w: 380, h: 210, rows: 5, lean: 20 }],
      { colors: ['#3B2360', '#4F2E6E', '#68397A', '#8B4E80', '#C0717F'], line: 0, seam: 1 },
    );
    // Back wall of the ground floor with its light
    s.fillStyle = lin(s, 0, -30, 0, 120, [[0, '#8E4468'], [1, '#54305F']]); s.fill(B(520, 1080, -30, 150));
    for (const [a, w] of [[560, 96], [690, 120], [850, 110], [990, 80]]) {
      s.fillStyle = rad(s, X(a + w / 2), 60, 0, w * 0.75, [[0, '#FFC974'], [0.5, '#E98553'], [1, '#8E446800']]);
      s.fill(B(a, a + w, -10, 124));
    }
    for (const a of [520, 668, 826, 976, 1080]) slab(s, B(a - 5, a + 5, -30, 150), tone.body, { ...tone, l: 2, d: 4 });
    // Wares: jars, bowls, bundles
    for (let a = 570; a < 1060; a += r.range(13, 24)) {
      if (abs((a - 520) % 150 - 148) < 14) continue;
      const h = r.range(9, 21), w = r.range(8, 14), p = new Path2D();
      p.roundRect(X(a) - w / 2, 92 - h, w, h, 3);
      slab(s, p, r.pick(['#6E3A66', '#8E4A62', '#54305F']), { lit: '#F2A77F', dark: '#3B2360', l: 1.4, d: 3 });
    }
    slab(s, B(530, 1076, 92, 30), '#54305F', { ...tone, l: 2, d: 4 });
    awning(s, min(X(536), X(664)), max(X(536), X(664)), -16, 24, RED, tone);
    awning(s, min(X(676), X(822)), max(X(676), X(822)), -16, 24, TEAL, tone);
    awning(s, min(X(832), X(972)), max(X(832), X(972)), -16, 24, RED, tone);
    // Balcony floor
    slab(s, B(500, 1090, -34, 14), '#7E4674', { ...tone, l: 2.6, d: 5 });
    if (side === 'left') {
      house(s, r, X(930), -34, 200, 2, { ...tone, roof: '#7C3A62' }, '#FFBE72');
      sign(s, r, X(792), -156, 26, 76, '#8E3A52', '#FFD9A0', tone); sign(s, r, X(560), -60, 84, 24, '#7C3A62', '#FFC88A', tone);
      for (const a of [516, 830]) slab(s, B(a - 4, a + 4, -178, 146), '#54305F', { ...tone, l: 1.8, d: 3 });
      // Roof over the guests, open at the sides
      const p = new Path2D();
      p.moveTo(X(486), -176);
      p.quadraticCurveTo(X(540), -190, X(600), -222);
      p.lineTo(X(760), -222);
      p.quadraticCurveTo(X(820), -190, X(866), -178);
      p.lineTo(X(846), -164);
      p.lineTo(X(504), -164);
      p.closePath();
      slab(s, p, '#7C3A62', { ...tone, l: 3, d: 11 });
      s.save();
      s.clip(p);
      s.fillStyle = '#5A2E5E';
      for (let a = 500; a < 870; a += 19) s.fillRect(X(a), -230, 2.4, 80);
      s.restore();
      band(s, p, 3, 2.6, '#F0A080');
    } else {
      for (const a of [516, 700, 884]) slab(s, B(a - 4, a + 4, -150, 118), '#54305F', { ...tone, l: 1.8, d: 3 });
      awning(s, min(X(500), X(712)), max(X(500), X(712)), -164, 30, TEAL, tone); awning(s, min(X(712), X(900)), max(X(712), X(900)), -164, 30, RED, tone);
      house(s, r, X(990), -34, 170, 3, { ...tone, roof: '#6B3A72' }, '#FFBE72');
      sign(s, r, X(590) - 46, -206, 92, 30, '#8E3A52', '#FFD9A0', tone);
      // A rack of wind wheels and masks
      for (const [a, y, q, c] of [[742, -108, 11, '#C85F5A'], [776, -100, 10, '#D9A18A'], [810, -110, 11, '#7A5A9A']]) {
        slab(s, disc(X(a), y, q), c, { lit: '#F6C49A', dark: '#54305F', l: 2, d: 4 });
        s.fillStyle = '#3B2360';
        s.fillRect(X(a) - 5, y - 2, 3.6, 2.4);
        s.fillRect(X(a) + 2, y - 2, 3.6, 2.4);
        s.fillRect(X(a) - 3, y + 4, 6, 1.8);
      }
    }
  }, {
    tone: s => { s.fillStyle = lin(
      s, 0, -260, 0, 240, [[0, `${HAZE}55`], [0.45, `${HAZE}30`], [0.75, `${HAZE}38`], [1, '#6B3A78E8']],
    ); s.fillRect(-1200, -400, 2400, 900); },
    shadow: [5, 6, 14, '#24153F55'],
  });
  // Railing in front of the guests
  sheet(g, s => {
    for (let a = 508; a < 866; a += 15) slab(s, B(a - 1.6, a + 1.6, -62, 30), tone.body, { ...tone, l: 1.1, d: 1.4 });
    slab(s, B(498, 872, -66, 5), '#8E5078', { ...tone, l: 1.8, d: 2 });
  }, { tone: s => { s.fillStyle = `${HAZE}30`; s.fillRect(-1200, -400, 2400, 900); } });
}

/** [x, height in the layer, size]: stall lights that flicker. */
const FLICKER = [[-600, 40, 70], [-744, 46, 84], [-902, 40, 76], [600, 44, 76], [752, 40, 84], [900, 46, 70], [-690, -100, 46], [620, -96, 46]];
function stallLights(ctx, v) {
  const { glow } = v.s.air, { t } = v;
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < FLICKER.length; i++) {
    const [x, y, r] = FLICKER[i];
    ctx.globalAlpha = 0.26 + 0.06 * sin(t * 0.083 + i * 2.1) + 0.05 * sin(t * 0.21 + i * 4.3) - (sin(t * 0.047 + i * 1.3) > 0.965 ? 0.14 : 0);
    put(ctx, glow, x, y, r * 3, r * 2);
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

/** Below everything: violet mist with the lights of lower terraces shining through. */
function paintMist(g, b) {
  const r = new Rng(131), w = b.x1 - b.x0;
  for (const [y, k, body, lit, dark] of [
    [196, 1, '#6E3F7C', '#94557F', '#5F3774'], [300, 1.35, '#573473', '#74447F', '#48296A'], [426, 1.7, '#43295F', '#593672', '#352056'],
  ]) {
    sheet(g, s => {
      for (let x = b.x0 - 80; x < b.x1 + 160; x += r.range(140, 220) * k) {
        cloud(s, r, x, y + 30 * k, r.range(330, 480) * k, r.range(48, 84) * k, { body, lit, dark, bumps: r.between(6, 9), s: 0.8 });
      }
      s.fillStyle = body; s.fillRect(b.x0, y + 15 * k, w, 500);
    }, {
      tone: s => { s.fillStyle = lin(s, 0, y - 10, 0, y + 110 * k, [[0, `${body}00`], [1, mix(body, '#2C1B4E', 0.6)]]); s.fillRect(b.x0, y - 120, w, 900); },
      shadow: [0, -5, 18, '#24153F60'],
    });
    g.fillStyle = WARM;
    for (let i = 0; i < 26; i++) {
      const x = r.range(b.x0, b.x1), yy = y + r.range(34, 84) * k;
      g.globalAlpha = r.range(0.1, 0.4);
      g.fill(disc(x, yy, r.range(1.4, 3) * k));
    }
    g.globalAlpha = 1;
  }
}

// ── Guests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** [height, width, head, hat] */
const CROWD = [[50, 25, 9.5, 'bun'], [56, 24, 9, 'brim'], [38, 22, 10, 'ears'], [52, 31, 10.5, 'none'], [46, 24, 9.5, 'tuft']];

function paintGuest(g, [h, w, head, hat], up) {
  const p = curve([[-w * 0.3, -h + head * 1.7], [-w * 0.52, -h + head * 2.6], [-w * 0.56, 2], [w * 0.56, 2], [w * 0.52, -h + head * 2.6], [w * 0.3, -h + head * 1.7]]),
    hy = -h + head * 0.9, all = new Path2D();
  all.addPath(p); all.addPath(disc(0, hy, head * 0.92, head));
  if (hat === 'bun') {
    all.addPath(disc(2, hy - head * 1.25, head * 0.48));
  } else if (hat === 'brim') all.addPath(poly([[-head * 1.9, hy - head * 0.3], [0, hy - head * 1.6], [head * 1.9, hy - head * 0.3]]));
  else if (hat === 'ears') {
    all.addPath(poly([[-head * 0.95, hy - head * 0.2], [-head * 0.8, hy - head * 1.6], [-head * 0.1, hy - head * 0.8]]));
    all.addPath(poly([[head * 0.95, hy - head * 0.2], [head * 0.8, hy - head * 1.6], [head * 0.1, hy - head * 0.8]]));
  } else if (hat === 'tuft') all.addPath(poly([
    [-head * 0.6, hy - head * 0.7], [-head * 0.5, hy - head * 1.7], [0, hy - head * 1.1], [head * 0.4, hy - head * 1.8], [head * 0.7, hy - head * 0.6],
  ]));
  const arm = (s, a) => {
    const x = s * w * 0.42, y = -h + head * 2.7;
    return poly([[x - 3.4, y], [x + s * Math.cos(a) * 19 - 2.6, y + Math.sin(a) * 19], [x + s * Math.cos(a) * 21 + 2, y + Math.sin(a) * 21 - 1], [x + 3.4, y + 3]]);
  };
  if (up) { all.addPath(arm(-1, -1.15)); all.addPath(arm(1, -1.3)); }
  g.fillStyle = '#3C2459'; g.fill(all);
  band(g, all, 1.8, 1.4, '#E58F80');
}

/** Spectators: [x, y, kind, size]. The back row stands behind the posts, the front row leans on the railing. */
const GUESTS_BACK = [[-806, -34, 1, 1], [-716, -34, 3, 1], [-628, -34, 0, 1.02], [548, -34, 4, 1], [640, -34, 1, 1], [738, -34, 3, 0.98], [830, -34, 0, 1]];
const GUESTS_FRONT = [
  [-764, -32, 2, 1.06], [-672, -32, 4, 1.08], [-586, -32, 3, 1.04], [-546, -32, 2, 1], [594, -32, 2, 1.04], [688, -32, 0, 1.08], [784, -32, 2, 1.05],
  [858, -32, 4, 1.04],
];

const GUEST = CROWD.map((_, i) => [`guest${i}0`, `guest${i}1`]);

/** They shift their weight while they watch, and jump with both arms up when somebody is knocked out. */
function guests(ctx, v, list) {
  const { bits } = v.s, since = v.sinceKo;
  for (let i = 0; i < list.length; i++) {
    const [x, y, kind, size] = list[i], phase = (i * 2.399 + kind) % TAU, u = since - 6 - (i * 5) % 17, cheer = u > 0 && u < 130 - (i * 11) % 30;
    const hop = cheer ? abs(sin(u * 0.13 + (i % 3) * 0.1)) * (22 + (i * 7) % 10) * (1 - u / 170) : 0,
      squash = cheer ? 1 + 0.1 * sin(u * 0.26) : 1 + 0.012 * sin(v.t * 0.05 + phase);
    const sp = bits[GUEST[kind][cheer ? 1 : 0]], w = sp.w * size, h = sp.h * size * squash;
    put(ctx, sp, x + sin(v.t * 0.02 + phase) * 1.8, y - hop + sp.y * size * squash + h / 2, w, h);
  }
}

// ── The islands ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** Lanterns under the rock: [x, y, length, kind, offset]. */
const UNDER = [
  [-780, 352, 34, 0, 1], [-640, 436, 40, 1, 2], [-474, 410, 30, 2, 3], [-388, 336, 26, 0, 4], [452, 360, 36, 1, 5], [566, 446, 34, 0, 6], [700, 402, 30, 2, 7],
  [826, 340, 28, 0, 8],
];

/** Cut the wall of one island: straight where fighters can touch it, torn along its foot. */
function cliff(g, r, x0, x1, foot) {
  const wall = poly([[x0, 0], [x1, 0], [x1, 300], [x1 - 46, 300], ...cut(foot, r, 28, 6, false), [x0 + 46, 300], [x0, 300]]);
  g.save(); g.clip(wall);
  g.fillStyle = lin(g, 0, 0, 0, 300, [[0, '#8E5A8E'], [0.35, '#6E4480'], [1, '#432A66']]); g.fillRect(x0, 0, x1 - x0, 300);
  g.restore();
  return wall;
}

/** Shared finish of both islands: light from the left, cornice, edge, outline. */
function dress(g, r, wall, x0, x1, lean) {
  const p = box(x0, 10, x1 - x0, 28);
  g.fillStyle = lin(g, x0, 0, x1, 0, [[0, mix('#B5758F', '#F0A888', lean)], [1, '#7B4C86']]); g.fill(p);
  for (let x = x0 + 14; x < x1 - 4; x += 30) {
    g.fillStyle = '#5A3A78';
    g.fillRect(x, 17, 16, 13);
    g.fillStyle = '#E8A08A';
    g.fillRect(x, 17, 16, 1.8);
    g.fillStyle = '#2A1C4E80';
    g.fillRect(x + 13, 17, 3, 13);
  }
  g.fillStyle = '#FFD3A4'; g.fillRect(x0, 13, x1 - x0, 1.8); g.fillStyle = INK; g.fillRect(x0, 37, x1 - x0, 1.8);
  g.fillStyle = '#1F144073'; g.fillRect(x0, 38.8, x1 - x0, 11); g.fillStyle = '#1F144036'; g.fillRect(x0, 49.8, x1 - x0, 8);
  innerLine(g, wall, INK, 3);
  walkEdge(g, r, x0, x1);
}

function walkEdge(g, r, x0, x1, h = 10) {
  g.fillStyle = lin(g, 0, 0, 0, h, [[0, '#FFF1CE'], [0.55, '#FFF1CE'], [0.56, '#FFBE8C'], [1, '#FFBE8C']]); g.fillRect(x0, 0, x1 - x0, h);
  g.fillStyle = PAPER; g.fillRect(x0, 0, x1 - x0, 2);
  g.fillStyle = INK; g.beginPath(); g.moveTo(x0, h);
  for (let x = x0; x < x1; x += r.range(40, 90)) { g.lineTo(x, h + r.range(-0.3, 0.5)); if (r.chance(0.22)) { g.lineTo(x + 3, h - 3.4); g.lineTo(x + 8, h); } }
  g.lineTo(x1, h); g.lineTo(x1, h + 3); g.lineTo(x0, h + 3); g.closePath(); g.fill();
}

/** A corner post of stacked stone down to the end of the collision wall. */
function post(g, x, w, lit) {
  const p = box(x - w / 2, 36, w, 264);
  slab(
    g, p, lin(g, 0, 36, 0, 300, lit ? [[0, '#C98595'], [0.5, '#9A6190'], [1, '#61407C']] : [[0, '#7B4C86'], [0.5, '#5A3878'], [1, '#3D2864']]),
    { lit: lit ? '#FFC3A0' : '#B5758F', dark: lit ? '#5A3A78' : '#2F1E55', l: 3.4, d: 11 },
  );
  for (let y = 80; y < 300; y += 40) {
    g.fillStyle = '#2A1C4EB0';
    g.fillRect(x - w / 2, y, w, 2.2);
    g.fillStyle = lit ? '#FFC3A0A0' : '#B5758F80';
    g.fillRect(x - w / 2, y + 2.2, w, 1.5);
  }
  g.fillStyle = INK; g.fillRect(x + (lit ? w / 2 - 1.6 : -w / 2), 36, 1.6, 264);
}

const roundArch = (x, y, w, h) => {
  const p = new Path2D();
  p.moveTo(x - w / 2, y + h);
  p.lineTo(x - w / 2, y + w / 2);
  p.arc(x, y + w / 2, w / 2, PI, 0);
  p.lineTo(x + w / 2, y + h);
  p.closePath();
  return p;
};

/** A warm room behind paper. Returns nothing; `fill` paints what stands in it. */
function room(g, p, x, y, R, fill) {
  g.fillStyle = rad(g, x, y, 0, R, [[0, '#FFE7A8'], [0.4, '#FFB563'], [0.8, '#E0704E'], [1, '#A8454F']]); g.fill(p);
  g.save(); g.clip(p); fill(); g.restore();
  band(g, p, 5, 5, '#7A2E4E80');
}

/** West: a noodle kitchen dug into the rock, beside a round moon gate. */
function paintWest(g) {
  const r = new Rng(137), x0 = -900, x1 = -330, tone = { lit: '#F0A888', dark: '#3D2864' };
  behindWest(g, r);
  const deep = { colors: ['#2B1C4F', '#3B2762', '#4F3474', '#6A4683'] };
  crags(g, r, [
    { x: -740, y: 170, w: 260, h: 300, lean: 24, ...deep }, { x: -520, y: 170, w: 300, h: 340, lean: -30, ...deep }, { x: -410, y: 170, w: 150, h: 210, lean: -14, ...deep },
    { x: -868, y: 296, w: 62, h: 64, lean: 14, rows: 3 }, { x: -364, y: 296, w: 64, h: 78, lean: -16, rows: 3 },
    { x: -800, y: 170, w: 160, h: 250, lean: 22 }, { x: -430, y: 170, w: 170, h: 270, lean: -22 }, { x: -630, y: 170, w: 270, h: 430, lean: 30, rows: 7 },
    { x: -716, y: 170, w: 130, h: 250, lean: 6 },
  ], { colors: STONE.slice(0, 5), rim: '#F0A88880' });
  const wall = cliff(g, r, x0, x1, [[-378, 266], [-450, 248], [-540, 262], [-620, 236], [-700, 254], [-780, 240], [-850, 262]]);
  g.save(); g.clip(wall);
  g.fillStyle = lin(g, x0, 0, x1, 60, [[0, '#FFB88A66'], [0.4, '#FFB88A14'], [1, '#2A1C4E50']]); g.fillRect(x0, 0, 600, 300);
  blocks(
    g, r, x0, 38, x1, 300,
    { row: 26, col: 54, spots: [[-850, 200, 110], [-690, 210, 70], [-470, 70, 60], [-400, 190, 90], [-560, 220, 70]], lit: '#E8A08A', dark: '#2F1E55', depth: 0.7 },
  );
  g.restore();
  post(g, -878, 44, true); post(g, -352, 44, false);

  // Moon gate
  const gx = -764, gy = 136, R = 66;
  g.fillStyle = '#1F144066'; g.fill(disc(gx + 7, gy + 7, R + 14));
  slab(g, disc(gx, gy, R + 14), '#8E5A8E', { ...tone, l: 3.4, d: 8 });
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * TAU;
    g.strokeStyle = '#3D2864B0';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(gx + cos(a) * R, gy + sin(a) * R);
    g.lineTo(gx + cos(a) * (R + 14), gy + sin(a) * (R + 14));
    g.stroke();
  }
  room(g, disc(gx, gy, R), gx - 10, gy + 10, R * 1.25, () => {
    // hills in the light
    g.fillStyle = '#F2935A';
    g.fill(poly([[gx - 70, gy + 8], [gx - 34, gy - 22], [gx - 8, gy + 2], [gx + 30, gy - 30], [gx + 70, gy + 6], [gx + 70, gy + 30], [gx - 70, gy + 30]]));
    g.fillStyle = '#C9584F'; g.fill(poly([[gx - 70, gy + 24], [gx + 70, gy + 18], [gx + 70, gy + 70], [gx - 70, gy + 70]]));
    for (let i = 0; i < 5; i++) {
      g.fillStyle = i % 2 ? '#A8454F' : '#E57F55';
      const q = 12 + i * 7;
      g.fill(poly([[gx + 4 - q, gy + 24 + i * 9], [gx + 4 + q, gy + 24 + i * 9], [gx + 4 + q + 5, gy + 33 + i * 9], [gx + 4 - q - 5, gy + 33 + i * 9]]));
    }
    g.strokeStyle = '#7A2E4E';
    g.lineCap = 'round';
    for (const [w, pts] of [[7, [[38, 60], [34, 20], [42, -10]]], [4.5, [[35, 18], [18, -6], [8, -24]]], [3.5, [[41, -8], [30, -30], [12, -44]]]]) {
      g.lineWidth = w;
      g.stroke(curve(pts.map(([a, c]) => [gx + a, gy + c]), false));
    }
    g.lineCap = 'butt';
    g.fillStyle = '#B8424C';
    for (const [dx, dy, q] of [[-6, -38, 13], [12, -50, 16], [32, -46, 15], [2, -24, 9], [46, -30, 12]]) {
      g.fill(poly(Array.from({ length: 7 }, (_, i) => [gx + dx + cos(i / 7 * TAU) * q, gy + dy + sin(i / 7 * TAU) * q * 0.7])));
    }
    g.save(); g.translate(gx - 26, gy - 34); g.scale(1.35, 1.35); paintLamp(g, ...LAMPS[0], 0); g.restore(); g.fillStyle = INK; g.fillRect(gx - 27, gy - 70, 2, 32);
  });
  stroke(g, disc(gx, gy, R), INK, 2.2); stroke(g, disc(gx, gy, R + 14), alpha(INK, 0.85), 1.8);

  // Kitchen window
  const kx0 = -650, kx1 = -436, ky0 = 76, ky1 = 182, win = box(kx0, ky0, kx1 - kx0, ky1 - ky0);
  slab(g, box(kx0 - 9, ky0 - 8, kx1 - kx0 + 18, ky1 - ky0 + 16), '#7A4468', { ...tone, l: 3, d: 6 });
  room(g, win, -560, 140, 130, () => {
    g.fillStyle = '#A8454F'; g.fillRect(kx0, 106, 220, 3); g.fillRect(kx0, 84, 220, 3);
    for (let x = kx0 + 12; x < kx1 - 4; x += 15) {
      const h = r.range(9, 16);
      g.fillStyle = r.pick(['#8E3A52', '#B9524E', '#6E2F52']);
      const j = new Path2D();
      j.roundRect(x - 5, 106 - h, 10, h, 3);
      g.fill(j);
    }
    for (const [x, w] of [[-600, 44], [-520, 54]]) {
      const q = new Path2D();
      q.roundRect(x - w / 2, 142, w, 34, 8);
      slab(g, q, '#6E2F52', { lit: '#FFD08A', dark: '#46204A', l: 2.4, d: 7 });
      g.fillStyle = '#6E2F52';
      g.fillRect(x - w / 2 - 4, 140, w + 8, 5);
      g.fillStyle = '#FFD08A';
      g.fillRect(x - w / 2 - 4, 140, w + 8, 1.6);
    }
    // The cook, only a shadow
    g.fillStyle = '#7A2E4E';
    g.fill(curve([[-478, 190], [-476, 150], [-466, 134], [-448, 134], [-438, 152], [-436, 190]]));
    g.fill(disc(-457, 122, 10, 11));
    g.fill(curve([[-470, 114], [-472, 102], [-457, 98], [-442, 102], [-444, 114]]));
  });
  stroke(g, win, INK, 2.2);
  g.fillStyle = INK; g.fillRect((kx0 + kx1) / 2 - 1.6, ky0, 3.2, ky1 - ky0);
  const sill = poly([[kx0 - 16, ky1 + 4], [kx1 + 16, ky1 + 4], [kx1 + 10, ky1 + 15], [kx0 - 10, ky1 + 15]]);
  slab(g, sill, '#B5758F', { lit: '#FFD3A4', dark: '#5A3A78', l: 2.2, d: 4 });
  stroke(g, sill, INK, 1.8);
  for (const [x, w] of [[-628, 16], [-600, 22], [-470, 18]]) {
    const q = new Path2D();
    q.moveTo(x - w / 2, ky1 - 8);
    q.lineTo(x + w / 2, ky1 - 8);
    q.quadraticCurveTo(x + w / 2 - 2, ky1 + 4, x, ky1 + 4);
    q.quadraticCurveTo(x - w / 2 + 2, ky1 + 4, x - w / 2, ky1 - 8);
    q.closePath();
    slab(g, q, '#E4D3C4', { lit: PAPER, dark: '#A8708A', l: 1.4, d: 3 });
    stroke(g, q, INK, 1.6);
  }
  awningNear(g, kx0 - 20, kx1 + 20, 52, 30, ['#B8424C', '#F0CBA6']);
  const sg = box(-424, 88, 30, 84); stroke(g, sg, INK, 4); sign(g, r, -424, 88, 30, 84, '#8E2F48', '#FFDDA6', { lit: '#F0A888', dark: '#5A2048' });

  crackGlow(g, [[-600, 252], [-578, 300], [-612, 352], [-586, 408], [-604, 470], [-596, 540]], 12);
  dress(g, r, wall, x0, x1, 1);
  for (const [x, l] of [[-690, 64], [-676, 96], [-412, 60], [-396, 108]]) vine(g, r, x, 30, l, '#4A3268', r.chance(0.5) ? '#7E7A62' : '#9A8A60', 7);
}

/** East: a lantern maker. The round window is full of finished work, the niche belongs to somebody's grandmother. */
function paintEast(g) {
  const r = new Rng(149), x0 = 330, x1 = 900, tone = { lit: '#E8A08A', dark: '#3D2864' };
  behindEast(g, r);
  const deep = { colors: ['#2B1C4F', '#3B2762', '#4F3474', '#6A4683'] };
  crags(g, r, [
    { x: 500, y: 170, w: 280, h: 330, lean: 26, ...deep }, { x: 730, y: 170, w: 270, h: 280, lean: -24, ...deep },
    { x: 364, y: 296, w: 64, h: 70, lean: 14, rows: 3 }, { x: 866, y: 296, w: 64, h: 86, lean: -16, rows: 3 },
    { x: 426, y: 170, w: 150, h: 240, lean: 18 }, { x: 806, y: 170, w: 160, h: 270, lean: -20 }, { x: 690, y: 170, w: 200, h: 300, lean: 10 },
    { x: 576, y: 170, w: 250, h: 450, lean: -26, rows: 7 },
  ], { colors: STONE.slice(0, 5), rim: '#E8A08A70' });
  const wall = cliff(g, r, x0, x1, [[850, 258], [780, 240], [700, 262], [610, 238], [520, 256], [440, 240], [380, 262]]);
  g.save(); g.clip(wall);
  g.fillStyle = lin(g, x0, 0, x1, 60, [[0, '#FFB88A40'], [0.35, '#FFB88A0A'], [1, '#2A1C4E80']]); g.fillRect(x0, 0, 600, 300);
  blocks(
    g, r, x0, 38, x1, 300,
    { row: 26, col: 54, spots: [[400, 90, 80], [470, 210, 90], [690, 200, 70], [760, 70, 60], [850, 180, 90]], lit: '#D98F8C', dark: '#2F1E55', depth: 0.7 },
  );
  g.restore();
  post(g, 352, 44, true); post(g, 878, 44, false);

  // Window of the workshop
  const wx = 566, wy = 140, R = 78;
  g.fillStyle = '#1F144066'; g.fill(disc(wx + 7, wy + 7, R + 12));
  slab(g, disc(wx, wy, R + 12), '#7A4468', { ...tone, l: 3.4, d: 8 });
  room(g, disc(wx, wy, R), wx, wy, R * 1.2, () => {
    g.fillStyle = '#A8454F'; g.fillRect(wx - R, wy + 34, R * 2, 5); g.fillRect(wx - R, wy - 52, R * 2, 4);
    for (const [dx, dy, i, k] of [[-48, -46, 0, 1.2], [-16, -46, 1, 1.15], [20, -46, 2, 1.3], [50, -46, 0, 1.05], [-30, 2, 2, 1.1], [34, -4, 1, 1]]) {
      g.save();
      g.translate(wx + dx, wy + dy);
      g.scale(k, k);
      paintLamp(g, ...LAMPS[i], i);
      g.restore();
    }
    for (let x = wx - 60; x < wx + 60; x += 17) { const h = r.range(8, 20); g.fillStyle = r.pick(['#8E3A52', '#C25A50', '#6E2F52']); g.fillRect(x, wy + 34 - h, 11, h); }
    g.fillStyle = '#7A2E4E'; g.fillRect(wx - R, wy + 60, R * 2, 30);
  });
  g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(wx, wy - R); g.lineTo(wx, wy + R); g.moveTo(wx - R, wy); g.lineTo(wx + R, wy); g.stroke();
  stroke(g, disc(wx, wy, R), INK, 2.2); stroke(g, disc(wx, wy, R + 12), alpha(INK, 0.85), 1.8);

  // Niche with a paper charm, and a door with two steps
  const n = roundArch(726, 74, 66, 92);
  slab(g, roundArch(726, 64, 84, 104), '#8E5A8E', { ...tone, l: 2.6, d: 6 });
  g.fillStyle = '#33205A';
  g.fill(n);
  band(g, n, 5, 6, '#21143F');
  slab(g, curve([[712, 166], [708, 138], [716, 120], [736, 120], [744, 138], [740, 166]]), '#9A6190', { ...tone, l: 2, d: 6 });
  slab(g, disc(726, 110, 10, 11), '#AE718E', { ...tone, l: 2, d: 4 });
  for (const dx of [-18, 18]) {
    g.fillStyle = '#FFE3A0';
    g.fill(poly([[726 + dx - 3, 160], [726 + dx, 148], [726 + dx + 3, 160]]));
    g.fillStyle = '#E4D3C4';
    g.fillRect(726 + dx - 2.4, 160, 4.8, 7);
  }
  stroke(g, n, INK, 2);
  const d0 = roundArch(816, 82, 62, 120); slab(g, roundArch(816, 72, 80, 130), '#7A4468', { ...tone, l: 2.6, d: 6 });
  room(
    g, d0, 816, 150, 80,
    () => {
      g.fillStyle = '#8E2F48';
      for (const [x, w] of [[787, 18], [807, 18], [827, 18]]) g.fill(poly([[x, 76], [x + w, 76], [x + w - 1, 136], [x + w / 2, 130], [x + 1, 136]]));
      g.fillStyle = '#FFDDA6';
      for (const x of [796, 816, 836]) g.fill(disc(x, 112, 4));
    },
  );
  stroke(g, d0, INK, 2.2);
  for (const [w, y] of [[84, 200], [104, 211]]) {
    const q = box(816 - w / 2, y, w, 11);
    slab(g, q, '#9A6190', { lit: '#FFC3A0', dark: '#4A2F6C', l: 2, d: 3 });
    stroke(g, q, INK, 1.6);
  }
  awningNear(g, 476, 656, 40, 22, ['#6A4A92', '#F0CBA6']);
  const sg = box(436, 70, 28, 92); stroke(g, sg, INK, 4); sign(g, r, 436, 70, 28, 92, '#4F3584', '#FFDDA6', { lit: '#E8A08A', dark: '#2F1E55' });

  crackGlow(g, [[600, 250], [582, 304], [612, 352], [576, 410], [590, 470], [566, 556]], 15);
  dress(g, r, wall, x0, x1, 0.35);
  for (const [x, l] of [[672, 84], [688, 52], [404, 70], [418, 110], [846, 60]]) vine(g, r, x, 30, l, '#4A3268', r.chance(0.5) ? '#7E7A62' : '#9A8A60', 7);
}

function awningNear(g, x0, x1, y, d, colors) {
  const n = max(3, round((x1 - x0) / 22)), w = (x1 - x0) / n, p = new Path2D();
  p.moveTo(x0 + d * 0.3, y);
  p.lineTo(x1 - d * 0.3, y);
  p.lineTo(x1, y + d);
  for (let i = n; i > 0; i--) p.quadraticCurveTo(x0 + (i - 0.5) * w, y + d + w * 0.8, x0 + (i - 1) * w, y + d);
  p.closePath();
  g.fillStyle = '#1F144059'; g.fill(moved(p, 6, 9));
  stroke(g, p, INK, 4);
  awning(g, x0, x1, y, d, colors, { lit: '#FFE3C0' });
}

function crackGlow(g, path, seed) {
  g.save(); g.shadowColor = '#FF7A4A'; g.shadowBlur = 24 * g.getTransform().a; g.fillStyle = '#FF8F52'; g.fill(bolt(path, new Rng(seed), 9)); g.restore();
  g.fillStyle = '#FFE9BC'; g.fill(bolt(path, new Rng(seed), 4, 0));
}

const BACK_TONE = { body: '#7F4B80', lit: '#E39A8C', dark: '#573470' };

/** What people leave standing around behind a fight. */
function behindWest(g, r) {
  sheet(g, s => {
    for (const [x, y, w, h] of [[-836, 0, 44, 34], [-830, -34, 34, 26], [-794, 0, 30, 26], [-470, 0, 38, 30]]) crate(s, x, y, w, h);
    bench(s, -560, 92);
    umbrella(s, r, -668, 88, 66, ['#B05A68', '#E0AC98']);
  }, { tone: s => { s.fillStyle = `${HAZE}38`; s.fillRect(-1000, -300, 800, 310); } });
  stakes(g, -345);
}
function behindEast(g, r) {
  sheet(g, s => {
    for (const [x, y, w, h] of [[824, 0, 40, 30], [786, 0, 28, 38], [468, 0, 34, 26]]) crate(s, x, y, w, h);
    bench(s, 700, 84);
    umbrella(s, r, 596, 80, 60, ['#75579A', '#D9A0A0']);
  }, { tone: s => { s.fillStyle = `${HAZE}38`; s.fillRect(200, -300, 800, 310); } });
  stakes(g, 345);
}
/** A pole for the strings of lanterns. */
function paintPole(g, h) {
  sheet(g, s => {
    slab(s, box(-4.5, -h, 9, h + 2), BACK_TONE.body, { ...BACK_TONE, l: 2, d: 3.4 });
    slab(s, box(-13, -h + 7, 26, 6), BACK_TONE.body, { ...BACK_TONE, l: 1.6, d: 2 });
    slab(s, disc(0, -h - 3, 6), '#B05A68', { ...BACK_TONE, l: 1.8, d: 3 });
    slab(s, poly([[-12, 2], [-8, -14], [8, -14], [12, 2]]), BACK_TONE.body, { ...BACK_TONE, l: 2, d: 4 });
  }, { tone: s => { s.fillStyle = `${HAZE}38`; s.fillRect(-20, -300, 40, 310); } });
}
function crate(g, x, y, w, h) {
  const p = box(x - w / 2, y - h, w, h + 2);
  slab(g, p, BACK_TONE.body, { ...BACK_TONE, l: 2.2, d: 6 });
  g.fillStyle = BACK_TONE.dark;
  g.fillRect(x - w / 2, y - h * 0.66, w, 1.8);
  g.fillRect(x - w / 2, y - h * 0.33, w, 1.8);
}
function bench(g, x, w) {
  slab(g, box(x - w / 2, -22, w, 6), BACK_TONE.body, { ...BACK_TONE, l: 1.8, d: 2.4 });
  for (const d of [-1, 1]) slab(g, box(x + d * w * 0.36 - 3, -17, 6, 19), BACK_TONE.body, { ...BACK_TONE, l: 1.5, d: 2.4 });
}
function umbrella(g, r, x, h, w, colors) {
  slab(g, box(x - 2.4, -h, 4.8, h + 2), BACK_TONE.body, { ...BACK_TONE, l: 1.4, d: 2 });
  for (let i = 0; i < 6; i++) {
    const a = lerp(-w, w, i / 6), b = lerp(-w, w, (i + 1) / 6);
    g.fillStyle = colors[i % 2];
    const p = new Path2D();
    p.moveTo(x, -h - 28);
    p.lineTo(x + a, -h + 6);
    p.quadraticCurveTo(x + (a + b) / 2, -h - 3, x + b, -h + 6);
    p.closePath();
    g.fill(p);
    band(g, p, 1.6, 1.6, '#F0B8A0');
  }
}
/** The two thick posts that hold the bridge. */
function stakes(g, x) {
  const p = poly([[x - 9, 2], [x - 8, -66], [x - 4, -74], [x + 5, -73], [x + 8, -66], [x + 9, 2]]);
  stroke(g, p, INK, 5); slab(g, p, '#8A4F62', { lit: '#F3B07A', dark: '#54305F', l: 2.8, d: 6 });
  for (const y of [-60, -54, -48]) { g.fillStyle = INK; g.fillRect(x - 10.4, y - 1, 20.8, 5); g.fillStyle = '#E4BF98'; g.fillRect(x - 9.4, y, 18.8, 3); }
}

// ── Raft ──────────────────────────────────────────────────────────────────────────────────────────────────────────────

function paintRaft(g) {
  const r = new Rng(151), tone = { lit: '#F3B07A', dark: '#4A2550' };
  for (const x of [-72, 70]) {
    const p = poly([[x - 26, 14], [x + 26, 14], [x + 14, 30], [x - 14, 30]]);
    stroke(g, p, INK, 5);
    slab(g, p, '#7A4058', { ...tone, l: 2.4, d: 6 });
  }
  const p = box(-130, 0, 260, 16);
  slab(g, p, lin(g, -130, 0, 130, 0, [[0, '#C9806A'], [0.5, '#9C5862'], [1, '#6E3C5C']]), { dark: '#54305F', d: 3 });
  g.save();
  g.clip(p);
  for (let x = -118; x < 130; x += 26) { g.fillStyle = '#4A2550'; g.fillRect(x, 6, 2, 12); g.fillStyle = '#E8A07C90'; g.fillRect(x + 2, 9, 1.4, 7); }
  g.restore();
  innerLine(g, p, INK, 2);
  for (const x of [-104, 104]) for (const d of [-5, 1]) { g.fillStyle = INK; g.fillRect(x + d - 1, 5, 6, 13); g.fillStyle = '#E4BF98'; g.fillRect(x + d, 7, 4, 10); }
  g.fillStyle = lin(g, 0, 0, 0, 6, [[0, '#FFF1CE'], [0.55, '#FFF1CE'], [0.56, '#FFBE8C'], [1, '#FFBE8C']]);
  g.fillRect(-130, 0, 260, 6);
  g.fillStyle = PAPER;
  g.fillRect(-130, 0, 260, 2);
  g.fillStyle = INK;
  g.fillRect(-130, 6, 260, 2);
  for (let x = -100; x < 128; x += r.range(40, 60)) g.fillRect(x, 3, 1.6, 4);
}

/** Balloons that carry the raft: [x, y of the top, half width, height, [light, middle, edge]]. */
const BALLOONS = [
  [-104, -478, 46, 78, ['#FFE6A8', '#FFA055', '#D3484A']], [106, -486, 48, 74, ['#FFE0B8', '#F07C88', '#A23E7E']], [0, -552, 62, 100, ['#FFEAB0', '#FFB05E', '#DC5A48']],
];

function paintBalloon(g, w, h, [light, mid, rim], i) {
  const p = new Path2D(), k = w * 0.46;
  p.moveTo(-k, 0); p.bezierCurveTo(-w * 1.3, h * 0.2, -w * 1.3, h * 0.8, -k, h); p.lineTo(k, h); p.bezierCurveTo(w * 1.3, h * 0.8, w * 1.3, h * 0.2, k, 0); p.closePath();
  stroke(g, p, INK, 6);
  g.fillStyle = rad(g, -w * 0.12, h * 0.6, 0, w * 1.35, [[0, light], [0.45, mid], [1, rim]]); g.fill(p);
  g.save(); g.clip(p);
  for (let q = 1; q < 6; q++) {
    const y = h * q / 6, e = new Path2D();
    e.ellipse(0, y - 3, w * 1.2, 6, 0, 0, PI);
    stroke(g, e, `${rim}B8`, 1.8);
    g.save();
    g.translate(0, 1.8);
    stroke(g, e, '#FFF1C060', 1.2);
    g.restore();
  }
  g.restore();
  band(g, p, -w * 0.2, -h * 0.06, `${rim}80`); band(g, p, 4, 3, '#FFF1C0A0');
  const tone = { lit: '#F3B07A', dark: '#3D2460', l: 1.8, d: 4 };
  for (const [y, s] of [[-8, 1], [h - 2, 1]]) { const c = box(-k - 5, y, k * 2 + 10, 10 * s); stroke(g, c, INK, 5); slab(g, c, '#6B3A6E', tone); }
  const loop = disc(0, -13, 5); stroke(g, loop, INK, 5.6); stroke(g, loop, '#C9977E', 2.2);
  for (let q = -2; q <= 2; q++) {
    g.fillStyle = (q + i) % 2 ? '#C4444A' : '#EE7C4E';
    const t = poly([[q * 5 - 2.6, h + 9], [q * 5 + 2.6, h + 9], [q * 6.6 + 2, h + 40 - abs(q) * 5], [q * 6.6 - 2, h + 36 - abs(q) * 5]]);
    g.fill(t);
  }
}

const BALLOON = ['balloon0', 'balloon1', 'balloon2'];

function raft(ctx, v, px) {
  const p = v.platform(3), x = (p.x0 + p.x1) / 2, y = p.y, { t } = v, { bits, raft: sp } = v.s;
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = pass ? '#D9A98C' : INK; ctx.lineWidth = pass ? 1.3 : 3.4;
    for (let i = 0; i < 3; i++) {
      const [bx, by, , h] = BALLOONS[i], dx = sin(t * 0.012 + bx) * 5 + v.gust * 24, foot = by + sin(t * 0.016 + bx * 0.7) * 4 + h + 6;
      if (bx <= 0) line(ctx, x - 104, y + 4, x + bx + dx, foot);
      if (bx >= 0) line(ctx, x + 104, y + 4, x + bx + dx, foot);
    }
  }
  pin(ctx);
  for (let i = 0; i < 3; i++) {
    const [bx, by] = BALLOONS[i];
    stamp(ctx, bits[BALLOON[i]], x + bx + sin(t * 0.012 + bx) * 5 + v.gust * 24, by + sin(t * 0.016 + bx * 0.7) * 4, sin(t * 0.01 + bx) * 0.04 + v.gust * 0.1);
  }
  hangingLamp(ctx, v, x - 34, y + 14, 16, 0, 1.1, 31); hangingLamp(ctx, v, x + 36, y + 14, 10, 2, 1.1, 33);
  unpin(ctx);
  ctx.save(); ctx.translate(x, y); blit(ctx, sp, px); ctx.restore();
}

// ── The bridge ────────────────────────────────────────────────────────────────────────────────────────────────────────

const LINKS = 11, L = 30, HANG = 330, LIFT_T = 152, STEP = 11, TURN = 26;

/** One plank. Only a plank that can be stood on has the bright top of a floor. */
function paintPlank(g, solid) {
  const p = poly([[-14.4, 0], [14.4, 0], [14.2, 11], [-14.2, 11]]);
  stroke(g, p, INK, 3.4);
  slab(g, p, solid ? '#A35E5E' : '#86495A', { lit: solid ? null : '#C98272', dark: '#5E3255', l: 1.8, d: 3.4 });
  g.fillStyle = '#4A2550'; g.fillRect(-9, 6.4, 1.8, 3); g.fillRect(7.6, 6.4, 1.8, 3);
  if (!solid) return;
  g.fillStyle = INK; g.fillRect(-14.4, 5, 28.8, 2);
  g.fillStyle = '#FFBE8C';
  g.fillRect(-14.4, 3, 28.8, 2.4);
  g.fillStyle = '#FFF1CE';
  g.fillRect(-14.4, 0, 28.8, 3.4);
  g.fillStyle = PAPER;
  g.fillRect(-14.4, 0, 28.8, 1.6);
}

function paintBoard(g) { const p = box(-30, -4, 60, 8); stroke(g, p, INK, 4); slab(g, p, '#6E3C5C', { lit: '#9A5A6C', dark: '#4E2A52', l: 1.4, d: 2.4 }); }
function paintChip(g, l, w) { const p = poly([[l, 0], [0, w], [-l * 0.7, 0], [0, -w]]); stroke(g, p, INK, 3); g.fillStyle = '#C98A70'; g.fill(p); }

/** Where the second layer of boards sits, under the carrying ropes. */
const BOARDS = Array.from({ length: 7 }, (_, i) => { const x = -252 + i * 84; return [x, 18 + (1 - (x / HANG) ** 2) * 2]; });

/** The whole bridge as one piece, for the long time in which nothing happens to it. */
function paintFloor(g) {
  const rope = new Path2D(); rope.moveTo(-HANG, 9); rope.quadraticCurveTo(0, 34, HANG, 9);
  stroke(g, rope, INK, 5); stroke(g, rope, '#B98472', 2.2);
  for (const [x, y] of BOARDS) { g.save(); g.translate(x, y); paintBoard(g); g.restore(); }
  for (let i = 0; i < LINKS * 2; i++) { g.save(); g.translate(-HANG + (i + 0.5) * L, 0); paintPlank(g, true); g.restore(); }
}

/** Height of the hand rope at x while the bridge is whole. */
const railY = x => { const u = min(1, abs(x) / 345); return lerp(-33, -62, u * u); };

function paintRail(g) {
  const p = new Path2D(), n = 24;
  for (let i = 0; i <= n; i++) { const x = lerp(-345, 345, i / n); if (i) p.lineTo(x, railY(x)); else p.moveTo(x, railY(x)); }
  for (let k = -10; k <= 10; k += 2) { const x = k * L; p.moveTo(x, railY(x)); p.lineTo(x, 6); }
  g.lineJoin = 'round'; stroke(g, p, INK, 4.6); stroke(g, p, '#C9977E', 2);
}

/** Ticks since the first crack, or -1 while the bridge is whole. */
function collapse(v) {
  const t = v.t - v.stage.vars.bridgeAt;
  return t >= 0 && t < BRIDGE.warn + BRIDGE.down ? t : -1;
}

/**
 * Direction of link k in radians, 0 = level, PI / 2 = hanging straight down. After the snap a half swings down and knocks against its island a few times;
 * from LIFT_T ticks before the end the links are winched up one after the other, starting at the island.
 */
function slope(k, tb) {
  const u = tb - BRIDGE.warn;
  if (u <= 0) return 0;
  const swing = PI / 2 * (1 - exp(-u / 48) * abs(cos(u * 0.058))), wave = 0.3 * exp(-u / 55) * sin(u * 0.21 - k * 0.62) * k / LINKS + 0.02 * sin(u * 0.05 + k * 0.4);
  const up = smooth((u - (BRIDGE.down - LIFT_T) - k * STEP) / TURN);
  return max(0, swing + wave) * (1 - up);
}

const X = new Float32Array(LINKS + 1), Y = new Float32Array(LINKS + 1), RX = new Float32Array(LINKS + 1), RY = new Float32Array(LINKS + 1),
  SLOPE = new Float32Array(LINKS);

/** Work out where every joint of the left half is, and the hand rope above it. The right half is its mirror image. */
function chain(tb) {
  X[0] = -HANG; Y[0] = 0; RX[0] = -345; RY[0] = -62;
  for (let k = 0; k < LINKS; k++) {
    const a = SLOPE[k] = slope(k, tb), c = cos(a), s = sin(a), x = X[k + 1] = X[k] + c * L, y = Y[k + 1] = Y[k] + s * L;
    // The rope follows its plank: above it when the plank lies level, close beside it when it hangs.
    const h = lerp(railY(x), -13, a / (PI / 2)); RX[k + 1] = x - s * h; RY[k + 1] = y + c * h;
  }
}

/** What lies behind the fighters: hand ropes and their cords. */
function rail(ctx, v, tb) {
  if (tb < BRIDGE.warn) {
    const shiver = tb >= 0 ? sin(v.t * 1.1) * 0.05 * (0.4 + tb / BRIDGE.warn) : 0;
    pin(ctx); stamp(ctx, v.s.bits.rail, 0, 0, 0, 1, 1 + sin(v.t * 0.021) * 0.03 + shiver); unpin(ctx);
    return;
  }
  const { cord } = v.s.bits;
  chain(tb);
  pin(ctx);
  for (let d = -1; d < 2; d += 2) {
    for (let k = 0; k < LINKS; k++) {
      tie(ctx, cord, -d * RX[k], RY[k], -d * RX[k + 1], RY[k + 1]);
      if (k % 2 === 0 && SLOPE[k] < 0.7) tie(ctx, cord, -d * RX[k + 1], RY[k + 1], -d * X[k + 1], Y[k + 1]);
    }
  }
  unpin(ctx);
}

/** A piece of rope, as long as a link. */
function paintCord(g) {
  g.lineCap = 'round';
  const p = poly([[0, 0], [L, 0]], false);
  stroke(g, p, INK, 4.6);
  stroke(g, p, '#C9977E', 2);
}

/** Stretch it between two points. Needs a pinned context. */
function tie(ctx, cord, x0, y0, x1, y1) {
  stamp(ctx, cord, x0, y0, Math.atan2(y1 - y0, x1 - x0), Math.hypot(x1 - x0, y1 - y0) / L, 1);
}

/** The bridge in trouble: plank by plank. */
function brokenBridge(ctx, v, tb) {
  const { bits } = v.s, { t } = v, warn = tb < BRIDGE.warn, shake = warn ? 0.35 + 0.65 * tb / BRIDGE.warn : 0;
  pin(ctx);
  if (warn) {
    // The second layer of boards comes off first, one board after the other.
    for (let i = 0; i < 7; i++) {
      const fall = max(0, tb - 8 - ((i * 3) % 7) * 15), [x, y] = BOARDS[i], d = 0.26 * fall * fall, s = (i % 2) * 2 - 1;
      if (d < 900) stamp(ctx, bits.board, x + fall * s * 0.45, y + d + shake * sin(t * 1.2 + i * 2) * 1.6, fall * 0.06 * s);
    }
    for (let i = 0, y0 = 9; i < 8; i++) {                                               // the carrying ropes tremble
      const u = (i + 1) / 8, y1 = 9 + 50 * u * (1 - u) + (i < 7 ? shake * sin(t * 0.9 + i * 1.4) * 2 : 0), x = -HANG + i * HANG / 4;
      tie(ctx, bits.cord, x, y0, x + HANG / 4, y1);
      y0 = y1;
    }
  } else chain(tb);
  for (let d = -1; d < 2; d += 2) {
    for (let k = 0; k < LINKS; k++) {
      const i = d < 0 ? k : 2 * LINKS - 1 - k;
      // While it creaks the planks jump by a hair, never enough to lie about where the floor is.
      if (warn) stamp(ctx, bits.bright, d * (HANG - (k + 0.5) * L), shake * sin(t * 1.25 + i * 2.3) * 1.5, shake * sin(t * 0.97 + i * 1.7) * 0.035);
      else stamp(ctx, bits.plank, -d * (X[k] + X[k + 1]) / 2, (Y[k] + Y[k + 1]) / 2, -d * SLOPE[k]);
    }
  }
  if (warn) {
    for (let i = 0; i < 16; i++) {
      const u = (t * 0.9 + i * 17.3) % 44;
      stamp(ctx, bits.chip1, ((i * 0.618) % 1 - 0.5) * 620 + sin(i * 9) * u * 0.3, 14 + 0.13 * u * u + u, u * 0.2 + i, 1 - u / 44);
    }
  } else if (tb - BRIDGE.warn < 80) {                                                   // broken wood from the middle, thrown up and falling out of the world
    const u = tb - BRIDGE.warn;
    for (let i = 0; i < 14; i++) {
      const s = i % 2 ? 1 : -1;
      stamp(
        ctx, i % 3 ? bits.chip0 : bits.chip1, s * (6 + i * 4 + u * (0.6 + (i % 4) * 0.7)), -u * (3 + (i % 5) * 1.5) + 0.21 * u * u, u * 0.14 * s + i,
        0.6 + (i * 5 % 9) / 12,
      );
    }
  }
  unpin(ctx);
  // coral light runs along the edge
  if (warn) { ctx.globalAlpha = (0.45 + 0.45 * sin(t * 0.42)) * min(1, tb / 12); ctx.fillStyle = '#FF5A4E'; ctx.fillRect(-HANG, 0, HANG * 2, 5); ctx.globalAlpha = 1; }
}

/** The moment it can be stood on again, the whole floor lights up. */
function repaired(ctx, v, tb) {
  const { bridgeUp } = v.stage.vars, u = v.t - bridgeUp;
  if (tb >= 0 || !bridgeUp || u < 0 || u > 16) return;
  ctx.globalAlpha = 1 - u / 16; ctx.fillStyle = PAPER; ctx.fillRect(-HANG, -2, HANG * 2, 8); ctx.globalAlpha = 1;
}

/** A curl of steam. */
function paintSteam(g) {
  const p = new Path2D();
  p.moveTo(0, 0);
  p.bezierCurveTo(16, -18, -14, -36, 4, -58);
  p.bezierCurveTo(-4, -36, 26, -18, 0, 0);
  g.fillStyle = '#FFE9D2';
  g.fill(p);
}

/** Steam from the kitchen window: three curls that climb and tear off. */
function steam(ctx, s, t) {
  pin(ctx);
  for (let i = 0; i < 3; i++) {
    const u = (t * 0.006 + i / 3) % 1, k = sin(u * PI);
    ctx.globalAlpha = 0.34 * k;
    stamp(ctx, s, -606 + i * 44 + sin(t * 0.02 + i * 2) * 5, 150 - u * 62, 0, 0.5 + 0.6 * k, 0.6 + 0.5 * u);
  }
  ctx.globalAlpha = 1;
  unpin(ctx);
}

// ── Foreground ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A dark paper umbrella and the corner of a stall. */
function paintCorner(g, w, h, seed) {
  const r = new Rng(seed), dark = '#22163F', rim = '#B0607E';
  const x = w * 0.34, y = h * 0.74, R = w * 0.44;
  g.save(); g.translate(x, y); g.rotate(-0.22);
  g.fillStyle = dark; g.fillRect(-3, -6, 6, h);
  for (let i = 0; i < 6; i++) {
    const a = lerp(-R, R, i / 6), b = lerp(-R, R, (i + 1) / 6), p = new Path2D();
    p.moveTo(0, -R * 0.62);
    p.quadraticCurveTo(a * 0.7, -R * 0.42, a, 0);
    p.quadraticCurveTo((a + b) / 2, -R * 0.1, b, 0);
    p.quadraticCurveTo(b * 0.7, -R * 0.42, 0, -R * 0.62);
    p.closePath();
    g.fillStyle = i % 2 ? '#33204F' : dark;
    g.fill(p);
    band(g, p, 1.6, 2, rim);
  }
  g.fillStyle = dark; g.fill(poly([[-4, -R * 0.58], [0, -R * 0.8], [4, -R * 0.58]]));
  g.restore();
  slab(g, poly(cut([[0, h], [0, h * 0.72], [w * 0.2, h * 0.7], [w * 0.22, h * 0.82], [w * 0.62, h * 0.8], [w * 0.66, h]], r, 40, 1)), dark, { lit: rim, l: 2 });
  g.globalAlpha = 0.9;
  for (const [dx, i] of [[0.56, 0], [0.7, 1]]) {
    g.save();
    g.translate(w * dx, h * 0.62 + i * 8);
    g.scale(1.5, 1.5);
    paintLamp(g, ...LAMPS[i], i);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = '#22163F8C';
    g.fillRect(-14, -8, 28, 60);
    g.restore();
  }
  g.globalAlpha = 1;
}
