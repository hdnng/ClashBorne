// Warhammer: slow, heavy, and it only has to land once. Schema: ./index.js
//
// Strings that are guaranteed for both hammer fighters against everybody, from 0 to 70% (test/moves-hammer.test.mjs):
//   Raise the Roof > jump > Swing Shift      the classic
//   Raise the Roof > jump > Cement Mixer     the same, when the victim is right above
//   Nail on the Head > Wrecking Ball         one down, one away
// What keeps them from going round in circles: Nail on the Head does not scale and pushes people out of its own reach, and only the sweep of
// Raise the Roof along the floor leaves a long stun, never the part on its way up. That stun is exactly long enough for the jump: with a tick
// more, the signatures would be guaranteed as well.

/** What the head does, the fists on the shaft do as well: nobody is safe for standing too close. */
const blow = hit => [{ group: 0, pad: 6, ...hit, src: 'weapon' }, { group: 0, pad: 8, ...hit, src: 'handN' }];
/** Whoever is already past the hammer runs into the shoulder behind it. That hurts less. */
const shoulder = hit => ({ group: 0, pad: 4, ...hit, src: 'body' });

export default {
  // ------------------------------------------------------------------------------------------------------------- on the ground
  nlight: {
    name: 'Nail on the Head', // tips the hammer off the shoulder and lets it fall: the quick one
    startup: 11, active: 4, recovery: 23, recoveryHit: 15,
    hits: [ // long enough for Wrecking Ball. Who walks into the head on the floor is hit later, and gets less
      ...blow({ from: 0, to: 1, dmg: 12, kb: 8.5, ks: 0, angle: -40, stun: 1.74 }),
      ...blow({ from: 1, to: 4, dmg: 12, kb: 8.5, ks: 0, angle: -40, stun: 1.62 }),
    ],
    ai: { tags: ['poke'] },
  },
  slight: {
    name: 'Wrecking Ball', // a long step under a flat swing from far behind: the spacing tool
    startup: 13, active: 4, recovery: 26, recoveryHit: 17,
    hits: [
      ...blow({ from: 0, to: 4, dmg: 15, kb: 10, ks: 0.183, angle: -30 }),
      shoulder({ from: 0, to: 4, dmg: 10, kb: 9, ks: 0.12, angle: -38 }),
    ],
    motion: [{ t: 0.7, vx: 9 }, { t: 2, mul: 0.5 }],
    ai: { tags: ['poke', 'kill'] },
  },
  dlight: {
    name: 'Raise the Roof', // a golf swing along the floor: the combo starter
    startup: 12, active: 4, recovery: 24, recoveryHit: 15,
    hits: [
      ...blow({ from: 0, to: 1, dmg: 12, kb: 14, ks: 0, angle: -74, stun: 1.4 }),
      ...blow({ from: 1, to: 4, dmg: 11, kb: 10, ks: 0.16, angle: -80 }),
    ],
    ai: { tags: ['launcher', 'low'] },
  },

  // ---------------------------------------------------------------------------------------------------------------- in the air
  nair: {
    name: 'Cement Mixer', // the hammer goes once around him: in front, above and behind
    startup: 11, active: 4, recovery: 24, recoveryHit: 15, landLag: 10,
    hits: [
      ...blow({ from: 0, to: 2, dmg: 13, kb: 10, ks: 0.28, angle: -62 }),
      ...blow({ from: 2, to: 4, dmg: 13, kb: 10, ks: 0.28, angle: -118 }),
    ],
    ai: { tags: ['antiair', 'kill'] },
  },
  sair: {
    name: 'Swing Shift', // the hammer flies and he hangs on: ends the strings
    startup: 11, active: 4, recovery: 24, recoveryHit: 15, landLag: 11,
    hits: [
      ...blow({ from: 0, to: 4, dmg: 14, kb: 10, ks: 0.183, angle: -32 }),
      shoulder({ from: 0, to: 4, dmg: 10, kb: 9, ks: 0.12, angle: -42 }),
    ],
    ai: { tags: ['kill'] },
  },
  dair: {
    name: 'Trapdoor', // straight down, and over the top after it
    startup: 13, active: 4, recovery: 26, recoveryHit: 16, landLag: 15,
    hits: blow({ from: 0, to: 4, dmg: 14, kb: 10, ks: 0.15, angle: 70, stun: 0.7 }),
    ai: { tags: ['low', 'kill'] },
  },
  recovery: {
    name: 'Skylight', // rams the hammer through the ceiling and hangs below it
    startup: 12, active: 9, recovery: 24, recoveryHit: 16, landLag: 14,
    hits: [
      ...blow({ from: 0, to: 9, dmg: 12, kb: 10, ks: 0.26, angle: -80 }),
      shoulder({ from: 0, to: 9, dmg: 9, kb: 9, ks: 0.14, angle: -76 }),
    ],
    motion: [{ t: 0, mul: 0.3, grav: 0.2, steer: 0 }, { t: 1, vy: -18.2, grav: 1, steer: 0.6 }],
    ai: { tags: ['antiair', 'kill'] },
  },
  gpound: {
    name: 'Jackhammer', // climbs on the head of the hammer and rides it into the floor
    startup: 14, active: 90, recovery: 27, recoveryHit: 18, untilLand: true,
    hits: blow({ from: 0, to: 90, dmg: 14, kb: 10, ks: 0.28, angle: -70 }),
    motion: [{ t: 0, vx: 0, vy: -4, grav: 0.2, steer: 0 }, { t: 1, vy: 21, grav: 0 }],
    landHits: [ // the shockwave, in the same group: whoever the fall has hit is spared
      { from: 0, to: 3, dmg: 8, kb: 9, ks: 0.14, mode: 'radial', group: 0, src: 'manual', shapes: [[-66, -10, 66, -10, 15]] },
    ],
    ai: { tags: ['low'] },
  },
};
