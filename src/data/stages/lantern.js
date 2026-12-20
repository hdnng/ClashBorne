/** Casual. Two islands and a rope bridge that does not always exist. */
import { EV } from '../../sim/events.js';

/** Collapse timeline in ticks, counted from the first crack: `warn` of creaking, then `down` ticks without a bridge. */
export const BRIDGE = Object.freeze({ every: 2160, vary: 240, warn: 120, down: 540 });

export default {
  id: 'lantern', name: 'Lantern Bridge', kind: 'casual', blurb: 'The bridge is mostly safe.',
  platforms: [
    { id: 'west', x0: -900, x1: -330, y: 0, h: 300, solid: true, surface: 'stone' },
    { id: 'east', x0: 330, x1: 900, y: 0, h: 300, solid: true, surface: 'stone' },
    { id: 'bridge', x0: -330, x1: 330, y: 0, h: 16, solid: false, surface: 'wood' },
    { id: 'raft', x0: -130, x1: 130, y: -205, h: 16, solid: false, surface: 'wood' },
  ],
  blast: { l: -1480, r: 1480, t: -1080, b: 660 }, camera: { l: -1720, r: 1720, t: -1280, b: 840 },
  spawns: [{ x: -520, y: 0, face: 1 }, { x: 520, y: 0, face: -1 }, { x: -740, y: 0, face: 1 }, { x: 740, y: 0, face: -1 }],
  respawns: [{ x: -520, y: -430 }, { x: 520, y: -430 }, { x: -220, y: -430 }, { x: 220, y: -430 }],
  drops: [{ x0: -850, x1: -390 }, { x0: 390, x1: 850 }],

  /** `stage.vars`: bridgeAt = tick of the current or next first crack, from which everything else follows; bridgeUp = tick of the last repair, or 0. */
  step(stage, tick, rng, emit) {
    const v = stage.vars, bridge = stage.platforms[2];
    if (v.bridgeAt === undefined) { v.bridgeAt = tick + nextCrack(rng); v.bridgeUp = 0; }
    const t = tick - v.bridgeAt, up = BRIDGE.warn + BRIDGE.down;
    bridge.active = t < BRIDGE.warn || t >= up;
    if (t === 0 || t === BRIDGE.warn || t === up) {
      emit(EV.STAGE, { name: 'bridge', phase: t === 0 ? 'warn' : t === up ? 'end' : 'start', x: 0, y: 0, dir: 0 });
    }
    if (t === up) { v.bridgeAt += nextCrack(rng); v.bridgeUp = tick; }
  },
};

const nextCrack = rng => rng.between(BRIDGE.every - BRIDGE.vary, BRIDGE.every + BRIDGE.vary);
