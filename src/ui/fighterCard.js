// One fighter on the character select: a slab in the colour of the player, the live figure in front of it, and who that is.
//
// Two shapes. `wide` (two fighters): facts on the outer side, the figures face each other across the crack. Tall (four fighters): figure above,
// facts below. The slab and the figure belong to the world canvas, everything written to the interface canvas above it.
//
//   card.view = {...}        what the screen knows about the slot:
//       x, accent, tag       where to glide, the colour of the player or team, 'P1' or 'CPU'
//       active               somebody is choosing here now
//       device, controls     name of the device and the bindings, for human slots; style: look of its buttons
//       tune                 the two keys that change the level; [] shows arrows to click
//       worn(i)              is palette i taken by somebody else?
//   card.update()            once per tick; returns true while something moves
//   card.drawBack(ctx, t)    slab, rays and the emblem of fighters without art
//   card.figure              { stand, x, y, zoom } for Cast.draw, or null
//   card.drawFront(g, t)     plate, texts, header, stamp, details
//   card.hit(x, y)           what a click there means: { color }, { tune }, { side: true }, { details: true } or null
import { CHARACTER_IDS, getCharacter } from '../data/characters.js';
import { WEAPON_NAMES } from '../sim/constants.js';
import { LEVEL_NAMES } from '../ai/index.js';
import { RANDOM } from './lineup.js';
import { emblem } from './cast.js';
import { CREST_COLORS } from './crests.js';
import { skinOf } from '../render/fighter/skins.js';
import { bindingOf, glyph, glyphWidth } from './glyphs.js';
import { drawIcon, iconsReady } from './links.js';
import { letterWidth } from './lettering.js';
import { lettering, slab, slabPath, sprites, text, textWidth, wrap } from './draw.js';
import { C, F, SLANT, Spring, blend, clamp01, ease, fade, shade, tint } from './theme.js';

export const CARD_Y = 94, CARD_H = 430;
const BOTTOM = CARD_Y + CARD_H;
/** Height of the facts below a tall card, width of the facts beside a wide one. */
const PLATE_H = 146, PLATE_W = 248;
const FACTS = [['str', 'Strength'], ['dex', 'Dexterity'], ['def', 'Defense'], ['spd', 'Speed']];
const SIGS = [['nsig', ''], ['ssig', 'right'], ['dsig', 'down']];
const STAMP_TICKS = 12;
/** Radians per tick: what the rays always do, and what a stamp or a landing adds. */
const RAY_SPEED = 0.0035, RAY_RUSH = 0.055;

/** The three colours of each skin that tell its palettes apart, main colour first. */
const TELLING = {
  brannoc: ['iron', 'apron', 'ember'], sorrel: ['fur', 'scarf', 'bag'], maelis: ['cloak', 'trim', 'lining'],
  veyra: ['plate', 'gold', 'cape'], tavi: ['cloth', 'hair', 'band'], oriane: ['skin', 'coat', 'trim'],
};
function tonesOf(id, color) {
  const { palettes } = skinOf(id), p = palettes[color % palettes.length];
  return TELLING[id].map(k => p[k] ?? CREST_COLORS[id]);
}
/** What the wild card tells about itself. */
const WILD = { name: 'Random', title: 'Whoever shows up, shows up.', stats: { str: 6, dex: 6, def: 6, spd: 6 } };

/** Card-sized slab. With `crack` -1 or 1 the left or right edge is torn like the crack in the logo. */
const TEAR = [[0, 0], [0.17, 5], [0.2, -7], [0.43, 8], [0.47, -6], [0.68, 7], [0.72, -8], [1, 0]];
function cardPath(g, x, y, w, h, crack = 0) {
  if (!crack) { slabPath(g, x, y, w, h); return; }
  const c = h * SLANT, edge = (left, [t, o]) => [(left ? x : x + w - c) + c * (1 - t) + o * 1.5, y + h * t];
  g.beginPath();
  if (crack > 0) { g.moveTo(x, y + h); g.lineTo(x + c, y); for (const p of TEAR) g.lineTo(...edge(false, p)); } else { g.moveTo(x + w - c, y + h); g.lineTo(x + w, y); for (const p of TEAR) g.lineTo(...edge(true, p)); }
  g.closePath();
}

