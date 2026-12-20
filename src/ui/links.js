// The one place where the interface borrows from systems that other people write. Everything here may be absent or may
// throw while its author is working: the interface then falls back to its own art and keeps running.
//
//   await connect()                                   once at boot; safe to call again. Every page that shows fighters or icons needs it
//   drawIcon(g, what, x, y, size, color)              weapon and gadget icons of src/render/weapons.js, centred on (x, y)
//   createActor({ charId, color, weapon, detail })    a live character for menus (src/render/fighter/actor.js), or null

import { sprites } from './draw.js';

const modules = { weapons: null, actor: null, skins: null };

async function load(name, get) {
  if (modules[name]) return false;
  try { modules[name] = await get(); } catch { modules[name] = null; }
  return !!modules[name];
}

export async function connect() {
  const news = await Promise.all([
    load('weapons', () => import('../render/weapons.js')),
    load('actor', () => import('../render/fighter/actor.js')),
    load('skins', () => import('../render/fighter/skins.js')),
  ]);
  if (news.includes(true)) sprites.clear(); // pictures made before this moment show crests and have no icons
}

/** @param {string} what  a weapon id, 'unarmed' or a gadget id. Unknown ids draw nothing. */
export function drawIcon(g, what, x, y, size, color) {
  const lib = modules.weapons;
  if (!lib?.icon || !lib.ICON_IDS?.includes(what)) return;
  g.save();
  g.translate(x, y);
  lib.icon(g, what, size, color);
  g.restore();
}

/** False while icons are not loaded yet: do not keep pictures of them. */
export const iconsReady = () => !!modules.weapons?.icon;

/** @returns {Object|null} an Actor, or null for a character without art: menus then show the crest, never a dummy */
export function createActor(options) {
  if (!modules.actor?.Actor || !modules.skins?.hasSkin(options.charId)) return null;
  try { return new modules.actor.Actor(options); } catch { return null; }
}
