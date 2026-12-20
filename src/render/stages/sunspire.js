// Sunspire Terrace. Golden hour above the clouds: a low sun inside a broken gate on the left, the spire that gave the place its name on the right.
// Light: warm, from the upper left. Shadows drift to mauve. The band of sky right behind the fight is the quietest part of the picture.
import { banner, kites, moteField, motes, pin, put, stamp } from './live.js';
import { enterLayer } from './parallax.js';
import {
  INK, PAPER, TAU, Rng, alpha, band, blit, blocks, bolt, box, chip, clamp, cloud, cloudShape, column, crag, crags, curve, cut, cypress, disc, innerLine, lerp, lin,
  mix, moved, poly, rad, shade, sheet, slab, smooth, stroke, tuft, veil, vine,
} from './paint.js';

const { sin, cos, PI, abs, min } = Math;

const SKY = 0.06, FAR = 0.16, DRIFT = 0.26, MID = 0.42;
const SUN_AT = [-262, -122];
const GATE = { x: -300, y: -98, r: 142 };

const STONE = ['#4B3563', '#6A486F', '#8F6079', '#B57E7C', '#D6A482', '#F0CB97'];   // the shard, shadow to light
const HAZE = '#F0C29B', DUSK = '#4C3A8016';                                       // a thin veil keeps the sunset behind the fighters in the middle values
/** The near banners are crimson, those on the far ruins have faded: [cloth, shadow, trim, part that folds away from the sun]. */
const CRIMSON = ['#C14A50', '#8A3457', '#F2C069'], FADED = ['#B0566A', '#8A4569', '#E8B27E'], FOLD = '#5A1F5666';
const POLLEN = { p0: 0.5, p1: 0.95, vx: 0.32, vy: -0.1, sway: 46, size: 3.2, spin: 0.03 };
/** Clouds that drift between the far islands and the near ruins: [start x, y, speed, sprite, scale]. */
const DRIFTING = [[120, -6, 0.05, 0, 1], [980, -168, 0.036, 1, 0.7], [1500, 66, 0.07, 1, 1.15], [620, 96, 0.06, 0, 0.8]];

export default {
  light: { key: '#FFDFA6', ambient: '#8A73AE', rim: '#9CC7FF' },
  thumb: { x: 0, y: -130, zoom: 0.66 },

  paint(b) {
    return {
      sky: b.layer(SKY, 1, paintSky, { opaque: true }),
      far: b.layer(FAR, 1.2, paintFar, { y0: -420, y1: 250 }),
      drift: [61, 64].map(seed => b.sprite(-190, -110, 190, 20, 1, g => paintDrift(g, new Rng(seed)))),
      ruinsL: b.sprite(-1004, -150, -420, 330, 1.2, g => paintMid(g, 'left')),
      ruinsR: b.sprite(430, -240, 1004, 330, 1.2, g => paintMid(g, 'right')),
      sea: b.layer(MID, 1.1, paintSea, { y0: 130 }),
      shard: b.sprite(-660, -120, 660, 640, 1.5, paintShard, { half: true }),
      ledge: b.sprite(-130, -8, 130, 62, 2, paintLedge, { half: true }),
      left: b.sprite(0, 0, 200, 165, 1.25, g => paintCorner(g, 200, 165, 5)),
      right: b.sprite(0, 0, 180, 140, 1.25, g => { g.translate(180, 0); g.scale(-1, 1); paintCorner(g, 180, 140, 11); }),
      pollen: moteField(36, 8),
      shaft: b.sprite(0, -60, 1150, 60, 0.5, paintShaft, { tooth: 0 }),
      bits: b.atlas(2, {
        teeth: [-102, -102, 102, 102, paintTeeth],
        flagL: [-31, 0, 31, 164, g => paintBanner(g, 56, 158, CRIMSON, true)],
        flagR: [-31, 0, 31, 142, g => paintBanner(g, 56, 136, CRIMSON, true)],
        farL: [-17, 0, 17, 114, g => paintBanner(g, 30, 112, FADED, false)],
        farR: [-14, 0, 14, 82, g => paintBanner(g, 24, 80, FADED, false)],
        ...Object.fromEntries(WINGS.map((f, i) => [`bird${i}`, [-10, -10, 10, 10, g => paintBird(g, f)]])),
        ...kites('#FFEFC4'),
      }),
    };
  },

  back(ctx, v, cam) {
    const { s, t } = v;
    enterLayer(ctx, cam, SKY);
    blit(ctx, s.sky);
    pin(ctx);
    ctx.globalAlpha = 0.5; stamp(ctx, s.bits.teeth, SUN_AT[0], SUN_AT[1], t * 0.0011); ctx.globalAlpha = 1;
    ctx.restore();

    enterLayer(ctx, cam, FAR);
    blit(ctx, s.far);
    birds(ctx, s.bits, t);
    ctx.restore();

    if (!v.low) {
      enterLayer(ctx, cam, DRIFT);
      for (const [x, y, speed, i, k] of DRIFTING) {
        const c = s.drift[i], at = (x + t * speed) % 2100 - 1050;
        ctx.drawImage(c.c, at + c.x * k, y + c.y * k, c.w * k, c.h * k);
      }
      ctx.restore();
    }

    enterLayer(ctx, cam, MID);
    blit(ctx, s.ruinsL);
    blit(ctx, s.ruinsR);
    blit(ctx, s.sea);
    pin(ctx);
    banner(ctx, s.bits.farL, -606, -88, t, 0.3 + v.gust);
    banner(ctx, s.bits.farR, -522, -86, t + 40, 0.25 + v.gust);
    if (!v.low) shafts(ctx, s.shaft, t);
    ctx.restore();

    if (!v.low) motes(ctx, s.bits, s.pollen, cam, t, POLLEN);
  },

  stage(ctx, v, cam) {
    const { s, t } = v, px = cam.zoom * v.px;
    blit(ctx, s.shard, px);
    pin(ctx);
    banner(ctx, s.bits.flagL, -300, 46, t, v.gust, FOLD);
    banner(ctx, s.bits.flagR, 296, 46, t + 70, v.gust, FOLD);
    for (let i = 1; i < 3; i++) {
      const p = v.platform(i);
      ctx.save();
      ctx.translate((p.x0 + p.x1) / 2, p.y);
      if (i === 2) ctx.scale(-1, 1);
      blit(ctx, s.ledge, px);
      ctx.restore();
    }
  },

  front(ctx, v, cam) {
    v.corners(ctx, cam, v.s.left, v.s.right);
  },
};

// ── Sky ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

