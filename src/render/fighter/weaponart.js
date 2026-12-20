// Weapons and gadgets in the hands of a fighter: baked parts from src/render/weapons.js (or the skin's own version), plus the live bow string
// and chain. `palette(weapon)` and `part(name, weapon)` are also used for thrown weapons, see src/render/items.js.
import * as Art from '../weapons.js';
import { drawGadget } from '../items.js';
import { SCYTHE_HANDLE } from '../../anim/rig.js';
import { bake } from './bake.js';
import { INK, alpha, shade, tint } from './color.js';
import { solid } from './painter.js';
import { Brush } from './shapes.js';

const RAD = Math.PI / 180;
const { cos, max, min, sin, sqrt } = Math;
/** Distance between two chain links, wu. */
const LINK = 6.2;
const INK_PAINT = solid(INK);

export class WeaponArt {
  /**
   * @param {Object} o
   * @param {Object<string, Object>} [o.palettes]   Colours per weapon: { blade: { metal, dark, accent, glow } }, or one set for all
   * @param {Object<string, Function>} [o.custom]   A skin's own weapon art: part name -> draw(g: Brush) in weapon space. It gets the ink contour by itself
   */
  constructor({ palettes = null, custom = null, detail, brush }) {
    this.palettes = palettes; this.custom = custom; this.detail = detail; this.brush = brush; this.cache = new Map();
    this.m = new Float64Array(6); this.bx = new Float64Array(3); this.by = new Float64Array(3); this.cx = new Float64Array(9); this.cy = new Float64Array(9);
  }

  palette(weapon) { return { ...Art.WEAPON_PALETTES[weapon], ...(this.palettes?.[weapon] ?? (this.palettes?.metal ? this.palettes : null)) }; }

  /** One baked part: a key of PART_BOUNDS in weapons.js, 'arrow', 'link', or a gadget id. @returns {import('./bake.js').Baked} */
  part(name, weapon, glow = false) {
    const key = glow ? `${name}+` : name;
    let b = this.cache.get(key);
    if (b === undefined) {
      const own = this.custom?.[name], p = this.palette(weapon), d = this.detail;
      if (glow) b = bake(g => Art.drawWeaponGlow(g, name, p), d, 1);
      else if (own) { b = bake(g => own(new Brush(g, { ...this.brush.palette, ...p }, this.brush)), d); if (b) b.outlined = true; } else if (name === 'arrow') b = bake(g => Art.drawArrow(g, p), d, 1);
      else if (name === 'link') b = bake(g => drawLink(g, p), d, 1);
      else if (weapon === 'gadget') b = bake(g => drawGadget(g, name, 27), d, 1);
      else b = bake(g => Art.drawWeaponPart(g, name, p), d, 1);
      this.cache.set(key, b);
    }
    return b;
  }

  /** Bake everything a weapon needs, so that picking it up does not stutter. Returns the pictures. */
  warm(weapon) {
    const list = [];
    for (const [name] of Art.WEAPON_PARTS[weapon] ?? []) list.push(this.part(name, weapon), this.part(name, weapon, true));
    if (weapon === 'bow') list.push(this.part('arrow', weapon));
    if (weapon === 'scythe') list.push(this.part('link', weapon));
    return list.filter(Boolean);
  }

  /** Stamp a part at (x, y) turned by `deg`, stretched along its own axis by `sx`. */
  stamp(p, b, x, y, deg, sx = 1, size = 1) {
    if (!b) return;
    const { m } = this, c = cos(deg * RAD) * size, s = sin(deg * RAD) * size;
    m[0] = c * sx; m[1] = s * sx; m[2] = -s; m[3] = c; m[4] = x; m[5] = y;
    if (b.outlined) p.image(b, 'ink', m);
    p.image(b, 'image', m);
  }
  glow(p, f, name, weapon, x, y, deg) {
    if (f.glow < 0.02) return;
    const b = this.part(name, weapon, true), { m } = this, c = cos(deg * RAD), s = sin(deg * RAD);
    if (!b) return;
    m[0] = c; m[1] = s; m[2] = -s; m[3] = c; m[4] = x; m[5] = y;
    p.image(b, 'image', m, min(1, f.glow), true);
  }

  /** Draw the weapon the fighter holds. Gauntlets are hands and are drawn by `gauntlet`. */
  draw(p, f) {
    const { weapon, rig } = f, w = rig.b.weapon;
    if (weapon === 'unarmed' || weapon === 'fists') return;
    if (weapon === 'bow') this.string(p, f, w);
    if (weapon === 'scythe') { this.scythe(p, f, w, rig.b.link); return; }
    this.stamp(p, this.part(weapon, weapon), w.x, w.y, w.a, f.stretch);
    this.glow(p, f, weapon, weapon, w.x, w.y, w.a);
  }

