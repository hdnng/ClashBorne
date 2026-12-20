// The band: sequencer, instruments, mixer, echo and hall in one class of plain DSP. It runs inside an AudioWorklet in the
// game, and directly in the checker, the sound board and the tests. There is no WebAudio in here.
//
// Why not a graph of nodes: forty notes a second with six nodes each kept a third of the audio thread and half a millisecond
// of every frame busy. Here a voice is a reused object, nothing is allocated while playing, and the main thread does nothing.
//
// Sound is made in blocks of 128 samples. Envelopes, vibrato and filters move in steps of 32 samples (0.7 ms).

const TAU = Math.PI * 2, BLOCK = 128, STEP = 32;
/** Fields per packed event: [time in steps, channel, note or drum, length in steps, velocity, flags]. */
export const ROW = 6;
export const FLAG = { last: 1, slur: 2 };
/** While the last-stock layer plays, the whole band leans in by 1.5 dB. */
const LEAN = 1.19;
const VOICES = 40, HITS = 72;
const gainOf = dB => 10 ** (dB / 20);
const ratioOf = cents => 2 ** (cents / 1200);

// ------------------------------------------------------------------------------------------------------- instruments
/**
 * Sustained instruments. Envelope times are seconds; decay and release are time constants.
 *   saws, squares   detuning of each oscillator in cents
 *   sine            level of a plain sine at the pitch
 *   wave            name of a wavetable instead of oscillators
 *   cut(f, v)       cutoff at the top of the attack; `rest` is the share of it that is left once the note stands
 *   vib             [rate, depth in cents, delay]
 *   scoop           cents below the pitch at which the note starts
 *   breath          level of the air that comes with the sound
 */
const PLAYERS = {
  /** The louder, the brighter, and every note speaks with a little bite before it settles. */
  brass: { saws: [-8, 1, 9], sine: 0, attack: 0.02, decay: 0.12, sustain: 0.82, release: 0.05, cut: (f, v) => 900 + f * 2.5 + 6200 * v * v, rest: 0.6, rise: 0.045, fall: 0.18, poles: 4, q: 0.75, vib: [5.2, 10, 0.24], scoop: -32, gain: 0.2 },
  /** Slow to start, never quite still. */
  strings: { saws: [-13, -4, 5, 12], sine: 0, attack: 0.085, decay: 0.3, sustain: 0.9, release: 0.1, cut: (f, v) => 1800 + f * 3 + 4600 * v, rest: 0.9, rise: 0.12, fall: 0.4, poles: 2, q: 0.7, vib: [5.6, 13, 0.14], scoop: -8, gain: 0.13 },
  /** Two reedy throats per note; the mouth they share is in the channel. */
  choir: { saws: [-10, 9], sine: 0, attack: 0.26, decay: 1, sustain: 1, release: 0.17, cut: () => 5200, rest: 1, rise: 0.01, fall: 1, poles: 2, q: 0.6, vib: [4.9, 12, 0.08], scoop: -14, gain: 0.16, breath: 0.05 },
  /** A sine for the floor and a filtered saw that small speakers can follow. */
  bass: { saws: [4], sine: 0.8, attack: 0.005, decay: 0.13, sustain: 0.7, release: 0.024, cut: (f, v) => 320 + 1500 * v, rest: 0.2, rise: 0.008, fall: 0.085, poles: 4, q: 1.1, vib: null, scoop: 0, gain: 0.42 },
  /** The same machine with the safety valve closed. */
  iron: { saws: [-7], squares: [8], sine: 0.8, attack: 0.004, decay: 0.12, sustain: 0.8, release: 0.018, cut: (f, v) => 800 + 2200 * v, rest: 0.3, rise: 0.006, fall: 0.07, poles: 4, q: 1.6, vib: null, scoop: 0, gain: 0.34 },
  /** Drawbars 16' 8' 5⅓' 4' 2⅔' 2' 1⅗' 1⅓' 1' in one table. */
  organ: { wave: 'organ', attack: 0.006, decay: 0.03, sustain: 0.88, release: 0.016, poles: 0, vib: null, scoop: 0, gain: 0.2 },
  /** Wet finger on the rim of a glass. */
  whistle: { wave: 'glass', attack: 0.07, decay: 0.6, sustain: 0.85, release: 0.13, poles: 0, vib: [5, 17, 0.16], scoop: -45, gain: 0.24, breath: 0.018 },
};
for (const p of Object.values(PLAYERS)) { p.saws ??= []; p.sine ??= 0; p.tune = [...p.saws, ...(p.squares ?? [])]; }
const TABLE = 2048;
const TABLES = { // harmonics of the table; the organ's table spans one cycle of the 16' pipe, an octave below the key
  organ: { octave: 0.5, harmonics: [[1, 0.5], [2, 1], [3, 0.66], [4, 0.6], [6, 0.34], [8, 0.3], [10, 0.12], [12, 0.1], [16, 0.1]] },
  glass: { octave: 1, harmonics: [[1, 1], [2, 0.15], [3, 0.07], [5, 0.02]] },
};
const tables = new Map();
function table(name) {
  if (!tables.has(name)) {
    const t = new Float32Array(TABLE + 1), { harmonics } = TABLES[name], sum = harmonics.reduce((s, [, g]) => s + g, 0);
    for (let i = 0; i <= TABLE; i++) for (const [h, g] of harmonics) t[i] += g / sum * 1.6 * Math.sin(TAU * h * i / TABLE);
    tables.set(name, t);
  }
  return tables.get(name);
}

