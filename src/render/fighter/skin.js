// A skin turns a solved rig into a drawn character. This module compiles the description in src/render/skins/<id>.js (see docs/SKIN_GUIDE.md):
// colours by stage light and distance, baked parts, live soft parts, draw order, contours, flashes and afterimages.
import { ACCENT_RING, OUTLINE, bake, releaseScratch } from './bake.js';
import { DEFAULT_LIGHT, INK, lightPalette, mix, shade, tint } from './color.js';
import { Atlas, solid, vertical } from './painter.js';
import { Brush } from './shapes.js';
import { WeaponArt } from './weaponart.js';
import { wrapDeg } from '../../anim/ease.js';
import { blob, cloth, limb, strand, trunk } from './soft.js';

export { blob, cloth, limb, strand, trunk };

const { cos, sin, hypot } = Math;
const RAD = Math.PI / 180;
/** How far the limbs on the far side sink into shadow. */
const FAR = 0.34;
/** Direction toward the key light on screen: from the upper left. */
export const SUN = (() => { const d = hypot(-0.52, -0.85); return Object.freeze({ x: -0.52 / d, y: -0.85 / d }); })();
const INK_PAINT = solid(INK), SHINE = solid('#FFFDF2');
const HANDS = ['grip', 'fist', 'open', 'relaxed', 'point'], FACES = ['neutral', 'neutral-', 'effort', 'effort-', 'hurt', 'ko', 'happy'];

/**
 * A baked part in a group.
 * @param {string} name              Key in `parts`
 * @param {Object} [o]
 * @param {string} [o.bone]          Bone it rides on (default: the part's own `bone`). '~ears:1' = segment 1 of the chain `ears`, +x along it
 * @param {'N'|'F'} [o.side]         Far parts are painted in far colours
 * @param {number} [o.x] [o.y]       Offset in the frame of the bone, wu
 * @param {number} [o.rot]           Extra rotation, degrees
 * @param {number} [o.scale]
 * @param {number} [o.turn]          Slides along x by this much at headTurn = 1 (faces, ears, eyepatches)
 * @param {{r: number, az: number}} [o.wrap]   Sits on the round of the trunk: radius and azimuth (0 front, 90 toward the viewer). Slides and
 *                                   narrows with the twist and disappears behind the body
 * @param {number} [o.swing]         For parts on limb bones, drawn as if the limb hung straight down: share of its swing they follow. A pauldron
 *                                   with 0.4 tilts a little when the arm goes up
 * @param {number|((f: Frame) => number)} [o.alpha]   Opacity
 * @param {boolean} [o.light]        Adds light instead of paint: fire, runes. Combine with a pulsing `alpha`
 * @param {boolean} [o.inkless]      No outer contour (a face on a head)
 * @param {(f: Frame) => boolean} [o.when]   Draw it only while this is true
 */
export const part = (name, o = {}) => ({ make: s => new Part(name, o, s) });
/** Live pupils. `list` = [{ x, y, r, reach }], drawn while the face is one of `faces` and the eyes are open. */
export const eyes = spec => ({ make: s => new Eyes(spec, s) });

