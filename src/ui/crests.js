// One emblem per fighter, built from the shape that defines them (DESIGN section 10): a furnace, a letter with ears, a bell,
// a broken sun, a thunder star, an anchor that points up. Readable at 40 px, used as portrait and as decoration.
import { C } from './theme.js';

const TAU = Math.PI * 2;

/** The colour that stands for each fighter in the interface. */
export const CREST_COLORS = Object.freeze({
  brannoc: '#FF7F32', sorrel: '#F0B45C', maelis: '#9A6BFF', veyra: '#F5C545', tavi: '#3E7BFF', oriane: '#1FBFAE',
});

/** Draws shapes twice: all outlines first, then all fills, so that the emblem has one continuous contour. */
class Plate {
  constructor(g, ink, line) { this.g = g; this.ink = ink; this.line = line; this.list = []; }
  /** @param {string} color @param {(g: CanvasRenderingContext2D) => void} path @param {boolean} [inner] no outer contour */
  add(color, path, inner = false) { this.list.push([color, path, inner]); return this; }
  poly(color, pts, inner) { return this.add(color, g => { for (let i = 0; i < pts.length; i += 2) if (i) g.lineTo(pts[i], pts[i + 1]); else g.moveTo(pts[0], pts[1]); g.closePath(); }, inner); }
  draw() {
    const { g } = this;
    g.lineJoin = 'round';
    g.strokeStyle = this.ink;
    g.lineWidth = this.line * 2;
    for (const [, path, inner] of this.list) if (!inner) { g.beginPath(); path(g); g.stroke(); }
    for (const [color, path] of this.list) { g.beginPath(); path(g); g.fillStyle = color; g.fill(); }
  }
}

