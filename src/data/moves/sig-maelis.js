// Maelis's signatures. She keeps still, announces herself, and then there is one very loud moment. Schema: ./index.js
//
// Clips: 'scythe.nsig' ... in src/anim/clips/maelis.js. Effects: src/render/fx/sig/maelis.js.

/** One crescent on its way out and back. The further away it bites, the harder it pulls, so that everybody arrives in front of the bell at the same time. */
const hook = (from, to, kb) => ({ from, to, dmg: 5, kb, ks: 0, mode: 'pull', stun: 1.35, group: 0, src: 'weapon', pad: 8 });
/** Two light stitches that take the victim along at her own speed. */
const stitch = (from, to, group) => ({ from, to, dmg: 4, kb: 12.5, ks: 0, angle: -9, stun: 1.15, group });

export default {
  scythe: {
    nsig: {
      name: 'Evensong', // the anti-air: a halo of steel over her head, all the way around
      startup: 17, active: 12, recovery: 31, recoveryHit: 22, chargeAt: 0.66,
      hits: [ // one hit per side; the circle hangs lower in front
        { from: 1, to: 12, dmg: 18, kb: 13.5, ks: 0.33, angle: -74, group: 0, src: 'manual', shapes: [[2, -146, 82, -140, 28]] },
        { from: 1, to: 12, dmg: 18, kb: 13.5, ks: 0.33, angle: -106, group: 0, src: 'manual', shapes: [[-88, -158, -2, -152, 28]] },
        { from: 0, to: 2, dmg: 18, kb: 13.5, ks: 0.33, angle: -112, group: 0, src: 'manual', shapes: [[-92, -96, -62, -146, 26]] }, // on its way up behind her
      ],
      ai: { tags: ['antiair', 'kill'] },
    },
    ssig: {
      name: 'Toll the Hour', // the long arm: a hook along the floor brings them to her, and then they hear the bell
      startup: 19, active: 19, recovery: 33, recoveryHit: 25, chargeAt: 0.68,
      hits: [
        hook(1, 2, 2), hook(2, 3, 13), hook(3, 6, 18.5), hook(6, 8, 13), hook(8, 11, 7),
        { from: 15, to: 19, dmg: 17, kb: 13.5, ks: 0.28, angle: -31, group: 1, src: 'manual', shapes: [[6, -70, 92, -74, 26]] },
      ],
      ai: { tags: ['poke', 'kill', 'multihit'] },
    },
    dsig: {
      name: 'Grave Pendulum', // low on both sides: from behind her, over the floor, and up in front
      startup: 16, active: 9, recovery: 30, recoveryHit: 22, chargeAt: 0.66,
      hits: [
        { from: 0, to: 4, dmg: 18, kb: 13.5, ks: 0.35, angle: -112, group: 0, src: 'chain', pad: 8 },
        { from: 4, to: 9, dmg: 18, kb: 13.5, ks: 0.35, angle: -62, group: 0, src: 'chain', pad: 8 },
      ],
      ai: { tags: ['low', 'launcher', 'kill'] },
    },
  },
  lance: {
    nsig: {
      name: 'Steeple', // the tallest thing on any shard: straight up, and nothing else
      startup: 18, active: 8, recovery: 32, recoveryHit: 23, chargeAt: 0.66,
      hits: [
        { from: 1, to: 8, dmg: 19, kb: 13.5, ks: 0.33, angle: -86, group: 0, src: 'weapon', pad: 12 },
        { from: 1, to: 8, dmg: 19, kb: 13.5, ks: 0.33, angle: -84, group: 0, src: 'manual', shapes: [[0, -20, 0, -150, 34]] }, // the tower
      ],
      ai: { tags: ['antiair', 'kill'] },
    },
    ssig: {
      name: 'Procession', // the travelling finisher: three thrusts, one after the other, nobody hurries
      startup: 18, active: 19, recovery: 32, recoveryHit: 24, chargeAt: 0.68,
      hits: [
        { ...stitch(2, 5, 0), src: 'weapon', pad: 8 }, { ...stitch(2, 5, 0), src: 'manual', shapes: [[0, -70, 70, -74, 18]] },
        { ...stitch(8, 11, 1), src: 'weapon', pad: 8 }, { ...stitch(8, 11, 1), src: 'manual', shapes: [[0, -62, 70, -60, 18]] },
        { from: 14, to: 19, dmg: 15, kb: 12.5, ks: 0.19, angle: -30, group: 2, src: 'weapon', pad: 10 }, { from: 14, to: 19, dmg: 15, kb: 12.5, ks: 0.19, angle: -30, group: 2, src: 'manual', shapes: [[4, -60, 80, -62, 20]] },
      ],
      motion: [{ t: 1, vx: 11 }, { t: 1.7, vx: 14 }, { t: 2, mul: 0.2 }],
      ai: { tags: ['multihit', 'kill'] },
    },
    dsig: {
      name: 'Last Rites', // the drop: she kneels here, and something very heavy comes down over there
      startup: 18, active: 10, recovery: 33, recoveryHit: 24, chargeAt: 0.66,
      hits: [
        { from: 2, to: 9, dmg: 19, kb: 13.5, ks: 0.33, angle: -64, group: 0, src: 'manual', shapes: [[116, -22, 116, -88, 42]] },
        { from: 0, to: 9, dmg: 15, kb: 12, ks: 0.28, angle: -70, group: 0, src: 'manual', shapes: [[42, -8, 42, -100, 16]] }, // the lance in the floor
      ],
      ai: { tags: ['launcher', 'kill'] },
    },
  },
};
