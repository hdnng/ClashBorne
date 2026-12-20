/** Casual. A sliding gantry, a lift, and a gust every 25 seconds or so. */
import { EV } from '../../sim/events.js';
import { dsin, q } from '../../sim/fixed.js';

/** Gust timeline in ticks, counted from the warning. `ramp` eases the wind in and out, `force` is in wu/tick². */
export const GUST = Object.freeze({ every: 1500, vary: 200, warn: 75, blow: 200, ramp: 32, force: 0.24 });
/** The gantry swings around the stage centre. */
const GANTRY = Object.freeze({ reach: 250, period: 560 });
/** The lift starts where the platform list puts it (y -60) and sinks first. */
const LIFT = Object.freeze({ mid: -190, travel: 150, period: 420, phase: 60.07 });

const HALF = 110;

export default {
  id: 'foundry', name: 'Gale Foundry', kind: 'casual', blurb: 'Mind the wind. It minds you.',
  platforms: [
    { id: 'main', x0: -480, x1: 480, y: 0, h: 280, solid: true, surface: 'metal' },
    { id: 'gantry', x0: -HALF, x1: HALF, y: -215, h: 16, solid: false, surface: 'metal' },
    { id: 'lift', x0: 590, x1: 790, y: -60, h: 16, solid: false, surface: 'metal' },
  ],
  blast: { l: -1260, r: 1260, t: -1080, b: 640 }, camera: { l: -1500, r: 1500, t: -1280, b: 820 },
  spawns: [{ x: -330, y: 0, face: 1 }, { x: 330, y: 0, face: -1 }, { x: -120, y: 0, face: 1 }, { x: 120, y: 0, face: -1 }],
  respawns: [{ x: -280, y: -440 }, { x: 280, y: -440 }, { x: -95, y: -440 }, { x: 95, y: -440 }],
  drops: [{ x0: -420, x1: 420 }],

  /**
   * `stage.vars`: gustAt = tick of the current or next warning, gustDir = -1 | 1 from the warning to the end, 0 while it is calm.
   * The event position is where the wind comes from, so that sound can be panned.
   */
  step(stage, tick, rng, emit) {
    const v = stage.vars, gantry = stage.platforms[1], lift = stage.platforms[2];
    const x = q(GANTRY.reach * dsin(tick * 360 / GANTRY.period));
    gantry.x0 = x - HALF;
    gantry.x1 = x + HALF;
    lift.y = q(LIFT.mid + LIFT.travel * dsin(LIFT.phase + tick * 360 / LIFT.period));

    if (v.gustAt === undefined) { v.gustAt = tick + nextGust(rng); v.gustDir = 0; }
    const t = tick - v.gustAt, blow = t - GUST.warn;
    if (t === 0) v.gustDir = rng.chance(0.5) ? 1 : -1;
    stage.wind = blow > 0 && blow < GUST.blow ? q(v.gustDir * GUST.force * ramp(Math.min(blow, GUST.blow - blow) / GUST.ramp)) : 0;
    if (t === 0 || blow === 0 || blow === GUST.blow) {
      emit(EV.STAGE, { name: 'gust', phase: t === 0 ? 'warn' : blow === 0 ? 'start' : 'end', x: -v.gustDir * 700, y: -200, dir: v.gustDir });
    }
    if (blow === GUST.blow) { v.gustAt += nextGust(rng); v.gustDir = 0; }
  },
};

const nextGust = rng => rng.between(GUST.every - GUST.vary, GUST.every + GUST.vary);
const ramp = t => (t >= 1 ? 1 : t * t * (3 - 2 * t));
