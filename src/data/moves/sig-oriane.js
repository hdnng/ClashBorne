// Oriane's signatures. The sea obeys her, or at least it is polite enough to pretend. With the harpoon she owns the air in front of her, with the
// bow whatever is far away. Schema: ./index.js
//
// Clips: 'lance.nsig' ... in src/anim/clips/oriane.js. Effects: src/render/fx/sig/oriane.js.
export default {
  lance: {
    nsig: {
      name: 'Breach', // the anti-air: harpoon into the floor, and a waterspout goes up one step ahead of her
      startup: 19, active: 10, recovery: 31, recoveryHit: 23, chargeAt: 0.68,
      hits: [ // the spout, and the flukes on top of it as soon as they are open
        { from: 0, to: 10, dmg: 19, kb: 13.5, ks: 0.33, angle: -84, group: 0, src: 'manual', shapes: [[62, -22, 62, -190, 30]] },
        { from: 2, to: 10, dmg: 19, kb: 13.5, ks: 0.33, angle: -84, group: 0, src: 'manual', shapes: [[2, -208, 122, -208, 22]] },
      ],
      ai: { tags: ['antiair', 'launcher', 'kill'] },
    },
    ssig: {
      name: 'Ramming Speed', // the long way through: a wave carries her, point first, across half a stage
      startup: 20, active: 12, recovery: 34, recoveryHit: 25, chargeAt: 0.7,
      hits: [ // the point, or else the wave behind it
        { from: 0, to: 12, dmg: 20, kb: 13.5, ks: 0.23, angle: -32, group: 0, src: 'weapon', pad: 8 },
        { from: 0, to: 12, dmg: 18, kb: 13, ks: 0.23, angle: -38, group: 0, src: 'manual', shapes: [[-34, -40, 46, -46, 34]] },
      ],
      motion: [{ t: 1, vx: 17 }, { t: 2, mul: 0.4 }], // no faster, or she would overtake whom she has hit
      ai: { tags: ['kill'] },
    },
    dsig: {
      name: 'Drop Anchor', // the crusher: whatever is in front of her, on the floor or above it, gets the anchor
      startup: 19, active: 5, recovery: 33, recoveryHit: 24, chargeAt: 0.58, // early: the anchor needs its time to fall
      hits: [
        { from: 0, to: 5, dmg: 22, kb: 14, ks: 0.325, angle: -56, group: 0, src: 'manual', shapes: [[84, -26, 84, -108, 32]] },
        { from: 0, to: 5, dmg: 20, kb: 13.5, ks: 0.315, angle: -62, group: 0, src: 'manual', shapes: [[40, -16, 128, -16, 18]] },
      ],
      ai: { tags: ['low', 'kill'] },
    },
  },
  bow: {
    nsig: {
      name: 'Flare', // the far anti-air: a rocket that takes along whoever is in its way, and the burst high above. Only they hit, the bow does not
      startup: 18, active: 12, recovery: 30, recoveryHit: 22, chargeAt: 0.68,
      hits: [
        { from: 0, to: 3, dmg: 6, kb: 19, ks: 0, angle: -89, stun: 1.3, group: 0, src: 'manual', shapes: [[10, -98, 21, -246, 24]] },
        { from: 6, to: 12, dmg: 14, kb: 12.5, ks: 0.28, angle: -87, group: 1, src: 'manual', shapes: [[10, -282, 34, -282, 64]] },
      ],
      ai: { tags: ['antiair', 'multihit', 'kill'] },
    },
    ssig: {
      name: 'Broadside', // the cannon: three harpoon arrows, all of them up close, one or two from afar. She sits down to draw it
      startup: 20, active: 4, recovery: 33, recoveryHit: 25, chargeAt: 0.7,
      hits: [],
      projectiles: [
        { t: 1, kind: 'arrow', x: 34, y: -76, angle: 0, speed: 34, life: 12, r: 9, len: 44, hit: { dmg: 9, kb: 14, ks: 0.205, angle: -28 } },
        { t: 1, kind: 'arrow', x: 32, y: -82, angle: -9, speed: 33, life: 10, r: 9, len: 44, hit: { dmg: 6, kb: 11, ks: 0.16, angle: -38 } },
        { t: 1, kind: 'arrow', x: 32, y: -70, angle: 8, speed: 33, life: 10, r: 9, len: 44, hit: { dmg: 6, kb: 11, ks: 0.16, angle: -20 } },
      ],
      motion: [{ t: 1, vx: -8 }, { t: 2, mul: 0.6 }],
      ai: { tags: ['poke', 'kill'] },
    },
    dsig: {
      name: 'Depth Charge', // both sides: an arrow between her feet, and the sea stands up left and right of her. The water hits, the bow does not
      startup: 17, active: 8, recovery: 31, recoveryHit: 23, chargeAt: 0.68,
      hits: [ // one per side, so that nobody is thrown through her
        { from: 0, to: 8, dmg: 18, kb: 13, ks: 0.36, angle: -66, group: 0, src: 'manual', shapes: [[62, -20, 88, -104, 30]] },
        { from: 0, to: 8, dmg: 18, kb: 13, ks: 0.36, angle: -114, group: 0, src: 'manual', shapes: [[-62, -20, -88, -104, 30]] },
      ],
      ai: { tags: ['low', 'launcher', 'kill'] },
    },
  },
};
