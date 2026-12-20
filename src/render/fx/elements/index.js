// The element library. Signature effects are composed from these, see docs/FX_GUIDE.md for pictures and parameters.
//
// Each entry is a kind: { name, life, len, layer, colors, start?(e, fx), update?(e, fx), draw(pen, e, fx) }. `life` and `len` are the defaults at size 1.
import { fireColumn, fireJet, steamJet } from './fire.js';
import { dustWave, groundCrack, shockwave } from './earth.js';
import { lightning, lightningRing } from './thunder.js';
import { anchor, splash, waterSpout, wave } from './water.js';
import { ghostBell, ghostSpire, ghostThrust } from './ghost.js';
import { lightShards, sunArc, sunPillar } from './sun.js';
import { chainSpark, paperSwirl, speedCut, windCone } from './air.js';
import { flare } from './flare.js';

export const ELEMENTS = Object.freeze({
  fireColumn, fireJet, steamJet, groundCrack, shockwave, dustWave, lightning, lightningRing, waterSpout, wave, splash, anchor,
  ghostBell, ghostSpire, ghostThrust, sunArc, sunPillar, lightShards, paperSwirl, windCone, speedCut, chainSpark, flare,
});
