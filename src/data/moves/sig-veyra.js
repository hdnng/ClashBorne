// Veyra's signatures. She does not chase anybody: the blade punishes whoever comes near, the hammer rules the sky and the floor. Schema: ./index.js
//
// Clips: 'blade.nsig' ... in src/anim/clips/veyra.js. Effects: src/render/fx/sig/veyra.js.
// The startups of Sundial (17), Kneel (19) and High Noon (18) are the shortest with which no down light leads into a free signature, 0 to 100 %.
export default {
  blade: {
    nsig: {
      name: 'Sundial', // the anti-air: half a circle from the floor in front of her to the sky behind her
      startup: 17, active: 7, recovery: 30, recoveryHit: 22, chargeAt: 0.66,
      hits: [ // one group. The blade throws where it is going: up and away in front, straight up above, and back over her shoulder at the end
        { from: 0, to: 3, dmg: 19, kb: 13.5, ks: 0.33, angle: -72, group: 0, src: 'weapon', pad: 9 },
        { from: 0, to: 3, dmg: 19, kb: 13.5, ks: 0.33, angle: -72, group: 0, src: 'handN', pad: 9 },
        { from: 3, to: 5, dmg: 19, kb: 13.5, ks: 0.33, angle: -88, group: 0, src: 'weapon', pad: 9 },
        { from: 5, to: 7, dmg: 19, kb: 13.5, ks: 0.33, angle: -106, group: 0, src: 'weapon', pad: 9 },
      ],
      ai: { tags: ['antiair', 'launcher', 'kill'] },
    },
    ssig: {
      name: 'Broken Oath', // the long finisher: two steps, one cut, and the splinters fly on
      startup: 20, active: 5, recovery: 34, recoveryHit: 25, chargeAt: 0.6,
      hits: [ // the blade comes over the top and is in front on the second tick. Whoever is only hit by the splinters has kept his distance and is paid less
        { from: 1, to: 5, dmg: 21, kb: 14, ks: 0.205, angle: -30, group: 0, src: 'weapon', pad: 8 },
        { from: 1, to: 5, dmg: 21, kb: 14, ks: 0.205, angle: -30, group: 0, src: 'handN', pad: 12 },
        { from: 2, to: 5, dmg: 16, kb: 12, ks: 0.185, angle: -26, group: 0, src: 'manual', shapes: [[120, -50, 178, -56, 22]] },
      ],
      motion: [{ t: 0.66, vx: 7 }, { t: 1, vx: 9 }, { t: 2, mul: 0.2 }],
      ai: { tags: ['kill'] },
    },
    dsig: {
      name: 'Kneel', // the answer to being surrounded: a pillar of light on either side
      startup: 19, active: 10, recovery: 30, recoveryHit: 22, chargeAt: 0.66,
      hits: [
        { from: 0, to: 10, dmg: 18, kb: 13.5, ks: 0.33, angle: -80, group: 0, src: 'manual', shapes: [[66, -24, 66, -150, 30], [20, -20, 66, -24, 18]] },
        { from: 0, to: 10, dmg: 18, kb: 13.5, ks: 0.33, angle: -100, group: 0, src: 'manual', shapes: [[-66, -24, -66, -150, 30], [-20, -20, -66, -24, 18]] },
      ],
      ai: { tags: ['low', 'launcher', 'kill'] },
    },
  },
  hammer: {
    nsig: {
      name: 'High Noon', // rules the sky: the hammer goes up and bursts where nobody expects to be reached
      startup: 18, active: 14, recovery: 30, recoveryHit: 23, chargeAt: 0.62,
      hits: [ // one group. The scoop in front of her, the hammer on its way up, and the sun at the top, which is worth the most
        { from: 0, to: 3, dmg: 19, kb: 13.5, ks: 0.31, angle: -82, group: 0, src: 'weapon', pad: 6 },
        { from: 7, to: 13, dmg: 23, kb: 14.5, ks: 0.34, angle: -90, group: 0, src: 'manual', shapes: [[-8, -262, -8, -262, 66]] },
        { from: 3, to: 14, dmg: 19, kb: 13.5, ks: 0.31, angle: -90, group: 0, src: 'weapon', pad: 8 },
      ],
      ai: { tags: ['antiair', 'kill'] },
    },
    ssig: {
      name: 'Verdict', // clears the room: one full turn, and the second time round it is final
      startup: 19, active: 13, recovery: 34, recoveryHit: 26, chargeAt: 0.55,
      hits: [ // the hammer hurts all the way round. Whoever it meets in front of her on the first pass is only picked up and pushed along ...
        { from: 0, to: 5, dmg: 6, kb: 8, ks: 0, angle: -46, stun: 1.5, group: 0, src: 'weapon', pad: 8 },
        { from: 0, to: 4, dmg: 6, kb: 8, ks: 0, angle: -46, stun: 1.5, group: 0, src: 'handN', pad: 14 },
        // ... whoever stands behind her is simply sent away: only on the two ticks on which it really is behind her ...
        { from: 5, to: 7, dmg: 17, kb: 13.5, ks: 0.215, angle: -146, group: 1, src: 'weapon', pad: 8 },
        { from: 5, to: 7, dmg: 17, kb: 13.5, ks: 0.215, angle: -146, group: 1, src: 'manual', shapes: [[-84, -70, -48, -68, 18]] },
        // ... and as soon as it comes forward again, this is the verdict.
        { from: 7, to: 13, dmg: 18, kb: 13.5, ks: 0.2, angle: -32, group: 1, src: 'weapon', pad: 8 },
        { from: 8, to: 13, dmg: 18, kb: 13.5, ks: 0.2, angle: -32, group: 1, src: 'handN', pad: 16 },
      ],
      motion: [{ t: 0.86, vx: 5.5 }, { t: 2, mul: 0.3 }],
      ai: { tags: ['multihit', 'kill'] },
    },
    dsig: {
      name: 'Gavel', // owns the floor: one knock, and the sentence rolls away from her
      startup: 19, active: 13, recovery: 32, recoveryHit: 24, chargeAt: 0.66,
      hits: [ // one group: the head of the hammer where it lands, then the wave, one stretch of floor after the other
        { from: 1, to: 3, dmg: 23, kb: 14.5, ks: 0.335, angle: -68, group: 0, src: 'weapon', pad: 8 },
        { from: 2, to: 5, dmg: 18, kb: 13, ks: 0.32, angle: -70, group: 0, src: 'manual', shapes: [[136, -18, 170, -22, 18]] },
        { from: 4, to: 7, dmg: 17, kb: 13, ks: 0.32, angle: -70, group: 0, src: 'manual', shapes: [[168, -18, 202, -22, 18]] },
        { from: 6, to: 10, dmg: 16, kb: 13, ks: 0.32, angle: -70, group: 0, src: 'manual', shapes: [[200, -18, 232, -22, 18]] },
        { from: 9, to: 13, dmg: 15, kb: 13, ks: 0.32, angle: -70, group: 0, src: 'manual', shapes: [[230, -16, 254, -18, 16]] },
        { from: 3, to: 13, dmg: 15, kb: 12, ks: 0.26, angle: -74, group: 0, src: 'weapon', pad: 8 }, // the floor around the head goes on shaking
      ],
      ai: { tags: ['poke', 'low', 'kill'] },
    },
  },
};