function paintSky(g, b) {
  const r = new Rng(11), w = b.x1 - b.x0, h = b.y1 - b.y0, [sx, sy] = SUN_AT;
  g.fillStyle = lin(g, 0, -400, 0, 390, [[0, '#6470B0'], [0.28, '#9583BC'], [0.46, '#CC9AAC'], [0.585, '#EFC09B'], [0.68, '#E3A793'], [1, '#A983A8']]);
  g.fillRect(b.x0, b.y0, w, h);
  g.fillStyle = rad(g, sx, sy, 0, 560, [[0, '#FFE6B4D0'], [0.2, '#FFDCA880'], [0.55, '#FBC79A30'], [1, '#FBC79A00']]);
  g.fillRect(b.x0, b.y0, w, h);

  // Rays: hard-edged wedges of light, uneven on purpose.
  g.fillStyle = rad(g, sx, sy, 60, 760, [[0, '#FFF2CF00'], [0.1, '#FFF2CF38'], [0.55, '#FFEBC01C'], [1, '#FFEBC000']]);
  g.beginPath();
  for (let i = 0, a = 0.1; i < 19; i++) {
    const open = r.range(0.06, 0.17);
    g.moveTo(sx, sy); g.lineTo(sx + cos(a) * 900, sy + sin(a) * 900); g.lineTo(sx + cos(a + open) * 900, sy + sin(a + open) * 900); g.closePath();
    a += open + r.range(0.12, 0.24);
  }
  g.fill();

  // Long evening clouds, high up. They gather in two groups.
  for (const [x, y, l, d] of [
    [250, -300, 330, 13], [360, -276, 260, 9], [180, -262, 190, 7], [470, -236, 250, 10], [-560, -322, 250, 10], [-480, -300, 170, 7], [-640, -246, 200, 8],
    [40, -352, 240, 8],
  ]) {
    const p = poly(cut(
      [[x - l / 2, y], [x - l * 0.2, y - d * 0.8], [x + l * 0.18, y - d], [x + l / 2, y - d * 0.3], [x + l * 0.2, y + d * 0.45], [x - l * 0.25, y + d * 0.35]], r, 60,
      1.5,
    ));
    g.fillStyle = '#B898BE'; g.globalAlpha = 0.75; g.fill(p);
    band(g, p, 0, -d * 0.55, '#F6C8A4');
    g.globalAlpha = 1;
  }

  // Cumulus towers on the right balance the sun on the left.
  sheet(g, s => {
    const tone = { body: '#CFA0B2', lit: '#F3C9A8', dark: '#AC8AB6' };
    cloud(s, r, 560, 60, 420, 250, { ...tone, bumps: 8, lean: -0.5 });
    cloud(s, r, 300, 74, 330, 130, { ...tone, bumps: 7 });
    cloud(s, r, 700, 80, 300, 150, { ...tone, bumps: 6 });
    cloud(s, r, -640, 70, 320, 150, { ...tone, body: '#D9A7AC', bumps: 7, lean: 0.4 });
  }, { tone: s => { s.fillStyle = lin(s, 0, -190, 0, 80, [[0, '#F0C29B00'], [1, '#F0C29BD0']]); s.fillRect(b.x0, b.y0, w, h); }, opacity: 0.9 });

  // The sea of clouds, seen from far away.
  for (const [y, size, body, lit, dark] of [
    [84, 24, '#EFC0A0', '#F6CFAA', '#E5B1A0'], [118, 40, '#E2AE9F', '#F2C5A6', '#D29FA3'], [168, 60, '#CF9AA3', '#E9B6A3', '#B58BA6'],
  ]) {
    sheet(g, s => {
      for (let x = b.x0 - 60; x < b.x1 + 100; x += size * r.range(2.6, 3.8)) {
        cloud(s, r, x, y + size * 0.7, size * r.range(6, 10), size * r.range(0.7, 1.5), { body, lit, dark, bumps: r.between(4, 7) });
      }
      s.fillStyle = body; s.fillRect(b.x0, y + size * 0.42, w, 400);
    }, { shadow: [0, -3, 12, '#8E6AA040'] });
  }
  g.fillStyle = lin(g, 0, 150, 0, 390, [[0, '#A983A800'], [1, '#7D6699C0']]);
  g.fillRect(b.x0, 150, w, 300);

  veil(g, DUSK);
  // The sun itself, cut from three sheets.
  g.fillStyle = '#FFE9BE'; g.globalAlpha = 0.55; g.fill(disc(sx, sy, 62)); g.globalAlpha = 1;
  g.fillStyle = '#FFF2D3'; g.fill(disc(sx, sy, 46));
}

/** A ring of paper triangles around the sun. It turns very slowly. */
function paintTeeth(g) {
  g.fillStyle = '#FFE7B8'; g.beginPath();
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * TAU, l = i % 2 ? 88 : 100;
    g.moveTo(cos(a - 0.07) * 72, sin(a - 0.07) * 72); g.lineTo(cos(a) * l, sin(a) * l); g.lineTo(cos(a + 0.07) * 72, sin(a + 0.07) * 72);
  }
  g.fill();
}

// ── Far islands ───────────────────────────────────────────────────────────────────────────────────────────────────────

const FAR_TONE = { body: '#C596A6', lit: '#F4CBA2', dark: '#A17CA3' };
const FAR_ROCK = ['#9877A2', '#AE86A5', '#C496A6', '#D9A9A3', '#EDC09F'];

/** A floating island: a thin sunlit top and hanging rock. */
function isle(g, r, x, y, w, h, colors, top, crags = 3) {
  const list = [];
  for (let i = 0; i < crags; i++) {
    const u = (i + 0.5) / crags - 0.5;
    list.push([x + u * w * 0.82, w / crags * r.range(1.15, 1.6), h * r.range(0.5, 0.8) * (1 - abs(u) * 0.7)]);
  }
  list.push([x + w * r.range(-0.12, 0.12), w * 0.62, h]);
  for (const [cx, cw, ch] of list) crag(g, r, { x: cx, y, w: min(cw, w), h: ch, lean: r.range(-0.08, 0.08) * w, rows: 4, colors });
  const p = poly(cut(
    [[x - w / 2, y], [x - w * 0.47, y - h * 0.05], [x + w * 0.46, y - h * 0.05], [x + w / 2, y], [x + w * 0.4, y + h * 0.07], [x - w * 0.42, y + h * 0.06]], r, 40, 1.4,
  ));
  g.fillStyle = top; g.fill(p);
}

