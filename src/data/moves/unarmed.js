// Unarmed: scrappy, fast and never helpless. Weaker than any weapon. Schema: ./index.js
//
// Strings that are guaranteed for everybody against everybody, from 0 to 70% (test/moves-unarmed.test.mjs):
//   Rug Pull > jump > Kite Kick      the classic
//   Rug Pull > jump > Pinwheel       the same, when the victim is right above
//   Rug Pull > Doorknock             without leaving the ground
//   Doorknock > Boot Print           from close up: the two fastest buttons, and somebody is out of the way
// Doorknock does not scale, so that it never leaves enough time to dash after somebody and knock again, and the two air moves stun a little less
// than they push, so that nobody is juggled across the stage.

/** A step with the body behind it: whoever is already past the foot or the fist runs into the shoulder. */
const charge = (src, pad, hit) => [{ group: 0, ...hit, src, pad }, { group: 0, ...hit, src: 'body', pad: 0 }];

export default {
  // ------------------------------------------------------------------------------------------------------------- on the ground
  nlight: {
    name: 'Doorknock', // the jab: fastest thing there is, leaves the victim in front of you
    startup: 5, active: 3, recovery: 14, recoveryHit: 9,
    hits: [{ from: 0, to: 3, dmg: 5, kb: 7.5, ks: 0, angle: -45, stun: 1.09, src: 'handF', pad: 8 }],
    ai: { tags: ['poke'] },
  },
  slight: {
    name: 'Boot Print', // steps in behind a flat kick: spacing, and the way to push someone off the edge
    startup: 6, active: 3, recovery: 17, recoveryHit: 11,
    hits: charge('footN', 8, { from: 0, to: 3, dmg: 8, kb: 8, ks: 0.135, angle: -30, stun: 0.88 }),
    motion: [{ t: 0.4, vx: 6.5 }, { t: 2, mul: 0.4 }],
    ai: { tags: ['poke', 'kill'] },
  },
  dlight: {
    name: 'Rug Pull', // a sweep that pops the victim straight up: every unarmed string starts here
    startup: 6, active: 3, recovery: 16, recoveryHit: 9,
    hits: [{ from: 0, to: 3, dmg: 6, kb: 9, ks: 0.02, angle: -76, stun: 1.2, src: 'footN', pad: 8 }],
    ai: { tags: ['launcher', 'low'] },
  },

  // ---------------------------------------------------------------------------------------------------------------- in the air
  nair: {
    name: 'Pinwheel', // unwinds with both arms out: covers both sides, the panic button
    startup: 5, active: 3, recovery: 15, recoveryHit: 10, landLag: 6,
    hits: [ // the fists change sides on the way. Whoever is so close that they pass over him gets the shoulder
      { from: 0, to: 1, dmg: 6, kb: 8, ks: 0.11, angle: -60, stun: 0.88, group: 0, src: 'handN', pad: 10 },
      { from: 0, to: 1, dmg: 6, kb: 8, ks: 0.11, angle: -120, stun: 0.88, group: 0, src: 'handF', pad: 10 },
      { from: 1, to: 3, dmg: 6, kb: 8, ks: 0.11, angle: -60, stun: 0.88, group: 0, src: 'handF', pad: 10 },
      { from: 1, to: 3, dmg: 6, kb: 8, ks: 0.11, angle: -120, stun: 0.88, group: 0, src: 'handN', pad: 10 },
      { from: 0, to: 3, dmg: 6, kb: 8, ks: 0.11, angle: -90, stun: 0.88, group: 0, src: 'body', pad: 4 },
    ],
    ai: { tags: ['antiair'] },
  },
  sair: {
    name: 'Kite Kick', // the flying kick that ends the strings
    startup: 6, active: 3, recovery: 16, recoveryHit: 11, landLag: 8,
    hits: [{ from: 0, to: 3, dmg: 8, kb: 8.5, ks: 0.13, angle: -34, stun: 0.88, src: 'footN', pad: 9 }],
    ai: { tags: ['kill'] },
  },
  dair: {
    name: 'Doormat', // an axe kick that sends down: for edge-guarding. Its low stun keeps it from looping on the floor
    startup: 7, active: 3, recovery: 17, recoveryHit: 11, landLag: 13,
    hits: [{ from: 0, to: 3, dmg: 7, kb: 8, ks: 0.09, angle: 78, stun: 0.7, src: 'footN', pad: 10 }],
    ai: { tags: ['low', 'kill'] },
  },
  recovery: {
    name: 'Beanstalk', // a rising uppercut, knee first, that carries the fighter about 200 wu up
    startup: 7, active: 8, recovery: 16, recoveryHit: 11, landLag: 12,
    hits: [
      { from: 0, to: 3, dmg: 8, kb: 9, ks: 0.14, angle: -80, group: 0, src: 'handN', pad: 12 }, // the fist while it is fresh
      { from: 3, to: 8, dmg: 5, kb: 7, ks: 0.09, angle: -80, group: 0, src: 'handN', pad: 12 }, // Brannoc's fist flies 20 wu above the standard one
      { from: 0, to: 8, dmg: 5, kb: 7, ks: 0.09, angle: -80, group: 0, src: 'footN', pad: 8 },  // and the knee under it
    ],
    motion: [{ t: 0, mul: 0.3, grav: 0.2, steer: 0 }, { t: 1, vy: -18.2, grav: 1, steer: 0.6 }],
    ai: { tags: ['antiair'] },
  },
  gpound: {
    name: 'Sack of Bricks', // hangs for a moment, then drops elbow first with everything on top of it; the floor shakes
    startup: 7, active: 90, recovery: 17, recoveryHit: 11, untilLand: true,
    hits: [{ from: 0, to: 90, dmg: 7, kb: 8, ks: 0.1, angle: -78, src: 'body', pad: 7 }],
    motion: [{ t: 0, vx: 0, vy: -2, grav: 0, steer: 0 }, { t: 1, vy: 19, grav: 0 }],
    landHits: [ // the shockwave, in the same group: whoever the fall has hit is spared
      { from: 0, to: 3, dmg: 5, kb: 8, ks: 0.09, mode: 'radial', group: 0, src: 'manual', shapes: [[-48, -10, 48, -10, 14]] },
    ],
    ai: { tags: ['low'] },
  },

  // --------------------------------------------------------------------------------------- plain heavies, chargeable like signatures
  nsig: {
    name: 'Good Morning', // both palms to the sky: the anti-air
    startup: 18, active: 4, recovery: 28, recoveryHit: 20, chargeAt: 0.65,
    hits: [{ from: 0, to: 4, dmg: 14, kb: 12, ks: 0.22, angle: -84, src: 'hands', pad: 12 }],
    ai: { tags: ['antiair', 'kill'] },
  },
  ssig: {
    name: 'Payday', // one honest punch with a step behind it
    startup: 19, active: 4, recovery: 30, recoveryHit: 21, chargeAt: 0.65,
    hits: charge('handN', 12, { from: 0, to: 4, dmg: 15, kb: 12, ks: 0.17, angle: -28 }),
    motion: [{ t: 0.75, vx: 8 }, { t: 2, mul: 0.35 }],
    ai: { tags: ['kill'] },
  },
  dsig: {
    name: 'Both Neighbours', // a sumo stomp with an open palm for either side
    startup: 18, active: 4, recovery: 29, recoveryHit: 21, chargeAt: 0.65,
    hits: [
      { from: 0, to: 4, dmg: 13, kb: 12, ks: 0.19, angle: -58, group: 0, src: 'handF', pad: 12 },
      { from: 0, to: 4, dmg: 13, kb: 12, ks: 0.19, angle: -122, group: 0, src: 'handN', pad: 12 },
    ],
    ai: { tags: ['low', 'kill'] },
  },
};
