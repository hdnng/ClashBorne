// The virtual gamepad. A bot never writes input bits itself: it moves a stick and pushes buttons, and this module makes sure that the result
// could have come from a hand. Buttons stay down for a few ticks and need a moment before they can be pushed again, the stick rests in every
// position for at least two ticks, and the hands of lower levels are late or miss a press altogether.
import { IN } from '../sim/constants.js';
import { T } from '../data/tuning.js';

const REST = 2;                // ticks a button stays up, and the stick in one place, before either changes again
const AIM = 3;                 // ticks the stick stays where a press has put it
const FIRST = 4, BUTTONS = 7;  // the buttons are bits 4 (Jump) to 10 (Taunt) of an InputFrame, the stick is bits 0 to 3
const index = bit => 31 - Math.clz32(bit) - FIRST;

/** How long Jump is held for a full jump: through the crouch and until letting go no longer cuts the rise. */
export const fullJump = () => T.jump.squat + T.jump.shortHopWindow + 3;

/**
 * @typedef {Object} Hands
 * @property {[number, number]} lag    Extra ticks between wanting to press and pressing
 * @property {[number, number]} hold   How long a tap lasts
 * @property {number} drop             Share of presses that never happen
 */

export class Pad {
  /** @param {import('../sim/rng.js').Rng} rng  @param {Hands} hands */
  constructor(rng, hands) {
    this.rng = rng;
    this.hands = hands;
    this.down = new Array(BUTTONS).fill(0);          // ticks a button will stay down
    this.up = new Array(BUTTONS).fill(REST);         // ticks since it came up
    this.held = new Array(BUTTONS).fill(0);          // ticks it has been down
    this.queue = [];                                 // presses on their way: { at, wait, hold, aims, dx, dy, stay, when }
    this.wantX = 0; this.wantY = 0;                  // where the stick should be
    this.x = 0; this.y = 0; this.still = REST;       // where it is, and for how long
    this.aimX = 0; this.aimY = 0; this.aimT = 0;     // a press borrows the stick for a moment
    this.flickT = 0;                                 // ticks left of a tap down
  }

  /** Hold the stick there from now on. */
  stick(dx, dy = 0) { this.wantX = dx; this.wantY = dy; }

  /** Tap down, keeping the sideways direction: fast-fall, or drop through a platform. */
  flick() { if (this.flickT === 0) this.flickT = AIM; }

  /**
   * Push a button. With a direction, the stick is there on the tick the button goes down. A button that is about to go down anyway is
   * left alone: one finger, one press.
   * @param {number} bit     One of IN
   * @param {number} [hold]  Ticks; default is a tap
   * @param {?number} [dx]   Leave out both for "wherever the stick is"
   * @param {number} [dy]
   * @param {number} [stay]  Ticks the stick stays there. An attack remembers where it was aimed, a dodge goes where the stick points when it
   *                         starts: whoever presses early has to keep pointing
   * @param {?() => boolean} [when]  Asked when the finger is there, which may be some ticks later: is this still the right button? On the
   *                         ground and in the air the same buttons do very different things
   */
  press(bit, hold = 0, dx = null, dy = 0, stay = AIM, when = null) {
    const { rng, hands } = this, at = index(bit);
    if (this.queue.some(p => p.at === at)) return;
    if (hands.drop > 0 && rng.chance(hands.drop)) return;
    this.queue.push({
      at, wait: rng.between(hands.lag[0], hands.lag[1]), hold: Math.max(REST, hold || rng.between(hands.hold[0], hands.hold[1])),
      aims: dx !== null, dx: dx ?? 0, dy, stay, when,
    });
  }

  /** Let go of a button that is being held, but not faster than a finger can. */
  release(bit) { this.lift(index(bit)); }
  lift(i) { this.down[i] = Math.min(this.down[i], Math.max(0, REST - this.held[i])); if (this.down[i] === 0 && this.held[i] > 0) { this.held[i] = 0; this.up[i] = 0; } }
  /** Keep a button down for at least `ticks` more ticks, if it is down. */
  keep(bit, ticks) { const i = index(bit); if (this.down[i] > 0 && this.down[i] < ticks) this.down[i] = ticks; }
  /** Is a press of this button on its way? */
  awaits(bit) { const at = index(bit); return this.queue.some(p => p.at === at); }
  isDown(bit) { return this.down[index(bit)] > 0; }

  /** Change of plan: forget presses that have not happened yet. */
  cancel() { this.queue.length = this.flickT = 0; }
  /** Hands off: let go of everything. */
  rest() {
    this.cancel();
    this.stick(0, 0);
    this.aimT = 0;
    for (let i = 0; i < BUTTONS; i++) this.lift(i);
  }

  /** The InputFrame of this tick. Call exactly once per tick, after all wishes. */
  frame() {
    const { down, up, held, queue } = this, settled = this.still >= REST;
    let x = this.wantX, y = this.flickT > 0 ? 1 : this.wantY, pushed = -1;
    if (this.aimT > 0) { this.aimT--; x = this.aimX; y = this.aimY; }

    for (let i = 0; i < queue.length; i++) {
      const p = queue[i];
      if (p.wait > 0) p.wait--;
      else if (pushed < 0 && down[p.at] === 0 && up[p.at] >= REST && (!p.aims || settled || (p.dx === this.x && p.dy === this.y))) pushed = i;
    }
    if (pushed >= 0) {
      const [p] = queue.splice(pushed, 1);
      if (!p.when || p.when()) {
        down[p.at] = p.hold;
        if (p.aims) { x = this.aimX = p.dx; y = this.aimY = p.dy; this.aimT = p.stay - 1; }
      }
    }

    if (settled && (x !== this.x || y !== this.y)) { this.x = x; this.y = y; this.still = 0; }
    this.still++;
    if (this.flickT > 0 && this.y > 0) this.flickT--;

    let bits = (this.x < 0 ? IN.LEFT : this.x > 0 ? IN.RIGHT : 0) | (this.y < 0 ? IN.UP : this.y > 0 ? IN.DOWN : 0);
    for (let i = 0; i < BUTTONS; i++) {
      if (down[i] === 0) { up[i]++; continue; }
      bits |= 1 << (i + FIRST);
      held[i]++;
      if (--down[i] === 0) up[i] = held[i] = 0;
    }
    return bits;
  }
}
