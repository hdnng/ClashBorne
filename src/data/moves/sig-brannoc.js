// Brannoc's signatures. Everything takes a moment longer than elsewhere, and then it is too late to leave. Schema: ./index.js
//
// Clips: 'hammer.nsig' ... in src/anim/clips/brannoc.js. Effects: src/render/fx/sig/brannoc.js.
export default {
  hammer: {
    nsig: {
      name: 'Bellows Burst', // the anti-air: he holds the furnace door shut, and lets go. A pillar of fire out of his chest, straight up
      startup: 20, active: 10, recovery: 34, recoveryHit: 24, chargeAt: 0.68,
      // Only the fire hurts. Marta stands planted beside him and holds him up, so tools/reach-check.mjs finds her far outside: that is meant.
      hits: [{ from: 0, to: 10, dmg: 22, kb: 14, ks: 0.3, angle: -86, src: 'manual', shapes: [[10, -92, 10, -222, 34]] }],
      ai: { tags: ['antiair', 'kill'] },
    },
    ssig: {
      name: 'Anvil Express', // the long way through: shoulder first, Marta in tow, and she arrives from below
      startup: 20, active: 15, recovery: 36, recoveryHit: 26, chargeAt: 0.7,
      // The shoulder takes people along, the hammer sends them off. While she is dragged behind him she hurts nobody, or whoever stands behind him
      // would be thrown through him: tools/reach-check.mjs reports those ten ticks, and they are meant.
      hits: [
        { from: 0, to: 10, dmg: 7, kb: 13, ks: 0.01, angle: -12, stun: 1.1, group: 0, src: 'manual', shapes: [[8, -46, 62, -56, 30]] },
        { from: 11, to: 15, dmg: 17, kb: 14, ks: 0.2, angle: -38, group: 1, src: 'weapon', pad: 8 },
        { from: 11, to: 14, dmg: 17, kb: 14, ks: 0.2, angle: -38, group: 1, src: 'manual', shapes: [[16, -50, 60, -56, 26]] },
      ],
      motion: [{ t: 1, vx: 16 }, { t: 1.66, vx: 7 }, { t: 2, mul: 0.4 }],
      ai: { tags: ['kill'] },
    },
    dsig: {
      name: 'Quench', // both sides: Marta goes down flat, and steam shoots out at either end of her
      startup: 21, active: 8, recovery: 34, recoveryHit: 24, chargeAt: 0.68,
      hits: [
        { from: 0, to: 8, dmg: 21, kb: 13.5, ks: 0.31, angle: -62, group: 0, src: 'manual', shapes: [[0, -28, 96, -30, 28], [96, -34, 140, -44, 22]] },
        { from: 0, to: 8, dmg: 21, kb: 13.5, ks: 0.31, angle: -118, group: 0, src: 'manual', shapes: [[-44, -26, 0, -28, 24], [-120, -44, -44, -32, 22]] },
      ],
      ai: { tags: ['low', 'kill'] },
    },
  },
  fists: {
    nsig: {
      name: 'Rivet Rain', // the juggler: four rivets straight up, then the whole ceiling
      startup: 18, active: 20, recovery: 33, recoveryHit: 24, chargeAt: 0.68,
      hits: [
        ...[0, 1, 2, 3].map(i => ({ from: i * 3, to: i * 3 + 3, dmg: 3, kb: 6.4, ks: 0, angle: -88, stun: 1, src: 'manual', shapes: [[14, -80, 14, -160, 32]] })),
        { from: 12, to: 18, dmg: 13, kb: 14, ks: 0.29, angle: -82, src: 'manual', shapes: [[8, -80, 8, -190, 36]] },
      ],
      motion: [{ t: 1.6, vy: -9.5 }],
      ai: { tags: ['antiair', 'multihit', 'kill'] },
    },
    ssig: {
      name: 'Piston Line', // the long arm: the gauntlet leaves, delivers, and comes home
      startup: 20, active: 8, recovery: 34, recoveryHit: 25, chargeAt: 0.7,
      hits: [
        { from: 0, to: 6, dmg: 21, kb: 13.5, ks: 0.2, angle: -26, group: 0, src: 'weapon', pad: 10 },
        { from: 0, to: 6, dmg: 21, kb: 13.5, ks: 0.2, angle: -26, group: 0, src: 'manual', shapes: [[30, -62, 140, -62, 18]] },
      ],
      motion: [{ t: 0.9, vx: 7 }, { t: 1.3, vx: -3 }, { t: 2, mul: 0.5 }],
      ai: { tags: ['poke', 'kill'] },
    },
    dsig: {
      name: 'Tremor Clap', // low and wide on both sides: the floor does the work
      startup: 19, active: 9, recovery: 32, recoveryHit: 23, chargeAt: 0.68,
      hits: [
        { from: 0, to: 9, dmg: 19, kb: 13, ks: 0.32, angle: -66, group: 0, src: 'manual', shapes: [[10, -26, 84, -24, 26], [84, -14, 158, -14, 14]] },
        { from: 0, to: 9, dmg: 19, kb: 13, ks: 0.32, angle: -114, group: 0, src: 'manual', shapes: [[-84, -24, -10, -26, 26], [-158, -14, -84, -14, 14]] },
      ],
      ai: { tags: ['low', 'kill'] },
    },
  },
};