function paintFar(g, b) {
  const r = new Rng(23), w = b.x1 - b.x0;
  const haze = (y0, y1, a0, a1) => s => { s.fillStyle = lin(s, 0, y0, 0, y1, [[0, alpha(HAZE, a0)], [1, alpha(HAZE, a1)]]); s.fillRect(b.x0, b.y0, w, b.y1 - b.y0); };

  // Small shards, still drifting upward. Each keeps one thing from before.
  sheet(g, s => {
    for (const [x, y, iw, what] of [
      [66, -196, 84, 'temple'], [-585, -150, 112, 'trees'], [196, -112, 50, ''], [612, -196, 104, 'arch'], [-70, -262, 40, ''], [470, -334, 44, ''],
    ]) {
      isle(s, r, x, y, iw, iw * 0.62, FAR_ROCK, '#F2C9A2');
      if (what === 'trees') for (const [dx, h] of [[-0.28, 0.46], [-0.12, 0.62], [0.22, 0.38]]) cypress(s, r, x + iw * dx, y, iw * h, iw * 0.13, FAR_TONE);
      if (what === 'temple') {
        for (let i = -2; i <= 2; i++) slab(s, box(x + i * 8 - 2, y - 18, 4, 18), FAR_TONE.body, { lit: FAR_TONE.lit, dark: FAR_TONE.dark, l: 0.8, d: 2 });
        const dome = new Path2D();
        dome.moveTo(x - 22, y - 18);
        dome.lineTo(x + 22, y - 18);
        dome.lineTo(x + 19, y - 22);
        dome.bezierCurveTo(x + 17, y - 38, x - 17, y - 38, x - 19, y - 22);
        dome.closePath();
        slab(s, dome, '#D8A79C', { lit: FAR_TONE.lit, dark: FAR_TONE.dark, l: 1.2, d: 8 });
      }
      if (what === 'arch') {
        const a = new Path2D();
        a.moveTo(x - 24, y);
        a.lineTo(x - 24, y - 30);
        a.lineTo(x + 8, y - 30);
        a.lineTo(x + 16, y - 24);
        a.lineTo(x + 22, y - 24);
        a.lineTo(x + 22, y);
        a.lineTo(x + 12, y);
        a.lineTo(x + 12, y - 8);
        a.arc(x - 1, y - 8, 12, 0, PI, true);
        a.lineTo(x - 13, y);
        a.closePath();
        slab(s, a, FAR_TONE.body, { lit: FAR_TONE.lit, dark: FAR_TONE.dark, l: 1.2, d: 4 });
        cypress(s, r, x - 36, y, 34, 10, FAR_TONE);
      }
    }
  }, { tone: haze(-340, 0, 0.42, 0.62) });

  sheet(g, s => { gateIsland(s, r); spireIsland(s, r); }, { tone: haze(-260, 130, 0.1, 0.72), shadow: [5, 6, 14, '#8A5F9A38'] });

  // Clouds that hide where the islands end.
  sheet(g, s => {
    for (const [x, y, cw, ch] of [[-470, 128, 360, 54], [-190, 136, 330, 46], [90, 128, 300, 38], [330, 140, 360, 58], [600, 126, 340, 60], [-700, 134, 300, 60]]) {
      cloud(s, r, x, y, cw, ch, { body: '#E7B49F', lit: '#F9D6AE', dark: '#CE9BA4', bumps: r.between(6, 9) });
    }
    s.fillStyle = '#E7B49F'; s.fillRect(b.x0, 115, w, 200);
  }, { tone: s => { s.fillStyle = lin(s, 0, 110, 0, 250, [[0, '#D49BA200'], [1, '#B787A5']]); s.fillRect(b.x0, 60, w, 300); }, shadow: [0, -4, 14, '#8E6AA048'] });
  veil(g, DUSK);
}

/** The Sun Gate: a ring of voussoirs whose upper right part has come loose and hangs in the air. */
function gateIsland(g, r) {
  const { x, y, r: R } = GATE, base = 62;
  isle(g, r, x, base, 330, 118, FAR_ROCK, '#F2C89E', 4);
  const n = 30;
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) / n * TAU - PI / 2, u = (i + 0.5) / n;                       // u runs clockwise from the top
    const loose = smooth(1 - abs(u - 0.14) / 0.13), push = loose * loose * r.range(18, 46), spin = loose * r.range(-0.5, 0.5);
    const cx = x + cos(a) * (R - 15 + push), cy = y + sin(a) * (R - 15 + push) - push * 0.3, half = PI / n * 0.94, ro = R * r.range(0.985, 1.015);
    const at = (rad0, da) => {
      const px = x + cos(a + da) * rad0 - (x + cos(a) * (R - 15)), py = y + sin(a + da) * rad0 - (y + sin(a) * (R - 15));
      return [cx + px * cos(spin) - py * sin(spin), cy + px * sin(spin) + py * cos(spin)];
    };
    const p = poly([at(R - 31, -half), at(ro, -half), at(ro, half), at(R - 31, half)]);
    const face = -cos(a) * 0.6 - sin(a) * 0.6;                                       // how much the outside of the ring looks at the sun
    g.fillStyle = mix(FAR_TONE.dark, FAR_TONE.lit, clamp(0.46 + face * 0.4 + r.range(-0.05, 0.05), 0, 1)); g.fill(p);
    band(g, p, 2, 2, FAR_TONE.lit);
    band(g, p, -3, -3, FAR_TONE.dark);
    if (i % 2 === 0) {                                                                // rays, like a crown
      const l = i % 4 === 0 ? 46 : 26, ray = poly([at(R + 3, -half * 0.62), at(R + l, 0), at(R + 3, half * 0.62)]);
      g.fillStyle = mix(FAR_TONE.dark, FAR_TONE.lit, clamp(0.5 + face * 0.45, 0, 1)); g.fill(ray);
    }
  }
  // Steps and two worn guardians.
  slab(g, poly([[x - 104, base - 2], [x - 92, base - 18], [x + 92, base - 18], [x + 104, base - 2]]), FAR_TONE.body, { lit: FAR_TONE.lit, dark: FAR_TONE.dark, d: 10 });
  slab(g, poly([[x - 82, base - 18], [x - 72, base - 32], [x + 72, base - 32], [x + 82, base - 18]]), FAR_TONE.body, { lit: FAR_TONE.lit, dark: FAR_TONE.dark, d: 10 });
  column(g, r, x - 126, base, 92, 17, { ...FAR_TONE });
  column(g, r, x + 128, base, 58, 17, { ...FAR_TONE, broken: true });
  cypress(g, r, x - 150, base, 66, 17, FAR_TONE);
  cypress(g, r, x + 152, base, 48, 14, FAR_TONE);
}