/** How a drum kit sits in front of you: [dB, place from -1 (left) to 1 (right), hall send 0..1]. */
const DRUM_MIX = {
  kick: [0, 0, 0], kicksoft: [0, 0, 0.03], kickiron: [0, 0, 0.02], snare: [-5, 0.04, 0.14], march: [-8, 0.12, 0.2], snareiron: [-5, -0.04, 0.13], clap: [-6, 0.14, 0.16],
  rim: [-11, -0.28, 0.2], hat: [-11.5, 0.36, 0], hatopen: [-12.5, 0.36, 0.03], shaker: [-12, -0.42, 0.04], tamb: [-12.5, -0.46, 0.1], crash: [-9, -0.34, 0.1], swell: [-12, 0.22, 0.2],
  tomhi: [-7, 0.4, 0.15], tommid: [-6, 0, 0.15], tomlow: [-5, -0.4, 0.15], taiko: [-3, 0, 0.18], taikorim: [-11, 0.3, 0.16], frame: [-6, -0.16, 0.12], block: [-15, 0.45, 0.14],
  blocklow: [-14, 0.3, 0.14], anvil: [-14, 0.42, 0.2], pipe: [-11, -0.46, 0.18], drop: [-17, -0.5, 0.5], boom: [-3, 0, 0.1],
};

// ----------------------------------------------------------------------------------------------------------- filters
/** Biquad with its own memory (transposed direct form II). */
class Biquad {
  constructor(type, f, rate, q = 0.7, dB = 0) {
    const w = TAU * f / rate, c = Math.cos(w), al = Math.sin(w) / (2 * q), A = 10 ** (dB / 40);
    const [b0, b1, b2, a0, a1, a2] = type === 'highpass' ? [(1 + c) / 2, -1 - c, (1 + c) / 2, 1 + al, -2 * c, 1 - al]
      : type === 'lowpass' ? [(1 - c) / 2, 1 - c, (1 - c) / 2, 1 + al, -2 * c, 1 - al]
        : type === 'bandpass' ? [al, 0, -al, 1 + al, -2 * c, 1 - al]
          : type === 'peaking' ? [1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A]
            : [A * (A + 1 + (A - 1) * c + 2 * Math.sqrt(A) * al), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - 2 * Math.sqrt(A) * al), // high shelf
              A + 1 - (A - 1) * c + 2 * Math.sqrt(A) * al, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - 2 * Math.sqrt(A) * al];
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0; this.z1 = 0; this.z2 = 0;
  }

  run(x, n) {
    const { b0, b1, b2, a1, a2 } = this;
    let { z1, z2 } = this;
    for (let i = 0; i < n; i++) { const v = x[i], y = b0 * v + z1; z1 = b1 * v - a1 * y + z2; z2 = b2 * v - a2 * y; x[i] = y; }
    this.z1 = z1 + 1e-20; this.z2 = z2;
  }

  /** Add gain · filtered(x) to `out` and leave x alone. */
  add(x, out, gain, n) {
    const { b0, b1, b2, a1, a2 } = this;
    let { z1, z2 } = this;
    for (let i = 0; i < n; i++) { const v = x[i], y = b0 * v + z1; z1 = b1 * v - a1 * y + z2; z2 = b2 * v - a2 * y; out[i] += y * gain; }
    this.z1 = z1 + 1e-20; this.z2 = z2;
  }
}

