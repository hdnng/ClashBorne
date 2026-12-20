// State hash for determinism checks: 32-bit FNV-1a over everything that can influence a later tick.
//
// It walks whatever it finds instead of a list of field names, so state that other systems add to the match, a fighter or a stage is covered
// from the day it exists. Only what provably has no influence on the future is left out.

const BASIS = 0x811c9dc5 | 0, PRIME = 0x01000193;

/** Constants, output, and what hashMatch() treats separately. */
const SKIP_MATCH = new Set(['config', 'events', 'rng', 'stage']);
/** px, py and flinch exist for the renderer, stats for the results screen. */
const SKIP_BODY = new Set(['px', 'py', 'stats', 'flinch', 'flinchDir']);

/** A byte in front of every value that is not an integer keeps types apart: '' is not 0, and [] is not {}. */
const FLOAT = 1, STRING = 2, TRUE = 3, FALSE = 4, NULL = 5, ARRAY = 6, OBJECT = 7, ABSENT = 8;

const float = new Float64Array(1), words = new Uint32Array(float.buffer);

const addByte = (h, b) => Math.imul(h ^ b, PRIME);
const addInt = (h, v) => addByte(addByte(addByte(addByte(h, v & 255), v >>> 8 & 255), v >>> 16 & 255), v >>> 24);

function addNumber(h, v) {
  const int = v | 0;
  if (int === v) return addInt(h, int); // nearly every field. -0 takes this way too and counts as 0
  float[0] = v;
  return addInt(addInt(addByte(h, FLOAT), words[0]), words[1]);
}

function addString(h, s) {
  h = addInt(h, s.length);
  for (let i = 0; i < s.length; i++) h = addByte(h, s.charCodeAt(i));
  return h;
}

function addObject(h, v) {
  if (Array.isArray(v)) {
    h = addInt(addByte(h, ARRAY), v.length);
    for (let i = 0; i < v.length; i++) h = hashValue(h, v[i]);
    return h;
  }
  // The order in which keys were added is history, not state. A sum over the entries does not depend on it.
  let sum = 0;
  for (const key in v) sum = (sum + hashValue(addString(BASIS, key), v[key])) | 0;
  return addInt(addByte(h, OBJECT), sum);
}

/**
 * Fold a plain value into the hash `h`: numbers, strings, booleans, null, arrays and nested objects. Functions count as absent.
 * @returns {number} the new hash, a signed 32-bit integer
 */
export function hashValue(h, v) {
  if (typeof v === 'number') return addNumber(h, v);
  if (typeof v === 'string') return addString(addByte(h, STRING), v);
  if (typeof v === 'boolean') return addByte(h, v ? TRUE : FALSE);
  if (v === null) return addByte(h, NULL);
  return typeof v === 'object' ? addObject(h, v) : addByte(h, ABSENT);
}

/** Fighters, items, projectiles: all members of a list have the same fields in the same order, so their names need not be hashed. */
function addBodies(h, list) {
  h = addInt(h, list.length);
  for (const body of list) {
    for (const key in body) if (!SKIP_BODY.has(key)) h = hashValue(h, body[key]);
  }
  return h;
}

/** @param {import('./match.js').Match} m @returns {number} unsigned 32-bit hash of the state after the last tick */
export function hashMatch(m) {
  const { rng, stage } = m;
  let h = addInt(addInt(addInt(addInt(BASIS, rng.a), rng.b), rng.c), rng.d);
  for (const p of stage.platforms) h = addByte(addNumber(addNumber(addNumber(h, p.x0), p.x1), p.y), p.active ? TRUE : FALSE);
  h = hashValue(addNumber(h, stage.wind), stage.vars);
  for (const key in m) {
    if (SKIP_MATCH.has(key)) continue;
    const v = m[key];
    h = key === 'fighters' || key === 'items' || key === 'projectiles' ? addBodies(h, v) : hashValue(h, v);
  }
  return h >>> 0;
}