class Part {
  constructor(name, o, skin) {
    this.def = skin.def.parts[name] ?? fail(`there is no part "${name}"`);
    this.name = name; this.skin = skin; this.o = { x: 0, y: 0, rot: 0, turn: 0, scale: 1, ...this.def, ...o };
    this.far = this.o.side === 'F' || o.far === true; this.baked = null; this.gauntlet = null;
    this.m = new Float64Array(6); this.bone = this.o.bone ?? fail(`part "${name}" needs a bone`); this.alpha = 1;
    if (this.o.light) this.o.inkless = true;
    /** Frame of a chain segment, when the part rides on one. */
    this.link = null;
    if (this.bone[0] === '~') { const [chain, i] = this.bone.slice(1).split(':'); skin.chainSpec(chain); this.link = { chain, i: Number(i ?? 0), x: 0.5, y: 0.5, a: 0.5 }; }
  }
  /** Every look this part can have. */
  variants() { const v = this.def.variants; return v === 'hand' ? HANDS : v === 'face' ? FACES : Array.isArray(this.def.list) ? this.def.list : ['']; }
  build(f) {
    const { o, m, link } = this, kind = this.def.variants;
    if (link) { const c = f.chain(link.chain), i = link.i; link.x = c.x[i]; link.y = c.y[i]; link.a = Math.atan2(c.y[i + 1] - c.y[i], c.x[i + 1] - c.x[i]) / RAD; }
    const b = link ?? f.rig.b[this.bone] ?? fail(`unknown bone "${this.bone}"`);
    let variant = '', x = o.x, sx = 1, a = b.a, base = b.a;
    this.gauntlet = null; this.baked = null;
    if (o.when && !o.when(f)) return;
    this.alpha = typeof o.alpha === 'function' ? o.alpha(f) : o.alpha ?? 1;
    if (this.alpha <= 0.004) return;
    if (o.swing !== undefined) { const body = f.rig.b.chest.a; base = a = body + wrapDeg(b.a - 90 - body) * o.swing; }
    if (kind === 'hand') {
      if (f.weapon === 'fists') { this.gauntlet = b; return; }
      variant = o.side === 'F' ? f.handF : f.handN;
      if (variant === 'grip') a = f.rig.b.weapon.a; // the fist turns with the handle it holds
    } else if (kind === 'face') variant = f.eyeless ? (f.face === 'effort' ? 'effort-' : 'neutral-') : f.face; else if (typeof kind === 'function') variant = kind(f);
    if (o.turn) x += f.rig.headTurn * o.turn;
    if (o.wrap) {
      const t = (o.wrap.az - (this.bone === 'hips' ? f.rig.hipYaw : f.rig.yaw)) * RAD;
      x += cos(t) * o.wrap.r; sx = Math.max(0, sin(t));
      if (sx < 0.06) return;
    }
    this.baked = this.skin.partImage(this.name, variant, this.far, f.flip);
    const s = f.scale * o.scale, c0 = cos(base * RAD), s0 = sin(base * RAD), c1 = cos((a + o.rot) * RAD), s1 = sin((a + o.rot) * RAD);
    m[0] = c1 * s * sx; m[1] = s1 * s * sx; m[2] = -s1 * s; m[3] = c1 * s; m[4] = b.x + (c0 * x - s0 * o.y) * f.scale; m[5] = b.y + (s0 * x + c0 * o.y) * f.scale;
  }
  ink(p, width, paint, layer) { if (this.baked && !this.o.inkless) p.image(this.baked, layer, this.m); }
  fill(p, f) { if (this.gauntlet) this.skin.weapons.gauntlet(p, f, this.gauntlet); else if (this.baked) p.image(this.baked, 'image', this.m, this.alpha, !!this.o.light); }
}

class Eyes {
  constructor(spec, skin) { this.s = { faces: ['neutral', 'effort'], bone: 'head', turn: 0, color: INK, shine: 0.36, ...spec }; this.paint = solid(skin.flat(this.s.color)); this.on = false; }
  build(f) { this.on = this.s.faces.includes(f.face) && f.blink < 0.45; }
  ink() {}
  fill(p, f) {
    if (!this.on) return;
    const { s } = this, o = f.spot, k = f.scale;
    for (const e of s.list) {
      f.place(s.bone, e.x + f.rig.headTurn * s.turn + f.eyeX * (e.reach ?? 1.6), e.y + f.eyeY * (e.reach ?? 1.6) * 0.8, o);
      p.dot(o.x, o.y, e.r * (e.w ?? 0.8) * k, e.r * k, this.paint);
      if (s.shine) p.dot(o.x - e.r * 0.28 * k, o.y - e.r * 0.4 * k, e.r * s.shine * k, e.r * s.shine * k, SHINE);
    }
  }
}

function fail(msg) { throw new Error(`Skin: ${msg}`); }

/**
 * Draw order for skins that do not give their own. Hooks: `weaponBack` and `weapon` are where a weapon goes (wZ below or above 0), `armFront`
 * is where the far arm goes when it crosses the body, `belt` is where a gadget hangs when both hands are busy.
 */
export const DEFAULT_ORDER = Object.freeze(['back', 'weaponBack', 'belt', 'armF', 'legF', 'legN', 'body', 'armFront', 'head', 'weapon', 'armN', 'front']);
const HOOKS = new Set(['weapon', 'weaponBack', 'armFront', 'belt']);

