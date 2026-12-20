// Impacts. Every hit has three layers (DESIGN 14): a click that says "now", a body that says "how heavy", and a tail that
// says "what with". Level 1 is a knock, level 2 adds crunch, level 3 adds a sub drop, a double crack and a short room.
// The weapon's own voice grows with the level as well, so that a heavy blade hit is still a blade.
import { MATERIAL } from '../kit.js';

const pick = (L, one, two, three) => [one, two, three][L - 1];

/**
 * The weight all weapons share. `from`/`to`: pitch of the body, `crunch`: centre of the second layer, `crack`: band of the
 * level 3 crack.
 */
function blow(k, L, { from, to, drop = 0.018, d, drive = 2, crunch, crack, snap = 1, sub = 1 }) {
  k.thump({ from: k.vary(from * pick(L, 1.12, 1, 0.92)), to: to * pick(L, 1.15, 1, 0.86), drop: drop * pick(L, 0.8, 1, 1.35),
    d: d * pick(L, 0.6, 0.85, 1.2), gain: pick(L, 0.72, 0.85, 0.95), drive });
  k.noise({ hp: 2500, a: 0.0002, d: 0.007, gain: 0.9 * snap });
  if (L >= 2) k.noise({ bp: [crunch * 1.4, 0.06, crunch * 0.6], q: 0.8, d: pick(L, 0, 0.07, 0.11), gain: pick(L, 0, 0.8, 1), drive: 3 });
  if (L === 3) {
    k.thump({ from: 92, to: 41, drop: 0.07, h: 0.03, d: 0.48, gain: 0.85 * sub });
    k.noise({ hp: crack[0], lp: crack[1], h: 0.004, d: 0.03, gain: 1.4, drive: 5 });
    k.noise({ t: 0.019, hp: crack[0] * 1.5, lp: crack[1] * 0.8, d: 0.026, gain: 0.6, drive: 3 }); // two cracks in a row read as "big"
    k.tail({ d: 0.42, bright: Math.min(5200, crack[1] * 0.7), gain: 0.34 });
  }
}

