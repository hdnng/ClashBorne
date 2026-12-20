// Turns "went down / went up" into one clean bitmask per simulation tick.
//
// The problem: devices report changes whenever they like, the simulation looks 60 times a second. A key that goes down and
// up between two looks would vanish, and so would the gap between two quick presses. The latch remembers every press
// until a tick has seen it, and shows one tick of "released" between two presses so that each one is a new edge.

/** More than this many unseen presses of one button are dropped: after a long hitch nobody wants a backlog. */
const MAX_QUEUE = 2;

export class ActionLatch {
  constructor(count = 11) {
    this.count = count;
    this.held = new Uint8Array(count);   // what the hardware says right now
    this.queue = new Uint8Array(count);  // presses no tick has seen yet
    this.muted = new Uint8Array(count);  // held since before the match took over; ignored until released
    this.shown = 0;                      // bits reported by the last take()
  }

  /** Report the current state of action `i`. Repeated calls with the same state are free. */
  set(i, down) {
    if (down === (this.held[i] === 1)) return;
    this.held[i] = down ? 1 : 0;
    if (!down) { this.muted[i] = 0; return; }
    if (!this.muted[i] && this.queue[i] < MAX_QUEUE) this.queue[i]++;
  }

  /** The bits for one tick. Call exactly once per tick. */
  take() {
    let bits = 0;
    for (let i = 0; i < this.count; i++) {
      const was = (this.shown >> i) & 1;
      if (this.queue[i]) {
        if (!was) { this.queue[i]--; bits |= 1 << i; } // else: a one-tick gap makes the next press a new edge
      } else if (this.held[i] && !this.muted[i]) bits |= 1 << i;
    }
    this.shown = bits;
    return bits;
  }

  /** Let go of everything, for example when the window loses focus. */
  release() { this.held.fill(0); this.queue.fill(0); this.muted.fill(0); }

  /** Forget the past and ignore whatever is held right now until it is released: the button that confirmed a menu must not attack. */
  mute() { this.queue.fill(0); this.muted.set(this.held); this.shown = 0; }
}