/** Cheap, smooth saturation. */
const soft = x => { const v = x < -3 ? -3 : x > 3 ? 3 : x, s = v * v; return v * (27 + s) / (27 + 9 * s); };

// ------------------------------------------------------------------------------------------------------------- space
/** Concert hall: diffusers into eight delay lines that feed each other through a Hadamard matrix and lose their highs first. */
class Hall {
  constructor(rate, { t60 = 1.9, damp = 4800, pre = 0.018 } = {}) {
    const k = rate / 44100;
    this.pre = new Float32Array(4096); this.preAt = 0; this.preLen = Math.min(4095, Math.round(pre * rate));
    this.diff = [142, 107, 379, 277].map(n => ({ line: new Float32Array(Math.round(n * k)), at: 0 }));
    this.lines = [1129, 1367, 1559, 1801, 2053, 2311, 2543, 2837].map(n => Math.round(n * k));
    this.size = 4096;
    this.mem = this.lines.map(() => new Float32Array(this.size));
    this.fade = Float64Array.from(this.lines, n => 10 ** (-3 * n / (t60 * rate)));
    this.lp = new Float64Array(8); this.tap = new Float64Array(8);
    this.damp = 1 - Math.exp(-TAU * damp / rate);
    this.at = 0; this.lfo = 0; this.lfoStep = TAU * 0.61 / rate * BLOCK;
    this.low = new Biquad('highpass', 210, rate);
  }

  /** Reverberate `x` (mono) into L and R. */
  run(x, L, R, n) {
    this.low.run(x, n);
    const { pre, preLen, diff, mem, lines, fade, lp, tap, damp } = this, mask = this.size - 1;
    this.lfo = (this.lfo + this.lfoStep) % TAU;
    const sway = 6 + 6 * Math.sin(this.lfo), whole = sway | 0, part = sway - whole; // one line drifts, so that no note can ring
    for (let i = 0; i < n; i++) {
      pre[this.preAt & 4095] = x[i] + 1e-18;
      let s = pre[(this.preAt - preLen) & 4095];
      this.preAt++;
      for (let d = 0; d < 4; d++) {
        const a = diff[d], y = a.line[a.at], v = s - 0.62 * y;
        a.line[a.at] = v; s = y + 0.62 * v;
        if (++a.at === a.line.length) a.at = 0;
      }
      const at = this.at;
      for (let l = 0; l < 8; l++) {
        const p = at - lines[l];
        let v = mem[l][p & mask];
        if (l === 7) { const a = mem[7][(p + whole) & mask]; v = a + (mem[7][(p + whole + 1) & mask] - a) * part; }
        lp[l] += (v * fade[l] - lp[l]) * damp;
        tap[l] = lp[l];
      }
      let [a, b, c, d, e, f, g, h] = tap;
      L[i] += (a - c + e - g + 0.6 * (b - f)) * 0.68; // 0.68 gives the whole response unit energy
      R[i] += (b - d + f - h + 0.6 * (a - e)) * 0.68;
      let t = a; a += b; b = t - b; t = c; c += d; d = t - d; t = e; e += f; f = t - f; t = g; g += h; h = t - h;
      t = a; a += c; c = t - c; t = b; b += d; d = t - d; t = e; e += g; g = t - g; t = f; f += h; h = t - h;
      const w = at & mask, m = 0.35355339;
      mem[0][w] = s + (a + e) * m; mem[1][w] = s + (b + f) * m; mem[2][w] = -s + (c + g) * m; mem[3][w] = s + (d + h) * m;
      mem[4][w] = s + (a - e) * m; mem[5][w] = -s + (b - f) * m; mem[6][w] = s + (c - g) * m; mem[7][w] = s + (d - h) * m;
      this.at++;
    }
  }
}

/** Dotted-eighth ping-pong. */
class Echo {
  constructor(rate, seconds) {
    this.len = Math.round(seconds * rate);
    this.l = new Float32Array(this.len); this.r = new Float32Array(this.len); this.at = 0;
    this.lp = 0; this.k = 1 - Math.exp(-TAU * 2900 / rate);
    this.low = new Biquad('highpass', 260, rate);
  }

  run(x, L, R, n) {
    this.low.run(x, n);
    const { l, r, k, len } = this;
    for (let i = 0; i < n; i++) {
      const a = l[this.at], b = r[this.at];
      this.lp += (x[i] + b * 0.4 + 1e-18 - this.lp) * k;
      l[this.at] = this.lp; r[this.at] = a * 0.66;
      L[i] += a * 0.9 + b * 0.12; R[i] += b * 0.9 + a * 0.12;
      if (++this.at === len) this.at = 0;
    }
  }
}

