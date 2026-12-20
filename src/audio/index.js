// Audio engine. Everything that makes a sound goes through the singleton `audio`.
//
//   audio.unlock()                      call it on any key, click or button press; cheap, so call it as often as you like
//   audio.preload(stageId?)             Promise: combat sounds, and the music and ambience of a stage. For loading screens
//   audio.handle(ev, m)                 feed every sim event and every CUE
//   audio.play(id, { x, vol, rate })    x in world units; ids that start with `ui.` take x in screen px (0..1280)
//   audio.listen(cam)                   optional, once per frame: { x, zoom } of the camera, for exact panning
//   audio.music(trackId | null)         cross-fades; remembered while the context is still locked
//   audio.ambience(stageId | null)      the same, and sets the reverb of the place
//   audio.duck(depth, ms)               depth 0..1 of music and ambience for `ms`, then a soft recovery
//   audio.setBus(name, 0..1)            'master' | 'music' | 'sfx' | 'ambience' | 'ui'. 1 on every bus is the reference mix
//   audio.pause() / audio.resume()      game pause: the fight goes silent, music moves behind a door, ui sounds stay
//
// Every call is a safe no-op in Node, without WebAudio, and before the first gesture. A hidden tab is silent by itself.
//
//   voices ─ sfx ┬──────────── gate ─┐
//                └ room (stage) ─┘   │
//   band ─── door ─ duck ─ music ────┼─ master ─ limiter ─ soft ceiling ─ speakers
//   places ─ gate ─ duck ─ ambience ─┤
//   ui ──────────────────────────────┘
import { BUS_NAMES, SETS, STAGE_SOUNDS } from './ids.js';
import { RECIPES, SoundBank } from './bank.js';
import { Director } from './director.js';
import { TOTAL, VoicePool } from './voices.js';
import { hold, roomBuffer, workshopBuffers } from './kit.js';
import { RATE, gainOf } from './dsp.js';
import { Jukebox, TRACKS } from './music/index.js';
import { Ambience } from './ambience.js';

/** The space around each stage, and how much of every fight sound it answers with (dB). */
const ROOMS = {
  none: { t60: 0.45, bright: 4500, size: 0.03, wet: -24 },
  sunspire: { t60: 0.7, bright: 5200, size: 0.05, wet: -20 },       // open sky, a few broken walls
  observatory: { t60: 1.7, bright: 4200, size: 0.09, wet: -16 },    // wet stone under half a dome
  foundry: { t60: 1.1, bright: 3200, size: 0.06, wet: -17 },        // iron halls
  lantern: { t60: 0.6, bright: 4800, size: 0.04, wet: -20 },        // cloth, wood and people
};
const LIMITER = { threshold: -7, knee: 6, ratio: 10, attack: 0.002, release: 0.16 };
/** Must be heard, whatever else is going on. */
const FIRST = new Set(['ko', 'ko.final', 'count', 'go', ...SETS.ui]);
/** Nobody misses these in a brawl. */
const SCENERY = /^(step\.|land\.soft|cling|skid|drop|swing\.)/;
const PITCH = 1 / 12, LOUDNESS = 2;       // every play differs by up to a semitone (6%) and 2 dB
const PATIENCE = 0.9;                     // seconds that a ui sound waits for the context to wake up
const HALF_SCREEN = 640;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const either = amount => (Math.random() * 2 - 1) * amount;