/** Text whose lines follow the lean of the card. @returns y below the last line */
function leaning(g, str, left, y, w, { size = 15, line = 1.32, color = C.ink, weight = 500 } = {}) {
  const css = F.body(size, weight);
  g.font = css; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = color;
  for (const l of wrap(css, str, w)) { g.fillText(l, left(y), y); y += size * line; }
  return y;
}

/** Icon of a weapon, kept as a picture once the icons are loaded. */
function weaponIcon(g, what, x, y, size, color) {
  if (!iconsReady()) return;
  const s = sprites.get(`card-${what}-${size}-${color}`, size + 6, size + 6, p => drawIcon(p, what, size / 2 + 3, size / 2 + 3, size, color));
  g.drawImage(s.canvas, x - size / 2 - 3, y - size / 2 - 3, size + 6, size + 6);
}

export class FighterCard {
  /** @param {Object} slot  of the Lineup @param {import('./cast.js').Cast} cast @param {{ w: number, wide: boolean, flip: boolean, crack: number, x: number }} shape */
  constructor(slot, cast, shape) {
    Object.assign(this, shape);
    this.slot = slot;
    this.stand = cast.stand();
    this.at = new Spring(this.x, 0.2, 0.66);
    this.lit = new Spring(0, 0.3, 0.6);
    this.glow = new Spring(0, 0.24, 0.62);       // somebody is choosing here
    this.gone = new Spring(slot.kind === 'none' ? 1 : 0, 0.24, 0.62);
    this.sheet = new Spring(0, 0.26, 0.64);
    this.mark = new Spring(slot.color, 0.36, 0.58);
    this.bars = FACTS.map(() => new Spring(0, 0.2, 0.66));
    this.details = false;
    this.pick = ''; this.born = 0;               // whom it shows, and since when
    this.spin = 0; this.shown = '';              // while the wild card spins: ticks left, and the face of this moment
    this.locked = 0;                             // tick of the stamp, 0 = still choosing
    this.angle = this.rush = 0;                  // the rays behind the figure: where they stand, and how much they race (0..1)
    this.hello = -99;                            // tick when a player sat down here
    this.t = 0;
    this.view = { accent: C.violet, tag: '', active: false };
    this.follow();
  }

  get vis() { return this.w - CARD_H * SLANT; }
  /** Left edge of the card at height y. */
  left(y) { return this.at.value + (BOTTOM - y) * SLANT; }
  get id() { return this.spin ? this.shown : this.slot.pick; }
  get char() { return this.id === RANDOM ? null : getCharacter(this.id); }
  get zoom() { return this.wide ? 2.4 : 1.8; }
  /** Where the feet stand. */
  get feet() {
    if (!this.wide) { const y = BOTTOM - PLATE_H + 1; return { x: this.at.value + (BOTTOM - y) * SLANT + this.vis * (this.flip ? 0.51 : 0.49), y }; }
    const y = BOTTOM - 22, room = this.vis - PLATE_W;
    return { x: this.left(y) + (this.flip ? room - 132 : PLATE_W + 132), y };
  }
  get figure() {
    const covered = !this.wide && this.sheet.value > 0.8; // only its edges would show
    if (covered || this.slot.kind === 'none' || this.spin || this.slot.pick === RANDOM || !this.stand.actor || this.stand.late) return null;
    return { stand: this.stand, zoom: this.zoom, ...this.feet };
  }
  /** Size of the figure: it hops when it arrives and when the stamp comes down. */
  pop(t) { return 0.82 + 0.18 * ease.back(clamp01((t - this.born) / 9)) + (this.locked ? 0.07 * Math.max(0, 1 - (t - this.locked) / 12) : 0); }

  /** Show whoever is picked now. */
  follow() {
    if (this.spin) return false;
    const { slot } = this, key = `${slot.pick}|${slot.color}|${slot.kind === 'none'}`;
    if (key === this.pick) return false;
    if (!this.pick.startsWith(`${slot.pick}|`)) this.born = this.t;
    this.pick = key;
    if (slot.kind === 'none' || slot.pick === RANDOM) this.stand.show('', 0, 'unarmed');
    else this.stand.show(slot.pick, slot.color, getCharacter(slot.pick).weapons[0]);
    this.recolored = this.t;
    return true;
  }

