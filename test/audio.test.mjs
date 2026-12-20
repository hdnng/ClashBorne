// Audio without ears and without a browser: ids, recipes, scores, the band, voices, event mapping, and a fake WebAudio with a
// virtual clock that runs the whole engine through a long match. What it sounds like is checked by tools/audio-check.mjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, describe, test } from 'node:test';
import { AMBIENCE_IDS, ELEMENTS, SETS, SFX_IDS, STAGE_SOUNDS, STRIKERS, SURFACES, TRACK_IDS } from '../src/audio/ids.js';
import { RECIPES } from '../src/audio/bank.js';
import { PLACES } from '../src/audio/recipes/places.js';
import * as dsp from '../src/audio/dsp.js';
import { Director } from '../src/audio/director.js';
import { MERGE, PER_SOUND, TOTAL, VoicePool } from '../src/audio/voices.js';
import { AudioEngine, audio } from '../src/audio/index.js';
import { TRACKS, renderExcerpt, samplesOf, scoreOf } from '../src/audio/music/index.js';
import { STEPS, chord, melody, midi, section, tune, voicing } from '../src/audio/music/score.js';
import { ROW, Synth, pack } from '../src/audio/music/synth.js';
import { EV } from '../src/sim/events.js';
import { Rng } from '../src/sim/rng.js';
import { getStage } from '../src/data/stages/index.js';

const TAU = Math.PI * 2;

/**
 * Just enough WebAudio for the engine, on a clock that only moves when a test says so. It counts which nodes are plugged in, ends
 * sources when their time has come, and is strict about the mistakes that browsers punish: non-finite parameters, starting twice,
 * stopping what never started.
 */
function fakeWebAudio() {
  const world = { contexts: [], plugged: new Map(), posts: [], sinks: [] };
  class Param {
    constructor(v) { this.v = v; this.automationRate = 'a-rate'; }
    get value() { return this.v; }
    set value(v) { assert.ok(Number.isFinite(v), 'an AudioParam got a non-finite value'); this.v = v; }
    to(v, t) { assert.ok(Number.isFinite(t), 'an AudioParam got a non-finite time'); this.value = v; return this; }
    setValueAtTime(v, t) { return this.to(v, t); }
    linearRampToValueAtTime(v, t) { return this.to(v, t); }
    exponentialRampToValueAtTime(v, t) { assert.ok(v > 0); return this.to(v, t); }
    setTargetAtTime(v, t, tau) { assert.ok(tau > 0); return this.to(v, t); }
    setValueCurveAtTime(c, t, d) { assert.ok(d > 0); return this.to(c.at(-1), t); }
    cancelScheduledValues() { return this; }
  }
  class FakeNode {
    constructor(ctx, params = {}) { this.ctx = ctx; this.outs = new Set(); ctx.created++; for (const [k, v] of Object.entries(params)) this[k] = new Param(v); }
    connect(to) { this.outs.add(to); world.plugged.set(this, true); return to; }
    disconnect(to) { if (to) this.outs.delete(to); else this.outs.clear(); if (!this.outs.size) world.plugged.delete(this); }
  }
  class Source extends FakeNode {
    start(t = 0) {
      assert.ok(!this.started && Number.isFinite(t), 'start() twice, or at no time at all');
      this.started = true;
      this.end = this.loop ? Infinity : Math.max(t, this.ctx.currentTime) + (this.buffer?.duration ?? 1e9) / this.playbackRate.value;
      this.ctx.sources.add(this);
    }
    stop(t = 0) { assert.ok(this.started, 'stop() before start()'); this.end = Math.min(this.end, Math.max(t, this.ctx.currentTime)); }
  }
  class Buffer {
    constructor({ length, numberOfChannels = 1, sampleRate = 44100 }) {
      Object.assign(this, { length, numberOfChannels, sampleRate, duration: length / sampleRate });
    }
    copyToChannel() {}
    getChannelData(c) { return this.channels[c]; }
  }
  class Context {
    constructor() { this.currentTime = 0; this.created = 0; this.sources = new Set(); this.state = 'suspended'; this.destination = new FakeNode(this); }
    createGain() { return new FakeNode(this, { gain: 1 }); }
    createStereoPanner() { return new FakeNode(this, { pan: 0 }); }
    createBiquadFilter() { return new FakeNode(this, { frequency: 350, Q: 1, gain: 0, detune: 0 }); }
    createDynamicsCompressor() { return new FakeNode(this, { threshold: -24, knee: 30, ratio: 12, attack: 0.003, release: 0.25 }); }
    createWaveShaper() { return new FakeNode(this); }
    createConvolver() { return new FakeNode(this); }
    createChannelMerger() { return new FakeNode(this); }
    createBufferSource() { return new Source(this, { playbackRate: 1, detune: 0 }); }
    createOscillator() { return new Source(this, { playbackRate: 1, frequency: 440, detune: 0 }); }
    /** Let time pass. Sources whose end has come say so. */
    run(seconds) {
      this.currentTime += seconds;
      for (const s of [...this.sources]) if (s.end <= this.currentTime) { this.sources.delete(s); s.onended?.(); }
    }
  }
  class AudioContext extends Context {
    constructor(o = {}) { super(); this.sinkId = o.sinkId ?? ''; world.contexts.push(this); world.sinks.push(this.sinkId); this.audioWorklet = { addModule: async () => {} }; }
    async setSinkId(id) { this.sinkId = id; world.sinks.push(id); }
    async resume() { if (this.state !== 'running') { this.state = 'running'; this.onstatechange?.(); } }
    async suspend() { this.state = 'suspended'; this.onstatechange?.(); }
  }
  class OfflineAudioContext extends Context {
    constructor(channels, length) { super(); this.length = length; this.channels = channels; }
    /** Something that looks like a struck object, whatever the graph says, and not longer than it has to be. */
    async startRendering() {
      const n = Math.min(this.length, 9000), b = new Buffer({ length: n, numberOfChannels: this.channels }), x = Float32Array.from({ length: n }, (_, i) => 0.4 * Math.sin(i * 0.1) * Math.exp(-i / 2500));
      b.channels = Array.from({ length: this.channels }, () => x);
      world.plugged.forEach((_, node) => { if (node.ctx === this) world.plugged.delete(node); }); // an offline graph dies with its context
      return b;
    }
  }
  class AudioWorkletNode extends FakeNode {
    constructor(ctx, name) {
      super(ctx);
      assert.equal(name, 'clashborne-band');
      this.port = { postMessage: (message, moved = []) => world.posts.push({ message, moved }) };
    }
  }
  return { world, globals: { AudioContext, OfflineAudioContext, AudioBuffer: Buffer, AudioWorkletNode, PeriodicWave: class {} } };
}