/** The spire. Its upper half broke off long ago and still has not fallen. */
function spireIsland(g, r) {
  const x = 372, base = 66, tone = { lit: FAR_TONE.lit, dark: FAR_TONE.dark };
  isle(g, r, x + 12, base, 380, 130, FAR_ROCK, '#EFC39E', 4);
  // Lower town
  for (const [dx, w, h, roof] of [[-150, 34, 40, 16], [-118, 26, 62, 20], [-92, 30, 34, 0], [92, 32, 50, 18], [126, 40, 34, 14], [162, 24, 56, 20]]) {
    slab(g, box(x + dx - w / 2, base - h, w, h), FAR_TONE.body, { ...tone, l: 1.5, d: w * 0.45 });
    if (roof) {
      slab(g, poly([[x + dx - w * 0.62, base - h], [x + dx - w * 0.05, base - h - roof], [x + dx + w * 0.62, base - h]]), '#D59A94', { ...tone, l: 1.5, d: w * 0.5 });
    }
  }
  const tower = (y0, y1, w0, w1, dx0, dx1, broken) => {
    const L = [], R = [], n = 9;
    for (let i = 0; i <= n; i++) {
      const t = i / n, w = lerp(w0, w1, t ** 0.8), c = x + lerp(dx0, dx1, t), y = lerp(y0, y1, t);
      L.push([c - w / 2, y]);
      R.push([c + w / 2, y]);
    }
    if (broken === 'top') {
      const a = L.pop(), z = R.pop();
      L.push([a[0], a[1] + 14], [a[0] + (z[0] - a[0]) * 0.3, a[1] - 3], [a[0] + (z[0] - a[0]) * 0.55, a[1] + 17], [a[0] + (z[0] - a[0]) * 0.8, a[1] + 5]);
      R.push([z[0], z[1] + 20]);
    }
    if (broken === 'foot') {
      const a = L.shift(), z = R.shift(), d = z[0] - a[0];
      L.unshift([a[0] + d * 0.75, a[1] - 2], [a[0] + d * 0.5, a[1] + 14], [a[0] + d * 0.28, a[1] - 4], [a[0], a[1] - 10]);
      R.unshift([z[0], z[1] - 14]);
    }
    const p = poly([...L, ...R.reverse()]);
    slab(g, p, lin(g, x - w0 / 2, 0, x + w0 / 2, 0, [[0, '#E2B19F'], [0.55, FAR_TONE.body], [1, '#AF85A5']]), { ...tone, l: 2, d: 13 });
    return p;
  };
  const low = tower(base, -116, 84, 46, 0, 2, 'top');
  g.save(); g.clip(low); g.fillStyle = FAR_TONE.dark;
  for (let y = base - 34; y > -116; y -= 34) g.fillRect(x - 60, y, 120, 2.2);
  g.restore();
  for (const y of [-12, -80]) slab(g, poly([[x - 40, y], [x - 34, y + 11], [x + 36, y + 11], [x + 42, y]]), '#E6B79E', { ...tone, l: 1.5, d: 9 });
  g.fillStyle = '#8F6E9C';
  for (const [dx, y] of [[-12, 20], [8, 4], [-6, -44], [12, -56], [-2, -98]]) {
    g.beginPath();
    g.moveTo(x + dx - 4, y + 16);
    g.lineTo(x + dx - 4, y + 4);
    g.lineTo(x + dx, y - 2);
    g.lineTo(x + dx + 4, y + 4);
    g.lineTo(x + dx + 4, y + 16);
    g.fill();
  }
  g.save();
  g.translate(x + 14, -170); g.rotate(0.07); g.translate(-x - 14, 170);
  tower(-142, -318, 44, 9, 14, 12, 'foot');
  slab(g, poly([[x - 10, -206], [x - 6, -197], [x + 34, -197], [x + 38, -206]]), '#E6B79E', { ...tone, l: 1.5, d: 8 });
  g.fillStyle = FAR_TONE.lit; g.beginPath();                                          // half a sun on the tip
  for (let i = 0; i < 7; i++) {
    const a = PI + i / 6 * PI, q = 0.16;
    g.moveTo(x + 12 + cos(a - q) * 12, -318 + sin(a - q) * 12);
    g.lineTo(x + 12 + cos(a) * 26, -318 + sin(a) * 26);
    g.lineTo(x + 12 + cos(a + q) * 12, -318 + sin(a + q) * 12);
  }
  g.fill();
  slab(g, disc(x + 12, -318, 12), '#F0C79E', { ...tone, l: 2, d: 5 });
  g.restore();
  for (const [dx, y, s] of [[-28, -134, 8], [42, -126, 10], [30, -150, 5], [-18, -152, 4], [56, -152, 5]]) chip(g, r, x + dx, y, s, FAR_ROCK);
}

/** Wing positions of a flap, from down to up. */
const WINGS = [-0.9, -0.5, -0.1, 0.3, 0.7, 1];

/** A bird far away is two wings and a direction. */
function paintBird(g, f) {
  const s = 7;
  g.fillStyle = '#7A5B8C'; g.beginPath();
  g.moveTo(s * 0.5, 0.6); g.lineTo(-s * 0.2, -f * s * 0.75 - 1); g.lineTo(-s * 1.1, -s * 0.25 - f * s * 1.05); g.lineTo(-s * 0.5, 1.2);
  g.lineTo(-s * 0.3, s * 0.5 - f * s * 0.75); g.lineTo(-s * 0.15, 1.4); g.closePath(); g.fill();
}

/** One flock that crosses the sky, banks, and comes back after a while. */
function birds(ctx, bits, t) {
  const u = (t * 0.62 + 500) % 1900, x0 = u - 820, fall = sin(u * 0.004) * 46;
  for (let i = 0; i < 13; i++) {
    const row = (i + 1) >> 1, side = i % 2 ? 1 : -1, x = x0 - row * 17 + sin(t * 0.021 + i * 1.7) * 4, y = -236 + fall + side * row * 7.5 + sin(t * 0.017 + i) * 4;
    // Flap in bursts, then glide.
    const f = sin(t * 0.26 + i * 0.9) * smooth(sin(t * 0.013 + i * 0.35) * 1.6 + 0.5), size = 18 + (i * 7 % 5) * 1.4;
    put(ctx, bits[BIRDS[clamp(Math.round((f + 0.9) / 1.9 * 5), 0, 5)]], x, y, size, size);
  }
}
const BIRDS = WINGS.map((f, i) => `bird${i}`);

// ── Near ruins ────────────────────────────────────────────────────────────────────────────────────────────────────────

const MID_TONE = { body: '#AE7D94', lit: '#EBBA97', dark: '#805C8B' };
const MID_ROCK = ['#6F5385', '#85628C', '#9F7492', '#BD8C93', '#DCAA93'];

const GREEN = { body: '#8D7193', lit: '#D9A78F', dark: '#6A5286' };

function paintMid(g, side) {
  const r = new Rng(side === 'left' ? 37 : 41);
  sheet(g, s => {
    if (side === 'left') {                                                            // what is left of a colonnade
      isle(s, r, -760, 92, 660, 230, MID_ROCK, '#E6B594', 5);
      cypress(s, r, -778, 90, 160, 42, GREEN);
      for (const [x, h, broken] of [[-900, 178], [-816, 178], [-732, 178], [-648, 178], [-564, 178], [-476, 74, true]]) {
        column(s, r, x, 90, h, 30, { ...MID_TONE, broken });
      }
      slab(
        s, poly(cut([[-930, -116], [-930, -88], [-536, -88], [-532, -98], [-546, -104], [-538, -116]], r, 70, 1.5)), MID_TONE.body,
        { lit: MID_TONE.lit, dark: MID_TONE.dark, d: 8 },
      );
      slab(s, poly([[-938, -126], [-930, -116], [-600, -116], [-594, -126]]), MID_TONE.body, { lit: MID_TONE.lit, dark: MID_TONE.dark, d: 5 });
      cypress(s, r, -522, 92, 104, 30, GREEN);
      for (const [x, y, q] of [[-506, -112, 9], [-486, -128, 6], [-520, -140, 5]]) chip(s, r, x, y, q, MID_ROCK);
    } else {                                                                          // two arches of a lost aqueduct
      isle(s, r, 790, 60, 640, 250, MID_ROCK, '#E0AE92', 5);
      aqueduct(s, r, 520, 58);
      cypress(s, r, 492, 60, 116, 32, GREEN);
      cypress(s, r, 862, 60, 168, 44, GREEN);
      cypress(s, r, 900, 60, 120, 34, GREEN);
    }
  }, {
    tone: s => { s.fillStyle = lin(s, 0, -120, 0, 280, [[0, '#EDBB9E22'], [0.5, '#E9B09C70'], [1, '#DDA19DF0']]); s.fillRect(-1100, -300, 2200, 900); },
    shadow: [6, 8, 18, '#7A4F9040'],
  });
  veil(g, DUSK);
}

