// Blade: the all-rounder. Crisp cuts, honest reach, and the best string starters in the game. Schema: ./index.js
//
// Strings that are guaranteed for both blade fighters against everybody, from 0 to 70% (test/moves-blade.test.mjs):
//   Footnote > jump > Page Turner                  the classic
//   Footnote > jump > Capital O                    the same, when the victim is right above
//   Letter Opener > Underline                      two cuts along the floor
//   Letter Opener > Footnote > jump > Page Turner  from close up, and holding away from the blade escapes the last hit
// What keeps them from going round in circles: Letter Opener does not scale, and the late part of Footnote stuns only briefly.

/** What the edge does, the fist behind it does as well: nobody is safe for standing too close. */
const cut = hit => [{ group: 0, pad: 8, ...hit, src: 'weapon' }, { group: 0, pad: 8, ...hit, src: 'handN' }];

export default {
  // ------------------------------------------------------------------------------------------------------------- on the ground
  nlight: {
    name: 'Letter Opener', // a quick chop that stops dead level: opens every ground string
    startup: 7, active: 3, recovery: 17, recoveryHit: 11,
    hits: [ // long enough for Underline, too short to dash after the victim and do it again, whoever fights whom. The last tick leaves less, because it comes later
      ...cut({ from: 0, to: 2, dmg: 7, kb: 6.8, ks: 0, angle: -40, stun: 1.364 }),
      ...cut({ from: 2, to: 3, dmg: 7, kb: 6.8, ks: 0, angle: -40, stun: 1.28 }),
    ],
    ai: { tags: ['poke'] },
  },
  slight: {
    name: 'Underline', // a long lunge under one flat stroke: the spacing tool
    startup: 8, active: 4, recovery: 20, recoveryHit: 13,
    hits: cut({ from: 0, to: 4, dmg: 10, kb: 8.5, ks: 0.142, angle: -28 }),
    motion: [{ t: 0.7, vx: 10 }, { t: 2, mul: 0.35 }],
    ai: { tags: ['poke', 'kill'] },
  },
  dlight: {
    name: 'Footnote', // skims the floor and scoops the victim up: the combo starter
    startup: 8, active: 4, recovery: 18, recoveryHit: 11,
    hits: [ // only the sweep along the floor sets up a string. Whoever is caught by the point on its way up is in the air already, and would be juggled
      ...cut({ from: 0, to: 1, dmg: 7, kb: 12, ks: 0, angle: -78, stun: 1.25 }),
      ...cut({ from: 1, to: 4, dmg: 6, kb: 8, ks: 0.08, angle: -80 }),
    ],
    motion: [{ t: 0.8, vx: 4 }, { t: 2, mul: 0.3 }],
    ai: { tags: ['launcher', 'low'] },
  },

  // ---------------------------------------------------------------------------------------------------------------- in the air
  nair: {
    name: 'Capital O', // a somersault with the blade out: covers everything around
    startup: 8, active: 4, recovery: 18, recoveryHit: 12, landLag: 8,
    hits: [ // down the front, up the back
      ...cut({ from: 0, to: 2, dmg: 8, kb: 8, ks: 0.11, angle: -62 }),
      ...cut({ from: 2, to: 4, dmg: 8, kb: 8, ks: 0.11, angle: -118 }),
    ],
    ai: { tags: ['antiair'] },
  },
  sair: {
    name: 'Page Turner', // a backhand that throws the whole body open: ends the strings
    startup: 8, active: 3, recovery: 18, recoveryHit: 12, landLag: 9,
    hits: cut({ from: 0, to: 3, dmg: 10, kb: 9, ks: 0.138, angle: -34 }),
    ai: { tags: ['kill'] },
  },
  dair: {
    name: 'Drop Cap', // a spike, folded over the blade: for whoever is below
    startup: 9, active: 4, recovery: 19, recoveryHit: 13, landLag: 13,
    hits: cut({ from: 0, to: 4, dmg: 9, kb: 8.5, ks: 0.1, angle: 66, stun: 0.7 }),
    ai: { tags: ['low', 'kill'] },
  },
  recovery: {
    name: 'Upper Case', // a corkscrew: the blade goes round him on the way up and ends pointing at the sky
    startup: 8, active: 9, recovery: 18, recoveryHit: 13, landLag: 12,
    hits: cut({ from: 0, to: 9, dmg: 9, kb: 8, ks: 0.11, angle: -78 }),
    motion: [{ t: 0, mul: 0.3, grav: 0.2, steer: 0 }, { t: 1, vy: -18.2, grav: 1, steer: 0.6 }],
    ai: { tags: ['antiair'] },
  },
  gpound: {
    name: 'Full Stop', // drops behind the point of the blade and nails it into the floor
    startup: 10, active: 90, recovery: 20, recoveryHit: 13, untilLand: true,
    hits: cut({ from: 0, to: 90, dmg: 11, kb: 8.5, ks: 0.11, angle: -70 }),
    motion: [{ t: 0, vx: 0, vy: -3, grav: 0.1, steer: 0 }, { t: 1, vy: 20, grav: 0 }],
    landHits: [ // the shockwave, in the same group: whoever the fall has hit is spared
      { from: 0, to: 3, dmg: 6, kb: 8, ks: 0.09, mode: 'radial', group: 0, src: 'manual', shapes: [[-54, -10, 54, -10, 14]] },
    ],
    ai: { tags: ['low'] },
  },
};