const CRESTS = {
  brannoc(p) {
    p.add('#FF7F32', g => { g.moveTo(-27, -4); g.quadraticCurveTo(-34, -24, -20, -36); g.quadraticCurveTo(-18, -24, -10, -22); g.quadraticCurveTo(-12, -42, 4, -50); g.quadraticCurveTo(2, -34, 12, -26); g.quadraticCurveTo(18, -32, 18, -40); g.quadraticCurveTo(36, -24, 27, -4); g.closePath(); })
      .add('#FFD25E', g => { g.moveTo(-15, -4); g.quadraticCurveTo(-18, -18, -8, -22); g.quadraticCurveTo(-2, -18, 3, -32); g.quadraticCurveTo(8, -16, 16, -18); g.quadraticCurveTo(20, -10, 15, -4); g.closePath(); }, true)
      .poly('#4A3550', [-38, -8, 38, -8, 42, 6, 38, 42, -38, 42, -42, 6])
      .poly('#6B4B63', [-38, -8, 38, -8, 42, 6, -42, 6], true)
      .poly('#2A1A2E', [-26, 13, 26, 13, 23, 36, -23, 36], true)
      .poly('#FF7F32', [-23, 36, -20, 24, -10, 30, 0, 18, 9, 29, 19, 23, 23, 36], true)
      .poly('#FFD25E', [-13, 36, -9, 31, 0, 25, 8, 32, 13, 36], true);
    for (const x of [-14, 0, 14]) p.poly('#8A6676', [x - 2.6, 11, x + 2.6, 11, x + 2.4, 38, x - 2.4, 38], true);
    p.poly('#E58A4A', [-38, 1, -33, 1, -33, 6, -38, 6], true).poly('#E58A4A', [33, 1, 38, 1, 38, 6, 33, 6], true);
  },
  sorrel(p) {
    for (const s of [-1, 1]) {
      p.add('#E9B873', g => { g.moveTo(s * 5, -2); g.quadraticCurveTo(s * 10, -40, s * 43, -49); g.quadraticCurveTo(s * 47, -18, s * 27, 4); g.closePath(); })
        .add('#6B3F35', g => { g.moveTo(s * 25, -40.5); g.quadraticCurveTo(s * 33, -46, s * 43, -49); g.quadraticCurveTo(s * 45, -38, s * 42, -27); g.closePath(); }, true)
        .add('#F58C7A', g => { g.moveTo(s * 13, -4); g.quadraticCurveTo(s * 17, -27, s * 35, -34); g.quadraticCurveTo(s * 37, -16, s * 25, -2); g.closePath(); }, true);
    }
    p.poly('#FFF4DC', [-39, -8, 39, -8, 36, 41, -36, 41])
      .poly('#E3CDB4', [-36, 41, -37, 33, 0, 12, 37, 33, 36, 41], true)
      .poly('#1FB5A5', [-39, -8, 39, -8, 0, 23], true)
      .poly('#158F88', [-39, -8, -33, -8, 0, 17, 33, -8, 39, -8, 0, 23], true)
      .add('#FF5A4E', g => g.arc(0, 18, 8.5, 0, TAU), true)
      .add('#C22F3F', g => { g.moveTo(-4, 18); g.lineTo(0, 13.5); g.lineTo(4, 18); g.lineTo(0, 22.5); g.closePath(); }, true);
  },
  maelis(p) {
    for (const s of [-1, 1]) p.add(s < 0 ? '#7A4DFF' : '#5E37CF', g => { g.moveTo(s * 2, -38); g.bezierCurveTo(s * 24, -52, s * 34, -28, s * 47, -32); g.lineTo(s * 41, -19); g.bezierCurveTo(s * 30, -14, s * 20, -36, s * 4, -27); g.closePath(); });
    p.add('#D99A35', g => g.arc(0, 40, 8, 0, TAU))
      .add('#F0BC55', g => { g.moveTo(-9, -36); g.quadraticCurveTo(0, -44, 9, -36); g.bezierCurveTo(30, -26, 20, 10, 41, 31); g.lineTo(38, 38); g.lineTo(-38, 38); g.lineTo(-41, 31); g.bezierCurveTo(-20, 10, -30, -26, -9, -36); g.closePath(); })
      .add('#C07A2B', g => { g.moveTo(5, -38); g.lineTo(9, -36); g.bezierCurveTo(30, -26, 20, 10, 41, 31); g.lineTo(38, 38); g.lineTo(16, 38); g.bezierCurveTo(8, 10, 20, -22, 5, -38); g.closePath(); }, true)
      .poly('#FFE3A0', [-38, 27, 39, 27, 41, 31, -41, 31], true)
      .poly('#2A1A52', [-15, -8, -4, -3, -5, 4, -14, 2], true).poly('#2A1A52', [15, -8, 4, -3, 5, 4, 14, 2], true)
      .poly('#C9A6FF', [-12.5, -4, -6.5, -1, -7, 2, -12, 0.5], true).poly('#C9A6FF', [12.5, -4, 6.5, -1, 7, 2, 12, 0.5], true);
  },
  veyra(p) {
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (i + 0.5) / 9 * TAU, broken = i === 0, r0 = 25, r1 = broken ? 34 : 49, w = 0.2;
      const pt = (r, o) => [Math.cos(a + o) * r, Math.sin(a + o) * r];
      if (broken) p.poly('#F5C545', [...pt(r0, -w), ...pt(r1, -0.1), ...pt(r1 - 5, 0.02), ...pt(r1 + 1, 0.1), ...pt(r0, w)]).poly('#FFE49A', [...pt(41, -0.02), ...pt(52, 0.1), ...pt(42, 0.18), ...pt(38, 0.1)]);
      else p.poly(i % 2 ? '#F5C545' : '#E09B2D', [...pt(r0, -w), ...pt(r1, 0), ...pt(r0, w)]);
    }
    p.add('#FFF1D0', g => g.arc(0, 0, 28, 0, TAU))
      .add('#F0C988', g => { g.arc(0, 0, 28, -0.6, 2.4); g.quadraticCurveTo(10, 14, 23, -16); g.closePath(); }, true)
      .add('#C2304A', g => { g.arc(0, 0, 19, 0, TAU); g.arc(0, 0, 14.5, 0, TAU, true); }, true)
      .poly('#1A1333', [8, -29, 2, -13, 8, -10, -4, 5, 2, 8, -9, 28, -4, 10, -11, 7, 1, -8, -5, -11, 3, -29], true);
  },
  tavi(p) {
    const burst = [];
    for (let i = 0; i < 20; i++) { const a = -Math.PI / 2 + i / 20 * TAU, r = i % 2 ? 27 : 43 + (i % 4 ? 0 : 5); burst.push(Math.cos(a) * r, Math.sin(a) * r); }
    p.poly('#2B4FD0', burst)
      .poly('#3E7BFF', burst.map((v, i) => v * 0.74 + (i % 2 ? -2 : -2)), true)
      .poly('#FFE14D', [10, -46, -25, 7, -5, 7, -14, 46, 27, -10, 6, -10, 19, -46])
      .poly('#FFB02F', [19, -46, 6, -10, 27, -10, -14, 46, -7, 14, 12, -3, -3, -4, 13, -46], true)
      .poly('#FFFBE0', [10, -46, -25, 7, -19, 7, 13, -46], true);
  },
  oriane(p) {
    p.add('#F0C04E', g => { g.arc(0, 36, 12, 0, TAU); g.arc(0, 36, 5.5, 0, TAU, true); })
      .poly('#F0C04E', [-5.5, 28, -5, -24, 5, -24, 5.5, 28])
      .poly('#F0C04E', [-19, 20, 19, 20, 18, 12, -18, 12])
      .add('#F0C04E', g => { g.moveTo(0, -46); g.lineTo(9, -31); g.bezierCurveTo(22, -30, 30, -20, 31, -8); g.lineTo(40, -13); g.lineTo(38, 12); g.lineTo(18, -2); g.lineTo(25, -5); g.bezierCurveTo(22, -14, 12, -20, 0, -20); g.bezierCurveTo(-12, -20, -22, -14, -25, -5); g.lineTo(-18, -2); g.lineTo(-38, 12); g.lineTo(-40, -13); g.lineTo(-31, -8); g.bezierCurveTo(-30, -20, -22, -30, -9, -31); g.closePath(); })
      .add('#C98A2A', g => { g.moveTo(0, -46); g.lineTo(9, -31); g.bezierCurveTo(22, -30, 30, -20, 31, -8); g.lineTo(40, -13); g.lineTo(38, 12); g.lineTo(31, 7); g.bezierCurveTo(30, -18, 16, -26, 0, -26); g.closePath(); }, true)
      .add('#17A79C', g => { g.moveTo(-46, 24); g.bezierCurveTo(-34, 2, -14, 6, -8, 20); g.bezierCurveTo(-2, 34, 12, 30, 12, 20); g.bezierCurveTo(12, 14, 4, 13, 3, 17); g.bezierCurveTo(2, 4, 24, 2, 27, 18); g.bezierCurveTo(29, 28, 38, 26, 46, 20); g.bezierCurveTo(40, 42, 18, 46, 2, 41); g.bezierCurveTo(-16, 36, -26, 24, -46, 24); g.closePath(); })
      .add('#8FF0DC', g => { g.moveTo(-46, 24); g.bezierCurveTo(-34, 2, -14, 6, -8, 20); g.bezierCurveTo(-16, 10, -32, 10, -46, 24); g.closePath(); g.moveTo(3, 17); g.bezierCurveTo(2, 4, 24, 2, 27, 18); g.bezierCurveTo(20, 8, 8, 8, 3, 17); g.closePath(); }, true);
  },
};

/**
 * Draw a crest centred on (x, y), about `size` px across.
 * @param {string} id  character id @param {{ line?: number, ink?: string }} [o]  contour width in crest units (100 = full size)
 */
export function crest(g, id, x, y, size, { line = 5, ink = C.ink } = {}) {
  const paint = CRESTS[id];
  if (!paint) return;
  g.save();
  g.translate(x, y);
  g.scale(size / 100, size / 100);
  const plate = new Plate(g, ink, line);
  paint(plate);
  plate.draw();
  g.restore();
}