export class Skin {
  /**
   * @param {Object} def          The module in src/render/skins/
   * @param {Object} o
   * @param {number} o.color      Palette index
   * @param {import('../../anim/body.js').Body} o.body
   * @param {number} [o.detail]   Baked pixels per wu
   * @param {Object} [o.light]    { key, ambient, rim }
   * @param {string|null} [o.accent]   Team colour ring
   */
  constructor(def, { color = 0, body, detail = 2, light = null, accent = null }) {
    this.def = def; this.body = body; this.detail = detail; this.light = { ...DEFAULT_LIGHT, ...light }; this.accent = accent; this.accentPaint = accent ? solid(accent) : null;
    const raw = def.palettes[color % def.palettes.length];
    this.palette = raw; this.near = lightPalette(raw, this.light); this.far = lightPalette(raw, this.light, FAR);
    this.images = new Map(); this.styles = new Map(); this.atlas = new Atlas();
    this.weapons = new WeaponArt({ palettes: raw.weapon, custom: def.weapons, detail, brush: { palette: this.near, sun: SUN, rim: this.light.rim } });
    /** Chain specs in the order the animator expects them. */
    this.chainNames = Object.keys(def.chains ?? {});
    this.groups = {};
    for (const g of def.groups) this.groups[g.id] = g.items.map(i => i.make(this));
    this.ids = Object.keys(this.groups); this.order = def.order ?? DEFAULT_ORDER;
    for (const id of this.ids) if (!this.order.includes(id)) fail(`group "${id}" is missing in the order`);
    /** All items, in the order in which they are built. */
    this.items = this.ids.flatMap(id => this.groups[id]);
    this.frontArm = false;
    /** Weapons that were baked in advance, null = every picture is baked when it is first used. */
    this.warmed = null;
  }

  /** A palette name or '#RRGGBB' as a plain colour. */
  flat(color, far = false) { return color[0] === '#' ? color : (far ? this.far : this.near)[color] ?? fail(`palette has no colour "${color}"`); }

  /**
   * Paint for a soft form: light side with a soft fall-off toward the ground, shadow, rim.
   * @param {{ shadow?: string, rim?: number, glow?: boolean }} [o]   shadow colour, rim 0 = none, glow = flat and bright
   */
  style(color, far = false, o = {}) {
    const key = `${color}|${far}|${o.shadow ?? ''}|${o.rim === 0}|${!!o.glow}`;
    let s = this.styles.get(key);
    if (!s) {
      const c = this.flat(color, far), dark = o.shadow ? this.flat(o.shadow, far) : shade(c, far ? 0.4 : 0.5);
      const base = o.glow ? solid(c) : vertical(-128 * this.body.scale, 4, [[0, tint(c, 0.17)], [0.42, c], [1, shade(c, 0.24)]]);
      this.styles.set(key, s = { base, shade: solid(dark), rim: o.rim === 0 ? null : solid(mix(this.light.rim, dark, far ? 0.62 : 0.3)) });
    }
    return s;
  }

  chainSpec(name) { return this.def.chains?.[name] ?? fail(`there is no chain "${name}"`); }

  /** Baked image of a part. Both facings have their own, so that the light always comes from the same side of the screen. */
  partImage(name, variant, far, flip) {
    let byName = this.images.get(name);
    if (!byName) this.images.set(name, byName = new Map());
    let set = byName.get(variant);
    if (!set) byName.set(variant, set = [undefined, undefined, undefined, undefined]);
    const at = (far ? 2 : 0) + (flip ? 1 : 0);
    if (set[at] === undefined) {
      const def = this.def.parts[name], blink = variant.endsWith('-'), g = { sun: flip ? { x: -SUN.x, y: SUN.y } : SUN, rim: this.light.rim };
      set[at] = bake(ctx => def.draw(new Brush(ctx, far ? this.far : this.near, g), blink ? variant.slice(0, -1) : variant, { blink, far }), this.detail);
      if (set[at]) set[at].accent = this.accent;
    }
    return set[at];
  }