// ------------------------------------------------------------------------------------------------------------ strips
/**
 * @typedef {Object} Channel
 * @property {string} kind      'drums', a sampled tone (pluck, bell, spic) or one of PLAYERS
 * @property {number} [gain]    dB
 * @property {number} [pan]     -1..1
 * @property {number} [hall]    Send level in dB; leave out for none
 * @property {number} [echo]    Send level in dB
 * @property {number} [pump]    0..1, how far every kick pushes this channel down for a moment
 * @property {boolean} [wide]   Spread by two drifting delays: one player becomes a section
 * @property {number} [hp]      High-pass in Hz
 * @property {number} [lp]      Low-pass in Hz
 * @property {Object<string, number>} [mix]  Drums only: trims in dB on top of DRUM_MIX
 */
class Strip {
  constructor(ch, rate) {
    const { kind } = ch, angle = ((ch.pan ?? 0) + 1) * Math.PI / 4;
    this.kind = kind; this.buf = new Float32Array(BLOCK); this.used = 0;       // used: blocks until this strip has rung out
    this.left = Math.cos(angle) * Math.SQRT2; this.right = Math.sin(angle) * Math.SQRT2;
    this.gain = gainOf(ch.gain ?? 0); this.hall = ch.hall === undefined ? 0 : gainOf(ch.hall); this.echo = ch.echo === undefined ? 0 : gainOf(ch.echo);
    this.pump = ch.pump ?? 0; this.depth = 0; this.duck = 1; this.hold = 0;
    this.drums = kind === 'drums';
    if (this.drums) { this.bufR = new Float32Array(BLOCK); this.send = new Float32Array(BLOCK); this.mix = ch.mix ?? {}; }
    this.drive = { brass: 1.5, bass: 1.6, iron: 5.5, organ: 1.2 }[kind] ?? 0;
    this.filters = [];
    if (kind === 'brass') this.filters.push(new Biquad('peaking', 1250, rate, 0.9, 3), new Biquad('peaking', 3100, rate, 0.8, 3));
    if (kind === 'strings') this.filters.push(new Biquad('peaking', 2700, rate, 0.8, 2.5));
    if (kind === 'iron') this.filters.push(new Biquad('peaking', 820, rate, 1.1, 4), new Biquad('lowpass', 3100, rate, 0.8));
    if (ch.hp) this.filters.push(new Biquad('highpass', ch.hp, rate));
    if (ch.lp) this.filters.push(new Biquad('lowpass', ch.lp, rate));
    this.mouth = kind === 'choir' ? [[620, 5, 1.7], [1060, 7, 1], [2650, 9, 0.5], [3400, 8, 0.4], [6800, 1.2, 0.5]].map(([f, q, g]) => ({ f: new Biquad('bandpass', f, rate, q), g })) : null;
    if (this.mouth) { this.mouth.push({ f: new Biquad('lowpass', 420, rate, 0.6), g: 0.42 }); this.air = new Float32Array(BLOCK); }
    if (ch.wide) { this.line = new Float32Array(2048); this.at = 0; this.lfo = 0; this.lfoStep = TAU * 0.67 / rate; this.base = 0.0135 * rate; this.sway = 0.0024 * rate; }
  }