/** Straight up to 0.72, then a bend that ends at -0.7 dBFS. */
const ceilingCurve = () => Float32Array.from({ length: 4097 }, (_, i) => { const x = i / 2048 - 1, a = Math.abs(x); return a < 0.72 ? x : Math.sign(x) * (0.72 + 0.23 * Math.tanh((a - 0.72) / 0.23)); });
/** Level of a quiet sound after the browser's compressor, which adds make-up gain of its own. Measured, because it may differ. */
async function makeUp() {
  const ctx = new OfflineAudioContext(1, 8192, RATE), osc = ctx.createOscillator(), quiet = ctx.createGain(), c = ctx.createDynamicsCompressor();
  quiet.gain.value = 0.01; osc.frequency.value = 1000;
  for (const [k, v] of Object.entries(LIMITER)) c[k].value = v;
  osc.connect(quiet); quiet.connect(c); c.connect(ctx.destination); osc.start();
  const x = (await ctx.startRendering()).getChannelData(0).subarray(4096);
  return Math.max(...x) / 0.01;
}

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.levels = { master: 1, music: 1, sfx: 1, ambience: 1, ui: 1 };
    this.bank = new SoundBank(RECIPES);
    this.voices = new VoicePool();
    this.director = new Director(this);
    this.band = new Jukebox();
    this.places = new Ambience();
    this.rooms = {};
    this.wish = { track: null, stage: null };                 // what should be playing, whether or not it can be heard yet
    this.waiting = [];                                        // ui sounds asked for while the context wakes up
    this.view = { x: 0, half: 800, exact: false, tick: -1 };
    this.ducked = { depth: 0, until: 0 };
    this.turn = new Map();                                    // id -> variation that was played last
    this.seats = [];                                          // gain and panner pairs, reused for every voice
    this.paused = false; this.hidden = false; this.broken = false;
    this.wired = false;                                       // are the speakers connected?
    if (typeof document !== 'undefined') this._attach();
  }

  /** True once sound can come out. */
  get ready() { return this.wired && this.ctx.state === 'running'; }

  /** For the debug overlay and the tests. */
  get stats() {
    let bytes = this.bank.bytes + this.band.bytes + this.places.bank.bytes;
    for (const b of new Set([...workshopBuffers(), ...this.places.loops, ...Object.values(this.rooms)])) bytes += b.length * b.numberOfChannels * 4; // some are shared
    return { state: this.ctx?.state ?? 'locked', voices: this.voices.list.length, bytes };
  }

  // ------------------------------------------------------------------------------------------------------- life cycle
  /** Gestures can come from anywhere, and browsers may put a context to sleep again, so the listeners stay. */
  _attach() {
    const wake = () => this.unlock();
    for (const type of ['pointerdown', 'keydown', 'touchend']) globalThis.addEventListener(type, wake, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => {
      this.hidden = document.hidden;
      if (!this.ctx) return;
      if (this.hidden) this.ctx.suspend().catch(() => {}); else this.unlock();
    });
    setTimeout(() => this._warmUp(), 300);
  }

  /**
   * Make everything that does not need a context before the first gesture, in idle time, most urgent first: the first key press must
   * neither cost a frame nor be silent.
   */
  async _warmUp() {
    const calm = { calm: true }, quietly = p => p.catch(err => console.warn('Audio preparation failed:', err));
    this.curve = ceilingCurve();
    this.rooms.none = roomBuffer('none', ROOMS.none);
    this.makeUp = makeUp();
    await quietly(this.bank.prepare(SETS.ui, calm));
    if (this.wish.track) await quietly(this.band.prepare(this.wish.track, calm));
    await quietly(this.bank.prepare(SETS.combat, calm));
    await quietly(this.bank.prepare(SETS.later, calm));
  }

  /** Creating a context makes Chrome open the sound device on the spot, which can block the page for a tenth of a second and more. So it is
   *  opened without a device, and the speakers are attached in the background. Browsers without sinks ignore the option. */
  unlock() {
    if (this.ready || this.broken) return;
    if (!this.ctx) {
      const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      // Chrome does not count a gamepad button as a gesture; starting anyway would only log a warning.
      if (!Context || (globalThis.navigator?.userActivation && !navigator.userActivation.hasBeenActive)) return;
      this._open(Context);
    }
    if (this.ctx && !this.hidden) this.ctx.resume().catch(() => {});
  }

  _open(Context) {
    try { this.ctx = new Context({ latencyHint: 'interactive', sampleRate: RATE, sinkId: { type: 'none' } }); } catch { try { this.ctx = new Context(); } catch { this.broken = true; return; } }
    const speakers = this.ctx.sinkId?.type === 'none' ? this.ctx.setSinkId('') : Promise.resolve();
    speakers.catch(() => {}).then(() => { this.wired = true; if (!this.hidden) this.ctx.resume().catch(() => {}); this._wake(); }); // no device at all: stay silent, but run
    const { ctx } = this, node = (make, ...to) => { for (const t of to) make.connect(t); return make; };
    const gain = (v, ...to) => { const g = ctx.createGain(); g.gain.value = v; return node(g, ...to); };

    const ceiling = ctx.createWaveShaper();
    ceiling.curve = this.curve ?? ceilingCurve();
    ceiling.connect(ctx.destination);
    this.out = ceiling;                                        // the checker listens here
    const trim = gain(0.7, ceiling), limiter = ctx.createDynamicsCompressor();
    for (const [k, v] of Object.entries(LIMITER)) limiter[k].value = v;
    limiter.connect(trim);
    (this.makeUp ?? makeUp()).then(g => { trim.gain.value = 1 / g; }).catch(() => {});

    const bus = this.bus = { master: gain(1, limiter) };
    for (const name of BUS_NAMES) if (name !== 'master') bus[name] = gain(1, bus.master);
    for (const name of BUS_NAMES) this.setBus(name, this.levels[name]);

    this.gate = gain(1, bus.sfx);
    this.room = ctx.createConvolver();
    this.room.normalize = false;
    this.echo = gain(0, this.room);
    this.room.connect(this.gate);
    this.sfx = gain(1, this.gate, this.echo);
    this._furnish(this.wish.stage ?? 'none');
    this._stock(this.wish.stage);

    this.duckMusic = gain(1, bus.music); this.duckPlaces = gain(1, bus.ambience);
    this.door = ctx.createBiquadFilter();
    this.door.type = 'lowpass'; this.door.frequency.value = 20000; this.door.Q.value = 0.5;
    this.hall = gain(1, this.duckMusic);
    this.door.connect(this.hall);
    this.placesGate = gain(1, this.duckPlaces);
    this.band.open(ctx, this.door);
    this.places.open(ctx, this.placesGate);

    ctx.onstatechange = () => this._wake();
    setInterval(() => this._tick(), 50).unref?.();             // in Node, tests should not have to wait for this
    this.bank.prepare(SETS.ui).then(() => this._flush()).catch(() => {}); // only has to work if someone was faster than the warm-up
  }

  /** Start whatever was asked for while nothing could be heard. */
  _wake() {
    if (!this.ready) return;
    if (this.paused) this._shut(true);
    this._flush();
    this._perform();
  }

  _perform() {
    const report = err => console.warn('Audio:', err);
    this.band.play(this.wish.track).catch(report);
    this.places.play(this.wish.stage).catch(report);
  }

  _flush() {
    if (!this.ready) return;
    const now = performance.now() / 1000, list = this.waiting;
    this.waiting = [];
    for (const w of list) if (now - w.at < PATIENCE) { if (this.bank.get(w.id)) this.play(w.id, w.opts); else this.waiting.push(w); }
  }

  _tick() {
    if (!this.ready) return;
    this.director.update();
    this.places.tick();
  }

  /**
   * Make sure a match can start without a gap: renders at full speed what is still missing.
   * @param {string} [stageId]  Also prepare the music and the ambience of this stage
   */
  async preload(stageId) {
    const jobs = [this.bank.prepare([...SETS.ui, ...SETS.combat, ...(STAGE_SOUNDS[stageId] ?? [])])];
    if (TRACKS[stageId]) jobs.push(this.band.prepare(stageId));
    if (ROOMS[stageId]) jobs.push(this.places.prepare(stageId));
    await Promise.all(jobs).catch(err => console.warn('Audio preload failed:', err));
  }

  // ----------------------------------------------------------------------------------------------------- sound effects
  /** Feed every simulation event and every CUE. */
  handle(ev, m) {
    if (m && !this.view.exact && this.view.tick !== m.tick) this._follow(m);
    this.director.handle(ev, m);
  }

  /** Without a camera: the middle of the fighters who are still in the arena, and about as much room as the camera gives them. */
  _follow(m) {
    let lo = Infinity, hi = -Infinity;
    for (const f of m.fighters ?? []) if (!f.out && f.state !== 'ko') { lo = Math.min(lo, f.x); hi = Math.max(hi, f.x); }
    if (lo > hi) return;
    this.view.tick = m.tick; this.view.x = (lo + hi) / 2; this.view.half = clamp((hi - lo) / 2 + 420, 640, 1200);
  }

  listen(cam) { this.view.x = cam.x; this.view.half = HALF_SCREEN / (cam.zoom || 1); this.view.exact = true; }

  /**
   * @param {string} id
   * @param {{ x?: number, vol?: number, rate?: number, delay?: number }} [opts]  delay in seconds
   * @returns {import('./voices.js').Voice | null}
   */
  play(id, opts = {}) {
    const recipe = RECIPES[id];
    if (!recipe) { console.warn(`Unknown sound: ${id}`); return null; }
    if (!this.ready) { // whoever comes in while the context wakes up is let in afterwards
      if (FIRST.has(id) && this.ctx && !this.hidden && this.waiting.length < 6) this.waiting.push({ id, opts, at: performance.now() / 1000 });
      return null;
    }
    const buffers = this.bank.get(id);
    if (!buffers) { this.bank.prepare([id]).catch(() => {}); return null; }
    const { x, vol = 1, rate = 1, delay = 0 } = opts, { ctx, voices } = this, start = ctx.currentTime + delay, ui = id.startsWith('ui.');
    const twin = voices.twin(id, start);
    if (twin) { twin.boost(vol); return twin; }
    const rank = FIRST.has(id) ? 2 : SCENERY.test(id) ? 0 : 1;
    if (!voices.admit(id, rank, vol, ctx.currentTime)) return null;

    const pitch = rate * 2 ** either(recipe.tuned ? 0 : recipe.wide ? PITCH / 3 : PITCH);
    let turn = ((this.turn.get(id) ?? -1) + 1 + (Math.random() < 0.3 ? 1 : 0)) % buffers.length; // round robin that sometimes skips
    if (recipe.wide) turn &= 1;
    this.turn.set(id, turn);
    const level = vol * gainOf(either(ui ? LOUDNESS / 2 : LOUDNESS)) * (recipe.wide ? 0.67 : 1), out = ui ? this.bus.ui : this.sfx; // 0.67: the halves share their bass
    const side = x === undefined ? 0 : ui ? clamp((x - HALF_SCREEN) / HALF_SCREEN, -1, 1) * 0.5 : clamp((x - this.view.x) / this.view.half, -1, 1) * 0.75;
    const a = this._seat(buffers[turn], pitch, recipe.wide ? side - 0.7 : side, level, start, out);
    const b = recipe.wide ? this._seat(buffers[turn ^ 1], pitch, side + 0.7, level, start, out) : null;
    return voices.add({
      id, start, end: start + buffers[turn].duration / pitch, vol, rank,
      stop: (fade = 0.012) => { a.stop(fade); b?.stop(fade); },
      boost(more) { // several fighters land on the same tick: one sound, a little louder
        this.vol = Math.min(vol * 1.5, Math.hypot(this.vol, more));
        a.level(level * this.vol / vol); b?.level(level * this.vol / vol);
      },
    });
  }

  /** Play one buffer. Only the source is new: the gain and the panner come from a pool and are unplugged while nobody uses them. */
  _seat(buffer, rate, side, level, start, out) {
    const { ctx } = this, src = ctx.createBufferSource();
    let seat = this.seats.pop();
    if (!seat) {
      seat = { gain: ctx.createGain(), pan: ctx.createStereoPanner() };
      seat.gain.connect(seat.pan);
    }
    const { gain, pan } = seat;
    gain.gain.cancelScheduledValues(0);
    gain.gain.value = level;
    pan.pan.value = clamp(side, -1, 1);
    pan.connect(out);
    src.buffer = buffer;
    src.playbackRate.value = rate;
    src.connect(gain);
    src.onended = () => {
      src.onended = null;
      src.disconnect(); pan.disconnect();
      if (this.seats.length < TOTAL * 2) this.seats.push(seat);
    };
    src.start(start);
    return {
      level: v => gain.gain.setTargetAtTime(v, ctx.currentTime, 0.003),
      stop: fade => { gain.gain.setTargetAtTime(0, ctx.currentTime, fade / 3); src.stop(ctx.currentTime + fade * 2); },
    };
  }

  // ----------------------------------------------------------------------------------------------- music and ambience
  music(trackId) {
    const next = TRACKS[trackId] ? trackId : null;
    if (next !== this.wish.track && this.paused) this.resume(); // a new scene: whoever paused the last one is gone
    this.wish.track = next;
    if (this.ready) this._perform();
  }

  ambience(stageId) {
    const next = ROOMS[stageId] ? stageId : null;
    this.wish.stage = next;
    if (!this.ctx) return;
    this._furnish(next ?? 'none');
    this._stock(next);
    if (this.ready) this._perform();
  }

  _furnish(name) {
    if (this.roomName === name) return;
    this.roomName = name;
    for (const other of Object.keys(this.rooms)) if (other !== 'none' && other !== name) delete this.rooms[other];
    this.room.buffer = this.rooms[name] ??= roomBuffer(name, ROOMS[name]);
    this.echo.gain.value = gainOf(ROOMS[name].wet);
  }

  /** Sounds of this stage in, sounds of the others out. */
  _stock(stageId) {
    for (const [id, sounds] of Object.entries(STAGE_SOUNDS)) {
      if (id === stageId) this.bank.prepare(sounds, { calm: true }).catch(() => {});
      else this.bank.drop(sounds);
    }
  }

  /** Someone is on the last stock: the music closes in. Set by the events; call it yourself only to preview. */
  intensity(on) { this.band.intensity(on); }

  /** Push music and ambience down by `depth` (1 = silence) for `ms`. A weaker duck never lifts a deeper one. */
  duck(depth, ms) {
    if (!this.ready) return;
    const now = this.ctx.currentTime, until = now + ms / 1000, d = this.ducked;
    if (now < d.until && depth < d.depth && until < d.until) return;
    if (now < d.until) depth = Math.max(depth, d.depth);
    Object.assign(d, { depth, until: Math.max(until, d.until) });
    for (const { gain } of [this.duckMusic, this.duckPlaces]) {
      hold(gain, now);
      gain.setTargetAtTime(1 - clamp(depth, 0, 1), now, 0.014);
      gain.setTargetAtTime(1, d.until, depth > 0.6 ? 0.32 : 0.12);
    }
  }

  setBus(name, value) {
    if (!BUS_NAMES.includes(name)) return;
    const v = this.levels[name] = clamp(+value || 0, 0, 1);
    this.bus?.[name].gain.setTargetAtTime(v * v, this.ctx.currentTime, 0.015); // squared: half way sounds half as loud
  }

  pause() { if (!this.paused) { this.paused = true; if (this.ctx) this._shut(true); } }
  resume() { if (this.paused) { this.paused = false; if (this.ctx) this._shut(false); } }

  /** Close or open the door between the player and the fight. */
  _shut(closed) {
    const now = this.ctx.currentTime, move = (param, v, s) => { hold(param, now); param.setTargetAtTime(v, now, s); };
    move(this.gate.gain, closed ? 0 : 1, closed ? 0.02 : 0.05);
    move(this.placesGate.gain, closed ? 0.25 : 1, 0.1);
    move(this.door.frequency, closed ? 480 : 20000, closed ? 0.08 : 0.16);
    move(this.hall.gain, closed ? 0.5 : 1, 0.1);
  }
}

export const audio = new AudioEngine();
