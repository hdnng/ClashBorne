// The clip library: finds the clip for a character, a weapon and a name, compiles it on first use and keeps it.
//
// A clip file exports an object of clips by name. The file decides who owns them:
//   clips/common.js   everybody             { idle, walk, run, hurtLight, ... }
//   clips/blade.js    everybody who holds a blade    { nlight, slight, ..., hold, holdRun?, holdAir? }
//   clips/sorrel.js   Sorrel only           { idle, 'blade.nsig', 'bow.hold', ... } plus the exports `body` and `style`
// Lookup, first match wins: sorrel 'blade.name', sorrel 'name', blade 'name', common 'blade.name', common 'name'.
import { compileClip } from './clip.js';
import { DEFAULT_STYLE, compileGait } from './gait.js';
import { STANDARD_BODY, makeBody } from './body.js';
import * as common from './clips/common.js';
import * as unarmed from './clips/unarmed.js';
import * as blade from './clips/blade.js';
import * as hammer from './clips/hammer.js';
import * as lance from './clips/lance.js';
import * as fists from './clips/fists.js';
import * as bow from './clips/bow.js';
import * as scythe from './clips/scythe.js';
import * as brannoc from './clips/brannoc.js';
import * as sorrel from './clips/sorrel.js';
import * as maelis from './clips/maelis.js';
import * as veyra from './clips/veyra.js';
import * as tavi from './clips/tavi.js';
import * as oriane from './clips/oriane.js';
import * as mannequin from './clips/mannequin.js';

const WEAPON_FILES = ['unarmed', 'blade', 'hammer', 'lance', 'fists', 'bow', 'scythe'];
const files = { common, unarmed, blade, hammer, lance, fists, bow, scythe, brannoc, sorrel, maelis, veyra, tavi, oriane, mannequin };

/** Clips every fighter needs with every loadout, besides the 11 attack slots. */
export const REQUIRED_CLIPS = Object.freeze(['idle', 'walk', 'run', 'dash', 'skid', 'jumpStart', 'jumpRise', 'airJump', 'apex', 'fall', 'fastFall', 'land', 'wallCling',
  'wallJump', 'dodgeSpot', 'dodgeDir', 'hurtLight', 'hurtHeavy', 'tumble', 'ko', 'respawn', 'taunt', 'victory', 'defeat', 'pickup', 'throw', 'intro']);

let cache = new Map(), bodies = new Map(), styles = new Map(), problems = [];
/** Goes up whenever clips were loaded again, so that running animators drop what they remember. */
export const library = { version: 0 };

const own = (file, name) => { const set = files[file]?.default; return set && Object.hasOwn(set, name) ? set[name] : null; };

/** Where a clip comes from: [file, key] or null. */
export function findClip(charId, weapon, name) {
  if (charId) {
    if (own(charId, `${weapon}.${name}`)) return [charId, `${weapon}.${name}`];
    if (own(charId, name)) return [charId, name];
  }
  if (weapon && own(weapon, name)) return [weapon, name];
  if (weapon && own('common', `${weapon}.${name}`)) return ['common', `${weapon}.${name}`];
  return own('common', name) ? ['common', name] : null;
}

/** @returns {import('./clip.js').Clip|import('./gait.js').Gait|null} Compiled clip, or null when nobody defines it (or it is broken, see clipProblems) */
export function getClip(charId, weapon, name) {
  const at = `${charId ?? ''}|${weapon ?? ''}|${name}`;
  let clip = cache.get(at);
  if (clip !== undefined) return clip;
  const where = findClip(charId, weapon, name);
  clip = where ? load(...where) : null;
  cache.set(at, clip);
  return clip;
}

function load(file, key) {
  const id = file === 'common' ? key : `${file}.${key}`, at = `#${file}/${key}`; // not the id: common 'bow.hold' and bow 'hold' share theirs
  if (cache.has(at)) return cache.get(at);
  let clip = null;
  try {
    const raw = files[file].default[key];
    clip = raw.kind === 'gait' ? compileGait(raw, id) : compileClip(raw, id);
    clip.weapon = WEAPON_FILES.includes(file) || WEAPON_FILES.includes(key.split('.')[0]);
  } catch (err) { problems.push(err.message); }
  cache.set(at, clip);
  return clip;
}

/** Proportions of a character. null = the standard body, which is what shared hitboxes are baked with. */
export function bodyOf(charId) {
  if (!charId) return STANDARD_BODY;
  if (!bodies.has(charId)) bodies.set(charId, files[charId]?.body ? makeBody(files[charId].body) : STANDARD_BODY);
  return bodies.get(charId);
}

/** Gait style of a character, see gait.js. */
export function styleOf(charId) {
  if (!charId) return DEFAULT_STYLE;
  if (!styles.has(charId)) styles.set(charId, { ...DEFAULT_STYLE, ...files[charId]?.style });
  return styles.get(charId);
}

/** Compile everything. Returns a list of error messages, empty when all clips are valid. */
export function clipProblems() {
  for (const file in files) for (const key in files[file].default ?? {}) load(file, key);
  return [...new Set(problems)];
}

/** Every clip that exists, as [file, key]. */
export const allClips = () => Object.keys(files).flatMap(file => Object.keys(files[file].default ?? {}).map(key => [file, key]));

/** Required clips and attack slots that nobody defines for this loadout. */
export function missingClips(charId, weapon, slots) { return [...REQUIRED_CLIPS, ...slots].filter(n => !getClip(charId, weapon, n)); }

/** Load the clip files again, past the module cache. For hot reload in Training and for the tools. */
export async function reloadClips(stamp = Math.round(performance.now())) {
  const names = Object.keys(files), list = await Promise.all(names.map(n => import(`./clips/${n}.js?v=${stamp}`)));
  names.forEach((n, i) => { files[n] = list[i]; });
  cache = new Map(); bodies = new Map(); styles = new Map(); problems = []; library.version++;
}
