// Skin registry. A character without art yet wears the mannequin.
import brannoc from '../skins/brannoc.js';
import sorrel from '../skins/sorrel.js';
import maelis from '../skins/maelis.js';
import veyra from '../skins/veyra.js';
import tavi from '../skins/tavi.js';
import oriane from '../skins/oriane.js';
import mannequin from '../skins/mannequin.js';

const SKINS = { brannoc, sorrel, maelis, veyra, tavi, oriane, mannequin };

export const skinOf = charId => SKINS[charId] ?? mannequin;
export const hasSkin = charId => !!SKINS[charId];

/** Use another skin for a character, for tools and experiments. */
export function setSkin(charId, def) { SKINS[charId] = def; }

/** Load one skin file again, past the module cache. For the tools and for hot reload. */
export async function reloadSkin(charId, stamp = Math.round(performance.now())) {
  const mod = await import(`../skins/${charId}.js?v=${stamp}`);
  SKINS[charId] = mod.default;
  return SKINS[charId];
}
