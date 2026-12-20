// Sorrel's signatures. With the bow she owns the distance, with the blade she owns wherever you thought you were safe. Schema: ./index.js
//
// Clips: 'bow.nsig' ... in src/anim/clips/sorrel.js. Effects: src/render/fx/sig/sorrel.js.
export default {
  bow: {
    nsig: {
      name: 'Skyletter', // the anti-air: three arrows into the sky. Whoever is right above her gets all three
      startup: 18, active: 4, recovery: 30, recoveryHit: 22, chargeAt: 0.68,
      hits: [],
      projectiles: [ // one volley: whoever is hit by all three gets the sum of the damage and the launch of the middle one, which carries the punch
        { t: 1, kind: 'arrow', x: 26, y: -136, angle: -74, speed: 28, life: 13, r: 12, len: 52, hit: { dmg: 10, kb: 13, ks: 0.34, angle: -80 } },
        { t: 1, kind: 'arrow', x: 14, y: -142, angle: -96, speed: 27, life: 13, r: 9, len: 46, hit: { dmg: 7, kb: 11, ks: 0.28, angle: -94 } },
        { t: 1, kind: 'arrow', x: 38, y: -130, angle: -52, speed: 27, life: 13, r: 9, len: 46, hit: { dmg: 7, kb: 11, ks: 0.28, angle: -66 } },
      ],
      ai: { tags: ['antiair', 'kill'] },
    },
    ssig: {
      name: 'Express Delivery', // the long finisher: one arrow through everybody in a row. The recoil takes her out of reach
      startup: 19, active: 4, recovery: 33, recoveryHit: 25, chargeAt: 0.7,
      hits: [],
      projectiles: [{ t: 1, kind: 'arrow', x: 66, y: -67, angle: 0, speed: 37, life: 13, r: 13, len: 58, pierce: 3, hit: { dmg: 14, kb: 13.5, ks: 0.15, angle: -27 } }],
      motion: [{ t: 1, vx: -10 }, { t: 2, mul: 0.6 }],
      ai: { tags: ['poke', 'kill'] },
    },
    dsig: {
      name: 'Return to Sender', // the launcher: an arrow into the floor at her feet, and the backflip kick that follows it
      startup: 16, active: 9, recovery: 30, recoveryHit: 22, chargeAt: 0.66,
      hits: [
        { from: 0, to: 9, dmg: 18, kb: 13.5, ks: 0.33, angle: -76, group: 0, src: 'footN', pad: 10 },
        { from: 0, to: 3, dmg: 15, kb: 13, ks: 0.31, angle: -82, group: 0, src: 'manual', shapes: [[16, -12, 78, -12, 17]] }, // the floor bursts where the arrow went in
      ],
      motion: [{ t: 1, vx: -3.5, vy: -9.5 }],
      ai: { tags: ['launcher', 'low', 'kill'] },
    },
  },
  blade: {
    nsig: {
      name: 'Tail-Spin', // the pinwheel: off one hand into the air, blade all around. Covers both sides and above
      startup: 17, active: 12, recovery: 31, recoveryHit: 22, chargeAt: 0.66,
      hits: [ // one group. The wheel around her has a hit per side, so that nobody is thrown through her ...
        { from: 0, to: 12, dmg: 16, kb: 13.5, ks: 0.32, angle: -88, group: 0, src: 'manual', shapes: [[-14, -142, 14, -142, 36]] },
        { from: 0, to: 12, dmg: 16, kb: 13.5, ks: 0.31, angle: -62, group: 0, src: 'manual', shapes: [[0, -64, 84, -64, 40]] },
        { from: 0, to: 12, dmg: 16, kb: 13.5, ks: 0.31, angle: -118, group: 0, src: 'manual', shapes: [[-84, -64, 0, -64, 40]] },
        // ... and wherever the blade sticks out of it, also below her feet, the blade counts: down in front of her first, then up behind her
        { from: 1, to: 6, dmg: 16, kb: 13.5, ks: 0.31, angle: -62, group: 0, src: 'weapon', pad: 4 },
        { from: 6, to: 12, dmg: 16, kb: 13.5, ks: 0.31, angle: -118, group: 0, src: 'weapon', pad: 4 },
      ],
      motion: [{ t: 1, vy: -11 }],
      ai: { tags: ['antiair', 'kill'] },
    },
    ssig: {
      name: 'Priority Dash', // the finisher: one cut straight through, and she stands behind you
      startup: 19, active: 5, recovery: 34, recoveryHit: 25, chargeAt: 0.72,
      hits: [ // from the tick on which the blade is in front. One group: first the blade, as far as it reaches, then her body along the way since take-off
        { from: 1, to: 5, dmg: 17, kb: 13.5, ks: 0.19, angle: -31, group: 0, src: 'weapon', pad: 6 },
        { from: 1, to: 5, dmg: 17, kb: 13.5, ks: 0.19, angle: -31, group: 0, src: 'manual', shapes: [[-70, -56, 76, -56, 24]] },
      ],
      motion: [{ t: 1, vx: 46 }, { t: 2, mul: 0.16 }],
      ai: { tags: ['kill'] },
    },
    dsig: {
      name: 'Paper Cuts', // low on both sides: the answer to being surrounded, and to anyone who stands too close
      startup: 15, active: 8, recovery: 30, recoveryHit: 22, chargeAt: 0.66,
      hits: [
        { from: 2, to: 8, dmg: 17, kb: 13, ks: 0.34, angle: -64, group: 0, src: 'manual', shapes: [[8, -24, 120, -36, 20]] }, // the blade starts behind her and is in front two ticks later
        { from: 0, to: 8, dmg: 17, kb: 13, ks: 0.34, angle: -116, group: 0, src: 'manual', shapes: [[-98, -38, -8, -24, 20]] },
      ],
      ai: { tags: ['low', 'kill'] },
    },
  },
};
