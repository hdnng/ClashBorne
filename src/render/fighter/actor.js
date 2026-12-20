// Actor: a fighter outside of a match, for menus, results and tools. Plays clips by name and keeps the feet on the ground.
//
//   const a = new Actor({ charId: 'sorrel', color: 1, weapon: 'bow', detail: 3 });
//   a.play('idle');   a.update();  per tick      a.draw(ctx, x, y, scale, alpha);   x, y = the point between the feet
import { getClip } from '../../anim/library.js';
import { FighterView, makeAnimInput } from './view.js';

/** Frame data a clip of an attack is shown with when nobody says otherwise: startup, active, recovery. */
export const SHOW_LENGTHS = Object.freeze([9, 4, 17]);

export class Actor {
  /** @param {{ charId: string, color?: number, weapon?: string, detail?: number, light?: Object, accent?: string, seed?: number }} o */
  constructor({ weapon = 'unarmed', ...o }) {
    this.charId = o.charId;
    this.view = new FighterView({ ...o, weapons: weapon === 'unarmed' ? [] : [weapon] });
    this.input = makeAnimInput();
    Object.assign(this.input, { x: 0, y: 0, vx: 0, vy: 0, gx0: -1e6, gx1: 1e6, gdx: 0, gdy: 0, wind: 0, mt: 0, charge: 0, launchKb: 0, damage: 0, dodgeDx: 0, dodgeDy: 0, clipT: 0, weapon });
    /** What plays when a one-shot clip ends: the name of a clip, or null to hold the last pose. */
    this.then = 'idle'; this.speed = 1; this.lens = SHOW_LENGTHS; this.done = false;
    this.play('idle');
  }

  get weapon() { return this.input.weapon; }
  setWeapon(weapon) { this.input.weapon = weapon; if (weapon !== 'unarmed') this.view.skin.weapons.warm(weapon); return this; }
  /** 1 looks right, -1 left. The limbs swing through the turn. */
  setFace(face) { this.input.face = face; return this; }
  /** Look at a point relative to the feet (wu), or straight ahead with no arguments. */
  lookAt(x = NaN, y = NaN) { this.lookX = x; this.lookY = y; return this; }

  /**
   * @param {string} name                 Clip name: 'idle', 'run', 'nlight', 'taunt' ...
   * @param {Object} [o]
   * @param {string|null} [o.then]        Next clip after a one-shot (default 'idle')
   * @param {number} [o.speed]            Playback speed, 1 = normal
   * @param {number[]} [o.lens]           Attack clips: ticks of startup, active, recovery
   * @param {number} [o.vx]               Gaits: speed in wu per tick (default: the speed the gait was drawn for)
   */
  play(name, { then = 'idle', speed = 1, lens = SHOW_LENGTHS, vx } = {}) {
    const i = this.input, clip = getClip(this.charId, i.weapon, name) ?? getClip(this.charId, i.weapon, 'idle');
    this.clip = clip; this.name = name; this.then = then; this.speed = speed; this.lens = lens; this.t = 0; this.done = false; this.fresh = true;
    i.clip = name; i.mlen = lens; i.vx = clip?.kind === 'gait' ? (vx ?? clip.speed) * i.face : 0;
    return this;
  }

  /** Clip time now: ticks, or phase time 0..3 for attacks. */
  get time() {
    if (this.clip?.kind !== 'attack') return this.t;
    const [s, a, r] = this.lens, t = this.t;
    return t < s ? t / s : t < s + a ? 1 + (t - s) / a : Math.min(3, 2 + (t - s - a) / r);
  }
  /** Length of the clip in ticks, Infinity for loops and gaits. */
  get length() { const c = this.clip; return !c || c.kind === 'loop' || c.kind === 'gait' || c.kind === 'hold' ? Infinity : c.kind === 'attack' ? this.lens[0] + this.lens[1] + this.lens[2] : c.frames; }

  /** Advance one tick. */
  update() {
    const i = this.input;
    if (!this.fresh) this.t += this.speed;
    this.fresh = false;
    if (this.t > this.length) { this.done = true; if (this.then) this.play(this.then); }
    i.tick++; i.clipT = this.time; i.mt = i.clipT; i.x += i.vx;
    i.lookX = i.x + (this.lookX ?? NaN); i.lookY = i.y + (this.lookY ?? NaN);
    this.view.update(i);
  }

  /** Draw with the feet at (x, y) of ctx. */
  draw(ctx, x, y, scale = 1, alpha = 1) {
    const a = this.view.anim;
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
    ctx.translate(-(a.px + (a.x - a.px) * alpha), -(a.py + (a.y - a.py) * alpha));
    this.view.draw(ctx, alpha);
    ctx.restore();
  }

  /** After the browser has lost its graphics: baked pictures anew. */
  repaint() { this.view.repaint(); }
  dispose() { this.view.dispose(); }
}
