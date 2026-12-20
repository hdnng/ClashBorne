// The fighter who stands on a floating shard in front of the sun while menus are open.
//
// Integration note: the moment `links.js` can create an Actor (src/render/fighter/actor.js), the live character appears
// here by itself: idle, feet on the grass, a flourish now and then. Until then the shard carries the fighter's crest.
import { CHARACTERS } from '../data/characters.js';
import { bakeShard } from './backdrop.js';
import { CREST_COLORS, crest } from './crests.js';
import { createActor } from './links.js';
import { lettering, slab, sprites, text, textWidth } from './draw.js';
import { C, F, clamp01, ease } from './theme.js';
import { letterWidth } from './lettering.js';

/** Where the fighter's feet are, in logical pixels, and how large one world unit is drawn. */
const FEET = { x: 858, y: 566 }, ZOOM = 2.55;
const FLOURISH = 420;             // ticks between two flourishes
const CLIPS = ['taunt', 'idle'];

export class Showcase {
  /** @param {number} index  which fighter; any integer */
  constructor(app, index = 0) {
    this.app = app;
    this.t = 0;
    this.pick(index);
    this.resized();
  }

  pick(index) {
    this.char = CHARACTERS[((index % CHARACTERS.length) + CHARACTERS.length) % CHARACTERS.length];
    this.actor = undefined;       // tried on the next update, because modules may still be loading
    this.born = this.t;
    this.line = this.char.winLines[Math.floor(Math.random() * this.char.winLines.length)];
  }

  resized() { this.shard = bakeShard({ w: 430, seed: 64, tone: 2, ruin: '' }, Math.min(1.5, this.app.scale)); }

  repaint() { this.resized(); this.actor?.repaint(); }

  update() {
    this.t++;
    if (this.actor === undefined && this.t % 10 === 1) {
      this.actor = createActor({ charId: this.char.id, color: 0, weapon: this.char.weapons[0], detail: Math.min(4, ZOOM * this.app.scale) }) ?? undefined;
      this.actor?.setFace(-1);
      this.actor?.play('idle');
    }
    if (!this.actor) return;
    const beat = (this.t - this.born) % FLOURISH;
    if (beat === 150) this.actor.play(CLIPS[0]); else if (beat === 330) this.actor.play(CLIPS[1]);
    this.actor.update();
  }

  bob(alpha) { return Math.sin((this.t + alpha) * 0.016) * 6; }

  /** On the world canvas, after the sky. */
  draw(ctx, alpha) {
    const a = this.shard, y = FEET.y + this.bob(alpha);
    if (!this.actor) this.drawCrest(ctx, y, alpha);
    ctx.drawImage(a.canvas, FEET.x - a.ox, y - a.oy, a.w, a.h);
    if (this.actor) this.actor.draw(ctx, FEET.x, y, ZOOM, alpha);
  }

  /** The crest hangs over the shard like a sign of who is about to land, with paper rays turning behind it. */
  drawCrest(ctx, y, alpha) {
    const t = this.t + alpha, p = ease.back(clamp01((t - this.born) / 20)), cy = y - 178 + Math.sin(t * 0.035) * 7;
    ctx.save();
    ctx.translate(FEET.x, cy);
    ctx.scale(p, p);
    ctx.rotate(t * 0.003);
    for (const [grow, color] of [[16, C.ink], [10, CREST_COLORS[this.char.id]], [-4, '#3A2470']]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 28; i++) { const q = i / 28 * Math.PI * 2, r = (i % 2 ? 144 : 170) + grow; ctx.lineTo(Math.cos(q) * r, Math.sin(q) * r); }
      ctx.closePath(); ctx.fill();
    }
    ctx.rotate(-t * 0.003 + Math.sin(t * 0.02) * 0.05);
    const s = sprites.get(`showcase-${this.char.id}`, 280, 280, g => crest(g, this.char.id, 140, 140, 250, { line: 4.5 }));
    ctx.drawImage(s.canvas, -140, -140, 280, 280);
    ctx.restore();
  }

  /** On the UI canvas: who this is, and something they like to say. `t` is the age of the screen. */
  drawName(g, t) {
    const { char } = this, p = ease.out(clamp01((t - 10) / 14)), q = ease.out(clamp01((t - 18) / 14));
    if (p <= 0) return;
    const nw = Math.min(400, letterWidth(char.short.toUpperCase(), 34)), w = Math.max(250, nw + 96), right = 1232;
    g.save();
    g.globalAlpha = p;
    g.translate((1 - p) * 120, 0);
    slab(g, right - w - 8, 527, w, 58, { fill: CREST_COLORS[char.id] });
    slab(g, right - w, 522, w, 58, { fill: C.ink, lit: true });
    lettering(g, char.short, right - w + 40, 567, { size: 34, max: w - 80 });
    g.restore();
    const font = F.body(17, 600), line = `“${this.line}”`, lw = textWidth(font, line) + 60;
    g.save();
    g.globalAlpha = q;
    g.translate((1 - q) * 120, 0);
    slab(g, right - 14 - lw, 584, lw, 36, { fill: C.paper });
    text(g, line, right - 14 - lw + 30, 603, { size: 17, font: s => F.body(s, 600), color: C.ink, baseline: 'middle' });
    g.restore();
  }
}