  /** Bake and upload everything now, so that nothing stutters during a match. */
  warm(weapons = []) {
    const pictures = []; this.warmed = weapons;
    for (const id of this.ids) for (const item of this.groups[id]) {
      if (!(item instanceof Part)) continue;
      for (const v of item.variants()) for (const flip of [false, true]) {
        const b = this.partImage(item.name, v, item.far, flip);
        if (!b) continue;
        pictures.push(b.image);
        if (!item.o.inkless) { pictures.push(b.ink); if (this.accent) pictures.push(b.ring); }
      }
    }
    for (const w of weapons) for (const b of this.weapons.warm(w)) { pictures.push(b.image); if (b.outlined) pictures.push(b.ink); }
    for (const img of pictures.sort((a, b) => b.height - a.height)) this.atlas.spot(img);
    return this;
  }

  /** Paint the figure described by the frame `f` (see view.js) with a painter. */
  draw(p, f) {
    const { groups, order, items } = this;
    for (let i = 0; i < items.length; i++) items[i].build(f);
    // The far arm crosses in front of the chest when both hands are on a weapon and the chest is open to the viewer.
    const twoHanded = f.offHand > 0.5 && f.weapon !== 'bow' && f.weapon !== 'scythe', yaw = twoHanded ? f.rig.yaw : 99;
    this.frontArm = f.farArm > 0.5 || (f.farArm > -0.5 && yaw < (this.frontArm ? 2 : -8));
    if (this.accent && !f.ghost) for (let i = 0; i < items.length; i++) items[i].ink(p, OUTLINE + ACCENT_RING, this.accentPaint, 'ring');
    const behind = f.weaponZ < 0, inHand = f.gadget && !twoHanded && (f.weapon === 'unarmed' || f.weapon === 'blade');
    for (const id of order) {
      if (!HOOKS.has(id)) {
        if (!groups[id] || (id === 'armF' && this.frontArm)) continue;
        if (id === 'armF' && inHand) this.gadgetInHand(p, f);
        this.group(p, f, groups[id]);
      } else if (id === 'armFront') { if (this.frontArm) { if (inHand) this.gadgetInHand(p, f); this.group(p, f, groups.armF); } } else if (id === 'belt') { if (f.gadget && !inHand) this.gadgetOnBelt(p, f); } else if ((id === 'weaponBack') === behind) {
        this.weapons.draw(p, f);
        // Fingers of the second hand close over the shaft.
        if (!behind && twoHanded) this.farHand(p, f);
      }
    }
  }

  /** One outline around all members, then their paint. */
  group(p, f, items) {
    if (!items) return;
    for (let i = 0; i < items.length; i++) items[i].ink(p, OUTLINE, INK_PAINT, 'ink');
    for (let i = 0; i < items.length; i++) items[i].fill(p, f);
  }

  farHand(p, f) {
    for (const item of this.groups.armF ?? []) if (item instanceof Part && item.def.variants === 'hand') { item.ink(p, OUTLINE, INK_PAINT, 'ink'); item.fill(p, f); }
  }

  /** Held in the palm, behind the fingers. */
  gadgetInHand(p, f) {
    const h = f.rig.b.handF, a = h.a * RAD;
    this.weapons.stamp(p, this.weapons.part(f.gadget, 'gadget'), h.x + cos(a) * 10, h.y + sin(a) * 10 - 2, (f.rig.b.chest.a) * 0.5);
  }
  /** Hooked to the back of the belt, half hidden by the body. */
  gadgetOnBelt(p, f) {
    const h = f.rig.b.hips, turn = f.rig.hipYaw * RAD, o = f.spot;
    f.place('hips', -13 - 4 * Math.abs(sin(turn)), -2, o);
    this.weapons.stamp(p, this.weapons.part(f.gadget, 'gadget'), o.x, o.y, h.a - 14, 1, 0.82);
  }

  /** Bytes of baked pixels, for the memory budget. */
  get bytes() { let n = this.weapons.bytes; for (const v of this.images.values()) for (const set of v.values()) for (const b of set) n += b?.bytes ?? 0; return n; }

  /** All pictures are gone (the browser lost its graphics): throw them away and paint them again. */
  repaint() { const { warmed } = this; this.dispose(); releaseScratch(); if (warmed) this.warm(warmed); }

  /** Release all pixels. The skin can be used again; it just bakes anew. */
  dispose() { for (const v of this.images.values()) for (const set of v.values()) for (const b of set) if (b) b.image.width = 0; this.images.clear(); this.weapons.dispose(); this.atlas.dispose(); }
}