describe('ids', () => {
  /** Every id that PLAN section 7 promises, with its shorthand spelled out. */
  function promised() {
    const plan = readFileSync(new URL('../PLAN.md', import.meta.url), 'utf8');
    const text = plan.slice(plan.indexOf('**SFX ids**'), plan.indexOf('## 8.'));
    const spell = id => {
      const alt = /^(.*?)(\w+(?:\|\w+)+)$/.exec(id);
      if (alt) return alt[2].split('|').map(x => alt[1] + x).flatMap(spell);
      if (id.includes('<surface>')) return SURFACES.map(s => id.replace('<surface>', s));
      if (id.includes('<weapon>')) return STRIKERS.map(w => id.replace('<weapon>', w));
      return [id];
    };
    return [...text.matchAll(/`([^`]+)`/g)].map(m => m[1]).filter(id => id !== '<weapon>' && id !== 'unarmed').flatMap(spell);
  }

  test('every SFX id of the plan exists and has a recipe', () => {
    const ids = promised();
    assert.ok(ids.length >= 92, `found only ${ids.length} ids in the plan`);
    assert.deepEqual(ids.filter(id => !SFX_IDS.includes(id)), []);
    assert.deepEqual(SFX_IDS.filter(id => !RECIPES[id]), [], 'ids without a recipe');
    assert.deepEqual(Object.keys(RECIPES).filter(id => !SFX_IDS.includes(id)), [], 'recipes nobody can ask for');
    assert.equal(new Set(SFX_IDS).size, SFX_IDS.length);
    assert.ok(RECIPES.bounce, 'BOUNCE has its own sound');
  });

  test('2 to 4 variations each; big moments come in pairs; levels grow with strength', () => {
    for (const [id, r] of Object.entries({ ...RECIPES, ...PLACES })) {
      assert.ok(r.n >= 2 && r.n <= 4, `${id} has ${r.n} variations`);
      assert.ok(!r.wide || r.n === 2, id);
      assert.ok(r.dur > 0.05 && r.dur < 5 && r.level < -5 && r.level > -50, id);
    }
    for (const w of STRIKERS) for (const L of [1, 2]) assert.ok(RECIPES[`hit.${w}.${L + 1}`].level - RECIPES[`hit.${w}.${L}`].level >= 3);
  });

  test('the sets cover everything once', () => {
    const all = [...SETS.ui, ...SETS.combat, ...SETS.later, ...Object.values(STAGE_SOUNDS).flat()];
    assert.deepEqual([...all].sort(), [...SFX_IDS].sort());
    assert.equal(ELEMENTS.length, 11);
  });
});

describe('dsp', () => {
  const sine = (f, gain, seconds = 1) => Float32Array.from({ length: dsp.RATE * seconds }, (_, i) => gain * Math.sin(TAU * f * i / dsp.RATE));
  const rms = x => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);

  test('loudness follows BS.1770: a full-scale 997 Hz sine measures -3.01 LUFS, lows count less', () => {
    assert.ok(Math.abs(dsp.punch([sine(997, 1)]) + 3.01) < 0.02);
    assert.ok(Math.abs(dsp.punch([sine(997, 0.1)]) + 23.01) < 0.02);
    assert.ok(dsp.punch([sine(50, 1)]) < dsp.punch([sine(997, 1)]) - 1);
  });

  test('noise: equal loudness for every colour, and a seam that cannot be heard', () => {
    for (const color of ['white', 'pink', 'brown']) {
      const x = dsp.noise(color, 1, new Rng(4));
      assert.ok(Math.abs(rms(x) - 0.3) < 0.001, color);
      let step = 0;
      for (let i = 1; i < x.length; i++) step = Math.max(step, Math.abs(x[i] - x[i - 1]));
      assert.ok(Math.abs(x[0] - x.at(-1)) <= step, `${color} jumps at the seam`);
    }
  });

  test('a plucked string is in tune within 3 cents over four octaves', () => {
    for (const f of [73.42, 220, 587.33, 1174.66]) {
      const x = dsp.pluck(f, { dur: 1, decay: 2 }, new Rng(1));
      let best = 0, at = 0;
      for (let c = -20; c <= 20; c++) {
        const w = TAU * f * 2 ** (c / 1200) / dsp.RATE;
        let re = 0, im = 0;
        for (let i = 2000; i < 42000; i++) { re += x[i] * Math.cos(w * i); im += x[i] * Math.sin(w * i); }
        if (re * re + im * im > best) { best = re * re + im * im; at = c; }
      }
      assert.ok(Math.abs(at) <= 3, `${f} Hz is ${at} cents off`);
    }
  });

  test('mastering sets the loudness, keeps the ceiling, cuts silence and leaves no clicks', () => {
    const raw = new Float32Array(44100);
    for (let i = 4000; i < 20000; i++) raw[i] = 3 * Math.sin(i * 0.11) * Math.exp(-(i - 4000) / 3000);
    const [x] = dsp.master([raw], -14);
    assert.ok(Math.abs(dsp.punch([x]) + 14) < 0.3, `${dsp.punch([x])} LUFS`);
    assert.ok(dsp.peakOf([x]) <= 0.891);
    assert.ok(x.length < 22000 && Math.abs(x[0]) < 0.02 && Math.abs(x.at(-1)) < 0.001);
    assert.ok(dsp.master([new Float32Array(1000)], -14)[0].every(v => v === 0), 'silence stays silence');
  });
});

describe('scores', () => {
  test('notation', () => {
    assert.equal(midi('A4'), 69);
    assert.equal(midi('Bb3'), 58);
    assert.equal(midi('F#5'), 78);
    assert.deepEqual(chord('D/F#').tones, [2, 6, 9]);
    assert.equal(chord('D/F#').bass, 6);
    assert.throws(() => melody('A4:8 B4:4'), /Bar 1 has 12 steps/);
    assert.throws(() => chord('H7'));
    assert.deepEqual(voicing(chord('C'), 3, 60, 67).map(m => m % 12).sort((a, b) => a - b), [0, 4, 7]);
    const s = section(1, 'C', [tune('x', 'C4:4^ -:4 E4:8~')]);
    assert.deepEqual(s.events.map(e => [e.at, e.len, e.m, e.accent, e.slur]), [[0, 4, 60, true, false], [8, 8, 64, false, true]]);
  });

  test('every track: long enough, in several parts, and with a quiet one', () => {
    assert.deepEqual(Object.keys(TRACKS).sort(), [...TRACK_IDS].sort());
    for (const [id, track] of Object.entries(TRACKS)) {
      const score = scoreOf(id), loop = score.bars.length - score.loopBar;
      if (id !== 'results') {
        assert.ok(loop >= 48, `${id} repeats after ${loop} bars`);
        assert.ok(track.form.some(([name]) => name === 'quiet') && track.form.length >= 7, `${id} has no breakdown`);
      }
      for (const bar of score.bars) for (const e of bar) assert.ok(e.at >= 0 && e.at < STEPS + 0.2 && e.v > 0 && e.v <= 1 && e.len > 0 && track.channels[e.ch], `${id}: ${JSON.stringify(e)}`);
    }
  });

  test('strong and long notes of the tunes belong to the chord, or colour it on purpose', () => {
    const tunes = new Set(['brass', 'second', 'low', 'strings', 'pluck', 'pluck2', 'bell', 'whistle']);
    for (const [id, track] of Object.entries(TRACKS)) {
      for (const [name, sec] of track.form) {
        for (const e of sec.events) {
          if (!tunes.has(e.ch) || typeof e.m !== 'number' || (e.len < 4 && e.at % 8)) continue; // passing notes may do what they like
          const c = sec.chords[e.at], up = (e.m - c.root + 120) % 12, minor = c.shape[1] === 3;
          const colour = [2, 9, 10].includes(up) || (up === 11 && !minor) || (up === 5 && (minor || c.shape[1] === 5)) || (up === 6 && !minor && c.shape.length > 3);
          assert.ok(c.tones.includes(e.m % 12) || colour, `${id}, ${name}, bar ${Math.floor(e.at / STEPS) + 1}: ${e.ch} plays ${e.m} over ${c.symbol}`);
        }
      }
    }
  });

  test('the motif (down a fourth, up a sixth, and three steps home) is in every track', () => {
    for (const [id, track] of Object.entries(TRACKS)) {
      const found = track.form.some(([, sec]) => Object.keys(track.channels).some(ch => {
        const line = sec.events.filter(e => e.ch === ch && typeof e.m === 'number').map(e => e.m);
        return line.some((m, i) => {
          const [a, b, c, d] = [1, 2, 3, 4].map(k => line[i + k] - m);
          return a === -5 && b >= 3 && b <= 4 && c >= 1 && c <= 2 && d === 0;
        });
      }));
      assert.ok(found, id);
    }
  });
});

/** Short stand-ins for the rendered samples. */
function fakeSamples() {
  const map = new Map();
  for (const name of new Set(TRACK_IDS.flatMap(samplesOf))) {
    const pitches = ['pluck', 'bell', 'spic'].includes(name) ? [38, 50, 62, 74, 86] : [0, 1];
    map.set(name, pitches.map(m => ({ m, data: Float32Array.from({ length: 9000 }, (_, i) => 0.8 * Math.sin(i * 0.06) * Math.exp(-i / 2500)) })));
  }
  return map;
}

describe('the band', () => {
  const samples = fakeSamples(), energy = x => x.reduce((s, v) => s + v * v, 0);

  test('plays every track without NaN or clipping, and faster than it has to', () => {
    for (const id of TRACK_IDS) {
      const t0 = performance.now(), [l, r] = renderExcerpt(id, { samples, bar: 2, seconds: 8, last: true }), ms = performance.now() - t0;
      let peak = 0;
      for (const x of [l, r]) for (const v of x) { if (!Number.isFinite(v)) assert.fail(`${id}: ${v}`); peak = Math.max(peak, Math.abs(v)); }
      assert.ok(peak < 0.966 && energy(l) / l.length > 1e-4, `${id}: peak ${peak}`);
      assert.ok(ms < 8000 * 0.6, `${id} needs ${(ms / 80).toFixed(0)}% of the time it has`); // about 5% on an idle machine
    }
  });

  test('starts every note on time and loops at the loop point', () => {
    const synth = new Synth(44100, new Map()), rows = Float32Array.from([0, 0, 69, 2, 1, 0, 8, 0, 69, 2, 1, 0]);
    synth.play({ channels: [{ kind: 'organ' }], drums: [], rows, count: 2, stepTime: 0.05, steps: 16, loop: 8, level: 0, air: 0 });
    const L = new Float32Array(128), R = new Float32Array(128), starts = [];
    let quiet = 1e9, most = 0;
    for (let b = 0; b < 1700; b++) {
      synth.process(L, R);
      most = Math.max(most, synth.alive);
      for (let i = 0; i < 128; i++) if (Math.abs(L[i]) < 1e-3) quiet++; else { if (quiet > 2000) starts.push((b * 128 + i) / 44100); quiet = 0; }
    }
    // Written at steps 0 and 8 of 16; after the first pass only the second half repeats: 0, 0.4, 0.8, 1.2 ... seconds.
    assert.ok(starts.length >= 10, `${starts.length} notes heard`);
    starts.slice(0, 10).forEach((t, i) => assert.ok(Math.abs(t - i * 0.4) < 0.012, `note ${i} starts at ${t.toFixed(3)} s`));
    assert.equal(most, 1, 'one note at a time, also after the loop');
  });

  test('the last-stock layer is only heard when asked for, and packing keeps every event', () => {
    const song = pack(TRACKS.foundry, scoreOf('foundry')), all = scoreOf('foundry').bars.reduce((n, b) => n + b.length, 0);
    assert.equal(song.count, all);
    assert.equal(song.rows.length, all * ROW);
    const heard = last => energy(renderExcerpt('foundry', { samples, bar: 4, seconds: 5, last, solo: ['siren'] })[0]);
    assert.ok(heard(false) < 1e-6 && heard(true) > 1, `${heard(false)} / ${heard(true)}`);
  });

  test('fades out completely and says when it is done', () => {
    const synth = new Synth(44100, samples), L = new Float32Array(128), R = new Float32Array(128);
    synth.play(pack(TRACKS.menu, scoreOf('menu')), { bar: 10 });
    for (let i = 0; i < 400; i++) synth.process(L, R);
    assert.ok(energy(L) > 0 && !synth.done);
    synth.stop(0.5);
    for (let i = 0; i < 180; i++) synth.process(L, R);
    assert.ok(synth.done && L.every(v => v === 0));
  });
});

describe('voices', () => {
  const voice = (id, start, { vol = 1, rank = 1, len = 1 } = {}) => ({ id, start, end: start + len, vol, rank, stopped: false, stop() { this.stopped = true; }, boost() {} });

  test('three per sound: the one that has faded most makes room', () => {
    const pool = new VoicePool(), v = [0, 0.2, 0.4].map(t => pool.add(voice('a', t)));
    assert.ok(pool.admit('a', 1, 1, 0.5));
    assert.deepEqual(v.map(x => x.stopped), [true, false, false]);
    assert.equal(pool.list.length, PER_SOUND - 1);
  });

  test('28 in total: steps leave before hits, and a KO is never thrown out for a step', () => {
    const pool = new VoicePool();
    for (let i = 0; i < TOTAL; i++) pool.add(voice(`s${i}`, 0, { rank: i === 7 ? 0 : 2 }));
    assert.ok(pool.admit('hit', 1, 1, 0.1));
    assert.equal(pool.list.length, TOTAL - 1);
    assert.ok(!pool.list.some(v => v.id === 's7'));
    pool.add(voice('ko', 0.1, { rank: 2 }));
    assert.equal(pool.admit('step', 0, 1, 0.1), false);
  });

  test('identical sounds in one tick merge, a tick later they do not', () => {
    const pool = new VoicePool();
    pool.add(voice('a', 1));
    assert.ok(pool.twin('a', 1 + MERGE / 2));
    assert.equal(pool.twin('a', 1 + 1 / 60), null);
    assert.equal(pool.twin('b', 1), null);
  });
});

describe('events', () => {
  /** A director with an engine that writes down what it is asked to play. */
  function listen() {
    const log = [], d = new Director({
      play(id, o = {}) {
        assert.ok(SFX_IDS.includes(id), `unknown sound ${id}`);
        log.push({ id, ...o });
        return { stop: () => log.push({ id: `stop ${id}` }) };
      },
      duck: (depth, ms) => log.push({ id: 'duck', depth, ms }),
      intensity: on => log.push({ id: 'intensity', on }),
    });
    return { d, log, hear(ev, m = null) { log.length = 0; d.handle(ev, m); return log.map(l => l.id); } };
  }
  const hit = o => ({ type: EV.HIT, attacker: 0, victim: 1, moveId: 'x', weapon: 'blade', slot: 'nlight', source: 'move', x: 10, y: 0, dmg: 10, hitstop: 6, strength: 1, ...o });
  const match = { tick: 1, phase: 'play', config: { stocks: 3 }, fighters: [] };

  test('every event type of the contract can be handled, with and without a match', () => {
    const { d } = listen();
    for (const type of Object.keys(EV)) for (const m of [null, match]) assert.doesNotThrow(() => d.handle({ type, id: 0, victim: 1, x: 0, y: 0 }, m), type);
  });

  test('hits know weapon and strength, and grow with damage', () => {
    const { hear, log } = listen();
    for (const w of STRIKERS) for (const s of [0, 1, 2, 3]) assert.ok(hear(hit({ weapon: w, strength: s })).includes(`hit.${w}.${Math.max(1, s)}`));
    hear(hit({ dmg: 5 }));
    const light = log[0];
    hear(hit({ dmg: 24 }));
    assert.ok(log[0].vol > light.vol && log[0].rate < light.rate);
    assert.deepEqual(hear(hit({ strength: 3 })), ['hit.blade.3', 'duck', 'swing.hammer']);
    assert.ok(log[2].delay > 0.05, 'the victim flies off when the freeze ends');
    assert.ok(hear(hit({ source: 'projectile', weapon: 'bow' })).includes('arrow.hit'));
    assert.ok(hear(hit({ source: 'gadget', weapon: 'bomb' })).includes('hit.unarmed.1'));
  });

  test('swings, landings, footsteps and bounces', () => {
    const { hear, log } = listen(), swing = (weapon, slot) => hear({ type: EV.SWING, id: 0, moveId: `${weapon}.${slot}`, weapon, slot, x: 0 });
    assert.deepEqual(swing('lance', 'slight'), ['swing.lance']);
    assert.deepEqual(swing('lance', 'nsig'), ['swing.lance.heavy']);
    assert.deepEqual(swing('fists', 'gpound'), ['swing.fists.heavy']);
    assert.deepEqual(hear({ type: EV.LAND, id: 0, x: 0, speed: 8, surface: 'wood' }), ['land.soft', 'step.wood']);
    assert.deepEqual(hear({ type: EV.LAND, id: 0, x: 0, speed: 20, surface: 'metal' }), ['land.hard', 'step.metal']);
    assert.deepEqual(hear({ type: EV.CUE, id: 0, cue: 'footstep', surface: 'grass', speed: 9, x: 0 }), ['step.grass']);
    assert.deepEqual(hear({ type: EV.BOUNCE, id: 0, x: 0, speed: 8, surface: 'stone' }), ['bounce', 'step.stone']);
    const soft = log[0];
    hear({ type: EV.BOUNCE, id: 0, x: 0, speed: 50, surface: 'stone' });
    assert.ok(log[0].vol > soft.vol && log[0].rate < soft.rate, 'louder and lower with speed');
  });

  test('a charge builds up until it is released or beaten out of the fighter', () => {
    const { hear } = listen(), start = () => hear({ type: EV.CHARGE, id: 1, stage: 'start', x: 0 });
    assert.deepEqual(start(), ['charge.start']);
    assert.ok(hear({ type: EV.SWING, id: 1, weapon: 'bow', slot: 'nsig', moveId: 'x', x: 0 }).includes('stop charge.start'));
    start();
    assert.ok(hear(hit({})).includes('stop charge.start'));
    assert.ok(!hear(hit({})).includes('stop charge.start'), 'only once');
  });

  test('a signature has its element once: where the clip says so, else on the first active tick', () => {
    const { hear } = listen(), move = { id: 0, moveId: 'tavi.fists.nsig', weapon: 'fists', slot: 'nsig', x: 0 };
    const attack = () => hear({ type: EV.ATTACK, ...move }), swing = () => hear({ type: EV.SWING, ...move }), cue = name => hear({ type: EV.CUE, id: 0, cue: 'sfx', name, x: 0 });
    attack();
    assert.deepEqual(swing(), ['swing.fists.heavy', 'sig.thunder']);
    assert.deepEqual(cue('sig.thunder'), [], 'this one was heard already');
    assert.deepEqual(cue('sig.thunder'), ['sig.thunder'], 'a second bolt is a second bolt');
    attack();
    assert.deepEqual(swing(), ['swing.fists.heavy'], 'from now on the clip decides');
    assert.deepEqual(cue('sig.thunder'), ['sig.thunder']);
    assert.deepEqual(cue('no.such.sound'), []);
  });

  test('a clip and an event that ask for the same sound get it once; a flurry from one clip stays a flurry', () => {
    const { hear } = listen(), at = tick => ({ ...match, tick }), cue = (name, t) => hear({ type: EV.CUE, id: 2, cue: 'sfx', name, x: 0 }, at(t));
    const swing = (slot, t, id = 2) => hear({ type: EV.SWING, id, moveId: 'blade.x', weapon: 'blade', slot, x: 0 }, at(t));
    assert.deepEqual(cue('swing.blade', 100), ['swing.blade']);
    assert.deepEqual(swing('nlight', 101), [], 'the clip was first');
    assert.deepEqual(swing('nlight', 101, 3), ['swing.blade'], 'somebody else');
    assert.deepEqual(swing('nsig', 200), ['swing.blade.heavy']);
    assert.deepEqual(cue('swing.blade', 201), [], 'the event was first');
    for (const t of [300, 304, 308]) assert.deepEqual(cue('swing.blade', t), ['swing.blade']);
    assert.deepEqual(swing('nlight', 340), ['swing.blade'], 'long enough ago');
  });

  test('knock-outs duck the world, the last one is grander, and the last stock tightens the music', () => {
    const { hear, log } = listen();
    assert.deepEqual(hear({ type: EV.KO, id: 0, x: 0, last: false }, match), ['duck', 'ko']);
    assert.deepEqual(hear({ type: EV.KO, id: 0, x: 0, last: true }, { ...match, phase: 'finish' }), ['duck', 'ko.final']);
    assert.deepEqual(hear({ type: EV.STOCK_LOST, id: 0, stocksLeft: 2 }, match), []);
    assert.deepEqual(hear({ type: EV.STOCK_LOST, id: 0, stocksLeft: 1 }, match), ['intensity']);
    hear({ type: EV.MATCH_START }, match);
    assert.equal(log[0].on, false);
    hear({ type: EV.MATCH_START }, { ...match, config: { stocks: 1 } });
    assert.equal(log[0].on, true);
  });

  test('gadgets, countdown and gust', () => {
    const { hear, log } = listen(), g = (what, phase) => hear({ type: EV.GADGET, uid: 9, what, phase, x: 0 });
    assert.deepEqual(g('bomb', 'stick'), ['bomb.stick']);
    const rates = [1, 2, 3].map(() => { g('bomb', 'tick'); return log[0].rate; });
    assert.ok(rates[0] < rates[1] && rates[1] < rates[2], 'the fuse gets nervous');
    assert.ok(g('bomb', 'explode').includes('bomb.boom'));
    assert.deepEqual(g('orb', 'bounce'), ['orb.bounce']);
    assert.deepEqual(g('mine', 'arm'), ['mine.arm']);
    assert.deepEqual(g('mine', 'trigger'), ['mine.snap']);
    assert.deepEqual(g('mine', 'explode'), []);
    assert.deepEqual(hear({ type: EV.COUNTDOWN, n: 2 }), ['count']);
    assert.deepEqual(hear({ type: EV.COUNTDOWN, n: 0 }), ['go']);
    assert.deepEqual(hear({ type: EV.STAGE, name: 'gust', phase: 'warn' }), ['gust.warn']);
    assert.deepEqual(hear({ type: EV.STAGE, name: 'gust', phase: 'start' }), ['gust']);
  });

  test('the bridge is rebuilt by the clock of the match, so that the last plank locks when it is solid', () => {
    const { d, log } = listen(), data = getStage('lantern'), stage = { vars: {}, platforms: data.platforms.map(p => ({ ...p })) }, rng = new Rng(3);
    const m = { tick: 0 }, at = {};
    while (!at.solid && m.tick < 4000) {
      m.tick++;
      data.step(stage, m.tick, rng, (type, ev) => { if (ev.phase === 'end') at.solid = m.tick; d.handle({ type, ...ev }, m); });
      d.update();
      for (const { id } of log.splice(0)) if (id.startsWith('bridge.')) (at[id] ??= []).push(m.tick);
    }
    assert.equal(at['bridge.fall'].length, 1);
    assert.deepEqual(at['bridge.build'], [at.solid - 152]);
  });
});

describe('engine', () => {
  test('is a silent no-op in Node and before the first gesture', async () => {
    audio.unlock();
    audio.music('menu');
    audio.ambience('foundry');
    audio.handle({ type: EV.KO, id: 0, x: 0 }, null);
    assert.equal(audio.play('hit.blade.3', { x: 10 }), null);
    audio.duck(0.5, 100);
    audio.setBus('music', 0.5);
    audio.pause();
    audio.resume();
    audio.listen({ x: 0, y: 0, zoom: 1 });
    await audio.preload('sunspire');
    assert.equal(audio.ready, false);
    assert.equal(audio.levels.music, 0.5);
    audio.music(null);
    audio.ambience(null);
    audio.setBus('music', 1);
  });

  describe('on a fake WebAudio with a virtual clock', () => {
    const saved = {}, { world, globals } = fakeWebAudio(), settle = async () => { for (let i = 0; i < 80; i++) await new Promise(r => setImmediate(r)); };
    let a, ctx;
    before(async () => {
      for (const [k, v] of Object.entries(globals)) { saved[k] = globalThis[k]; globalThis[k] = v; }
      a = new AudioEngine();
      a.music('sunspire');
      a.ambience('sunspire');
      a.unlock();
      ctx = world.contexts[0];
      await a.preload('sunspire');
      await settle();
    });
    after(() => { for (const [k, v] of Object.entries(saved)) if (v === undefined) delete globalThis[k]; else globalThis[k] = v; });

    test('opens without touching the sound device, attaches the speakers, and starts what was asked for', () => {
      assert.equal(world.contexts.length, 1);
      assert.deepEqual(world.sinks, [{ type: 'none' }, '']);
      assert.ok(a.ready);
      const start = world.posts.find(p => p.message.song);
      assert.ok(start, 'the track that was wished for before the gesture plays now');
      assert.ok(start.moved.length > 10, 'samples and score are moved, not copied');
      assert.ok(a.places.place, 'and so does the ambience');
      assert.ok(SETS.combat.every(id => a.bank.get(id)), 'the combat set is ready');
    });

    test('two sounds of one kind in one tick are one, and no more than three play at once', () => {
      ctx.run(5);
      a.play('land.hard');
      a.play('land.hard');
      assert.equal(a.stats.voices, 1);
      for (let i = 0; i < 6; i++) { ctx.run(0.03); a.play('land.hard'); }
      assert.equal(a.stats.voices, PER_SOUND);
      ctx.run(5);
      a.play('jump');
      assert.equal(a.stats.voices, 1);
    });

    test('ten minutes of brawl: the graph does not grow, and there are never more than 28 voices', () => {
      const rng = new Rng(7), m = { tick: 0, phase: 'play', config: { stocks: 3 }, fighters: [0, 1, 2, 3].map(i => ({ id: i, x: i * 200 - 300, out: false, state: 'idle' })) };
      const calm = [], before = ctx.created;
      let most = 0;
      for (let minute = 0; minute < 10; minute++) {
        for (let t = 0; t < 3600; t++) {
          m.tick++;
          for (let k = rng.int(4); k > 0; k--) {
            const id = rng.int(4), x = rng.range(-800, 800), weapon = rng.pick(STRIKERS);
            a.handle(rng.pick([
              { type: EV.HIT, attacker: id, victim: (id + 1) % 4, weapon, strength: rng.int(4), dmg: rng.range(4, 30), hitstop: 8, source: 'move', x },
              { type: EV.SWING, id, weapon, slot: 'nsig', moveId: 'veyra.blade.nsig', x }, { type: EV.CHARGE, id, stage: 'start', x }, { type: EV.JUMP, kind: 'air', x },
              { type: EV.LAND, speed: rng.range(0, 26), surface: rng.pick(SURFACES), x }, { type: EV.CUE, cue: 'footstep', speed: 8, surface: 'stone', x },
              { type: EV.KO, id, x, last: false }, { type: EV.DODGE, kind: 'chase', x }, { type: EV.BOUNCE, speed: 30, surface: 'wood', x },
              { type: EV.CUE, cue: 'sfx', name: `sig.${rng.pick(ELEMENTS)}`, id, x }, { type: EV.RESPAWN, id, x },
            ]), m);
            most = Math.max(most, a.stats.voices);
          }
          ctx.run(1 / 60);
          if (t % 3 === 0) a._tick();
        }
        ctx.run(8); // let everything ring out
        calm.push(world.plugged.size);
      }
      assert.ok(most >= 12 && most <= TOTAL, `${most} voices at most`);
      assert.ok(Math.max(...calm.slice(1)) <= calm[0] + 8, `connected nodes after each minute: ${calm.join(' ')}`);
      assert.ok(a.seats.length <= TOTAL * 2);
      assert.ok(ctx.created - before > 10000, 'one source per sound, and all of them were unplugged again');
    });

    test('twenty matches with their stages, music and results leave nothing behind', async t => {
      t.mock.timers.enable({ apis: ['setTimeout'] });
      /** Wait for `done` while time goes by: calm rendering pauses between its portions. */
      const pass = async (seconds, done = () => true) => {
        for (let k = 0; k < seconds * 40 || (!done() && k < 8000); k++) { t.mock.timers.tick(25); ctx.run(0.025); if (k % 2 === 0) a._tick(); await new Promise(r => setImmediate(r)); }
        assert.ok(done(), 'still not ready');
      };
      const sizes = [];
      let last = a.band.deck;
      for (let i = 0; i < 20; i++) {
        const id = AMBIENCE_IDS[(i + 1) % 4]; // the first one is playing already
        a.music(id);
        a.ambience(id);
        a.intensity(i % 2 === 0);
        await pass(4, () => a.places.place?.layers.length >= 3 && a.band.deck !== last && a.places.id === id);
        assert.ok(world.plugged.size > 30, 'a stage with its ambience and music is playing');
        last = a.band.deck;
        a.music('results');
        a.ambience(null);
        await pass(4, () => a.places.place === null && a.band.deck !== last);
        last = a.band.deck;
        sizes.push(world.plugged.size);
      }
      assert.ok(sizes.at(-1) <= sizes[1] + 2, `connected nodes after each match: ${sizes.join(' ')}`);
    });

    test('pause silences the fight but not the interface, and a new track ends it', () => {
      a.pause();
      assert.equal(a.gate.gain.value, 0);
      assert.ok(a.door.frequency.value < 1000);
      assert.equal(a.bus.ui.gain.value, 1);
      a.music('menu');
      assert.equal(a.paused, false);
      assert.equal(a.gate.gain.value, 1);
    });

    test('a weak duck never lifts a deep one', () => {
      ctx.run(10);
      a.duck(0.9, 1000);
      ctx.run(0.1);
      a.duck(0.2, 100);
      assert.equal(a.ducked.depth, 0.9);
      ctx.run(5);
      a.duck(0.2, 100);
      assert.equal(a.ducked.depth, 0.2);
    });
  });
});