  /** Mix into L, R and the two sends. */
  run(L, R, hall, echo, n, dt) {
    if (this.used <= 0) return;
    this.used--;
    // Kick ducking: down at once, hold for 55 ms, then breathe in again.
    let g0 = this.gain * this.duck;
    if (this.pump) {
      if (this.hold > 0) { this.hold -= dt; this.duck += (1 - this.depth - this.duck) * 0.32; } else this.duck += (1 - this.duck) * (1 - Math.exp(-dt / 0.085));
    }
    const step = (this.gain * this.duck - g0) / n;
    if (this.drums) {
      const { buf, bufR, send } = this;
      for (let i = 0; i < n; i++, g0 += step) { L[i] += soft(buf[i] * 1.1) * g0; R[i] += soft(bufR[i] * 1.1) * g0; hall[i] += send[i] * g0; }
      buf.fill(0); bufR.fill(0); send.fill(0);
      return;
    }
    let x = this.buf;
    if (this.mouth) { const { air } = this; air.fill(0); for (const m of this.mouth) m.f.add(x, air, m.g, n); x.set(air); }
    if (this.drive) { const a = this.drive, b = 1 / soft(a); for (let i = 0; i < n; i++) x[i] = soft(x[i] * a) * b; }
    for (const f of this.filters) f.run(x, n);
    const { left, right } = this, h = this.hall, e = this.echo;
    if (this.line) {
      const { line, base, sway } = this;
      for (let i = 0; i < n; i++, g0 += step) {
        const v = x[i] * g0;
        line[this.at & 2047] = v;
        this.lfo += this.lfoStep;
        const m = Math.sin(this.lfo) * sway, p = this.at - base - m + 4096, q = this.at - base * 1.38 + m + 4096;
        const a = p | 0, b = q | 0, l = line[a & 2047] + (line[(a + 1) & 2047] - line[a & 2047]) * (p - a), r = line[b & 2047] + (line[(b + 1) & 2047] - line[b & 2047]) * (q - b);
        this.at = (this.at + 1) & 2047;
        L[i] += (v * 0.45 + l * 0.75) * left; R[i] += (v * 0.45 + r * 0.75) * right;
        hall[i] += v * h; echo[i] += v * e;
      }
      if (this.lfo > TAU) this.lfo -= TAU;
    } else for (let i = 0; i < n; i++, g0 += step) { const v = x[i] * g0; L[i] += v * left; R[i] += v * right; hall[i] += v * h; echo[i] += v * e; }
    x.fill(0);
  }
}

// ------------------------------------------------------------------------------------------------------------ voices
const newVoice = () => ({
  on: false, p: PLAYERS.brass, strip: null, wave: null, f: 440, t: 0, len: 1, v: 1, wait: 0, gain: 0, born: 0,
  ph: new Float64Array(5), det: new Float64Array(5), cycle: 0, lfo: 0, lfoRate: 5, top: 1000, amp: 0, noise: 0, a1: 0, a2: 0, b1: 0, b2: 0,
});
const newHit = () => ({ on: false, data: null, pos: 0, rate: 1, wait: 0, strip: null, g: 0, gl: 0, gr: 0, gh: 0, born: 0 });

export class Synth {
  /**
   * @param {number} rate                                        Sample rate of the output
   * @param {Map<string, {m: number, data: Float32Array}[]>} samples  Drums (m = round robin) and pitched tones (m = midi note) at 44.1 kHz
   */
  constructor(rate, samples) {
    this.rate = rate; this.samples = samples;
    this.voices = Array.from({ length: VOICES }, newVoice);
    this.hits = Array.from({ length: HITS }, newHit);
    this.chunk = new Float32Array(STEP);
    this.hallIn = new Float32Array(BLOCK); this.echoIn = new Float32Array(BLOCK);
    this.seed = 1; this.turn = 0; this.frame = 0;
    this.last = false;             // is the last-stock layer playing?
    this.strips = []; this.rows = null;
    this.fade = 0; this.fadeStep = 0; this.done = false;
    this.env = 0; this.glue = 1; this.lean = 1;
  }

