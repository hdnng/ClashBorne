// Tavi's signatures. With the fists they are the bolt, with the scythe they hold the string it comes down on. Schema: ./index.js
//
// Clips: 'fists.nsig' ... in src/anim/clips/tavi.js. Effects: src/render/fx/sig/tavi.js.
export default {
  fists: {
    nsig: {
      name: 'Static Crown', // the anti-air: a leaping uppercut, and a crown of lightning around the fist
      startup: 16, active: 8, recovery: 31, recoveryHit: 22, chargeAt: 0.66,
      hits: [
        { from: 1, to: 8, dmg: 18, kb: 13.5, ks: 0.33, angle: -84, group: 0, src: 'handN', pad: 9 }, // a tick after take-off: now the fist is under the chin
        { from: 2, to: 8, dmg: 18, kb: 13.5, ks: 0.33, angle: -88, group: 0, src: 'manual', shapes: [[-42, -156, 70, -156, 24]] }, // the crown
      ],
      motion: [{ t: 1, vx: 1.5, vy: -11 }, { t: 2, mul: 0.9 }],
      ai: { tags: ['antiair', 'kill'] },
    },
    ssig: {
      name: 'Skipping Bolt', // the long finisher: zig, zag, and a double palm at the end of it. Whoever is in the way is taken along
      startup: 18, active: 12, recovery: 33, recoveryHit: 24, chargeAt: 0.7,
      hits: [
        { from: 0, to: 9, dmg: 4, kb: 21, ks: 0, angle: -9, group: 0, src: 'body', pad: 12 }, // as fast as they are: the victim flies along until the palms arrive
        { from: 9, to: 12, dmg: 15, kb: 13, ks: 0.185, angle: -30, group: 1, src: 'hands', pad: 10 },
        { from: 9, to: 12, dmg: 15, kb: 13, ks: 0.185, angle: -30, group: 1, src: 'manual', shapes: [[-14, -56, 46, -56, 24]] }, // nobody hides between the arms
      ],
      motion: [{ t: 1, vx: 20, vy: -14, grav: 0 }, { t: 1.25, vx: 20, vy: 14 }, { t: 1.5, vx: 22, grav: 1 }, { t: 1.75, vx: 7 }, { t: 2, mul: 0.5 }],
      ai: { tags: ['kill', 'multihit'] },
    },
    dsig: {
      name: 'Grounded!', // low on both sides: an elbow into the floor, and the current runs away from it
      startup: 18, active: 8, recovery: 31, recoveryHit: 23, chargeAt: 0.6,
      hits: [ // one hit per side. First where they land, then further out with the current
        { from: 0, to: 3, dmg: 17, kb: 13.5, ks: 0.33, angle: -64, group: 0, src: 'manual', shapes: [[26, -24, 62, -20, 22]] },
        { from: 0, to: 3, dmg: 17, kb: 13.5, ks: 0.33, angle: -116, group: 0, src: 'manual', shapes: [[-62, -20, -26, -24, 22]] },
        { from: 2, to: 8, dmg: 15, kb: 13.5, ks: 0.32, angle: -66, group: 0, src: 'manual', shapes: [[60, -16, 132, -14, 16]] },
        { from: 2, to: 8, dmg: 15, kb: 13.5, ks: 0.32, angle: -114, group: 0, src: 'manual', shapes: [[-132, -14, -60, -16, 16]] },
      ],
      motion: [{ t: 0.62, vy: -13 }, { t: 0.86, vy: 16 }, { t: 1, vx: 0 }],
      ai: { tags: ['low', 'kill'] },
    },
  },
  scythe: {
    nsig: {
      name: 'Kite String', // overhead on both sides, and the only one that flies: the blade goes round like a rotor
      startup: 17, active: 14, recovery: 30, recoveryHit: 22, chargeAt: 0.66,
      hits: [ // one hit per side, so that nobody is thrown through the rotor
        { from: 1, to: 14, dmg: 17, kb: 13.5, ks: 0.33, angle: -70, group: 0, src: 'manual', shapes: [[8, -140, 92, -134, 24]] },
        { from: 1, to: 14, dmg: 17, kb: 13.5, ks: 0.33, angle: -110, group: 0, src: 'manual', shapes: [[-92, -134, -8, -140, 24]] },
        { from: 0, to: 6, dmg: 17, kb: 13.5, ks: 0.33, angle: -86, group: 0, src: 'body', pad: 8 },
      ],
      motion: [{ t: 1, vy: -6.4, grav: 0.26 }, { t: 2, grav: 1 }],
      ai: { tags: ['antiair', 'kill'] },
    },
    ssig: {
      name: 'Yo-Yo Storm', // keeps them at a distance: the blade stays out there and spins, then it comes home with a bang
      startup: 19, active: 16, recovery: 34, recoveryHit: 26, chargeAt: 0.68,
      hits: [
        { from: 0, to: 2, dmg: 3, kb: 16, ks: 0, angle: -8, group: 0, src: 'chain', pad: 8 }, // on the way out it pushes everybody ahead of it
        { from: 2, to: 7, dmg: 3, kb: 3, ks: 0, angle: -90, stun: 2, group: 1, src: 'manual', shapes: [[146, -64, 190, -64, 36]] }, // and there it holds them: the spinning star, not only the blade in it
        { from: 7, to: 11, dmg: 3, kb: 3, ks: 0, angle: -90, stun: 2, group: 2, src: 'manual', shapes: [[146, -64, 190, -64, 36]] },
        { from: 11, to: 15, dmg: 11, kb: 13.5, ks: 0.21, angle: -34, group: 3, src: 'manual', shapes: [[140, -64, 190, -64, 38]] },
      ],
      motion: [{ t: 0.86, vx: 5 }, { t: 1.1, vx: 0 }, { t: 2, vx: -6 }, { t: 2.1, mul: 0.6 }],
      ai: { tags: ['poke', 'kill', 'multihit'] },
    },
    dsig: {
      name: 'Jump Rope', // under the feet and around: behind, below, in front, above. They hop it, you do not
      startup: 16, active: 12, recovery: 30, recoveryHit: 22, chargeAt: 0.64,
      hits: [ // the same blade all the way round; only the direction in which it throws changes
        { from: 0, to: 4, dmg: 17, kb: 13.5, ks: 0.34, angle: -114, group: 0, src: 'weapon', pad: 8 }, // only the blade: the chain still hangs in front
        { from: 4, to: 6, dmg: 17, kb: 13.5, ks: 0.34, angle: -84, group: 0, src: 'weapon', pad: 0 }, // right below: no further than it looks
        { from: 6, to: 12, dmg: 17, kb: 13.5, ks: 0.34, angle: -66, group: 0, src: 'chain', pad: 8 },
      ],
      motion: [{ t: 1, vy: -9.6 }],
      ai: { tags: ['low', 'kill'] },
    },
  },
};
