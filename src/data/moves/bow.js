// Longbow: owns the space in front of it and hates company. Arrows have a limited range, the limbs make do as a staff. Schema: ./index.js
//
// Strings that are guaranteed for both archers against everybody, from 0 to 70% (test/moves-bow.test.mjs):
//   Bass Line > jump > High Note      the classic
//   Bass Line > jump > Fiddlesticks   from close up, and holding away from the archer escapes it
//   Bass Line > Pluck                 without leaving the ground
//   Bass Line > Open String           up to 30%, then they fly over the arrow

/** What the limbs do, the fist around the grip does as well: nobody is safe for standing too close. */
const swat = hit => [{ group: 0, pad: 8, ...hit, src: 'weapon' }, { group: 0, pad: 8, ...hit, src: 'handF' }];

export default {
  // ------------------------------------------------------------------------------------------------------------- on the ground
  nlight: {
    name: 'Pluck', // a backhand with the upper limb: gets people off the archer
    startup: 9, active: 3, recovery: 20, recoveryHit: 14,
    hits: swat({ from: 0, to: 3, dmg: 8, kb: 8.5, ks: 0.02, angle: -38, stun: 1.2 }),
    motion: [{ t: 0.6, vx: 3 }, { t: 2, mul: 0.4 }],
    ai: { tags: ['poke'] },
  },
  slight: {
    name: 'Open String', // the long shot
    startup: 12, active: 3, recovery: 22, recoveryHit: 16,
    hits: [],
    projectiles: [{ t: 1, kind: 'arrow', x: 40, y: -79, angle: 0, speed: 26, life: 15, r: 7, len: 34, hit: { dmg: 10, kb: 8, ks: 0.14, angle: -24 } }],
    motion: [{ t: 1, vx: -3.5 }, { t: 2, mul: 0.5 }],
    ai: { tags: ['poke', 'kill'] },
  },
  dlight: {
    name: 'Bass Line', // hooks the ankles and heaves: the combo starter
    startup: 10, active: 3, recovery: 21, recoveryHit: 14,
    hits: [ // only the hook along the floor sets up a string, the rest of the heave just throws
      ...swat({ from: 0, to: 1, dmg: 8, kb: 12, ks: 0, angle: -78, stun: 1.42 }),
      ...swat({ from: 1, to: 3, dmg: 7, kb: 8, ks: 0.08, angle: -82 }),
    ],
    ai: { tags: ['launcher', 'low'] },
  },

  // ---------------------------------------------------------------------------------------------------------------- in the air
  nair: {
    name: 'Fiddlesticks', // a revolving door: in front first, then behind
    startup: 9, active: 3, recovery: 20, recoveryHit: 14, landLag: 8,
    hits: [
      ...swat({ from: 0, to: 2, dmg: 10, kb: 8.5, ks: 0.12, angle: -55 }),
      ...swat({ from: 2, to: 3, dmg: 10, kb: 8.5, ks: 0.12, angle: -125 }),
    ],
    ai: { tags: ['antiair'] },
  },
  sair: {
    name: 'High Note', // a shot that throws the archer backwards
    startup: 10, active: 3, recovery: 21, recoveryHit: 15, landLag: 9,
    hits: [],
    projectiles: [{ t: 1, kind: 'arrow', x: 64, y: -93, angle: 6, speed: 26, life: 13, r: 7, len: 34, hit: { dmg: 9, kb: 8, ks: 0.13, angle: -30 } }],
    motion: [{ t: 1, vx: -5, vy: -4 }],
    ai: { tags: ['poke', 'kill'] },
  },
  dair: {
    name: 'Drop D', // stands on the bow and rides it down
    startup: 10, active: 3, recovery: 22, recoveryHit: 15, landLag: 13,
    hits: swat({ from: 0, to: 3, dmg: 10, kb: 8, ks: 0.09, angle: 72, stun: 0.7 }),
    ai: { tags: ['low', 'kill'] },
  },
  recovery: {
    name: 'Crescendo', // three shots straight down, each of them a kick upwards
    startup: 9, active: 9, recovery: 21, recoveryHit: 15, landLag: 12,
    hits: [],
    projectiles: [[33, 75], [30, 89], [12, 103]].map(([x, angle], i) => (
      { t: 1 + i / 3, kind: 'arrow', x, y: -24, angle, speed: 24, life: 10, r: 7, len: 34, hit: { dmg: 4, kb: 6.5, ks: 0.05, angle: 70, stun: 0.8 } }
    )),
    motion: [{ t: 0, mul: 0.3, grav: 0.2, steer: 0 }, { t: 1, vy: -12.5, grav: 1, steer: 0.6 }, { t: 1.33, vy: -13.5 }, { t: 1.66, vy: -14.5 }],
    ai: { tags: ['multihit', 'low'] },
  },
  gpound: {
    name: 'Bass Drop', // falls head first behind a drawn bow and lets go on impact
    startup: 12, active: 90, recovery: 22, recoveryHit: 15, untilLand: true,
    hits: swat({ from: 0, to: 90, dmg: 10, kb: 8.5, ks: 0.1, angle: -75 }),
    motion: [{ t: 0, vx: 0, vy: -4, grav: 0.2, steer: 0 }, { t: 1, vy: 19, grav: 0 }],
    landHits: [
      { from: 0, to: 3, dmg: 6, kb: 8, ks: 0.09, mode: 'radial', group: 0, src: 'manual', shapes: [[-60, -10, 60, -10, 14]] },
    ],
    ai: { tags: ['low'] },
  },
};