/** The near sea of clouds: three rows, each larger and darker than the one behind it. */
function paintSea(g, b) {
  const r = new Rng(43), w = b.x1 - b.x0;
  const rows = [[246, 0.8, '#D9A3A0', '#F5CBA7', '#BA8BA5'], [330, 1.15, '#BD8EA2', '#E4B5A4', '#9B77A2'], [440, 1.5, '#9A7AA1', '#C49BA8', '#7D669B']];
  rows.forEach(([y, k, body, lit, dark], i) => {
    sheet(g, s => {
      for (let x = b.x0 - 80; x < b.x1 + 160; x += r.range(150, 230) * k) {
        cloud(s, r, x, y + 34 * k, r.range(340, 490) * k, r.range(56, 96) * k, { body, lit, dark, bumps: r.between(6, 9), s: 0.8 });
      }
      s.fillStyle = body; s.fillRect(b.x0, y + 18 * k, w, 400);
    }, {
      tone: s => { s.fillStyle = lin(
        s, 0, y - 20, 0, y + 110 * k, [[0, `${body}00`], [1, mix(body, rows[min(i + 1, 2)][4], 0.75)]],
      ); s.fillRect(b.x0, y - 100, w, 700); },
      shadow: [0, -5, 18, '#7A4F9050'],
    });
  });
  veil(g, DUSK);
}

function paintDrift(g, r) {
  sheet(g, s => { cloud(s, r, 20, 0, 300, 70, { body: '#E3B0A3', lit: '#FBDDB4', dark: '#CB9BA8', bumps: 8 }); cloud(
    s, r, -80, 6, 190, 40, { body: '#E8B7A3', lit: '#FBDDB4', dark: '#CB9BA8', bumps: 6 },
  ); },
    { tone: s => { s.fillStyle = lin(s, 0, -40, 0, 14, [[0, '#E8B7A300'], [1, '#EDBFA2']]); s.fillRect(-300, -200, 600, 300); }, opacity: 0.85 });
  veil(g, DUSK);
}

function paintShaft(g) {
  g.fillStyle = lin(g, 0, 0, 1150, 0, [[0, '#FFE9B800'], [0.16, '#FFE9B8'], [0.6, '#FFDDA070'], [1, '#FFDDA000']]);
  g.fill(poly([[0, 0], [1150, -60], [1150, 60]]));
}

/** Shafts of light that come through the gate and lie across the terrace. They breathe, very slowly. */
function shafts(ctx, shaft, t) {
  for (let i = 0; i < 3; i++) {
    ctx.globalAlpha = 0.1 + 0.05 * sin(t * 0.011 + i * 2.2);
    stamp(ctx, shaft, -250, -110, 0.2 + i * 0.23 + sin(t * 0.004 + i * 2) * 0.02, 1, 0.7 + 0.44 * ((i * 7) % 3));
  }
  ctx.globalAlpha = 1;
}

/** One whole arch, one that gave up halfway, and its stones still hanging where they came loose. */
function aqueduct(g, r, x, y) {
  const { body, lit, dark } = MID_TONE, H = 190, R = 50, P = 34, spring = y - 98;        // R arch radius, P pier width
  const ring = (cx, a0, a1, n, drift = 0) => {
    for (let i = 0; i < n; i++) {
      const b0 = lerp(a0, a1, i / n) + 0.015, b1 = lerp(a0, a1, (i + 1) / n) - 0.015, d = drift * i * i, ox = d * 0.5, oy = d,
        at = (q, b) => [cx + cos(b) * q + ox, spring + sin(b) * q + oy];
      const p = poly([at(R, b0), at(R + 20, b0), at(R + 20, b1), at(R, b1)]);
      slab(g, p, mix(body, lit, r.range(0, 0.35)), { lit, dark, l: 1.6, d: 3 });
    }
  };
  const x1 = x + P, c1 = x1 + R, x2 = c1 + R, x3 = x2 + P, c2 = x3 + R;
  const wall = new Path2D();
  wall.addPath(poly(cut(
    [
      [x, y], [x, y - H], [x3 + 34, y - H], [x3 + 26, y - H + 18], [x3 + 40, y - H + 34], [x3 + 12, y - H + 60], [x3 + 16, spring], [x3, spring], [x3, y], [x2, y],
      [x2, spring], [x1, spring], [x1, y],
    ],
    r, 60, 1.2,
  )));
  g.save();
  g.clip(wall);
  g.fillStyle = lin(g, x, 0, x3 + 40, 0, [[0, mix(body, lit, 0.35)], [0.6, body], [1, mix(body, dark, 0.4)]]); g.fillRect(x - 5, y - H - 5, 400, H + 10);
  blocks(
    g, r, x, y - H + 30, x3 + 40, y,
    { row: 16, col: 30, spots: [[x + 16, y - 60, 70], [x2 + 16, y - 110, 60], [x3 + 10, y - H + 40, 60], [x + 10, y - H + 50, 50]], lit, dark, depth: 0.7 },
  );
  g.restore();
  band(g, wall, -7, 0, dark); band(g, wall, 2.4, 2, lit);
  const hole = new Path2D(); hole.moveTo(x1, spring + 1); hole.arc(c1, spring, R, PI, 0); hole.closePath();
  g.save(); g.globalCompositeOperation = 'destination-out'; g.fill(hole); g.restore();
  ring(c1, PI, TAU, 9);
  ring(c2, PI, PI * 1.36, 4, 0.5);
  for (const [dx, dy, q] of [[84, -150, 8], [108, -120, 10], [124, -164, 6]]) chip(g, r, x3 + dx, y + dy, q, MID_ROCK);
  slab(
    g, poly(cut([[x - 8, y - H - 14], [x - 4, y - H + 4], [x3 + 38, y - H + 4], [x3 + 44, y - H - 8], [x3 + 30, y - H - 14]], r, 60, 1)), mix(body, lit, 0.2),
    { lit, dark, l: 2, d: 5 },
  );
  for (const [dx, h] of [[40, 22], [62, 15], [150, 18]]) tuft(g, r, x + dx, y - H - 12, h, 6, '#93809A');
  vine(g, r, x3 + 6, y - H, 84, '#6A5286', '#8E7D92', 7); vine(g, r, x + 20, y - H, 60, '#6A5286', '#8E7D92', 6);
}

// ── The shard ─────────────────────────────────────────────────────────────────────────────────────────────────────────

