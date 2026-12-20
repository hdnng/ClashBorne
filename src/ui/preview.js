// Little live pictures for the settings screen. Changing a value shows at once what it does: the same two fighters clash
// again and again, and shake, flashes, damage numbers and hitboxes are exactly as strong as the settings say.
import { CHARACTERS } from '../data/characters.js';
import { damageRgb } from '../data/tuning.js';
import { BODY } from '../sim/constants.js';
import { Cast } from './cast.js';
import { crest } from './crests.js';
import { lettering, slab, slabPath, sprites, text } from './draw.js';
import { C, F, SLANT, clamp01, ease, fade, mix, seeded } from './theme.js';

/** One round in ticks: run in, strike at HIT, hold for STOP, walk back from BACK on, and the other one drops in again from DROP on. */
const LOOP = 132, RUN = 8, STRIKE = 21, HIT = 34, STOP = 8, BACK = 78, HOME = 98, DROP = 100;
const ZOOM = 0.9, FAR = -126, NEAR = -44, MARK = 34;      // size of the fighters, and where they stand
const STARTUP = HIT - STRIKE - 1;

/** Star with `n` points, for impacts. */
function star(g, x, y, r, n, a, inner = 0.45) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const q = a + i / n * Math.PI, d = i % 2 ? r * inner : r; g.lineTo(x + Math.cos(q) * d, y + Math.sin(q) * d); }
  g.closePath();
}

/** Two fighters, one hit, forever. They are built when the preview is seen for the first time; dispose() lets them go. */
export class ClashPreview {
  constructor(app) {
    this.app = app;
    this.settings = app.settings;
    this.t = 0;
    this.damage = 38;
    this.shakePower = 0;
    this.cast = null;
    const i = Math.floor(Math.random() * CHARACTERS.length);
    this.pair = [CHARACTERS[i], CHARACTERS[(i + 1 + Math.floor(Math.random() * (CHARACTERS.length - 1))) % CHARACTERS.length]];
  }

  /** Who hits and who is hit. An arrow would need a target further away, so the striker takes the weapon that is not a bow. */
  build() {
    const [a, b] = this.pair;
    this.cast = new Cast(ZOOM * this.app.scale);
    this.striker = this.cast.stand(); this.striker.show(a.id, 0, a.weapons.find(w => w !== 'bow'));
    this.target = this.cast.stand(); this.target.turn(-1); this.target.show(b.id, a.id === b.id ? 1 : 0, b.weapons[0]);
  }

  update() {
    if (!this.cast) this.build();
    const { striker, target, t } = this;
    this.shakePower *= 0.88;
    if (t === RUN) striker.play('run', { vx: (NEAR - FAR) / (STRIKE - RUN) / ZOOM });
    if (t === STRIKE) striker.play('slight', { lens: [STARTUP, 4, 20] });
    if (t === HIT) { target.play('hurtHeavy', { then: null }); this.damage += 23; this.shakePower = 11; }
    if (t === HIT + STOP) target.play('tumble', { then: 'tumble' });
    if (t === BACK) { striker.turn(-1); striker.play('run', { vx: (FAR - NEAR) / (HOME - BACK) / ZOOM }); }
    if (t === HOME) { striker.turn(1); striker.play('idle'); }
    if (t === DROP) { target.play('fall', { then: 'fall' }); if (this.damage > 190) this.damage = 12; }
    if (t <= HIT || t >= HIT + STOP) this.cast.update(); // the hit holds both for a moment
    if (++this.t < LOOP) return;
    this.t = 0;
    target.play('land');
  }

  repaint() { this.cast?.repaint(); }
  dispose() { this.cast?.dispose(); this.cast = null; }

