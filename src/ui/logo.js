// The CLASHBORNE wordmark: two stacked lines of custom lettering, split by a lightning-shaped crack into two halves.
// Each half is shaded and outlined on its own and baked once, so it can fly in alone and collide with the other.
import { LEAN, letterPath, letterWidth } from './lettering.js';
import { chisel, merged, splitMask, tinted } from './chisel.js';
import { C, ease, makeCanvas, mix, phase, seeded } from './theme.js';

/** Size of the finished mark in its own units. Everything below is authored in these units. */
export const LOGO_W = 900, LOGO_H = 452;

const PAD = 60;                                      // room around the mark for outline and extrusion
const SIZE = 186, LINE_GAP = 22, WIDTH = 800;
const TOP = { text: 'CLASH', y: 206 }, BOTTOM = { text: 'BORNE', y: 206 + SIZE + LINE_GAP };
const DEPTH = 24, EDGE = 10;                         // extrusion length and ink outline
const REST = [6, 7];                                 // the lower half never quite fits back: it stays displaced by this much

// The crack runs from above the S/H gap down through both lines and leaves under the B. It is tapered: `w` is half the gap.
const CRACK = [
  [690, -20, 1], [652, 66, 4], [694, 92, 4.5], [570, 196, 6], [612, 226, 6.5], [392, 262, 7], [430, 292, 6.5], [300, 356, 5.5], [334, 380, 4.5], [214, 480, 1],
];

const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };

/** The letters of one line, stretched to the common width. */
function letters(g, { text, y }, x) {
  g.save();
  g.translate(x, y);
  g.scale(WIDTH / letterWidth(text, SIZE), 1);
  letterPath(g, text, 0, 0, SIZE);
  g.restore();
}

function wordmark(g) {
  g.beginPath();
  letters(g, TOP, 18 + (BOTTOM.y - TOP.y) * LEAN);
  letters(g, BOTTOM, 18);
  // Blades: the foot of the B points back to the left, the foot of the E points on to the right.
  g.moveTo(18, BOTTOM.y); g.lineTo(-34, BOTTOM.y); g.lineTo(30, BOTTOM.y - 27); g.closePath();
  g.moveTo(780, BOTTOM.y); g.lineTo(800, BOTTOM.y - 46); g.lineTo(896, BOTTOM.y); g.closePath();
}

/** One half, shaded on its own. Cream to gold on the upper line, gold to coral on the lower one, with a hard step like a cel shadow. */
function bakeHalf(side, scale) {
  const mask = makeCanvas(LOGO_W + PAD * 2, LOGO_H + PAD * 2, scale);
  mask.g.translate(PAD, PAD);
  wordmark(mask.g);
  mask.g.fillStyle = '#fff';
  mask.g.fill('nonzero');
  splitMask(mask, CRACK, side, side < 0 ? 11 : 23);
  mask.g.setTransform(scale, 0, 0, scale, 0, 0);
  const ramp = stops => {
    const r = mask.g.createLinearGradient(0, PAD + 10, 0, PAD + BOTTOM.y);
    for (const [y, color] of stops) r.addColorStop(y / BOTTOM.y, color);
    return r;
  };
  const body = chisel(mask, {
    depth: DEPTH, edge: EDGE, cut: 5.3,
    face: ramp([[20, '#FFFBEF'], [108, '#FFEDBE'], [109, '#FFD873'], [206, '#FFB938'], [228, '#FFD261'], [312, '#FFB02F'], [313, '#FF8A3A'], [414, '#FF5A4E']]),
    facet: ramp([[0, '#F3C069'], [207, '#E8872E'], [215, '#EE8A2C'], [414, '#C22F3F']]),
  });
  return { body, mask };
}

/** The glowing bolt inside the crack. Three variants make it flicker. */
function boltPoints(variant) {
  const rnd = seeded(variant * 7 + 3);
  const at = (side, k) => CRACK.map(([x, y, w]) => [x + (rnd() - 0.5) * 5 + side * w * k, y + (rnd() - 0.5) * 5 + side * w * k * 0.7]);
  return [...at(-1, 0.42), ...at(1, 0.42).reverse()];
}

const SPARKS = (() => {
  const rnd = seeded(77);
  return Array.from({ length: 34 }, (_, i) => {
    const p = CRACK[1 + Math.floor(rnd() * (CRACK.length - 2))], a = rnd() * Math.PI * 2, v = 6 + rnd() * 17;
    return { x: p[0], y: p[1], vx: Math.cos(a) * v * 1.6, vy: Math.sin(a) * v - 5, r: 10 + rnd() * 24, spin: (rnd() - 0.5) * 0.5, life: 26 + rnd() * 30, c: [C.paper, C.gold, C.coral, C.violet][i % 4] };
  });
})();

/** Ticks from the start of the entrance until the halves collide. */
export const IMPACT = 24;

