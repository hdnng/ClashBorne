// Getting around: walking without falling off, hopping over trouble, climbing platforms, dropping through them.
import { IN } from '../sim/constants.js';
import { sign } from '../sim/fixed.js';
import { S } from './body.js';
import { trouble } from './gear.js';
import { fullJump } from './pad.js';

const DASH_ROOM = 190;                 // a dash cannot be stopped half way

export class Legs {
  /** @param {import('./bot.js').Bot} bot */
  constructor(bot) { this.bot = bot; this.jumpedAt = -99; this.dashedAt = -99; }

  jump(full = true) {
    const { bot } = this;
    if (bot.tick - this.jumpedAt < 8) return;
    this.jumpedAt = bot.tick;
    bot.pad.press(IN.JUMP, full ? fullJump() : 2);
  }

  /** Tap down: fall faster, or drop through a platform. Only if there is something to land on that way. */
  dive() {
    const { bot } = this, { me, world: w, pad } = bot;
    if (me.grounded ? !w.solid[me.ground] && w.below(1, me.x, me.y + 24) >= 0 : !me.fastFall && bot.lands(me, pad.wantX, true)) pad.flick();
  }

  dash(dir) {
    const { bot } = this, { me, world } = bot;
    if (!me.grounded || bot.tick - this.dashedAt < 26 || world.room(me, dir) < DASH_ROOM) return false;
    this.dashedAt = bot.tick;
    bot.pad.press(IN.DASH, 0, dir, 0);
    return true;
  }

  /**
   * Walk or run. Stops at the edge and in front of trouble. Returns false when it cannot go on.
   * @param {number} dir
   * @param {number} [margin]  Distance to keep from the edge
   */
  walk(dir, margin = 14) {
    const { me, world, pad, senses, hostile } = this.bot;
    if (dir === 0) { pad.stick(0); return true; }
    const room = world.room(me, dir), speed = Math.max(0, me.vx * dir);
    if (room < margin + speed * 1.5) {
      pad.stick(0);                    // braking stops at the edge by itself
      return false;
    }
    const ahead = me.x + dir * (34 + speed * 4);
    if (trouble(senses, hostile, ahead, me.y, 10) > 0 && trouble(senses, hostile, me.x, me.y, 4) === 0) {
      // A mine in the way: jump over it if there is room behind it, else wait on this side
      const beyond = me.x + dir * 300;
      if (speed > 5 && room > 330 && trouble(senses, hostile, beyond, me.y, 40) === 0) { this.jump(); pad.stick(dir); return true; }
      pad.stick(speed > 2 ? -dir : 0);
      return false;
    }
    pad.stick(dir);
    return true;
  }

  /**
   * Go to a place. Call every tick.
   * @returns {'there'|'going'|'gap'} 'gap': the floor ends before it gets there
   */
  goTo(x, y, near = 20) {
    const { me, world: w, pad } = this.bot, dx = x - me.x, dir = sign(dx);
    if (!me.grounded) {
      pad.stick(Math.abs(dx) > 14 ? dir : 0);
      const floor = w.below(1, x, y - 30), top = floor < 0 ? y : w.top(1, floor);
      // Too low for the platform: jump again at the right moment
      if (me.y > top + 4 && me.vy > -2 && me.airJumps > 0 && me.wall === 0 && Math.abs(dx) < 230) this.jump();
      else if (me.y < top - 120 && Math.abs(dx) < 60 && me.vy > 0) this.dive();
      return 'going';
    }
    const goal = w.below(1, x, y - 30), top = goal < 0 ? y : w.top(1, goal);
    if (goal >= 0 && top < me.y - 24) {
      // Up: get under the platform, or next to it, and jump
      const x0 = w.left(12, goal) + 18, x1 = w.right(12, goal) - 18, aside = me.x < x0 ? x0 - me.x : me.x > x1 ? x1 - me.x : 0;
      if (Math.abs(aside) < 70 && me.y - top < 400) { pad.stick(sign(aside)); this.jump(); return 'going'; }
      return this.walk(sign(aside)) ? 'going' : 'gap';
    }
    if (goal >= 0 && top > me.y + 24 && !w.solid[me.ground] && w.below(1, me.x, me.y + 24) >= 0) {
      // Down: drop through, unless a dash is still going
      if (me.state !== S.DASH) { pad.stick(0); this.dive(); }
      return 'going';
    }
    if (Math.abs(dx) < near) { pad.stick(0); return 'there'; }
    if (Math.abs(dx) > 260 && this.bot.rng.chance(0.06)) this.dash(dir);
    return this.walk(dir) ? 'going' : 'gap';
  }
}