  /** Draw into a w × h box at (x, y). */
  draw(g, x, y, w, h, alpha) {
    if (!this.cast) return;
    const t = this.t + alpha, s = this.settings, after = t - HIT, fly = Math.max(0, after - STOP), frozen = after >= 0 && after < STOP;
    g.save();
    slabPath(g, x, y, w, h); g.clip();
    const sky = g.createLinearGradient(0, y, 0, y + h);
    sky.addColorStop(0, '#5B3AA8'); sky.addColorStop(0.7, '#C8647F'); sky.addColorStop(1, '#FF9A62');
    g.fillStyle = sky; g.fillRect(x, y, w, h);
    const sh = this.shakePower * s.shake, cx = x + w / 2 + Math.sin(t * 2.3) * sh, ground = y + h * 0.8 + Math.cos(t * 2.9) * sh * 0.7;
    g.translate(cx, ground);

    // The shard they stand on.
    g.beginPath(); g.moveTo(-172, 0); g.lineTo(172, 0); g.lineTo(146, 22); g.lineTo(92, 16); g.lineTo(60, 60); g.lineTo(18, 26); g.lineTo(-30, 74); g.lineTo(-70, 22); g.lineTo(-134, 34); g.closePath();
    g.fillStyle = '#4C2E79'; g.fill();
    slab(g, -178, 0, 356, 9, { fill: '#E0705A', slant: 0 });

    const ax = t < BACK ? mix(FAR, NEAR, clamp01((t - RUN) / (STRIKE - RUN))) : mix(NEAR, FAR, clamp01((t - BACK) / (HOME - BACK)));
    const launch = 1 - 0.95 ** fly, drop = clamp01((t - DROP) / (LOOP - DROP)), home = t >= DROP;
    const bx = home ? MARK : MARK + launch * 270 + (frozen ? Math.sin(t * 3) * 3 : 0), by = home ? mix(-250, 0, drop * drop) : -launch * 190 + fly * fly * 0.035, seen = home || bx < 300;
    if (fly > 0 && !home && seen) { // wind trail of the launched fighter
      g.beginPath(); g.moveTo(MARK, -46); g.lineTo(bx - 6, by - 82); g.lineTo(bx + 4, by - 30); g.closePath();
      g.fillStyle = fade(C.paper, 0.35 * (1 - launch)); g.fill();
    }
    this.figures(g, alpha, seen ? [[this.target, bx, by], [this.striker, ax, 0]] : [[this.striker, ax, 0]]);

    if (s.showHitboxes) {
      const r = BODY.HURT_R * ZOOM, up = BODY.HURT_Y1 * ZOOM - r;
      g.lineWidth = 2;
      for (const [px, py] of seen ? [[ax, 0], [bx, by]] : [[ax, 0]]) { g.beginPath(); g.roundRect(px - r, py + up, r * 2, -up, r); g.fillStyle = 'rgba(91,214,107,.28)'; g.fill(); g.strokeStyle = '#5BD66B'; g.stroke(); }
      if (after >= -1 && after < STOP + 2) { g.beginPath(); g.roundRect(NEAR + 18, -82, 78, 34, 17); g.fillStyle = 'rgba(255,60,60,.4)'; g.fill(); g.strokeStyle = '#FF3C3C'; g.stroke(); }
    }
    if (after >= 0 && after < 16) {
      const p = after / 16;
      star(g, 16, -64, 30 + 46 * ease.out(p), 8, 0.2, 0.35); g.fillStyle = fade(C.coral, 1 - p); g.fill();
      star(g, 16, -64, (24 + 24 * ease.out(p)) * (1 - p * 0.5), 6, 0.5, 0.4); g.fillStyle = fade(C.paper, 1 - p); g.fill();
    }
    if (s.damageNumbers && after >= 0 && after < 46) {
      const p = after / 46, rise = ease.out(p) * 34, pop = after < 6 ? 1.6 - after * 0.1 : 1;
      g.globalAlpha = clamp01((1 - p) * 3);
      lettering(g, '23', 72, -84 - rise, { size: 24 * pop, color: C.gold, outline: 4 });
      g.globalAlpha = 1;
    }
    // The running total over the right one, in the colour of its danger.
    const [r, gr, bl] = damageRgb(this.damage);
    if (after < 0 || home) lettering(g, `${this.damage}%`, bx + 2, by - 145, { size: 16, color: `rgb(${r},${gr},${bl})`, outline: 3, align: 'center' });
    g.restore();

    if (after >= 0 && after < 8) { // the flash on a strong hit, full or gentle
      slabPath(g, x, y, w, h);
      g.fillStyle = s.reduceFlash ? fade('#FFD58A', 0.16 * (1 - after / 8)) : fade('#FFFFFF', 0.9 * (1 - after / 8));
      g.fill();
    }
  }

  /** Live fighters; the crest of whoever cannot be drawn. */
  figures(g, alpha, list) {
    this.cast.draw(g, this.app.scale, alpha, list.map(([stand, x, y]) => ({ stand, x, y, zoom: ZOOM })));
    for (const [stand, x, y] of list) {
      if (stand.actor || !this.cast.actors.has(stand.key)) continue; // there, or on the way
      const { id } = this.pair[stand === this.target ? 1 : 0], pic = sprites.get(`preview-${id}`, 96, 96, c => crest(c, id, 48, 48, 84, { line: 5 }));
      g.drawImage(pic.canvas, x - 48, y - 94, 96, 96);
    }
  }
}

/** Equalizer bars that dance as loud as the selected bus. */
export class SoundPreview {
  constructor(settings) { this.settings = settings; this.t = 0; this.bars = new Float32Array(26); this.rnd = seeded(9); }

  update() {
    this.t++;
    const beat = this.t % 28;
    for (let i = 0; i < this.bars.length; i++) {
      if (beat === 0 && i < 9) this.bars[i] = Math.max(this.bars[i], 0.55 + this.rnd() * 0.45 * (1 - i / 12));
      if (beat === 14 && i > 6 && i < 18) this.bars[i] = Math.max(this.bars[i], 0.4 + this.rnd() * 0.5);
      if (this.t % 7 === 0 && i > 14) this.bars[i] = Math.max(this.bars[i], this.rnd() * 0.7);
      this.bars[i] *= 0.93;
    }
  }

  draw(g, x, y, w, h, bus) {
    const { audio } = this.settings, level = audio.master * (bus === 'master' ? 1 : audio[bus]);
    slab(g, x, y, w, h, { fill: C.ink, alpha: 0.6 });
    // One path per colour instead of one per cell.
    const n = this.bars.length, rows = 12, bw = (w - 60) / n, step = (h - 70) / rows, lean = 9 * SLANT;
    for (const [color, from, to, lit] of [[fade(C.paper, 0.07), 0, rows, false], [C.teal, 0, 7, true], [C.gold, 7, 10, true], [C.coral, 10, rows, true]]) {
      g.beginPath();
      for (let i = 0; i < n; i++) {
        const cells = Math.ceil(Math.max(0.03, this.bars[i] * level) * rows);
        for (let c = from; c < to; c++) {
          if ((c < cells) !== lit) continue;
          const cx = x + 22 + i * bw + c * step * SLANT, cy = y + h - 42 - c * step;
          g.moveTo(cx + lean, cy); g.lineTo(cx + bw - 2.5, cy); g.lineTo(cx + bw - 2.5 - lean, cy + 9); g.lineTo(cx, cy + 9); g.closePath();
        }
      }
      g.fillStyle = color;
      g.fill();
    }
    text(g, level === 0 ? 'Silent' : `${Math.round(level * 100)}% of full volume`, x + w / 2, y + h - 10, { size: 15, font: F.body, color: C.mute, align: 'center' });
  }
}
