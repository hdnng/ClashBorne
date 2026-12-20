// Lance: the longest reach of everything that is held in the hand, and little to offer to whoever stands too close. Schema: ./index.js
//
// Strings that are guaranteed for both lancers against everybody, from 0 to 70% (test/moves-lance.test.mjs):
//   Right Angle > jump > Tangent       the classic
//   Right Angle > jump > Protractor    the same, when the victim is still high up
//   Fine Point > Beeline               a poke and the lunge behind it, 70 to 150 wu apart: the pair that only this weapon has
// What keeps them from going round in circles: Fine Point does not scale, and its stun ends a moment before anybody could dash after the victim
// and poke again (longer than 1.6 and Maelis never lets go of Sorrel). Only the point opens a string, the shaft does not.
// Right Angle does not scale either: its stun fits a jump and an air move at any damage, and never a free signature.

/** Only the front half of the lance has an edge. */
const point = hit => ({ group: 0, pad: 7, ...hit, src: 'weapon' });
/** Whoever is already past the point gets the shaft and the shoulder behind it: a push that makes room and nothing else. */
const shaft = (src, hit) => ({ group: 0, pad: 10, dmg: 5, kb: 6.5, ks: 0.04, angle: -48, stun: 0.85, ...hit, src });

export default {
  // ------------------------------------------------------------------------------------------------------------- on the ground
  nlight: {
    name: 'Fine Point', // a quick poke from the hip: keeps people where they are
    startup: 9, active: 3, recovery: 20, recoveryHit: 13,
    hits: [point({ from: 0, to: 3, dmg: 10, kb: 7.5, ks: 0, angle: -36, stun: 1.58 }), shaft('handN', { from: 0, to: 3 })],
    ai: { tags: ['poke'] },
  },
  slight: {
    name: 'Beeline', // throws the whole body behind the point: the longest reach there is without a bow
    startup: 10, active: 4, recovery: 23, recoveryHit: 15,
    hits: [point({ from: 0, to: 4, dmg: 13, kb: 8.5, ks: 0.16, angle: -27 }), shaft('handN', { from: 0, to: 4 }), shaft('body', { from: 0, to: 4, pad: 0 })],
    motion: [{ t: 0.72, vx: 10 }, { t: 2, mul: 0.3 }],
    ai: { tags: ['poke', 'kill'] },
  },
  dlight: {
    name: 'Right Angle', // in at the ankles and up like a pitchfork: the combo starter
    startup: 10, active: 4, recovery: 21, recoveryHit: 13,
    hits: [
      point({ from: 0, to: 1, dmg: 9, kb: 12, ks: 0, angle: -76, stun: 1.5, pad: 8 }),
      point({ from: 1, to: 4, dmg: 9, kb: 8, ks: 0.08, angle: -82 }),
      shaft('handN', { from: 0, to: 4 }),
    ],
    ai: { tags: ['launcher', 'low'] },
  },

  // ---------------------------------------------------------------------------------------------------------------- in the air
  nair: {
    name: 'Protractor', // half a circle over the head, from behind to in front: the roof
    startup: 9, active: 4, recovery: 21, recoveryHit: 14, landLag: 9,
    hits: [
      point({ from: 0, to: 1, dmg: 11, kb: 8.5, ks: 0.12, angle: -108 }),
      point({ from: 1, to: 4, dmg: 11, kb: 8.5, ks: 0.12, angle: -62 }),
      shaft('handN', { from: 0, to: 4, angle: -70 }),
    ],
    ai: { tags: ['antiair'] },
  },
  sair: {
    name: 'Tangent', // a harpoon with the harpooner still attached: ends the strings
    startup: 10, active: 3, recovery: 21, recoveryHit: 14, landLag: 10,
    hits: [point({ from: 0, to: 3, dmg: 13, kb: 9, ks: 0.15, angle: -32 }), shaft('handN', { from: 0, to: 3 }), shaft('body', { from: 0, to: 3, pad: 0 })],
    motion: [{ t: 0.85, vx: 7 }, { t: 2, mul: 0.6 }],
    ai: { tags: ['kill', 'poke'] },
  },
  dair: {
    name: 'Steep Slope', // a dive along the shaft, for whoever is below and ahead
    startup: 11, active: 4, recovery: 22, recoveryHit: 15, landLag: 14,
    hits: [point({ from: 0, to: 4, dmg: 12, kb: 8.5, ks: 0.1, angle: 62, stun: 0.7 }), shaft('handN', { from: 0, to: 4, angle: 50, stun: 0.7 })],
    ai: { tags: ['low', 'kill'] },
  },
  recovery: {
    name: 'Hypotenuse', // a charge up the slope: the whole body on one line behind the point
    startup: 9, active: 9, recovery: 21, recoveryHit: 15, landLag: 12,
    hits: [point({ from: 0, to: 9, dmg: 10, kb: 8.5, ks: 0.11, angle: -70 }), shaft('handN', { from: 0, to: 9, angle: -68 }), shaft('body', { from: 0, to: 6, angle: -68, pad: 2 })],
    motion: [{ t: 0, mul: 0.3, grav: 0.2, steer: 0 }, { t: 1, vx: 7, vy: -18, grav: 1, steer: 0.6 }],
    ai: { tags: ['antiair'] },
  },
  gpound: {
    name: 'Baseline', // drives the lance down flat, in its full length, and lands on it like a sprinter at the start
    startup: 11, active: 90, recovery: 22, recoveryHit: 15, untilLand: true,
    hits: [point({ from: 0, to: 90, dmg: 11, kb: 8.5, ks: 0.11, angle: -66, pad: 6 }), { from: 0, to: 90, dmg: 11, kb: 8.5, ks: 0.11, angle: -80, group: 0, src: 'hands', pad: 8 }],
    motion: [{ t: 0, vx: 0, vy: -4, grav: 0.2, steer: 0 }, { t: 1, vy: 20, grav: 0 }],
    landHits: [ // the shockwave runs along the whole shaft, in the same group: whoever the fall has hit is spared
      { from: 0, to: 3, dmg: 6, kb: 8, ks: 0.09, mode: 'radial', group: 0, src: 'manual', shapes: [[-62, -9, 108, -9, 12]] },
    ],
    ai: { tags: ['low'] },
  },
};