export class Logo {
  /** @param {number} scale  device pixels per logo unit at the size it will be shown */
  constructor(scale) {
    const left = bakeHalf(-1, scale), right = bakeHalf(1, scale);
    this.left = left.body;
    this.right = right.body;
    // All letter faces in white, for the glint that runs across the mark now and then.
    this.shine = merged(tinted(left.mask, '#FFFFFF'), tinted(right.mask, '#FFFFFF'), REST[0], REST[1]);
    this.bolts = [1, 2, 3].map(boltPoints);
  }

  /**
   * Draw with the top left corner of the mark at (0, 0) of the current transform.
   * @param {number} t  ticks since the entrance began; pass Infinity for the resting logo
   * @param {number} clock  running ticks for the flicker
   */
  draw(g, t, clock = 0) {
    const pull = t < IMPACT ? 1 - phase(t, 0, IMPACT) ** 2.2 : 0;
    const since = t - IMPACT;
    // After the hit the halves bounce apart once and settle.
    const recoil = since >= 0 && since < 26 ? Math.sin(phase(since, 0, 26) * Math.PI) * (1 - phase(since, 0, 26)) * 26 : 0;
    if (t < 0) return;
    this.half(g, this.right, REST[0] + pull * 1150 + recoil * 0.8, REST[1] + pull * 420 + recoil * 0.6, pull * 0.16);
    this.half(g, this.left, -pull * 1150 - recoil * 0.8, -pull * 420 - recoil * 0.6, -pull * 0.16);
    if (since < 0) return;
    this.drawShine(g, since, clock);
    this.drawBolt(g, since, clock);
    if (since < 60) this.drawSparks(g, since);
  }

  half(g, img, x, y, angle) {
    if (!angle) {
      // At rest one baked pixel must fall on one screen pixel, or the edges go soft.
      const m = g.getTransform(), px = v => Math.round(v * m.a + m.e), py = v => Math.round(v * m.d + m.f);
      g.drawImage(img.canvas, (px(x - PAD) - m.e) / m.a, (py(y - PAD) - m.f) / m.d, img.canvas.width / m.a, img.canvas.height / m.d);
      return;
    }
    g.save();
    g.translate(x + LOGO_W / 2, y + LOGO_H / 2);
    g.rotate(angle);
    g.drawImage(img.canvas, -LOGO_W / 2 - PAD, -LOGO_H / 2 - PAD, img.w, img.h);
    g.restore();
  }

  /** A slanted glint that crosses the letters once after the impact and then every few seconds. */
  drawShine(g, since, clock) {
    const t = since < 70 ? (since - 30) / 34 : (clock % 420) / 34;
    if (!(t > 0 && t < 1)) return;
    const x = mix(-260, LOGO_W + 120, ease.io(t));
    g.save();
    g.beginPath();
    for (const [off, w] of [[0, 70], [92, 18]]) { // a broad band and a thin one behind it
      g.moveTo(x + off + LOGO_H * LEAN + 60, -PAD); g.lineTo(x + off + w + LOGO_H * LEAN + 60, -PAD);
      g.lineTo(x + off + w - 60, LOGO_H + PAD); g.lineTo(x + off - 60, LOGO_H + PAD); g.closePath();
    }
    g.clip();
    g.globalAlpha = 0.62;
    g.drawImage(this.shine.canvas, -PAD, -PAD, this.shine.w, this.shine.h);
    g.restore();
  }

  drawBolt(g, since, clock) {
    const surge = Math.max(0, 1 - since / 18), beat = (clock % 170) / 170, pulse = beat < 0.09 ? 1 - beat / 0.09 : 0;
    const hot = Math.max(surge, pulse);
    g.save();
    g.lineJoin = 'miter';
    const pts = this.bolts[hot > 0.05 ? (clock >> 1) % 3 : Math.floor(clock / 34) % 3];
    poly(g, pts);
    g.lineWidth = 3 + hot * 16;
    g.strokeStyle = hot > 0.05 ? C.sky : C.violet;
    g.globalAlpha = hot > 0.05 ? 0.35 + hot * 0.5 : 0.9;
    g.stroke();
    g.globalAlpha = 1;
    g.fillStyle = hot > 0.4 ? '#FFFFFF' : C.paper;
    g.fill();
    g.restore();
  }

  drawSparks(g, since) {
    for (const s of SPARKS) {
      const k = since / s.life;
      if (k >= 1) continue;
      const travel = (1 - 0.9 ** since) / 0.1, r = s.r * (1 - k), a = s.spin * since;
      const x = s.x + s.vx * travel, y = s.y + s.vy * travel + since * since * 0.11;
      g.fillStyle = s.c;
      g.beginPath();
      for (let i = 0; i < 3; i++) {
        const b = a + i * 2.1, q = i === 0 ? r * 1.7 : r * 0.7;
        if (i) g.lineTo(x + Math.cos(b) * q, y + Math.sin(b) * q); else g.moveTo(x + Math.cos(b) * q, y + Math.sin(b) * q);
      }
      g.fill();
    }
  }
}
