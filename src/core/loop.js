// Fixed-step loop: ticks happen at exactly 60 Hz whatever the display does, and drawing interpolates between the last two of them.
import { TICK_RATE } from '../sim/constants.js';

const STEP = 1000 / TICK_RATE;
const MAX_CATCH_UP = 5;  // ticks per frame. After a longer stall the missed time is dropped, not fast-forwarded
const FPS_WINDOW = 500;  // ms between two onFps reports

/**
 * @param {Object} o
 * @param {() => void} o.tick                Runs once per fixed step
 * @param {(alpha: number) => void} o.draw   Runs once per frame. alpha 0..1: where the display is between the last two ticks
 * @param {(fps: number, cost: { tick: number, draw: number }) => void} [o.onFps]
 *   Twice a second: frames per second, and milliseconds per frame spent in ticks and in drawing
 */
export function createLoop({ tick, draw, onFps }) {
  let unspent = 0;                // ms of time that no tick has used yet
  let last = -1;                  // timestamp of the previous frame, -1 = none
  let request = 0;                // pending animation frame, 0 = stopped
  let running = false, manual = false;
  let since = -1, frames = 0, tickMs = 0, drawMs = 0;

  function runTick() {
    const t = performance.now();
    tick();
    tickMs += performance.now() - t;
  }
  function runDraw(alpha) {
    const t = performance.now();
    draw(alpha);
    drawMs += performance.now() - t;
  }

  function report(now) {
    if (since < 0) { since = now; frames = tickMs = drawMs = 0; return; }
    frames++;
    if (now - since < FPS_WINDOW) return;
    onFps?.(frames * 1000 / (now - since), { tick: tickMs / frames, draw: drawMs / frames });
    since = now; frames = tickMs = drawMs = 0;
  }

  function onAnimationFrame(now) {
    request = requestAnimationFrame(onAnimationFrame); // first, so that one failing frame does not end the game
    loop.frame(now);
  }
  function schedule() {
    const wanted = running && !manual;
    if (wanted && !request) { last = since = -1; request = requestAnimationFrame(onAnimationFrame); }
    if (!wanted && request) { cancelAnimationFrame(request); request = 0; }
  }

  const loop = {
    /** Speed of time: 1 = normal, 0.25 = slow motion. */
    timeScale: 1,
    /** While true nothing ticks, but frames are still drawn. step() works regardless. */
    paused: false,

    start() { running = true; schedule(); },
    stop() { running = false; schedule(); },

    /** Run exactly `n` ticks now and draw the result. For single-stepping while paused, and for test harnesses. */
    step(n = 1) {
      for (let i = 0; i < n; i++) runTick();
      unspent = 0;
      runDraw(1);
    },

    /**
     * Manual mode cuts the loop off from the display: nothing happens until step(n) or frame(ms) is called, so a screenshot or a test
     * sees the same ticks on every machine.
     */
    setManual(on) { manual = on; schedule(); },

    /** One frame at time `now` in ms. The display calls this; a harness in manual mode may feed it a clock of its own. */
    frame(now) {
      const elapsed = last < 0 ? 0 : Math.max(0, now - last);
      last = now;
      if (!loop.paused) {
        unspent += elapsed * loop.timeScale;
        for (let n = 0; n < MAX_CATCH_UP && unspent >= STEP && !loop.paused; n++) { unspent -= STEP; runTick(); }
        if (unspent >= STEP) unspent = 0;
      }
      runDraw(unspent / STEP);
      report(now);
    },
  };
  return loop;
}