  string(p, f, w) {
    const { bx, by } = this, c = cos(w.a * RAD), s = sin(w.a * RAD), pull = Art.BOW.nockY - f.draw * Art.BOW.travel, at = (i, x, y) => { bx[i] = w.x + c * x - s * y; by[i] = w.y + s * x + c * y; };
    this.paint ??= solid(this.palette('bow').glow);
    at(0, -Art.BOW.nockX, Art.BOW.nockY); at(1, 0, pull); at(2, Art.BOW.nockX, Art.BOW.nockY);
    p.band(bx, by, 3, 3.4, 3.4, INK_PAINT); p.band(bx, by, 3, 1.4, 1.4, this.paint);
    // The nocked arrow points along +y of the bow, its tail rides on the string.
    if (f.draw > 0.03) this.stamp(p, this.part('arrow', 'bow'), w.x - s * (pull + 46), w.y + c * (pull + 46), w.a + 90);
  }

  scythe(p, f, w, head) {
    const c = cos(w.a * RAD), s = sin(w.a * RAD), rx = w.x + c * SCYTHE_HANDLE.ring, ry = w.y + s * SCYTHE_HANDLE.ring, dx = head.x - rx, dy = head.y - ry, d = sqrt(dx * dx + dy * dy);
    if (d > 6) {
      // Slack chain sags. The far hand may guide it.
      const slack = max(0, 1 - d / 120) * 16, h = f.rig.b.handF;
      if (f.offHand > 0.5) { this.chain(p, rx, ry, h.x, h.y, slack * 0.6); this.chain(p, h.x, h.y, head.x, head.y, slack); } else this.chain(p, rx, ry, head.x, head.y, slack);
    }
    this.stamp(p, this.part('scytheHandle', 'scythe'), w.x, w.y, w.a); this.stamp(p, this.part('scytheHead', 'scythe'), head.x, head.y, head.a, f.stretch);
    this.glow(p, f, 'scytheHead', 'scythe', head.x, head.y, head.a);
  }

  chain(p, x0, y0, x1, y1, sag) {
    const { cx, cy } = this, mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + sag * 2, d = sqrt((x1 - x0) ** 2 + (y1 - y0) ** 2) + sag * 0.6, n = max(1, Math.round(d / LINK)), link = this.part('link', 'scythe');
    for (let i = 0; i < 9; i++) { const t = i / 8, u = 1 - t; cx[i] = u * u * x0 + 2 * u * t * mx + t * t * x1; cy[i] = u * u * y0 + 2 * u * t * my + t * t * y1; }
    p.band(cx, cy, 9, 2.4, 2.4, INK_PAINT);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, u = 1 - t, tx = u * (mx - x0) + t * (x1 - mx), ty = u * (my - y0) + t * (y1 - my);
      // Every second link is seen edge-on.
      this.stamp(p, link, u * u * x0 + 2 * u * t * mx + t * t * x1, u * u * y0 + 2 * u * t * my + t * t * y1, Math.atan2(ty, tx) / RAD, d / n / LINK * 1.08, 1);
    }
  }

  gauntlet(p, f, hand) {
    this.stamp(p, this.part('gauntlet', 'fists'), hand.x, hand.y, hand.a);
    this.glow(p, f, 'gauntlet', 'fists', hand.x, hand.y, hand.a);
  }

  get bytes() { let n = 0; for (const b of this.cache.values()) n += b?.bytes ?? 0; return n; }
  dispose() { for (const b of this.cache.values()) if (b) b.image.width = 0; this.cache.clear(); }
}

/** One ring of the chain, lying along +x. */
function drawLink(g, p) {
  g.lineJoin = 'round';
  for (const [w, c] of [[4.4, INK], [1.9, p.metal]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(0, 0, 3.4, 1.9, 0, 0, Math.PI * 2); g.stroke(); }
  g.strokeStyle = alpha(tint(p.metal, 0.75), 0.9); g.lineWidth = 0.8; g.beginPath(); g.ellipse(0, 0, 3.4, 1.9, 0, Math.PI * 1.1, Math.PI * 1.7); g.stroke();
  g.strokeStyle = shade(p.metal, 0.5); g.beginPath(); g.ellipse(0, 0, 3.4, 1.9, 0, 0.2, Math.PI * 0.8); g.stroke();
}
