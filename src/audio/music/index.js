// The jukebox: one track at a time, cross-fades between two, and the last-stock layer. The music itself is made in synth.js on
// the audio thread; this side renders the samples, sends the scores and turns the knobs.
import { compile } from './score.js';
import { Synth, pack } from './synth.js';
import { createLibrary, isSample } from './samples.js';
import menu from './tracks/menu.js';
import sunspire from './tracks/sunspire.js';
import observatory from './tracks/observatory.js';
import foundry from './tracks/foundry.js';
import lantern from './tracks/lantern.js';
import results from './tracks/results.js';

export const TRACKS = { menu, sunspire, observatory, foundry, lantern, results };
const scores = new Map();
/** Compile once, on first use. */
export function scoreOf(id) {
  if (!scores.has(id)) scores.set(id, compile(TRACKS[id]));
  return scores.get(id);
}
/** Names of all samples a track needs. */
export function samplesOf(id) {
  const names = new Set(Object.values(TRACKS[id].channels).map(c => c.kind).filter(isSample));
  for (const bar of scoreOf(id).bars) for (const e of bar) if (typeof e.m === 'string') names.add(e.m);
  return [...names];
}

const BLOCK = 128;
/** Where there is no AudioWorklet (plain http on a local network) or it does not load, the same synth runs on the main thread. */
function mainThreadNode(ctx, synth) {
  const node = ctx.createScriptProcessor(1024, 0, 2);
  node.onaudioprocess = ({ outputBuffer }) => {
    const l = outputBuffer.getChannelData(0), r = outputBuffer.getChannelData(1);
    for (let i = 0; i < l.length; i += BLOCK) synth.process(l.subarray(i, i + BLOCK), r.subarray(i, i + BLOCK));
  };
  return node;
}

export class Jukebox {
  constructor() {
    Object.assign(this, { ctx: null, out: null, library: createLibrary(), id: null, deck: null, tense: false, turn: 0, module: Promise.resolve(false) });
    this.sent = new Map();        // samples that the audio thread already has: name -> bytes
  }

  /** @param {BaseAudioContext} ctx  @param {AudioNode} out */
  open(ctx, out) {
    this.ctx = ctx; this.out = out;
    this.module = ctx.audioWorklet ? ctx.audioWorklet.addModule(new URL('./worklet.js', import.meta.url)).then(() => true, () => false) : Promise.resolve(false);
  }

  get bytes() { let n = this.library.bytes; for (const b of this.sent.values()) n += b; return n; }

  /** Render the samples of a track. Works before there is a context. @param {{ calm?: boolean }} [o] */
  prepare(id, o) { return this.library.prepare(samplesOf(id).filter(n => !this.sent.has(n)), o); }

  /** Cross-fade to a track, or to silence. Asking for the track that is already playing changes nothing. */
  async play(id, { fade = 1.2 } = {}) {
    if (id === this.id) return;
    this.id = id;
    const turn = ++this.turn;
    const [worklet] = id ? await Promise.all([this.module, this.prepare(id, { calm: true })]) : [];
    if (turn !== this.turn) return; // someone changed the record while the needle was coming down
    this.deck?.stop(fade);
    this.deck = id ? { id, since: this.ctx.currentTime, ...this._spin(id, worklet) } : null;
  }

  /** Where the music is, for the sound board and the debug overlay: { id, bar, section } or null. */
  get position() {
    if (!this.deck) return null;
    const { id, since } = this.deck, { bars, step, loopBar, marks } = scoreOf(id);
    let bar = Math.floor((this.ctx.currentTime - since) / (step * 16));
    if (bar >= bars.length) bar = loopBar + (bar - loopBar) % (bars.length - loopBar);
    return { id, bar, section: marks.findLast(k => k.bar <= bar).name };
  }

  _spin(id, worklet) {
    const song = pack(TRACKS[id], scoreOf(id)), options = { fadeIn: id === 'results' ? 0.02 : 0.25 };
    if (!worklet) {
      const synth = new Synth(this.ctx.sampleRate, this.library.buffers), node = mainThreadNode(this.ctx, synth);
      synth.last = this.tense;
      synth.play(song, options);
      node.connect(this.out);
      return { last: on => { synth.last = on; }, stop: s => { synth.stop(s); setTimeout(() => { node.onaudioprocess = null; node.disconnect(); }, s * 1000 + 300); } };
    }
    const node = new AudioWorkletNode(this.ctx, 'clashborne-band', { numberOfInputs: 0, outputChannelCount: [2] });
    const fresh = samplesOf(id).filter(n => !this.sent.has(n)).map(n => [n, this.library.get(n)]), move = [song.rows.buffer];
    for (const [name, list] of fresh) { // moved to the other side, not copied
      this.sent.set(name, list.reduce((n, z) => n + z.data.byteLength, 0));
      for (const z of list) move.push(z.data.buffer);
    }
    node.port.postMessage({ samples: fresh, song, options, last: this.tense }, move);
    this.library.drop(fresh.map(([n]) => n));
    node.connect(this.out);
    return { last: on => node.port.postMessage({ last: on }), stop: s => { node.port.postMessage({ stop: s }); setTimeout(() => node.disconnect(), s * 1000 + 300); } };
  }

  /** The last-stock layer joins in with the next note. */
  intensity(on) { this.tense = on; this.deck?.last(on); }
}

/**
 * Render part of a track as fast as the machine can, without any audio context. For the checker, the sound board and tests.
 * @param {{ samples: Map<string, {m: number, data: Float32Array}[]>, bar?: number, seconds?: number, last?: boolean, solo?: string[], rate?: number }} o
 *   `solo`: only these channels
 * @returns {Float32Array[]} left and right
 */
export function renderExcerpt(id, { samples, bar = 0, seconds = 30, last = false, solo = null, rate = 44100 }) {
  const score = scoreOf(id), part = solo ? { ...score, bars: score.bars.map(b => b.filter(e => solo.includes(e.ch))) } : score;
  const synth = new Synth(rate, samples), n = Math.ceil(seconds * rate / BLOCK) * BLOCK, l = new Float32Array(n), r = new Float32Array(n);
  synth.last = last;
  synth.play(pack(TRACKS[id], part), { bar });
  for (let i = 0; i < n; i += BLOCK) {
    if (i >= n - 0.3 * rate && synth.fadeStep > 0) synth.stop(0.28);
    synth.process(l.subarray(i, i + BLOCK), r.subarray(i, i + BLOCK));
  }
  return [l, r];
}