function paintShard(g) {
  const r = new Rng(52);

  behindTheEdge(g, r);

  // Hanging rock, back row first. One long tip left of the middle keeps the outline from being symmetrical.
  const deep = { colors: ['#4E3B75', '#604578', '#77527C', '#8F647F'] };
  crags(g, r, [
    { x: -440, y: 150, w: 290, h: 300, lean: 20, ...deep }, { x: -215, y: 150, w: 400, h: 396, lean: -70, ...deep }, { x: 60, y: 150, w: 360, h: 330, lean: 34, ...deep },
    { x: 330, y: 150, w: 360, h: 388, lean: 26, ...deep }, { x: 494, y: 150, w: 200, h: 246, lean: -22, ...deep },
    { x: -582, y: 296, w: 74, h: 84, lean: 16, rows: 3 }, { x: 584, y: 296, w: 70, h: 66, lean: -14, rows: 3 },
    { x: -512, y: 150, w: 166, h: 250, lean: 22 }, { x: 536, y: 150, w: 124, h: 224, lean: -10 }, { x: -398, y: 150, w: 250, h: 312, lean: 22 },
    { x: 448, y: 150, w: 260, h: 296, lean: -34 },
    { x: 268, y: 150, w: 220, h: 352, lean: 18 }, { x: -20, y: 150, w: 250, h: 286, lean: 26 }, { x: 120, y: 150, w: 190, h: 238, lean: -18 },
    { x: -205, y: 150, w: 300, h: 470, lean: 44, rows: 7 },
  ], { colors: STONE.slice(0, 5), rim: '#F0C79A90' });

  // The terrace wall. Its sides are the collision walls, exactly.
  const wall = poly([
    [-620, 0], [620, 0], [620, 300], [558, 300],
    ...cut(
      [[556, 268], [470, 240], [380, 252], [268, 222], [170, 246], [60, 214], [-40, 238], [-150, 226], [-240, 244], [-330, 220], [-430, 252], [-556, 246]], r, 30, 6,
      false,
    ),
    [-558, 300], [-620, 300],
  ]);
  g.save();
  g.clip(wall);
  g.fillStyle = lin(g, 0, 0, 0, 300, [[0, '#D9A684'], [0.35, '#BE8680'], [0.75, '#93647D'], [1, '#74507A']]);
  g.fillRect(-620, 0, 1240, 300);
  // The sun reaches the left end of the wall first.
  g.fillStyle = lin(g, -620, 0, 620, 60, [[0, '#FFD89A70'], [0.3, '#FFD89A18'], [0.62, '#5A3B7A12'], [1, '#4A327570']]);
  g.fillRect(-620, 0, 1240, 300);
  blocks(
    g, r, -620, 48, 620, 300,
    {
      row: 27, col: 58, spots: [[-540, 190, 110], [-370, 90, 90], [-215, 190, 100], [-30, 120, 110], [330, 190, 110], [370, 80, 70], [540, 100, 110]], lit: '#F3CC9C',
      dark: '#5B3D6B', depth: 0.75,
    },
  );
  g.restore();

  for (const x of [-300, 296]) pilaster(g, r, x, 46, 70, x < 0 ? 186 : 180);
  for (const [x, lit] of [[-589, true], [589, false]]) buttress(g, r, x, lit);
  niche(g, r, -446, 68, 104, 138, guardian);
  niche(g, r, -134, 72, 124, 130, bell);
  sundial(g, r, 444, 142, 58);

  // Outer contour on the sides and the broken foot of the wall, then the hole that the Breaking tore through both.
  innerLine(g, wall, INK, 3);
  brokenBay(g, r, wall);
  cornice(g, r);
  g.fillStyle = INK; g.fillRect(-620, 10, 3, 60); g.fillRect(617, 10, 3, 60);
  walkEdge(g, r, -620, 620, '#FFF3CF', '#F7D08C');

  for (const [x, w] of [[-366, 74], [214, 96], [548, 62]]) ivy(g, r, x, 12, w);
  for (const [x, l, q] of [[-392, 70, 7], [-376, 124, 8], [-352, 92, 7], [176, 64, 7], [196, 132, 8], [238, 102, 8], [252, 56, 7], [534, 96, 8], [560, 62, 7]]) {
    vine(g, r, x, 30, l, '#57506E', r.chance(0.5) ? '#8B9065' : '#A6A169', q);
  }
}

/** Things that stand on the far edge of the terrace. Hazy and cool, so that nobody mistakes them for the floor. */
function behindTheEdge(g, r) {
  const tone = { body: '#A67A93', lit: '#DDAD98', dark: '#7E5C8B' };
  sheet(g, s => {
    for (const x of [-560, -508, -456]) baluster(s, x, tone);
    slab(s, poly([[-592, -50], [-592, -40], [-428, -40], [-420, -46], [-432, -50]]), tone.body, { lit: tone.lit, dark: tone.dark, l: 2, d: 4 });
    for (const x of [418, 470, 522, 574]) baluster(s, x, tone);
    slab(s, poly([[404, -50], [396, -44], [402, -40], [602, -40], [602, -50]]), tone.body, { lit: tone.lit, dark: tone.dark, l: 2, d: 4 });
    column(s, r, -604, 2, 92, 22, { ...tone, broken: true });
    slab(s, poly([[590, 0], [586, -62], [582, -74], [606, -84], [626, -74], [620, -62], [616, 0]]), tone.body, { lit: tone.lit, dark: tone.dark, d: 8 });
    for (const [x, h, n] of [[-400, 26, 7], [-382, 18, 5], [386, 24, 7], [366, 15, 5], [-250, 12, 5], [-90, 10, 4], [60, 11, 5], [214, 13, 5]]) {
      tuft(s, r, x, 2, h, n, r.chance(0.5) ? '#8E8A7C' : '#A0957A');
    }
  }, { tone: s => { s.fillStyle = '#E9B49E38'; s.fillRect(-700, -200, 1400, 210); } });
}

function baluster(g, x, tone) {
  slab(
    g, curve([[x - 8, 0], [x - 11, -8], [x - 6, -16], [x - 9, -28], [x - 4, -40], [x + 4, -40], [x + 9, -28], [x + 6, -16], [x + 11, -8], [x + 8, 0]]), tone.body,
    { lit: tone.lit, dark: tone.dark, l: 2, d: 6 },
  );
}

/** The line everybody looks at: a bright top plane, an ink line, then the material. */
function walkEdge(g, r, x0, x1, top, low, h = 10) {
  g.fillStyle = lin(g, 0, 0, 0, h, [[0, top], [0.55, top], [0.56, low], [1, low]]);
  g.fillRect(x0, 0, x1 - x0, h);
  g.fillStyle = PAPER; g.fillRect(x0, 0, x1 - x0, 2);
  g.fillStyle = INK; g.beginPath(); g.moveTo(x0, h);
  for (let x = x0; x < x1; x += r.range(40, 90)) { g.lineTo(x, h + r.range(-0.3, 0.5)); if (r.chance(0.22)) { g.lineTo(x + 3, h - 3.4); g.lineTo(x + 8, h); } }
  g.lineTo(x1, h); g.lineTo(x1, h + 3); g.lineTo(x0, h + 3); g.closePath(); g.fill();
}

function cornice(g, r) {
  const p = box(-620, 10, 1240, 38);
  g.fillStyle = lin(g, 0, 10, 0, 48, [[0, '#EBC293'], [0.5, '#D9A583'], [1, '#B57D7C']]); g.fill(p);
  g.fillStyle = lin(g, -620, 0, 620, 0, [[0, '#FFE3AC55'], [0.45, '#FFE3AC00'], [1, '#4A327550']]); g.fill(p);
  // Frieze: little suns, some of them missing.
  g.beginPath();
  for (let x = -604; x < 612; x += 24) { if (r.chance(0.16)) continue; g.moveTo(x - 8, 38); g.lineTo(x, 19); g.lineTo(x + 8, 38); g.closePath(); }
  g.fillStyle = '#A06C74'; g.fill();
  g.beginPath();
  g.rect(-620, 13, 1240, 2.2); g.fillStyle = '#FFE9BE'; g.fill();
  g.fillStyle = '#6B4770'; g.fillRect(-620, 41, 1240, 2);
  g.fillStyle = INK; g.fillRect(-620, 47, 1240, 1.8);
  g.fillStyle = '#3B27604D'; g.fillRect(-620, 48.8, 1240, 13);                        // shadow under the overhang
  g.fillStyle = '#3B276026'; g.fillRect(-620, 61.8, 1240, 9);
}

