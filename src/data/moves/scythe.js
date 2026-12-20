// Chain scythe: mid-range circles from odd angles, and whoever is far away comes closer. Schema: ./index.js
//
// Strings that are guaranteed for both scythe fighters against everybody, from 0 to 70% (test/moves-scythe.test.mjs):
//   Moonrise > jump > Slingshot     the classic
//   Moonrise > jump > Orbit         the same, when the victim is close
//   Tidal Pull > Quarter Moon       hooked from 60 to 200 wu away, dragged in, sent off
// What keeps them from going round in circles. A pull brings the victim back to where every string starts, so two things must stay as they are:
//   Tidal Pull leaves enough stun for Quarter Moon and not for Moonrise, which is three ticks slower. If Moonrise followed, the two would repeat forever.
//   Only the kick along the floor opens a string, the crescent on its way up does not: it would juggle whoever has just been pulled out of the air.
// Moonrise does not scale: its stun fits a jump and an air move at any damage, and never a free signature.

/** Only the crescent cuts. The chain is what it hangs on. */
const moon = hit => ({ group: 0, pad: 8, ...hit, src: 'weapon' });
/** Where the crescent flies past whoever stands too close, the fist or the shoulder at least makes room. */
const shove = (src, hit) => ({ group: 0, pad: 4, dmg: 5, kb: 6.5, ks: 0.04, angle: -48, stun: 0.85, ...hit, src });

export default {
  // ------------------------------------------------------------------------------------------------------------- on the ground
  nlight: {
    name: 'Quarter Moon', // a flick from the hip: the crescent snaps out and is back in the hand
    startup: 10, active: 5, recovery: 20, recoveryHit: 13,
    hits: [moon({ from: 0, to: 5, dmg: 10, kb: 7, ks: 0, angle: -40, stun: 1.3 })],
    ai: { tags: ['poke'] },
  },
  slight: {
    name: 'Tidal Pull', // cast like a fishing line: whoever it catches comes along
    startup: 12, active: 6, recovery: 23, recoveryHit: 15,
    hits: [ // on the way out it passes over everybody who is near and hooks them on the way back. The further away, the harder the tug
      moon({ from: 0, to: 4, dmg: 11, kb: 6.5, ks: 0, mode: 'pull', stun: 1.82 }),
      moon({ from: 4, to: 5, dmg: 10, kb: 4.5, ks: 0, mode: 'pull', stun: 1.96 }),
      moon({ from: 5, to: 6, dmg: 9, kb: 3, ks: 0, mode: 'pull', stun: 2.15 }),
      shove('body', { from: 0, to: 4 }),
    ],
    ai: { tags: ['poke'] },
  },
  dlight: {
    name: 'Moonrise', // kicks the crescent off the floor, the chain turns the kick into a circle: the combo starter
    startup: 13, active: 5, recovery: 21, recoveryHit: 13,
    hits: [
      moon({ from: 0, to: 1, dmg: 9, kb: 12, ks: 0, angle: -78, stun: 1.43 }),
      moon({ from: 1, to: 5, dmg: 9, kb: 8, ks: 0.08, angle: -84 }),
    ],
    ai: { tags: ['launcher', 'low'] },
  },

  // ---------------------------------------------------------------------------------------------------------------- in the air
  nair: {
    name: 'Orbit', // a pirouette inside a ring of steel: both sides, whoever stands where
    startup: 10, active: 6, recovery: 21, recoveryHit: 14, landLag: 9,
    hits: [
      moon({ from: 0, to: 2, dmg: 10, kb: 8.5, ks: 0.115, angle: -62 }),
      moon({ from: 2, to: 5, dmg: 10, kb: 8.5, ks: 0.115, angle: -118 }),
      moon({ from: 5, to: 6, dmg: 10, kb: 8.5, ks: 0.115, angle: -62 }),
    ],
    ai: { tags: ['antiair'] },
  },
  sair: {
    name: 'Slingshot', // underneath and through, with the crack at the end of the chain: ends the strings
    startup: 10, active: 5, recovery: 21, recoveryHit: 14, landLag: 10,
    hits: [moon({ from: 0, to: 5, dmg: 13, kb: 9, ks: 0.172, angle: -34 }), shove('handN', { from: 0, to: 2, pad: 10 }), shove('body', { from: 0, to: 2 })],
    ai: { tags: ['kill'] },
  },
  dair: {
    name: 'Spring Tide', // drops the crescent like a bucket into a well and hauls up whoever is down there
    startup: 11, active: 6, recovery: 22, recoveryHit: 15, landLag: 13,
    hits: [moon({ from: 0, to: 6, dmg: 10, kb: 9, ks: 0.02, mode: 'pull', stun: 1.2 })],
    ai: { tags: ['low'] },
  },
  recovery: {
    name: 'Gravity Assist', // hooks the crescent into the sky and goes up the chain after it
    startup: 10, active: 9, recovery: 21, recoveryHit: 15, landLag: 12,
    hits: [ // the crescent up there, the chain below it, and the fighter on his way past
      moon({ from: 0, to: 9, dmg: 9, kb: 8, ks: 0.11, angle: -80 }),
      { from: 0, to: 9, dmg: 6, kb: 7, ks: 0.08, angle: -72, group: 0, src: 'chain', pad: 4 },
      shove('body', { from: 0, to: 5, angle: -72 }),
    ],
    motion: [{ t: 0, mul: 0.3, grav: 0.2, steer: 0 }, { t: 1, vy: -18.2, grav: 1, steer: 0.6 }],
    ai: { tags: ['antiair'] },
  },
  gpound: {
    name: 'Moonfall', // a wheel with one tooth, all the way down, and then the tooth lands as well
    startup: 11, active: 90, recovery: 22, recoveryHit: 15, untilLand: true,
    hits: [
      moon({ from: 0, to: 90, dmg: 10, kb: 8, ks: 0.11, angle: -70 }),
      { from: 0, to: 90, dmg: 7, kb: 8, ks: 0.08, angle: -76, group: 0, src: 'body', pad: 8 },
    ],
    motion: [{ t: 0, vx: 0, vy: -4, grav: 0.2, steer: 0 }, { t: 1, vy: 20, grav: 0 }],
    landHits: [ // his feet first, then the crescent, over the top and into the floor in front of him
      { from: 0, to: 2, dmg: 5, kb: 8, ks: 0.08, mode: 'radial', group: 0, src: 'manual', shapes: [[-34, -10, 38, -10, 12]] },
      moon({ from: 2, to: 5, dmg: 11, kb: 9, ks: 0.11, angle: -66 }),
    ],
    ai: { tags: ['low'] },
  },
};