const STRIKE = {
  /** Skin on cloth: no edge at all, only mass in the mids. */
  unarmed(k, L) {
    blow(k, L, { from: 225, to: 80, d: 0.17, drive: 2.2, crunch: 850, crack: [350, 3400], snap: 0.35 });
    k.noise({ bp: [k.vary(1350), 0.03, 620], q: 1, d: pick(L, 0.04, 0.055, 0.08), gain: pick(L, 1.6, 1.8, 2) });
  },
  /** A leather slap, then the plates of the gauntlet catching up 11 ms later. */
  fists(k, L) {
    blow(k, L, { from: 262, to: 88, d: 0.14, drive: 3, crunch: 1500, crack: [1100, 6500], snap: 0.9 });
    k.noise({ bp: [k.vary(2400), 0.025, 1100], q: 1.1, d: pick(L, 0.03, 0.04, 0.055), gain: 2 });
    k.ring({ f: k.vary(1240, 0.06), partials: MATERIAL.plate, d: pick(L, 0.9, 1.4, 2.4), gain: pick(L, 0.16, 0.2, 0.27) });
    k.ring({ t: 0.011, f: k.vary(1610, 0.06), partials: MATERIAL.plate, d: pick(L, 0.8, 1.1, 1.8), gain: pick(L, 0.14, 0.17, 0.22) });
  },
  /** A tearing cut that leaves the steel ringing. */
  blade(k, L) {
    blow(k, L, { from: 190, to: 84, d: 0.12, drive: 1.6, crunch: 3000, crack: [2600, 13000], snap: 1.2, sub: 0.75 });
    k.noise({ bp: [k.vary(8600), pick(L, 0.05, 0.08, 0.13), 2700], q: 1.1, a: 0.001, d: pick(L, 0.065, 0.1, 0.16), gain: pick(L, 1.6, 2, 2.4) });
    k.ring({ f: k.vary(1180, 0.06), partials: MATERIAL.steel, d: pick(L, 0.6, 1.1, 2.3), bright: pick(L, 1.1, 1.2, 1.3), beat: 0.0018,
      gain: pick(L, 0.085, 0.11, 0.15) }); // tilted up: a "shing", not a "ping"
  },
  /** Iron on the outside, earth underneath. */
  hammer(k, L) {
    blow(k, L, { from: 152, to: 52, drop: 0.03, d: 0.34, drive: 2.8, crunch: 560, crack: [260, 2600], snap: 0.4, sub: 1.35 });
    k.ring({ f: k.vary(pick(L, 440, 390, 335), 0.05), partials: MATERIAL.iron, d: pick(L, 1, 1.5, 2.8), gain: pick(L, 0.22, 0.28, 0.4) });
    k.grains({ t: 0.02, count: pick(L, 6, 13, 26), dur: pick(L, 0.12, 0.26, 0.5), lo: 240, hi: 1500, decay: [0.01, 0.05], gain: pick(L, 0.25, 0.4, 0.6) });
  },
  /** One dry point of contact with a wooden shaft behind it. */
  lance(k, L) {
    blow(k, L, { from: 245, to: 98, drop: 0.012, d: 0.13, drive: 1.8, crunch: 1700, crack: [1500, 5200], snap: 0.7 });
    k.ring({ f: k.vary(415), partials: MATERIAL.wood, d: pick(L, 1.1, 1.8, 3.2), gain: pick(L, 0.45, 0.55, 0.75) });
    k.noise({ bp: k.vary(4300), q: 3, a: 0.0003, d: 0.016, gain: 2.6 });
    k.ring({ t: 0.006, f: k.vary(2650), partials: MATERIAL.steel, d: pick(L, 0.2, 0.35, 0.7), bright: 0.6, gain: pick(L, 0.05, 0.06, 0.08) });
  },
  /** Limb on body: the bow complains and the string answers. */
  bow(k, L) {
    blow(k, L, { from: 214, to: 92, d: 0.11, drive: 1.5, crunch: 2000, crack: [900, 4600], snap: 0.6, sub: 0.85 });
    k.ring({ f: k.vary(610), partials: MATERIAL.wood, d: pick(L, 1, 1.4, 2), gain: 0.36 });
    for (const cents of [0, 14]) { // two strands, slightly apart, starting sharp because the string is stretched
      k.string(k.vary(147 * 2 ** (cents / 1200), 0.02), { dur: 0.8, decay: pick(L, 0.4, 0.6, 1.1), bright: 0.6, pick: 0.14, soft: 0.45,
        rate: [1.12, 0.06, 1], hp: 130, lp: 3400, gain: pick(L, 0.5, 0.62, 0.85), t: 0.004 });
    }
  },
  /** Crescent in, chain after it. */
  scythe(k, L) {
    blow(k, L, { from: 202, to: 80, d: 0.13, drive: 1.8, crunch: 2400, crack: [1900, 9000], snap: 0.8 });
    k.noise({ bp: [k.vary(5600), 0.05, 2300], q: 1.2, d: pick(L, 0.045, 0.065, 0.09), gain: 1.6 });
    k.ring({ f: k.vary(1560, 0.04), partials: MATERIAL.steel, d: pick(L, 0.35, 0.55, 1), bright: 0.8, beat: 0.002, gain: pick(L, 0.09, 0.1, 0.12) });
    k.grains({ t: 0.014, count: pick(L, 9, 17, 34), dur: pick(L, 0.17, 0.3, 0.56), lo: 2400, hi: 6800, decay: [0.012, 0.055], spread: 1.2, fall: 0.9,
      gain: pick(L, 0.26, 0.36, 0.5) });
  },
};

/** The same steps for every weapon, so that strength is always readable by ear. */
const LEVEL = [-18, -14.5, -11];
const DUR = [0.35, 0.46, 0.79];

export const HITS = {};
for (const [weapon, draw] of Object.entries(STRIKE)) {
  for (const L of [1, 2, 3]) HITS[`hit.${weapon}.${L}`] = { n: L === 1 ? 3 : 2, dur: DUR[L - 1], level: LEVEL[L - 1], draw: k => draw(k, L) };
}
