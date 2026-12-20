// Twin Fists: short, fast, and never one punch alone. Schema: ./index.js
//
// Strings that are guaranteed for both boxers against everybody, from 0 to 70% (test/moves-fists.test.mjs):
//   Upper Crust > jump > Fruit Punch                  the classic
//   Upper Crust > jump > Egg Beater                   the same, when the victim is right above
//   Quick Bite > Knuckle Sandwich                     one, two, and a flying third
//   Quick Bite > Upper Crust > jump > Fruit Punch     from close up, to 55%: five blows
// What keeps them from going round in circles: Quick Bite does not scale and its cross pushes people out of its own reach, with too little stun to
// dash after them. Upper Crust does not scale either, or it would end in a free signature.

/** A straight punch carries on through whoever stands inside the arm: the shoulder behind it hits as well. */
const punch = (src, hit) => [{ group: 0, pad: 8, ...hit, src }, { group: 0, ...hit, src: 'body', pad: 2 }];

export default {
  // ------------------------------------------------------------------------------------------------------------- on the ground
  nlight: {
    name: 'Quick Bite', // one, two: jab and cross. The fastest button there is with a weapon
    startup: 6, active: 4, recovery: 15, recoveryHit: 7, // 7, because that comes to the same 7 ticks for the slow and for the fast boxer
    hits: [
      { from: 0, to: 2, dmg: 3, kb: 4.5, ks: 0, angle: -24, stun: 1, group: 0, src: 'handF', pad: 8 },
      { from: 2, to: 4, dmg: 5, kb: 8, ks: 0, angle: -38, stun: 0.96, group: 1, src: 'handN', pad: 8 },
    ],
    ai: { tags: ['poke', 'multihit'] },
  },
  slight: {
    name: 'Knuckle Sandwich', // a superman punch: the whole body flies in behind one fist
    startup: 7, active: 4, recovery: 18, recoveryHit: 12,
    hits: punch('handN', { from: 0, to: 4, dmg: 11, kb: 8.5, ks: 0.165, angle: -30, stun: 0.88 }),
    motion: [{ t: 0.55, vx: 11 }, { t: 2, mul: 0.4 }],
    ai: { tags: ['poke', 'kill'] },
  },
  dlight: {
    name: 'Upper Crust', // an uppercut that starts at the floor: the combo starter
    startup: 7, active: 3, recovery: 17, recoveryHit: 10,
    hits: [ // only the start, down at the belt, sets up a string. Whoever is caught higher up is in the air already, and would be juggled
      ...punch('handN', { from: 0, to: 1, dmg: 8, kb: 12, ks: 0, angle: -78, stun: 1.15 }),
      ...punch('handN', { from: 1, to: 3, dmg: 7, kb: 8, ks: 0.09, angle: -80 }),
    ],
    motion: [{ t: 0.55, vx: 8 }, { t: 2, mul: 0.3 }],
    ai: { tags: ['launcher', 'low'] },
  },

  // ---------------------------------------------------------------------------------------------------------------- in the air
  nair: {
    name: 'Egg Beater', // both arms go round like a propeller: covers everything
    startup: 6, active: 4, recovery: 16, recoveryHit: 11, landLag: 7,
    hits: [
      { from: 0, to: 2, dmg: 9, kb: 8, ks: 0.11, angle: -60, group: 0, src: 'handF', pad: 8 },
      { from: 0, to: 2, dmg: 9, kb: 8, ks: 0.11, angle: -120, group: 0, src: 'handN', pad: 8 },
      { from: 2, to: 4, dmg: 9, kb: 8, ks: 0.11, angle: -60, group: 0, src: 'handN', pad: 8 },
      { from: 2, to: 4, dmg: 9, kb: 8, ks: 0.11, angle: -120, group: 0, src: 'handF', pad: 8 },
    ],
    ai: { tags: ['antiair'] },
  },
  sair: {
    name: 'Fruit Punch', // an overhand with the front hand, over the top and down: ends the strings
    startup: 7, active: 3, recovery: 17, recoveryHit: 11, landLag: 8,
    hits: punch('handF', { from: 0, to: 3, dmg: 10, kb: 8.5, ks: 0.155, angle: -34 }),
    ai: { tags: ['kill'] },
  },
  dair: {
    name: 'Knead to Know', // left and right, straight down: the second one spikes
    startup: 7, active: 4, recovery: 18, recoveryHit: 12, landLag: 12,
    hits: [
      { from: 0, to: 2, dmg: 4, kb: 5, ks: 0, angle: 70, stun: 0.8, group: 0, src: 'handN', pad: 9 },
      { from: 2, to: 4, dmg: 6, kb: 8, ks: 0.1, angle: 72, stun: 0.7, group: 1, src: 'handF', pad: 9 },
    ],
    ai: { tags: ['low', 'multihit'] },
  },
  recovery: {
    name: 'Pressure Cooker', // three pistons straight up, each of them lifts him further
    startup: 7, active: 9, recovery: 16, recoveryHit: 11, landLag: 12,
    hits: [
      ...punch('handN', { from: 0, to: 3, dmg: 3, kb: 14, ks: 0, angle: -86, stun: 0.6, group: 0 }),
      ...punch('handF', { from: 3, to: 6, dmg: 3, kb: 13, ks: 0, angle: -86, stun: 0.6, group: 1 }),
      ...punch('handN', { from: 6, to: 9, dmg: 5, kb: 9, ks: 0.13, angle: -80, group: 2 }),
    ],
    motion: [{ t: 0, mul: 0.3, grav: 0.2, steer: 0 }, { t: 1, vy: -16, grav: 1, steer: 0.6 }, { t: 1.34, vy: -14.5 }, { t: 1.67, vy: -13 }],
    ai: { tags: ['antiair', 'multihit'] },
  },
  gpound: {
    name: 'Pound Cake', // a dive with both fists first
    startup: 8, active: 90, recovery: 18, recoveryHit: 12, untilLand: true,
    hits: [{ from: 0, to: 90, dmg: 10, kb: 8, ks: 0.11, angle: -72, src: 'hands', pad: 8 }],
    motion: [{ t: 0, vx: 0, vy: -3, grav: 0.1, steer: 0 }, { t: 1, vy: 20, grav: 0 }],
    landHits: [ // the shockwave, in the same group: whoever the fall has hit is spared
      { from: 0, to: 3, dmg: 6, kb: 8, ks: 0.09, mode: 'radial', group: 0, src: 'manual', shapes: [[-54, -10, 54, -10, 14]] },
    ],
    ai: { tags: ['low'] },
  },
};