  /** The stamp comes down: the choice is made. */
  stamp() { this.spin = 0; this.follow(); this.locked = this.t; this.rush = 1; this.stand.play('taunt'); }
  release() { this.locked = this.spin = 0; this.stand.play('idle'); }
  /** The wild card races through all faces before it settles. */
  roll(ticks) {
    const { pick, color } = this.slot;
    this.spin = ticks; this.shown = CHARACTER_IDS[0]; this.born = this.t;
    this.stand.show(pick, color, getCharacter(pick).weapons[0]); // built meanwhile, behind the spinning faces
  }
  cheer() { this.rush = 1; }
  /** Somebody landed on it. */
  thump() { this.rush = Math.max(this.rush, 0.6); }
  greet() { this.hello = this.t; }
  /** Move to another cast, after the window has changed its size. */
  adopt(cast) {
    const { face } = this.stand;
    this.stand = cast.stand();
    Object.assign(this.stand, { face, want: { charId: this.slot.pick }, doing: ['idle', 0] }); // he has been here all along: no entrance
    this.pick = '';
    this.follow();
  }

  update() {
    this.t++;
    this.angle += RAY_SPEED + this.rush * RAY_RUSH;
    this.rush = this.rush > 0.02 ? this.rush * 0.94 : 0;
    if (this.stand.late) this.born = this.t;
    const { view } = this;
    if (this.spin > 1) { this.spin--; if (this.spin % 3 === 0) { this.shown = CHARACTER_IDS[(CHARACTER_IDS.indexOf(this.shown) + 1) % CHARACTER_IDS.length]; this.born = this.t - 6; } }
    const { slot } = this, s = this.char?.stats ?? WILD.stats;
    let moving = this.follow() || this.t - this.born < 20 || this.t - this.recolored < 14 || this.spin || (this.locked && this.t - this.locked < 24) || this.t - this.hello < 30;
    this.at.target = view.x;
    this.lit.target = slot.locked && slot.kind !== 'none' ? 1 : 0;
    this.glow.target = view.active ? 1 : 0;
    this.gone.target = slot.kind === 'none' ? 1 : 0;
    this.sheet.target = this.details && slot.kind !== 'none' && slot.pick !== RANDOM ? 1 : 0;
    this.mark.target = slot.color;
    FACTS.forEach(([k], i) => { this.bars[i].target = slot.kind === 'none' ? 0 : this.id === RANDOM ? 5.5 + 3 * Math.sin(this.t * (0.05 + i * 0.013) + i * 2) : s[k]; });
    for (const x of [this.at, this.lit, this.glow, this.gone, this.sheet, this.mark, ...this.bars]) if (x.update()) moving = true;
    return moving;
  }

  // ---- world canvas ----------------------------------------------------------------------------------------------------

  drawBack(ctx, alpha, rise = 0) {
    const x = this.at.at(alpha), y = CARD_Y + rise, { w, crack } = this, { accent } = this.view, lit = clamp01(this.lit.at(alpha)), glow = clamp01(this.glow.at(alpha)), gone = clamp01(this.gone.at(alpha)), t = this.t + alpha;
    const before = ctx.globalAlpha, there = 1 - gone;
    const paint = (dx, dy, color, a) => { if (a <= 0.01) return; ctx.globalAlpha = before * a; cardPath(ctx, x + dx, y + dy, w, CARD_H, crack); ctx.fillStyle = color; ctx.fill(); };
    paint(-9, 8, shade(accent, 0.35), there);                  // a second sheet of paper below: gold while somebody chooses, bright once it is done
    paint(-9, 8, C.gold, glow * (1 - lit) * there);
    paint(-9, 8, C.paper, lit * there);
    if (gone > 0.01) this.drawGap(ctx, x, y, before * gone, glow);
    ctx.globalAlpha = before;
    if (there < 0.02) return;

    const f = this.feet, cy = (this.wide ? CARD_Y + 218 : f.y - 124) + rise, side = this.wide && !this.flip ? PLATE_W : 0, cx = x + (BOTTOM - cy) * SLANT + side + (this.vis - (this.wide ? PLATE_W : 0)) / 2;
    ctx.save();
    cardPath(ctx, x, y, w, CARD_H, crack);
    ctx.clip();
    this.drawTones(ctx, x, y, accent, 'dim', before * there);
    this.drawTones(ctx, x, y, accent, 'lit', before * there * lit);
    ctx.globalAlpha = before * there;
    this.drawRays(ctx, cx, cy, alpha, lit);
    const dots = sprites.get(`card-dots-${w}`, w, CARD_H, g => slab(g, 0, 0, w, CARD_H, { fill: fade('#FFFFFF', 0), print: 0.55, lit: true }));
    ctx.drawImage(dots.canvas, x, y, w, CARD_H);
    if (this.wide) { // a ledge to stand on
      ctx.fillStyle = fade(C.ink, 0.55); ctx.fillRect(x, y + CARD_H - 22, w, 22);
      ctx.fillStyle = fade(C.paper, 0.5); ctx.fillRect(x, y + CARD_H - 22, w, 2.5);
    }
    ctx.restore();
    this.drawFigureStart(ctx, f, cx, cy, rise, t, gone);
  }

