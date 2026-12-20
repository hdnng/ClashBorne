// The stage as a bot expects it to be during the next two seconds: where the platforms will be, whether they will still be there, and how the
// wind will blow. It runs the real stage script on a copy, so a new stage needs nothing here.
//
// Fairness: the bridge falls 120 ticks after its first crack, gusts blow 75 ticks after their warning. Nothing further ahead than AHEAD and
// WIND_AHEAD is ever looked at, so a bot does not know of an event before it has been announced. Beyond that it assumes that things stay.
import { BODY } from '../sim/constants.js';
import { q } from '../sim/fixed.js';
import { Rng } from '../sim/rng.js';

/** How far the forecast reaches, in ticks: platforms and wind. */
export const AHEAD = 110, WIND_AHEAD = 55;
const PAST = 49, ROWS = AHEAD + PAST + 1;

/**
 * Columns of `world.data`, one record per platform and tick. LOW is where the feet are when the head touches the underside of a block, and
 * minus infinity for soft platforms, which have none. A platform that is not there lies at infinity, so nothing ever finds it.
 */
export const X0 = 0, X1 = 1, Y = 2, LOW = 3, VX = 4, PY = 5, STRIDE = 6;

export class World {
  constructor() {
    this.stage = null;
    this.n = 0;                 // platforms
    this.moving = false;        // does the stage have a script?
    this.lip = 0;               // below this height there are walls
    this.foot = 0;              // and below this one nobody can hold on to them any more
    this.now = 0;               // tick of the match
    this.known = -1;            // last tick that has been worked out. Tick t is kept in row t % ROWS
    this.guess = new Rng(1);    // stands in for the random numbers of the match, which nobody can know
    this.blast = { l: 0, r: 0, t: 0, b: 0 };
  }

  /** Bring the forecast up to date. Call once per tick, before anything else looks at the stage. */
  refresh(m) {
    if (this.stage !== m.stage) this.adopt(m.stage);
    this.now = m.tick;
    if (!this.moving) return;
    if (this.known < m.tick || this.surprised()) this.start();
    while (this.known < m.tick + AHEAD) this.extend();
  }

  adopt(stage) {
    const list = stage.platforms;
    this.stage = stage;
    this.n = list.length;
    this.width = this.n * STRIDE;
    this.moving = typeof stage.data.step === 'function';
    this.known = -1;
    Object.assign(this.blast, stage.data.blast);
    this.solid = list.map(p => p.solid);
    this.lip = Math.min(...list.filter(p => p.solid).map(p => p.y));
    this.foot = Math.min(...list.filter(p => p.solid).map(p => p.y + p.h)) + BODY.BOX_H / 2;
    this.data = new Float64Array((this.moving ? ROWS : 1) * this.width);
    this.wind = new Float64Array(this.moving ? ROWS : 1);
    this.copy = { ...stage, platforms: list.map(p => ({ ...p })), vars: {} };
    this.vars = {};             // the state of the real script when the forecast was started
    this.record(0, list, 0);
  }

  /** Has the script of the stage decided something since then? Only it may keep state, and only in `vars`. */
  surprised() {
    const { vars } = this.stage;
    for (const key in vars) if (vars[key] !== this.vars[key]) return true;
    return false;
  }

  /** Begin again from what is there now. */
  start() {
    const { copy, stage, now } = this;
    this.guess.seed(1);
    this.vars = { ...stage.vars }; copy.vars = { ...stage.vars }; copy.wind = stage.wind;
    copy.platforms.forEach((p, i) => { const { x0, x1, y, vx, py, active } = stage.platforms[i]; Object.assign(p, { x0, x1, y, vx, py, active }); });
    // The past is not known, and hardly matters: say that it was like now.
    if (now - this.known > PAST || this.known < 0) for (let t = Math.max(0, now - PAST); t < now; t++) this.record(t % ROWS, stage.platforms, stage.wind);
    this.record(now % ROWS, stage.platforms, stage.wind);
    this.known = now;
  }

  /** Work out one more tick. */
  extend() {
    const { copy } = this, list = copy.platforms;
    for (const p of list) { p.px0 = p.x0; p.py = p.y; p.was = p.active; }
    copy.data.step(copy, ++this.known, this.guess, silent);
    for (const p of list) {
      p.x0 = q(p.x0); p.x1 = q(p.x1); p.y = q(p.y);
      if (!p.active || !p.was) { p.px0 = p.x0; p.py = p.y; }
      p.vx = p.x0 - p.px0;
    }
    this.record(this.known % ROWS, list, q(copy.wind));
  }

  /** Write down where everything is at one moment. */
  record(row, list, wind) {
    const { data } = this;
    let at = row * this.width;
    for (const p of list) {
      data[at + X0] = p.active ? p.x0 : Infinity; data[at + X1] = p.active ? p.x1 : -Infinity;
      data[at + Y] = p.y; data[at + LOW] = p.solid ? p.y + p.h + BODY.BOX_H : -Infinity;
      data[at + VX] = p.vx; data[at + PY] = p.py;
      at += STRIDE;
    }
    this.wind[row] = wind;
  }

  /** Where the records of tick now + k begin in `data`. The one of platform i is at row(k) + i * STRIDE. A negative k is the past. */
  row(k) { return this.moving ? Math.max(0, this.now + (k > AHEAD ? AHEAD : k < -PAST ? -PAST : k)) % ROWS * this.width : 0; }
  windAt(k) { return this.moving ? this.wind[Math.max(0, this.now + (k > WIND_AHEAD ? WIND_AHEAD : k < -PAST ? -PAST : k)) % ROWS] : 0; }

  left(k, i) { return this.data[this.row(k) + i * STRIDE + X0]; }
  right(k, i) { return this.data[this.row(k) + i * STRIDE + X1]; }
  top(k, i) { return this.data[this.row(k) + i * STRIDE + Y]; }
  /** Is platform i there at tick now + k? */
  stands(k, i) { return this.data[this.row(k) + i * STRIDE + X0] !== Infinity; }

  /** First platform at or below (x, y) at tick now + k, or -1 over the void. */
  below(k, x, y) {
    const { data } = this;
    let best = -1, top = Infinity;
    for (let i = 0, at = this.row(k); i < this.n; i++, at += STRIDE) {
      if (x >= data[at + X0] && x <= data[at + X1] && data[at + Y] >= y - 1 && data[at + Y] < top) { best = i; top = data[at + Y]; }
    }
    return best;
  }

  /** How far one can go from x in direction `dir` before the floor at height y ends. Platforms that touch count as one floor. */
  roomAhead(k, x, y, dir) {
    const { data } = this, row = this.row(k), side = dir > 0 ? X1 : X0;
    let edge = x;
    for (let grown = true; grown;) {
      grown = false;
      for (let i = 0, at = row; i < this.n; i++, at += STRIDE) {
        if (Math.abs(data[at + Y] - y) > 1 || edge < data[at + X0] - 1 || edge > data[at + X1] + 1) continue;
        if ((data[at + side] - edge) * dir > 0.5) { edge = data[at + side]; grown = true; }
      }
    }
    return (edge - x) * dir;
  }

  /** The same for a body on its feet, `k` ticks from now. Its platform may be moving, so it is the platform that tells the height. */
  room(b, dir, k = 1) {
    const at = this.row(k) + b.ground * STRIDE;
    if (b.ground < 0 || this.data[at + X0] === Infinity) return 0;
    return this.roomAhead(k, b.x + (this.moving ? this.data[at + VX] : 0), this.data[at + Y], dir);
  }
}

const silent = () => {};
