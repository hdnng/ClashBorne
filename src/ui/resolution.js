// Adaptive resolution of the world canvas. Looks at the frame time twice a second and moves between 100% and 60% of the
// native size. Pure logic, so it can be tested without a display.

export const SCALES = [1, 0.86, 0.72, 0.6];
const BOTTOM = SCALES.length - 1;
const SLOW_MS = 17.5;          // a display at 60 Hz that keeps up reports 16.7
const SLOW_REPORTS = 2;        // this many slow reports in a row before a step down
const PATIENCE = 24;           // good reports (12 s) before trying a higher step again
const MAX_PATIENCE = 240;
const GAIN = 0.92;             // going all the way down must shorten the frame at least to this part ...
const WORSE = 1.25;            // ... or it stays at full size until frames get this much slower than before

export class Resolution {
  constructor() {
    this.quality = 'auto';
    this.step = 0;
    this.slow = 0; this.good = 0; this.patience = PATIENCE;
    this.fall = null;          // { ms, step } where the current way down began
    this.accepted = 0;         // frame time that fewer pixels cannot improve, 0 = unknown
    this.raised = 99;          // reports since the last step up
    this.rest = 0;             // reports to ignore after a change
  }

  get scale() { return this.quality === 'high' ? 1 : this.quality === 'low' ? SCALES[BOTTOM] : SCALES[this.step]; }

  /** @param {'auto'|'high'|'low'} quality  high and low switch the automatic off */
  setQuality(quality) { this.quality = quality; this.slow = this.good = this.accepted = 0; this.fall = null; }

  /** Feed the average frame time of the last half second. @returns {boolean} true when the scale changed */
  report(ms) {
    if (this.quality !== 'auto' || !(ms > 0)) return false;
    if (this.rest > 0) { this.rest--; return false; }
    this.raised++;
    if (ms > Math.max(SLOW_MS, this.accepted * WORSE)) {
      this.good = 0;
      if (++this.slow < SLOW_REPORTS) return false;
      this.slow = 0;
      this.fall ??= { ms, step: this.step };
      if (this.step < BOTTOM) {
        if (this.raised < 8) this.patience = Math.min(MAX_PATIENCE, this.patience * 2); // the last step up was too much
        return this.move(1);
      }
      // At the bottom and still slow. Frame times come in steps of the display, so only the whole way down is a fair test:
      // if it changed nothing, the display is slower than 60 Hz or the processor is the limit. Give the pixels back.
      if (ms <= this.fall.ms * GAIN) return false;
      this.accepted = ms;
      const back = this.fall.step - this.step;
      this.fall = null;
      return back !== 0 && this.move(back);
    }
    this.slow = 0;
    if (++this.good >= 6) this.fall = null;
    if (this.step === 0 || this.good < this.patience) return false;
    this.good = 0; this.raised = 0;
    return this.move(-1);
  }

  move(by) { this.step += by; this.rest = 1; return true; }

  /** A new screen just opened: its first moments are loading, not running. */
  settle() { this.rest = Math.max(this.rest, 4); this.slow = 0; }
}