function pilaster(g, r, x, y, w, h) {
  const p = poly(cut([[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h - 14], [x + w * 0.1, y + h], [x - w / 2, y + h - 26]], r, 60, 2));
  g.fillStyle = '#3B276040'; g.fill(moved(p, 9, 5));
  slab(g, p, lin(g, x - w / 2, y, x + w / 2, y + h, [[0, '#DDAA86'], [0.5, '#B98180'], [1, '#83597C']]), { lit: '#F5D09E', dark: '#7A527A', l: 3, d: 14 });
  stroke(g, p, alpha(INK, 0.85), 1.8);
  slab(g, poly([[x, y + 24], [x + 12, y + 40], [x, y + 70], [x - 12, y + 40]]), '#A16E77', { lit: '#E9BD95', dark: '#6C4872', l: 2, d: 5 });
}

/** Corner pillar from the cornice down to the very end of the collision wall. */
function buttress(g, r, x, lit) {
  const p = box(x - 31, 46, 62, 254);
  slab(
    g, p, lin(g, 0, 46, 0, 300, lit ? [[0, '#EFC391'], [0.5, '#CE9684'], [1, '#946680']] : [[0, '#B98181'], [0.5, '#8E607C'], [1, '#664778']]),
    { lit: lit ? '#FFE1AB' : '#D09C8A', dark: lit ? '#96667D' : '#56397055', l: 4, d: 14 },
  );
  for (let y = 46 + 42; y < 300; y += 42) {
    g.fillStyle = '#5B3D6BB0';
    g.fillRect(x - 31, y, 62, 2.2);
    g.fillStyle = lit ? '#FFE1ABB0' : '#D09C8A80';
    g.fillRect(x - 31, y + 2.2, 62, 1.6);
  }
  const t = poly([[x - 31, 46], [x + 31, 46], [x + 31, 62], [x - 31, 62]]);
  slab(g, t, lit ? '#E6B78C' : '#A87379', { lit: lit ? '#FFE9BE' : '#D8A88E', dark: '#7A527A', l: 2, d: 4 });
  g.fillStyle = INK; g.fillRect(x + (lit ? 29.5 : -31), 46, 1.6, 254);
}

function niche(g, r, x, y, w, h, fill) {
  const p = new Path2D(); p.moveTo(x - w / 2, y + h); p.lineTo(x - w / 2, y + w * 0.44); p.arc(x, y + w * 0.44, w / 2, PI, 0); p.lineTo(x + w / 2, y + h); p.closePath();
  const frame = new Path2D();
  frame.moveTo(x - w / 2 - 10, y + h);
  frame.lineTo(x - w / 2 - 10, y + w * 0.44);
  frame.arc(x, y + w * 0.44, w / 2 + 10, PI, 0);
  frame.lineTo(x + w / 2 + 10, y + h);
  frame.closePath();
  slab(g, frame, '#B47F7D', { lit: '#EFC599', dark: '#77507A', l: 2.5, d: 6 });
  g.fillStyle = lin(g, 0, y, 0, y + h, [[0, '#4A3465'], [1, '#64456F']]); g.fill(p);
  band(g, p, w * 0.1, 10, '#33245A');                                                 // the reveal throws its shadow to the right and down
  band(g, p, -5, 0, '#A37077');
  g.save(); g.clip(p); fill(g, x, y, w, h); g.restore();
  stroke(g, p, alpha(INK, 0.85), 1.8);
  slab(
    g, poly([[x - w / 2 - 14, y + h - 2], [x + w / 2 + 14, y + h - 2], [x + w / 2 + 10, y + h + 9], [x - w / 2 - 10, y + h + 9]]), '#C18C80',
    { lit: '#F3CC9C', dark: '#77507A', l: 2, d: 4 },
  );
}

/** Every bell rang when the sky broke. This one still hangs. */
function bell(g, x, y) {
  const top = y + 14, p = new Path2D();
  p.moveTo(x, top + 8);
  p.bezierCurveTo(x - 24, top + 10, x - 20, top + 40, x - 25, top + 56);
  p.lineTo(x - 37, top + 74);
  p.lineTo(x + 37, top + 74);
  p.lineTo(x + 25, top + 56);
  p.bezierCurveTo(x + 20, top + 40, x + 24, top + 10, x, top + 8);
  p.closePath();
  g.fillStyle = '#2A1D4C'; g.fillRect(x - 2.5, y, 5, 26); g.fill(disc(x, top + 80, 7));
  slab(g, p, lin(g, x - 34, 0, x + 36, 0, [[0, '#E0AB66'], [0.45, '#B67C60'], [1, '#67436A']]), { lit: '#FBDB92', dark: '#5C3C68', l: 3, d: 10 });
  g.fillStyle = '#5C3C68B0'; g.fillRect(x - 28, top + 54, 56, 2.5); g.fillRect(x - 24, top + 34, 48, 1.8);
  stroke(g, p, alpha(INK, 0.85), 1.8);
}

/** A robed keeper with a sun behind the head, worn smooth. */
function guardian(g, x, y, w, h) {
  const b = y + h, stone = { lit: '#EBC196', dark: '#6C4872' };
  slab(g, disc(x, b - 92, 21), '#A5717A', { ...stone, l: 2, d: 4 });
  g.fillStyle = '#4A3465'; g.fill(disc(x, b - 92, 14));
  const robe = curve([[x - 8, b - 82], [x - 23, b - 72], [x - 25, b - 40], [x - 31, b + 6], [x + 31, b + 6], [x + 24, b - 40], [x + 23, b - 72], [x + 8, b - 82]]);
  slab(g, robe, '#B17C7D', { ...stone, l: 3, d: 13 });
  slab(g, poly([[x - 9, b - 70], [x + 9, b - 70], [x + 5, b - 34], [x, b - 26], [x - 5, b - 34]]), '#C48E82', { ...stone, l: 1.5, d: 4 });
  g.fillStyle = '#6C4872'; for (const dx of [-14, -4, 10]) g.fillRect(x + dx, b - 28, 1.8, 40);
  slab(g, disc(x, b - 92, 10, 12), '#BE8A81', { ...stone, l: 2.5, d: 6 });
}

/** A great sundial set into the wall. It has been the same hour for a long time. */
function sundial(g, r, x, y, R) {
  const tone = { lit: '#F0C699', dark: '#6C4872' };
  g.fillStyle = '#3B276040'; g.fill(disc(x + 7, y + 8, R + 6));
  slab(g, disc(x, y, R + 6), '#C08A80', { ...tone, l: 3, d: 8 });
  const face = disc(x, y, R - 5);
  g.fillStyle = lin(g, x - R, y - R, x + R, y + R, [[0, '#8B5F7B'], [1, '#B17C7D']]); g.fill(face);
  band(g, face, 5, 6, '#5F4070');
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU - PI / 2, big = i % 3 === 0, q = big ? 0.13 : 0.08,
      p = poly([
        [x + cos(a - q) * 18, y + sin(a - q) * 18], [x + cos(a) * (big ? R - 10 : R - 20), y + sin(a) * (big ? R - 10 : R - 20)],
        [x + cos(a + q) * 18, y + sin(a + q) * 18],
      ]);
    if (i === 4) continue;                                                            // one hour has fallen out
    slab(g, p, big ? '#E5B68E' : '#C9938A', { ...tone, l: 1, d: 1.6 });
  }
  g.fillStyle = '#4B335F99'; g.fill(poly([[x, y], [x + 36, y + 22], [x + 30, y + 28]]));
  slab(g, poly([[x - 3, y + 3], [x + 4, y - 34], [x + 7, y + 2]]), '#F2CB98', { lit: PAPER, dark: '#8C5F78', l: 1.2, d: 2.4 });
  slab(g, disc(x, y, 9), '#D29C85', { ...tone, l: 2, d: 3 });
  stroke(g, disc(x, y, R + 6), alpha(INK, 0.85), 1.8); stroke(g, face, alpha(INK, 0.5), 1.4);
}

