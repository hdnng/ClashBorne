// Turns recipes into playable buffers. Each sound is rendered once, in 2 to 4 variations, through an OfflineAudioContext
// on the browser's own audio threads; the main thread only builds graphs and masters the result.
import { RATE, master, seedOf } from './dsp.js';
import { Kit, tidy, toBuffer } from './kit.js';
import { Rng } from '../sim/rng.js';
import { MOVEMENT } from './recipes/movement.js';
import { SWINGS } from './recipes/swings.js';
import { HITS } from './recipes/hits.js';
import { ITEMS } from './recipes/items.js';
import { MOMENTS } from './recipes/moments.js';
import { ELEMENTS } from './recipes/elements.js';
import { UI } from './recipes/ui.js';

/**
 * @typedef {Object} Recipe
 * @property {number} n         Variations
 * @property {number | ((v: number) => number)} dur   Longest possible length in seconds; silence at the end is cut off
 * @property {number} level     Loudness in LUFS over the loudest 125 ms. This is the mix: nothing else sets the level of a sound
 * @property {boolean} [wide]   Big moments: variations are played in pairs, one left and one right. Their noise differs and
 *                              their weight does not, so the pair is as wide as a stereo buffer for half the memory
 * @property {boolean} [tuned]  Has a pitch that must fit the music: no random detuning
 * @property {(k: Kit, v: number) => void} draw   Stacks the layers
 */
/** @type {Object<string, Recipe>} */
export const RECIPES = { ...MOVEMENT, ...SWINGS, ...HITS, ...ITEMS, ...MOMENTS, ...ELEMENTS, ...UI };

/** Sounds rendered side by side in one go. A calm portion takes the main thread a few milliseconds to build. */
const PORTION = 8, CALM_PORTION = 2;
/** Renders at the same time when someone is waiting. Each has a browser thread of its own. */
const LANES = Math.min(4, Math.max(2, (globalThis.navigator?.hardwareConcurrency ?? 4) >> 1));
const breathe = () => new Promise(done => {
  if (globalThis.requestIdleCallback) requestIdleCallback(done, { timeout: 200 }); else setTimeout(done, 20);
});
/** Lanes at work in all banks together. The workshop is tidied when the last one goes home. */
let atWork = 0;
const lengthOf = (recipe, v) => (typeof recipe.dur === 'function' ? recipe.dur(v) : recipe.dur);

/** Render one graph per job side by side in one offline context, each on its own channel. Returns the raw samples per job. */
async function renderJobs(jobs) {
  const seconds = Math.max(...jobs.map(j => lengthOf(j.recipe, j.v)));
  const ctx = new OfflineAudioContext(jobs.length, Math.ceil(seconds * RATE), RATE);
  const merger = ctx.createChannelMerger(jobs.length);
  merger.connect(ctx.destination);
  jobs.forEach(({ id, v, recipe }, i) => {
    const out = ctx.createBiquadFilter(); // keeps DC and inaudible sway out of every sound
    out.type = 'highpass'; out.frequency.value = 24; out.Q.value = 0.6;
    out.connect(merger, 0, i);
    recipe.draw(new Kit(ctx, out, new Rng(seedOf(`${id}#${v}`)), v), v);
  });
  const sheet = await ctx.startRendering();
  return jobs.map((_, i) => sheet.getChannelData(i));
}

export class SoundBank {
  /**
   * @param {Object<string, Recipe>} recipes
   * @param {(raw: Float32Array, recipe: Recipe, v: number) => any} [finish]  What to keep of a rendered variation; by default a mastered AudioBuffer
   */
  constructor(recipes = RECIPES, finish = (raw, recipe) => toBuffer(master([raw], recipe.level))) {
    this.recipes = recipes; this.finish = finish;
    /** @type {Map<string, any[]>} */
    this.buffers = new Map();
    this.pending = new Map();   // id -> { ready, left, list, done, fail, unwanted }
    this.queue = [];            // portions: arrays of jobs
    this.lanes = 0;
    this.urgent = 0;            // callers that are waiting without patience
  }

  get(id) { return this.buffers.get(id); }

  get bytes() {
    let n = 0;
    for (const list of this.buffers.values()) for (const b of list) n += ((b.data ?? b).length ?? 0) * 4;
    return n;
  }

  /**
   * Render everything in `ids` that is not there yet. Resolves when all of it can be played.
   * @param {string[]} ids
   * @param {{ calm?: boolean }} [o]  calm: small portions in idle time, so that menus and matches stay smooth. A later call
   *   without it speeds up whatever is still waiting.
   */
  async prepare(ids, { calm = false } = {}) {
    if (!globalThis.OfflineAudioContext || ids.every(id => this.buffers.has(id))) return;
    const jobs = [];
    for (const id of ids) {
      if (this.buffers.has(id)) continue;
      if (this.pending.has(id)) { this.pending.get(id).unwanted = false; continue; }
      const recipe = this.recipes[id], entry = { left: recipe.n, list: new Array(recipe.n) };
      entry.ready = new Promise((done, fail) => Object.assign(entry, { done, fail }));
      entry.ready.catch(() => {}); // whoever waits for it hears about the failure below
      this.pending.set(id, entry);
      for (let v = 0; v < recipe.n; v++) jobs.push({ id, v, recipe });
    }
    if (!calm) jobs.sort((a, b) => lengthOf(a.recipe, a.v) - lengthOf(b.recipe, b.v)); // similar lengths share a context, so that none waits for one long tail
    const size = calm ? CALM_PORTION : PORTION, portions = [];
    for (let i = 0; i < jobs.length; i += size) portions.push(jobs.slice(i, i + size));
    if (calm) this.queue.push(...portions); else { this.queue.unshift(...portions); this.urgent++; }
    for (let i = this.lanes; i < (this.urgent ? LANES : 1) && i < this.queue.length; i++) this._lane();
    try { await Promise.all(ids.map(id => this.pending.get(id)?.ready)); } finally { if (!calm) this.urgent--; }
  }

  async _lane() {
    this.lanes++; atWork++;
    while (this.queue.length) {
      if (!this.urgent) await breathe();
      const jobs = this.queue.shift();
      if (!jobs) break;
      try {
        const raw = await renderJobs(jobs);
        for (let i = 0; i < jobs.length; i++) {
          if (!this.urgent) await breathe();
          this._store(jobs[i], raw[i]);
        }
      } catch (err) { for (const { id } of jobs) { this.pending.get(id)?.fail(err); this.pending.delete(id); } }
    }
    this.lanes--;
    if (--atWork === 0) tidy();
  }

  _store({ id, v, recipe }, raw) {
    const entry = this.pending.get(id);
    if (!entry) return;
    entry.list[v] = this.finish(raw, recipe, v);
    if (--entry.left) return;
    if (!entry.unwanted) this.buffers.set(id, entry.list);
    this.pending.delete(id);
    entry.done();
  }

  /** Forget sounds that are not needed for now. They are made again when somebody asks. */
  drop(ids) { for (const id of ids) { this.buffers.delete(id); if (this.pending.has(id)) this.pending.get(id).unwanted = true; } }
}