  /** Three tones from top to bottom. Kept as a narrow strip and stretched: whole cards would fill the picture cache of a large screen. */
  drawTones(ctx, x, y, accent, key, a) {
    if (a <= 0.01) return;
    const s = sprites.get(`card-${key}-${accent}`, 4, CARD_H, g => {
      const sky = g.createLinearGradient(0, 0, 0, CARD_H);
      const stops = key === 'lit' ? [[0, tint(accent, 0.26)], [0.45, accent], [1, shade(accent, 0.5)]] : [[0, blend(accent, C.night, 0.42)], [0.55, blend(accent, '#2B1A5C', 0.66)], [1, blend(accent, C.ink, 0.8)]];
      for (const [at, c] of stops) sky.addColorStop(at, c);
      g.fillStyle = sky; g.fillRect(0, 0, 4, CARD_H);
    });
    ctx.globalAlpha = a;
    ctx.drawImage(s.canvas, x - 16, y, this.w + 32, CARD_H);
  }

  /** An empty place: only a cut-out line on the sky. */
  drawGap(ctx, x, y, a, glow) {
    ctx.save();
    ctx.globalAlpha = a;
    cardPath(ctx, x, y, this.w, CARD_H, this.crack);
    ctx.fillStyle = fade(C.ink, 0.46); ctx.fill();
    ctx.setLineDash([14, 9]); ctx.lineWidth = 3; ctx.strokeStyle = blend('#7C6CA6', C.gold, glow); ctx.stroke();
    ctx.restore();
  }