/** Leaves that spill over the edge of the terrace. */
function ivy(g, r, x, y, w) {
  const p = cloudShape(r, 0, 0, w, 22, 7), m = new Path2D();
  m.addPath(p, new DOMMatrix([1, 0, 0, -1, x, y]));
  stroke(g, m, alpha(INK, 0.85), 3);
  g.fillStyle = '#7F8762'; g.fill(m);
  band(g, m, 4, 5, '#B5AC6E'); band(g, m, -5, -7, '#59604F');
}

/** Part of the wall has fallen away. The hole is open at the bottom, where the masonry gives way to the rock, and the crack still glows. */
function brokenBay(g, r, wall) {
  const hole = poly(cut([[52, 60], [150, 52], [232, 62], [254, 120], [228, 180], [256, 320], [30, 320], [56, 190], [34, 150], [60, 110], [42, 88]], r, 26, 5));
  g.save();
  g.clip(wall);
  g.save();
  g.clip(hole);
  g.fillStyle = '#4A3363'; g.fillRect(0, 40, 300, 280);
  for (const [x, w, h] of [[66, 120, 250], [226, 120, 270], [150, 140, 330], [108, 90, 220]]) {
    crag(g, r, { x, y: 50, w, h, rows: 5, colors: ['#3E2B5C', '#553B69', '#714E74', '#916679'], lean: r.range(-8, 8) });
  }
  band(g, hole, 8, 12, '#2B1D4F90');
  g.restore();
  // Broken masonry catches the light along the rim that looks at the sun.
  band(g, hole, -3.5, -3.5, '#EDC196');
  stroke(g, hole, alpha(INK, 0.9), 2);
  g.restore();
  const path = [[150, 62], [128, 112], [164, 158], [130, 214], [150, 262], [104, 330], [118, 392]];
  g.save();
  g.shadowColor = '#FFB84A'; g.shadowBlur = 26 * g.getTransform().a;
  g.fillStyle = '#FFC861'; g.fill(bolt(path, new Rng(77), 11));
  g.restore();
  g.fillStyle = '#FFF2C8'; g.fill(bolt(path, new Rng(77), 5, 0));
}

/** A soft platform: a slab of the old pavement with a keel of rock. Only its top is solid, so the keel stays narrow and dark. */
function paintLedge(g) {
  const r = new Rng(66);
  for (const [x, w, h, lean] of [[-62, 90, 30, 8], [58, 100, 26, -8], [-4, 130, 46, 10]]) {
    crag(g, r, { x, y: 12, w, h, lean, rows: 3, colors: ['#54407A', '#6F4F7C', '#8F6580', '#B07F82'], line: 2 });
  }
  const p = poly([[-120, 0], [120, 0], [117, 13], [108, 16], [-110, 16], [-118, 12]]);
  g.fillStyle = lin(g, -120, 0, 120, 0, [[0, '#DDAA86'], [0.6, '#B98180'], [1, '#8A5F7C']]); g.fill(p);
  g.save(); g.clip(p);
  g.fillStyle = '#7A527A'; for (const x of [-84, -40, 6, 48, 88]) g.fillRect(x, 8, 1.8, 10);
  g.fillStyle = '#5B3D6B80'; g.fillRect(-120, 13, 240, 4);
  g.restore();
  innerLine(g, p, INK, 2);
  walkEdge(g, r, -120, 120, '#FFF3CF', '#F7D08C', 6);
  g.fillStyle = '#FFC861'; g.fill(bolt([[8, 15], [-4, 28], [10, 40], [4, 54]], r, 5, 0));
}

// ── Cloth ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A banner lying flat, w wide and l long. `live.js` hangs it up and moves it. */
function paintBanner(g, w, l, [cloth, shadow, trim], near) {
  const p = poly([[-w / 2, 0], [w / 2, 0], [w / 2 - 1, l], [0, l - w * 0.36], [-w / 2 + 1, l]]);
  if (near) stroke(g, p, INK, 5);
  g.fillStyle = lin(g, 0, 0, 0, l, [[0, shade(cloth, 0.22)], [0.22, cloth], [1, mix(cloth, shadow, 0.35)]]); g.fill(p);
  g.save(); g.clip(p);
  g.fillStyle = trim; for (const d of [-1, 1]) g.fillRect(d * w * 0.41 - w * 0.026, 0, w * 0.052, l);
  g.restore();
  if (!near) { band(g, p, -w * 0.3, 0, `${shadow}90`); return; }
  for (const [y, q] of [[l * 0.4, w * 0.17], [l * 0.74, w * 0.07]]) {
    g.fillStyle = trim; g.fill(disc(0, y, q)); g.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * TAU;
      g.moveTo(cos(a - 0.2) * q * 1.25, y + sin(a - 0.2) * q * 1.25);
      g.lineTo(cos(a) * q * 2, y + sin(a) * q * 2);
      g.lineTo(cos(a + 0.2) * q * 1.25, y + sin(a + 0.2) * q * 1.25);
    }
    g.fill();
  }
}

// ── Foreground ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Dark leaves and the stump of a column in the lower left corner. The right corner is the same idea, mirrored, with another seed. */
function paintCorner(g, w, h, seed) {
  const r = new Rng(seed), dark = '#2B1E4D', rim = '#8A5F83';
  const stump = poly(cut([[0, h], [0, h * 0.46], [w * 0.1, h * 0.4], [w * 0.2, h * 0.5], [w * 0.3, h * 0.44], [w * 0.33, h]], r, 30, 2));
  slab(g, stump, dark, { lit: rim, l: 2.5 });
  g.fillStyle = dark;
  for (let i = 0; i < 9; i++) {
    const a = lerp(-1.35, 0.1, i / 8) + r.range(-0.1, 0.1), l = h * r.range(0.5, 0.86), x0 = w * r.range(0.08, 0.4), y0 = h + 6, x1 = x0 + sin(a + 1.2) * l,
      y1 = y0 - cos(a + 0.75) * l;
    const mx = (x0 + x1) / 2 - 14, my = (y0 + y1) / 2 - 18, leaf = new Path2D();
    leaf.moveTo(x0 - 7, y0); leaf.quadraticCurveTo(mx - 12, my - 8, x1, y1); leaf.quadraticCurveTo(mx + 16, my + 12, x0 + 9, y0); leaf.closePath();
    g.fillStyle = mix(dark, '#4A3163', r.next() * 0.8); g.fill(leaf); band(g, leaf, 1.8, 2, rim);
  }
}