  _random() { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) | 0; return (this.seed >>> 0) / 4294967296; }

  /**
   * @param {{ channels: Channel[], drums: string[], rows: Float32Array, count: number, stepTime: number, steps: number, loop: number, level: number, air: number }} song   see pack()
   * @param {{ bar?: number, fadeIn?: number }} [o]
   */
  play(song, { bar = 0, fadeIn = 0.02 } = {}) {
    Object.assign(this, { rows: song.rows, count: song.count, steps: song.steps, loop: song.loop, drumNames: song.drums, level: gainOf(song.level) });
    this.stepFrames = song.stepTime * this.rate;
    this.strips = song.channels.map(c => new Strip(c, this.rate));
    this.hall = new Hall(this.rate); this.echo = new Echo(this.rate, song.stepTime * 3);
    this.air = [0, 1].map(() => new Biquad('shelf', 5200, this.rate, 0.7, song.air));   // the last touch of every mix
    this.frame = 0; this.zero = -bar * 16 * this.stepFrames;                  // frame at which step 0 of the form lies
    this.next = this._find(bar * 16);
    this.fade = 0; this.fadeStep = 1 / Math.max(1, fadeIn * this.rate);
    this.done = false;
  }

  _find(step) { let i = 0; while (i < this.count && this.rows[i * ROW] < step) i++; return i; }

  /** Fade out; `done` becomes true when nothing is left to hear. */
  stop(seconds) { this.fadeStep = -1 / Math.max(1, seconds * this.rate); }

  get alive() { let n = 0; for (const v of this.voices) if (v.on) n++; for (const h of this.hits) if (h.on) n++; return n; }

  // ------------------------------------------------------------------------------------------------------- sequencer
  _advance(n) {
    const { rows } = this, end = this.frame + n;
    while (rows) {
      if (this.next >= this.count) { // back to the loop point
        this.zero += (this.steps - this.loop) * this.stepFrames;
        this.next = this._find(this.loop);
        if (this.next >= this.count) return;
      }
      const r = this.next * ROW, at = this.zero + rows[r] * this.stepFrames;
      if (at >= end) return;
      this.next++;
      const flags = rows[r + 5];
      if (flags & FLAG.last && !this.last) continue;
      const wait = Math.max(0, Math.round(at - this.frame)), strip = this.strips[rows[r + 1]], v = rows[r + 4];
      if (strip.drums) this._strike(strip, this.drumNames[rows[r + 2]], v, wait);
      else if (PLAYERS[strip.kind]) this._sing(strip, rows[r + 2], rows[r + 3] * this.stepFrames / this.rate, v, wait, (flags & FLAG.slur) !== 0);
      else this._pluck(strip, rows[r + 2], v, wait);
    }
  }

  /** A free slot, or the oldest one. */
  _slot(list) {
    let oldest = list[0];
    for (const s of list) { if (!s.on) return s; if (s.born < oldest.born) oldest = s; }
    return oldest;
  }

  _strike(strip, name, v, wait) {
    const set = this.samples.get(name);
    if (!set) return;
    const [dB, side, wet] = DRUM_MIX[name], h = this._slot(this.hits), g = gainOf(dB + (strip.mix[name] ?? 0)) * v * v, a = (side + 1) * Math.PI / 4;
    h.on = true; h.data = set[this.turn++ % set.length].data; h.pos = 1; h.rate = 44100 / this.rate; h.wait = wait; h.strip = strip; h.born = this.frame;
    h.gl = g * Math.cos(a) * Math.SQRT2; h.gr = g * Math.sin(a) * Math.SQRT2; h.gh = g * wet;
    if (name.startsWith('kick')) for (const s of this.strips) if (s.pump) { s.hold = 0.055 + wait / this.rate; s.depth = s.pump * v; }
  }

  _pluck(strip, m, v, wait) {
    const set = this.samples.get(strip.kind);
    if (!set) return;
    let best = set[0];
    for (const z of set) if (Math.abs(z.m - m) < Math.abs(best.m - m)) best = z;
    const h = this._slot(this.hits);
    h.on = true; h.data = best.data; h.pos = 1; h.rate = 2 ** ((m - best.m) / 12) * 44100 / this.rate; h.wait = wait; h.strip = strip; h.born = this.frame;
    h.g = v * v;                   // velocity is felt, not measured: squared sounds even
  }

  _sing(strip, m, len, v, wait, slur) {
    const p = PLAYERS[strip.kind], n = this._slot(this.voices), { tune } = p;
    n.on = true; n.p = p; n.strip = strip; n.f = 440 * 2 ** ((m - 69) / 12); n.t = 0; n.v = v; n.wait = wait; n.born = this.frame;
    n.len = Math.max(0.03, slur ? len + 0.02 : len - 0.02);
    n.wave = p.wave ? table(p.wave) : null;
    for (let i = 0; i < tune.length; i++) { n.det[i] = ratioOf(tune[i] + (this._random() - 0.5) * 3); n.ph[i] = this._random(); }
    n.ph[4] = 0;                   // the sine, or the place in the table
    n.lfo = this._random(); n.lfoRate = p.vib ? p.vib[0] * (0.94 + 0.12 * this._random()) : 0;
    if (p.cut) n.top = p.cut(n.f, v);
    n.gain = p.gain * v; n.amp = 0; n.noise = 0;
    n.a1 = n.a2 = n.b1 = n.b2 = 0;
  }

  // --------------------------------------------------------------------------------------------------------- playing
  _samples(n) {
    for (const h of this.hits) {
      if (!h.on) continue;
      if (h.wait >= n) { h.wait -= n; continue; }
      const { data, strip, rate } = h, end = data.length - 3;
      let i = h.wait, p = h.pos;
      h.wait = 0;
      strip.used = 200;
      if (strip.drums) {
        const L = strip.buf, R = strip.bufR, S = strip.send, { gl, gr, gh } = h;
        for (; i < n; i++, p += rate) {
          if (p >= end) { h.on = false; break; }
          const k = p | 0, s = data[k] + (data[k + 1] - data[k]) * (p - k);
          L[i] += s * gl; R[i] += s * gr; S[i] += s * gh;
        }
      } else {
        const out = strip.buf, { g } = h;
        for (; i < n; i++, p += rate) { // cubic interpolation: plucked strings would lose their shine with a straight line
          if (p >= end) { h.on = false; break; }
          const k = p | 0, f = p - k, a = data[k - 1], b = data[k], c = data[k + 1], d = data[k + 2];
          out[i] += ((((1.5 * (b - c) + 0.5 * (d - a)) * f + a - 2.5 * b + 2 * c - 0.5 * d) * f + 0.5 * (c - a)) * f + b) * g;
        }
      }
      h.pos = p;
    }
  }

  _voice(n, v) {
    if (v.wait >= n) { v.wait -= n; return; }
    const { p, strip } = v, { chunk, rate } = this, out = strip.buf, dt = STEP / rate;
    let from = v.wait - v.wait % STEP;
    v.wait = 0;
    strip.used = 400;
    for (; from < n; from += STEP) {
      // Pitch: a scoop into the note, vibrato once it stands.
      let cents = p.scoop ? p.scoop * Math.exp(-v.t / 0.024) : 0;
      if (p.vib && v.t > p.vib[2]) { v.lfo += v.lfoRate * dt; cents += p.vib[1] * Math.min(1, (v.t - p.vib[2]) / 0.35) * Math.sin(TAU * v.lfo); }
      const f = v.f * (cents ? ratioOf(cents) : 1);
      chunk.fill(0);
      if (v.wave) this._table(v, f * TABLES[p.wave].octave * TABLE / rate); else this._oscillators(v, f / rate);
      if (p.poles) {
        const open = v.t < p.rise ? v.t / p.rise : p.rest + (1 - p.rest) * Math.exp((p.rise - v.t) / p.fall);
        this._lowpass(v, Math.min(rate * 0.42, v.f + (v.top - v.f) * Math.max(0.04, open)), p.q, p.poles);
      }
      // Loudness at the end of this step; in between it moves in a straight line.
      v.t += dt;
      let level = v.t < p.attack ? Math.sin(Math.PI / 2 * v.t / p.attack) : p.sustain + (1 - p.sustain) * Math.exp((p.attack - v.t) / p.decay);
      if (v.t > v.len) level *= Math.exp((v.len - v.t) / p.release);
      level *= v.gain;
      const slope = (level - v.amp) / STEP;
      let a = v.amp;
      for (let i = 0; i < STEP; i++) { a += slope; out[from + i] += chunk[i] * a; }
      v.amp = level;
      if (v.t > v.len + p.release * 7) { v.on = false; return; }
    }
  }

  /** Band-limited saws and squares (polyBLEP), plus a sine at the pitch. */
  _oscillators(v, cycle) {
    const { chunk } = this, { ph, det } = v, saws = v.p.saws.length, total = v.p.tune.length;
    for (let k = 0; k < total; k++) {
      const dt = cycle * det[k], square = k >= saws;
      let x = ph[k];
      for (let i = 0; i < STEP; i++) {
        x += dt;
        if (x >= 1) x -= 1;
        let s = 2 * x - 1;
        if (x < dt) { const u = x / dt; s -= u + u - u * u - 1; } else if (x > 1 - dt) { const u = (x - 1) / dt; s -= u * u + u + u + 1; }
        if (square) { // a square is a saw minus the same saw half a cycle later
          let y = x + 0.5;
          if (y >= 1) y -= 1;
          let r = 2 * y - 1;
          if (y < dt) { const u = y / dt; r -= u + u - u * u - 1; } else if (y > 1 - dt) { const u = (y - 1) / dt; r -= u * u + u + u + 1; }
          s -= r;
        }
        chunk[i] += s;
      }
      ph[k] = x;
    }
    const { breath } = v.p;
    if (breath) for (let i = 0; i < STEP; i++) chunk[i] += (this._random() - 0.5) * breath * 8;
    v.cycle = cycle;
  }

  _table(v, inc) {
    const { chunk } = this, t = v.wave, breath = v.p.breath ?? 0;
    let x = v.ph[4], z = v.noise;
    for (let i = 0; i < STEP; i++) {
      x += inc;
      if (x >= TABLE) x -= TABLE;
      const k = x | 0;
      let s = t[k] + (t[k + 1] - t[k]) * (x - k);
      if (breath) { z += (this._random() - 0.5 - z) * 0.35; s += z * breath * 8; }
      chunk[i] = s;
    }
    v.ph[4] = x; v.noise = z;
  }

  /** One or two state-variable low-passes in a row. The plain sine joins after them, so the floor never thins out. */
  _lowpass(v, cut, q, poles) {
    const { chunk, rate } = this, g = Math.tan(Math.PI * cut / rate), k = 1 / q, c1 = 1 / (1 + g * (g + k)), c2 = g * c1, c3 = g * c2;
    let { a1, a2, b1, b2 } = v;
    for (let i = 0; i < STEP; i++) {
      const x = chunk[i] - a2, y1 = c1 * a1 + c2 * x, y2 = a2 + c2 * a1 + c3 * x;
      a1 = 2 * y1 - a1; a2 = 2 * y2 - a2;
      chunk[i] = y2;
    }
    if (poles > 2) {
      for (let i = 0; i < STEP; i++) {
        const x = chunk[i] - b2, y1 = c1 * b1 + c2 * x, y2 = b2 + c2 * b1 + c3 * x;
        b1 = 2 * y1 - b1; b2 = 2 * y2 - b2;
        chunk[i] = y2;
      }
    }
    v.a1 = a1; v.a2 = a2; v.b1 = b1; v.b2 = b2;
    const { sine } = v.p;
    if (sine) {
      let x = v.ph[4];
      for (let i = 0; i < STEP; i++) { x += v.cycle; if (x >= 1) x -= 1; chunk[i] += Math.sin(TAU * x) * sine; }
      v.ph[4] = x;
    }
  }

  /** Fill L and R with the next `n` samples, n a multiple of 32 and at most 128. */
  process(L, R, n = L.length) {
    L.fill(0); R.fill(0);
    if (!this.rows || this.done) return;
    this._advance(n);
    this._samples(n);
    for (const v of this.voices) if (v.on) this._voice(n, v);
    const { hallIn, echoIn } = this, dt = n / this.rate;
    hallIn.fill(0); echoIn.fill(0);
    for (const s of this.strips) s.run(L, R, hallIn, echoIn, n, dt);
    this.echo.run(echoIn, L, R, n);
    this.hall.run(hallIn, L, R, n);
    this.air[0].run(L, n); this.air[1].run(R, n);
    this.frame += n;

    // Bus: gentle 2:1 glue above -17 dB, then a soft ceiling.
    let sum = 0;
    for (let i = 0; i < n; i++) sum += L[i] * L[i] + R[i] * R[i];
    const power = sum / (2 * n);
    this.env += (power - this.env) * (1 - Math.exp(-dt / (power > this.env ? 0.016 : 0.16)));
    const over = 10 * Math.log10(this.env + 1e-9) + 17, target = over > 0 ? gainOf(-over * 0.5) : 1, step = (target - this.glue) / n;
    this.lean += ((this.last ? LEAN : 1) - this.lean) * 0.006;
    const level = this.level * this.lean;
    for (let i = 0; i < n; i++) {
      this.glue += step;
      this.fade = Math.min(1, Math.max(0, this.fade + this.fadeStep));
      const g = this.glue * level;
      L[i] = soft(L[i] * g * 0.9) * 0.97 * this.fade;
      R[i] = soft(R[i] * g * 0.9) * 0.97 * this.fade;
    }
    if (this.fadeStep < 0 && this.fade === 0) this.done = true;
  }
}

/**
 * Pack a compiled score into one typed array, so that it crosses to the audio thread without being copied or parsed.
 * @param {Object} track  @param {ReturnType<import('./score.js').compile>} score
 */
export function pack(track, score) {
  const names = Object.keys(track.channels), drums = [], list = [];
  score.bars.forEach((bar, b) => {
    for (const e of bar) {
      let m = e.m;
      if (typeof m === 'string') { m = drums.indexOf(e.m); if (m < 0) m = drums.push(e.m) - 1; }
      list.push([b * 16 + e.at, names.indexOf(e.ch), m, e.len, e.v, (e.last ? FLAG.last : 0) | (e.slur ? FLAG.slur : 0)]);
    }
  });
  list.sort((a, b) => a[0] - b[0]);
  return {
    channels: Object.values(track.channels), drums, rows: Float32Array.from(list.flat()), count: list.length,
    stepTime: score.step, steps: score.bars.length * 16, loop: score.loopBar * 16, level: track.level ?? 0, air: track.air ?? 3,
  };
}