  /** Flat rays that turn slowly behind the figure, and race for a moment when the choice is made. */
  drawRays(ctx, x, y, alpha, lit) {
    const kick = this.rush ** 2, a = this.angle + alpha * (RAY_SPEED + this.rush * RAY_RUSH);
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const q = a + i / 12 * Math.PI * 2, d = 0.1 + (i % 3) * 0.035 + kick * 0.05;
      ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(q - d) * 620, y + Math.sin(q - d) * 620); ctx.lineTo(x + Math.cos(q + d) * 620, y + Math.sin(q + d) * 620); ctx.closePath();
    }
    ctx.fillStyle = fade(C.paper, 0.07 + 0.11 * lit + 0.25 * kick);
    ctx.fill();
  }

  /** What stands behind or instead of the figure: its shadow, or the emblem of a fighter without art. */
  drawFigureStart(ctx, f, cx, cy, rise, t, gone) {
    const born = t - this.born, size = this.wide ? 266 : 192, k = this.locked ? 1 + 0.1 * Math.max(0, 1 - (t - this.locked) / 14) : 1;
    ctx.save();
    ctx.globalAlpha *= 1 - gone;
    if (this.stand.actor && !this.spin && this.slot.pick !== RANDOM) {
      const up = this.stand.late ? 1 : clamp01((this.stand.height - 85) / 130), r = 46 * (1 - 0.7 * up); // small and faint while he is in the air
      ctx.translate(f.x, f.y + rise); ctx.scale(this.zoom, this.zoom);
      ctx.beginPath();
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.11 - 1); }
      ctx.closePath(); ctx.fillStyle = fade(C.ink, 0.4 * (1 - 0.75 * up)); ctx.fill();
    } else {
      emblem(ctx, this.id, cx, cy + Math.sin(t * 0.035) * 5, size * k, t * (this.id === RANDOM ? 5 : 1), born);
    }
    ctx.restore();
  }

  // ---- interface canvas --------------------------------------------------------------------------------------------------

  drawFront(g, alpha, rise = 0) {
    const t = this.t + alpha, gone = clamp01(this.gone.at(alpha)), before = g.globalAlpha;
    g.save();
    g.translate(this.at.at(alpha) - this.at.value, rise);
    if (gone < 0.98) {
      g.globalAlpha = before * (1 - gone);
      const sheet = clamp01(this.sheet.at(alpha));
      if (this.wide) { if (sheet < 1) this.drawWide(g, alpha); } else { this.drawTall(g, alpha); const a = 1 - Math.max(sheet, clamp01(this.lit.at(alpha))); if (a > 0.02) this.drawSwatches(g, alpha, a); }
      if (sheet > 0.01 && this.char) this.drawSheet(g, sheet);
      if (this.locked) this.drawStamp(g, t - this.locked);
    }
    if (gone > 0.02) { g.globalAlpha = before * gone; this.drawNobody(g); }
    g.globalAlpha = before;
    this.drawHeader(g, t);
    g.restore();
  }

  /** Facts beside the figure: an ink plate on the outer side of the card. */
  drawWide(g, alpha) {
    const px = y => this.left(y) + (this.flip ? this.vis - PLATE_W : 0), h = CARD_H - 8, x0 = this.at.value + (this.flip ? this.vis - PLATE_W : 0) + 8 * SLANT;
    slab(g, x0, CARD_Y, PLATE_W + h * SLANT, h, { fill: C.ink, alpha: 0.94 });
    const L = y => px(y) + 22, w = PLATE_W - 42, who = this.char ?? WILD, name = this.char?.short ?? WILD.name;
    lettering(g, name, L(CARD_Y + 88), CARD_Y + 88, { size: 37, max: w + 4 });
    text(g, who.title, L(CARD_Y + 110) , CARD_Y + 110, { size: 15.5, font: F.body, color: C.mute, max: w });
    this.drawStats(g, alpha, L, CARD_Y + 137, 23, 70, 14, 15.5);
    this.drawWeapons(g, L, CARD_Y + 238, 38, w, 17, 30);
    this.drawPaletteList(g, alpha, L, CARD_Y + 318, w);
  }

  /** Facts below the figure. */
  drawTall(g, alpha) {
    const y0 = BOTTOM - PLATE_H, L = y => this.left(y) + 16, w = this.vis - 32, name = this.char?.short ?? WILD.name;
    slab(g, this.at.value, y0, this.vis + PLATE_H * SLANT, PLATE_H, { fill: C.ink, alpha: 0.94, lit: true });
    const palette = this.char?.palettes[this.slot.color] ?? '', size = 24, nw = Math.min(letterWidth(name.toUpperCase(), size), w - 70);
    lettering(g, name, L(y0 + 34), y0 + 34, { size, max: w - 70 });
    text(g, palette, L(y0 + 33) + w, y0 + 33, { size: 14, color: tint(this.view.accent, 0.35), align: 'right', max: w - nw - 18 });
    text(g, (this.char ?? WILD).title, L(y0 + 52), y0 + 52, { size: 13.5, font: F.body, color: C.mute, max: w });
    this.drawStats(g, alpha, L, y0 + 73, 17.5, 58, 8.2, 13.5);
    this.drawWeapons(g, y => L(y) + 140, y0 + 74, 33, w - 138, 13.5, 25);
  }

  drawStats(g, alpha, L, y, step, labelW, seg, size) {
    const lean = (seg + 1) * SLANT, h = size * 0.68;
    FACTS.forEach(([, label], i) => {
      const yy = y + i * step, x = L(yy), v = this.bars[i].at(alpha);
      text(g, label, x, yy, { size, font: s => F.body(s, 600), color: C.paper, baseline: 'middle', max: labelW - 6 });
      for (const lit of [false, true]) {
        g.beginPath();
        for (let k = 0; k < 9; k++) {
          const part = lit ? clamp01(v - k) : 1;
          if (part <= 0) continue;
          const sx = x + labelW + k * seg, sw = Math.max(lean + 1, (seg - 1.6 + lean) * part);
          g.moveTo(sx + lean, yy - h / 2); g.lineTo(sx + sw, yy - h / 2); g.lineTo(sx + sw - lean, yy + h / 2); g.lineTo(sx, yy + h / 2); g.closePath();
        }
        g.fillStyle = lit ? tint(this.view.accent, 0.18) : fade(C.paper, 0.15);
        g.fill();
      }
    });
  }

  drawWeapons(g, L, y, step, w, size, icon) {
    const list = this.char?.weapons ?? ['', ''];
    list.forEach((weapon, i) => {
      const yy = y + i * step + icon / 2, x = L(yy), held = this.stand.actor?.weapon === weapon;
      slab(g, x - 4, yy - icon / 2 - 2, w + 8, icon + 4, { fill: C.paper, alpha: held ? 0.2 : 0.11 });
      if (!weapon) { lettering(g, '?', x + icon * 0.42, yy + icon * 0.3, { size: icon * 0.6, color: C.mute }); return; }
      weaponIcon(g, weapon, x + icon / 2 + 2, yy, icon, C.paper);
      text(g, WEAPON_NAMES[weapon], x + icon + 9, yy + 1, { size, font: s => F.body(s, 600), baseline: 'middle', max: w - icon - 14 });
    });
  }

  /** One palette as three cuts of paper. */
  swatch(g, i, x, y, w, h) {
    const tones = tonesOf(this.id, i);
    slab(g, x, y, w, h, { fill: tones[0] });
    slab(g, x + w * 0.46, y, w * 0.54, h, { fill: tones[1] });
    slab(g, x + w * 0.72, y, w * 0.28, h, { fill: tones[2] });
  }

  /** Wide cards have room for the names of the colours. */
  drawPaletteList(g, alpha, L, y, w) {
    const step = 24, m = this.mark.at(alpha), my = y + m * step;
    this.colorBoxes = [];
    if (!this.char) return;
    slab(g, L(my + 22) - 6, my, w + 14, 22, { fill: blend(C.dusk, this.view.accent, 0.55), lit: true });
    this.char.palettes.forEach((name, i) => {
      const yy = y + i * step, on = clamp01(1 - Math.abs(m - i)), taken = !this.free(i);
      g.globalAlpha *= taken ? 0.35 : 1;
      slab(g, L(yy + 18) + 1, yy + 4, 37, 14, { fill: C.ink });
      this.swatch(g, i, L(yy + 18) + 3, yy + 5.5, 33, 11);
      text(g, name, L(yy + 11) + 46, yy + 12, { size: 15.5, color: blend(C.mute, C.paper, on), font: s => F.body(s, 600), baseline: 'middle', max: w - 52 });
      g.globalAlpha /= taken ? 0.35 : 1;
      this.colorBoxes.push([L(yy + 22), yy, w, step]);
    });
  }

  /** Tall cards show the colours behind the figure's back, in the direction of the keys that change them. */
  drawSwatches(g, alpha, a) {
    this.colorBoxes = [];
    if (!this.char) return;
    const y0 = CARD_Y + 32, step = 25, m = this.mark.at(alpha), w = 32, h = 17, side = this.vis - 42, before = g.globalAlpha; // the card leans, so there is always room at the top right
    g.globalAlpha = before * a;
    const X = y => this.left(y + h) + side, my = y0 + m * step;
    slab(g, X(my) - 5, my - 4, w + 10, h + 8, { fill: this.view.active ? C.gold : C.paper });
    this.char.palettes.forEach((_, i) => {
      const y = y0 + i * step;
      g.globalAlpha = before * a * (this.free(i) ? 1 : 0.35);
      slab(g, X(y) - 2, y - 2, w + 4, h + 4, { fill: C.ink });
      this.swatch(g, i, X(y), y, w, h);
      this.colorBoxes.push([X(y) - 4, y - 4, w + 8, step]);
    });
    g.globalAlpha = before;
  }

  /** Is palette i free, or does somebody else already wear it? */
  free(i) { return i === this.slot.color || !this.view.worn?.(i); }

  /** Who sits here, on a tag that overlaps the upper edge. A computer slot also says how strong it is, and how to change that. */
  drawHeader(g, t) {
    const { slot, view } = this, y = CARD_Y - 12, h = 32, mid = y + h / 2, human = slot.kind === 'human', none = slot.kind === 'none';
    const active = view.active && !slot.locked, flash = clamp01(1 - (t - this.hello) / 20), size = 16.5, font = s => F.body(s, 600), tagW = human ? 56 : 62;
    const label = human ? view.device : slot.kind === 'dummy' ? 'Dummy' : none ? 'Nobody' : LEVEL_NAMES[slot.level], tw = label ? textWidth(font(size), label) : 0;
    const tunable = active && (slot.kind === 'bot' || none), [less, more] = view.tune ?? [], kw = c => (c ? glyphWidth(c, 22, view.style) : 16);
    const keys = human && this.wide ? this.keyStrip() : null, pips = slot.kind === 'bot' ? 4 * 9 + 8 : 0;
    const w = tagW + (label ? 24 + tw : 0) + pips + (tunable ? kw(less) + kw(more) + 22 : 0) + (keys ? keys.w + 10 : 0) + 8, x0 = this.left(y + h), x = this.wide && this.flip ? x0 + this.vis - w + 14 : x0 - 14;
    const ink = active ? C.ink : C.paper;
    slab(g, x - 5, y + 5, w, h, { fill: active ? C.coral : fade(C.ink, 0.4) });
    slab(g, x, y, w, h, { fill: flash ? blend(C.ink, '#FFFFFF', flash) : active ? C.gold : C.ink, lit: true });
    slab(g, x - 2, y - 4, tagW, h + 8, { fill: none ? C.haze : view.accent, edge: C.ink, edgeW: 3 });
    lettering(g, view.tag, x + tagW / 2 - 1, mid + 8, { size: 16, align: 'center', color: C.ink });
    this.tuneBoxes = tunable ? [[x + tagW, y, (w - tagW) / 2, h], [x + (w + tagW) / 2, y, (w - tagW) / 2, h]] : null;
    this.sideBox = human && active ? [x, y, w, h] : null;
    let cx = x + tagW + 8;
    const key = (code, dir) => {
      if (code) glyph(g, code, cx, mid, { h: 22, style: view.style });
      else { g.fillStyle = C.ink; g.beginPath(); g.moveTo(cx + 8 + dir * 7, mid); g.lineTo(cx + 8 - dir * 4 + 1.5, mid - 7); g.lineTo(cx + 8 - dir * 4 - 1.5, mid + 7); g.closePath(); g.fill(); }
      cx += kw(code) + 8;
    };
    if (tunable) key(less, -1);
    if (label) { text(g, label, cx, mid + 1, { size, font, baseline: 'middle', color: none && !active ? C.mute : ink }); cx += tw + 9; }
    if (pips) { for (let i = 0; i < 4; i++) slab(g, cx + i * 9, mid - 5, 9, 10, { fill: i <= slot.level ? ink : fade(ink, 0.25) }); cx += pips; }
    if (tunable) key(more, 1);
    if (keys) for (const c of keys.codes) cx += glyph(g, c, cx, mid, { h: 21, style: view.style }) + 2;
  }

  /** The keys of this player, so that two people at one keyboard know who sits where. */
  keyStrip() {
    const codes = ['left', 'right', 'light', 'heavy'].map(a => bindingOf(this.view.controls, this.slot.device, a)).filter(Boolean);
    return { codes, w: codes.reduce((sum, c) => sum + glyphWidth(c, 21, this.view.style) + 2, 0) };
  }

  drawNobody(g) {
    const cx = this.left(CARD_Y + 210) + this.vis / 2, y = CARD_Y + 210;
    lettering(g, '+', cx - 4, y + 10, { size: 92, color: this.view.active ? C.gold : fade(C.mute, 0.6), align: 'center' });
    text(g, 'Room for one more', cx - 12, y + 52, { size: 19, color: this.view.active ? C.paper : C.mute, align: 'center', max: this.vis - 30 });
  }

  /** READY, slammed across the legs. */
  drawStamp(g, t) {
    const p = clamp01(t / 7), k = t < 7 ? 2.2 - 1.2 * p * p : 1 + 0.06 * Math.max(0, 1 - (t - 7) / 8), f = this.feet, size = this.wide ? 34 : 25, w = letterWidth('READY', size) + size * 1.9, h = size * 1.75;
    g.save();
    g.globalAlpha *= clamp01(t / 3);
    g.translate(f.x + (this.wide ? 4 : 0), f.y - (this.wide ? 34 : 30));
    g.rotate(-0.11); g.scale(k, k);
    slab(g, -w / 2 - 6, -h / 2 + 6, w, h, { fill: C.ink });
    slab(g, -w / 2, -h / 2, w, h, { fill: t < STAMP_TICKS && t > 6 ? '#FFFFFF' : C.gold, edge: C.ink, edgeW: 3.5, print: 0.5, lit: true });
    lettering(g, 'READY', 0, size / 2, { size, color: C.ink, align: 'center' });
    g.restore();
  }

  /** Lore, character and the names of the signatures on a sheet of paper. */
  drawSheet(g, p) {
    const c = this.char, y0 = CARD_Y + (this.wide ? 30 : 28), h = BOTTOM - y0, inner = this.wide ? PLATE_W : this.vis, side = this.wide && this.flip ? this.vis - PLATE_W : 0, slide = (1 - p) * 60;
    const L = y => this.left(y) + side + 20 + (this.wide ? 0 : -2), w = inner - 38, before = g.globalAlpha;
    g.globalAlpha = before * clamp01(p * 1.6);
    g.save();
    g.translate(0, slide);
    slab(g, this.at.value + side, y0, inner + h * SLANT, h, { fill: C.paper, lit: true });
    let y = y0 + 40;
    lettering(g, c.short, L(y), y, { size: 24, color: C.ink, max: w });
    slab(g, L(y + 12), y + 8, w * 0.62, 4, { fill: CREST_COLORS[c.id] });
    y = leaning(g, c.lore, L, y + 32, w, { size: 14.5 });
    y = leaning(g, c.personality, L, y + 5, w, { size: 14.5, color: '#6B4E86' });
    y += 6;
    for (const weapon of c.weapons) {
      slab(g, L(y + 22), y, w + 6, 23, { fill: '#EAD9BE' });
      weaponIcon(g, weapon, L(y + 12) + 17, y + 11.5, 20, C.ink);
      text(g, WEAPON_NAMES[weapon], L(y + 12) + 34, y + 12.5, { size: 15, color: C.ink, baseline: 'middle', max: w - 40 });
      y += 40;
      for (const [slot, dir] of SIGS) {
        const x = L(y);
        g.fillStyle = C.coral;
        g.beginPath();
        if (!dir) g.arc(x + 8, y - 5, 3.2, 0, Math.PI * 2);
        else if (dir === 'right') { g.moveTo(x + 13, y - 5); g.lineTo(x + 4, y - 10); g.lineTo(x + 4, y); } else { g.moveTo(x + 8, y); g.lineTo(x + 3, y - 9); g.lineTo(x + 13, y - 9); }
        g.closePath(); g.fill();
        text(g, c.signatures[weapon][slot], x + 22, y, { size: 14.5, font: s => F.body(s, 600), color: C.ink, max: w - 26 });
        y += 18.5;
      }
      y -= 6;
    }
    const quote = `“${c.koLine}”`, qy = BOTTOM - 18;
    if (qy - y > 16) text(g, quote, L(qy), qy, { size: 16, color: '#A8324A', max: w });
    g.restore();
    g.globalAlpha = before;
  }

  // ---- mouse ---------------------------------------------------------------------------------------------------------------

  hit(x, y) {
    const inside = b => b && x >= b[0] && x < b[0] + b[2] && y >= b[1] && y < b[1] + b[3];
    const color = this.colorBoxes?.findIndex(inside) ?? -1;
    if (color >= 0 && this.sheet.target === 0) return { color };
    if (inside(this.tuneBoxes?.[0])) return { tune: -1 };
    if (inside(this.tuneBoxes?.[1])) return { tune: 1 };
    if (inside(this.sideBox)) return { side: true };
    return y > CARD_Y + 24 && y < BOTTOM && x > this.left(y) && x < this.left(y) + this.vis ? { details: true } : null;
  }
}
