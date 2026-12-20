// Signal processing on plain Float32Arrays: sources that a node graph cannot make (struck resonators, plucked strings,
// showers of grains, rooms) and the mastering of finished sounds. No WebAudio here, so it runs and is tested in Node.

/** Every buffer is made at this rate, whatever the sound card runs at. */
export const RATE = 44100;
const TAU = Math.PI * 2;

export const gainOf = dB => 10 ** (dB / 20);

/** Stable 32-bit hash of a string, used to give every sound its own random seed. */
export function seedOf(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

// ---------------------------------------------------------------------------------------------------------- sources

/** Seamlessly looping noise. `color`: 'white' (hiss), 'pink' (air), 'brown' (rumble). All have the same RMS of 0.3. */
export function noise(color, seconds, rng) {
  const n = Math.round(seconds * RATE), seam = Math.min(n >> 1, Math.round(0.05 * RATE)), raw = new Float32Array(n + seam);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, low = 0;
  for (let i = 0; i < raw.length; i++) {
    const w = rng.next() * 2 - 1;
    if (color === 'white') raw[i] = w;
    else if (color === 'pink') { // Paul Kellet's refined filter: 1/f within 0.05 dB
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      raw[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926;
    } else raw[i] = low = 0.992 * low + w;
  }
  const out = new Float32Array(n);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const k = i < seam ? i / seam : 1; // equal-power fade from the overhang into the start
    out[i] = k < 1 ? raw[i] * Math.sqrt(k) + raw[n + i] * Math.sqrt(1 - k) : raw[i];
    sum += out[i] * out[i];
  }
  const g = 0.3 / Math.sqrt(sum / n);
  for (let i = 0; i < n; i++) out[i] *= g;
  return out;
}

/** Add one decaying sine to `out`. `decay` is the time to fall by 60 dB. */
function addPartial(out, start, freq, gain, decay, phase = 0) {
  if (freq >= RATE * 0.47 || decay <= 0) return;
  const w = TAU * freq / RATE, r = 10 ** (-3 / (decay * RATE)), c = 2 * r * Math.cos(w), r2 = r * r;
  const end = Math.min(out.length, start + Math.ceil(decay * RATE * 1.15));
  let y2 = gain * Math.sin(phase - w) / r, y1 = gain * Math.sin(phase);
  for (let i = start; i < end; i++) {
    out[i] += y1;
    const y = c * y1 - r2 * y2;
    y2 = y1; y1 = y;
  }
}

/**
 * A struck object: a sum of decaying sines.
 * @param {number[][]} partials  [frequency in Hz, gain, seconds to -60 dB]
 */
export function modal(partials, seconds) {
  const out = new Float32Array(Math.ceil(seconds * RATE));
  for (const [f, g, d] of partials) addPartial(out, 0, f, g, d);
  return out;
}

/**
 * A shower of tiny resonant hits: debris, chain rattle, crackle, dripping.
 * @param {{ count:number, dur:number, lo:number, hi:number, decay:[number, number], spread?:number, fall?:number, partials?:number }} o
 *   spread > 1 packs the grains toward the start, fall is how fast they get quieter.
 */
export function grains({ count, dur, lo, hi, decay, spread = 1.6, fall = 1.5, partials = 2 }, rng) {
  const out = new Float32Array(Math.ceil((dur + decay[1] * 1.2) * RATE));
  for (let i = 0; i < count; i++) {
    const u = (i + rng.next()) / count, at = dur * u ** spread, g = (1 - u) ** fall * rng.range(0.35, 1);
    const f = lo * (hi / lo) ** rng.next(), d = rng.range(decay[0], decay[1]);
    for (let p = 0; p < partials; p++) {
      addPartial(out, Math.round(at * RATE), f * (p ? rng.range(1.3, 2.7) ** p : 1), g / (1 + p), d / (1 + p * 0.5), rng.range(0, 1.2));
    }
  }
  return out;
}

/**
 * Plucked string (extended Karplus-Strong with an allpass for exact tuning).
 * @param {{ dur?:number, decay?:number, bright?:number, pick?:number, soft?:number }} o
 *   decay: seconds to -60 dB, bright: 0 dull .. 1 wiry, pick: where the string is plucked (0..0.5), soft: 0 hard nail .. 1 thumb
 */
export function pluck(freq, { dur = 1.5, decay = 1.2, bright = 0.6, pick = 0.18, soft = 0.3 } = {}, rng) {
  const n = Math.ceil(dur * RATE), out = new Float32Array(n), period = RATE / freq;
  const s = 0.5 - 0.45 * bright;                       // loop filter (1-s) + s·z^-1, whose delay is s samples
  const whole = Math.floor(period - s - 0.15), frac = period - s - whole, ap = (1 - frac) / (1 + frac);
  const loss = 10 ** (-3 / (freq * decay));
  const line = new Float32Array(whole), comb = Math.max(1, Math.round(pick * whole));
  let lp = 0, mean = 0;
  const burst = new Float32Array(whole);
  for (let i = 0; i < whole; i++) { lp += (rng.next() * 2 - 1 - lp) * (1 - 0.85 * soft); burst[i] = lp; }
  for (let i = 0; i < whole; i++) { line[i] = burst[i] - burst[(i - comb + whole) % whole]; mean += line[i] / whole; }
  for (let i = 0; i < whole; i++) line[i] -= mean;
  let at = 0, prev = 0, apIn = 0, apOut = 0;
  for (let i = 0; i < n; i++) {
    const x = line[at];
    out[i] = x;
    const f = ((1 - s) * x + s * prev) * loss;
    prev = x;
    apOut = ap * f + apIn - ap * apOut;
    apIn = f;
    line[at] = apOut;
    if (++at === whole) at = 0;
  }
  return out;
}

/**
 * Stereo impulse response of a place: a few early echoes, then a diffuse tail whose highs die first. Unit energy.
 * @param {{ t60:number, bright?:number, pre?:number, early?:number, size?:number }} o
 *   bright: cutoff of the first reflections in Hz, pre: seconds before the first echo, size: spread of the early echoes in seconds
 * @returns {[Float32Array, Float32Array]}
 */
export function room({ t60, bright = 7000, pre = 0.004, early = 6, size = 0.03 }, rng) {
  const n = Math.ceil((pre + t60 * 1.05) * RATE), start = Math.round(pre * RATE);
  return [0, 1].map(() => {
    const x = new Float32Array(n), fall = 10 ** (-3 / (t60 * RATE)), fill = 1 / (size * 0.6 * RATE);
    let lp = 0, hp = 0, sum = 0, env = 1, k = 1;
    for (let i = start; i < n; i++) {
      const t = i - start;
      if (!(t & 63)) k = 1 - Math.exp(-TAU * Math.max(350, bright * Math.exp(-2.6 * t / (t60 * RATE))) / RATE);
      env *= fall;
      lp += ((rng.next() * 2 - 1) * env * Math.min(1, t * fill) - lp) * k; // the diffuse field takes a moment to fill in
      hp += (lp - hp) * 0.012;                         // no rumble build-up in the tail
      x[i] = lp - hp;
    }
    for (let e = 0; e < early; e++) {
      const at = start + Math.round(rng.range(0.1, 1) * size * RATE), g = 0.75 * (1 - 0.6 * e / early) * (rng.chance(0.5) ? 1 : -1);
      for (let j = 0; j < 24 && at + j < n; j++) x[at + j] += g * Math.exp(-j / 4) * (j ? 0.3 : 1);
    }
    for (let i = 0; i < n; i++) sum += x[i] * x[i];
    const g = 1 / Math.sqrt(sum || 1);
    for (let i = 0; i < n; i++) x[i] *= g;
    return x;
  });
}

// -------------------------------------------------------------------------------------------------------- mastering

/** The two K-weighting biquads of ITU-R BS.1770: a high shelf for the head, a high-pass for how little we hear of the lows. */
const K_FILTERS = (() => {
  const shelf = () => {
    const K = Math.tan(Math.PI * 1681.974450955533 / RATE), Q = 0.7071752369554196, Vh = 10 ** (3.999843853973347 / 20), Vb = Vh ** 0.4996667741545416;
    const a0 = 1 + K / Q + K * K;
    return [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0];
  };
  const high = () => {
    const K = Math.tan(Math.PI * 38.13547087602444 / RATE), Q = 0.5003270373238773, a0 = 1 + K / Q + K * K;
    return [1, -2, 1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0];
  };
  return [shelf(), high()];
})();

/** K-weighted copy of one channel: what is left is roughly what the ear counts as loudness. */
function kWeight(x) {
  let y = x;
  for (const [b0, b1, b2, a1, a2] of K_FILTERS) {
    const out = new Float32Array(y.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < y.length; i++) {
      const v = y[i], r = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = v; y2 = y1; y1 = r; out[i] = r;
    }
    y = out;
  }
  return y;
}

/**
 * Loudness of a one-shot: the loudest 125 ms, K-weighted, in LUFS. 125 ms is roughly how long the ear integrates, so a
 * 5 ms tick and a 1 s boom can be compared. The power of all channels is added up, as in BS.1770; an equal-power panner
 * keeps that sum, so mono and stereo buffers with the same number sound equally loud.
 */
export function punch(channels) {
  const hop = 64, win = Math.round(0.125 * RATE / hop), n = channels[0].length, blocks = new Float64Array(Math.ceil(n / hop));
  for (const ch of channels) {
    const k = kWeight(ch);
    for (let i = 0; i < n; i++) blocks[i / hop | 0] += k[i] * k[i];
  }
  let sum = 0, best = 0;
  for (let i = 0; i < blocks.length; i++) {
    sum += blocks[i] - (i >= win ? blocks[i - win] : 0);
    if (sum > best) best = sum;
  }
  return -0.691 + 10 * Math.log10(Math.max(1e-12, best / (win * hop)));
}

export function peakOf(channels) {
  let p = 0;
  for (const ch of channels) for (let i = 0; i < ch.length; i++) { const a = Math.abs(ch[i]); if (a > p) p = a; }
  return p;
}

const CEILING = 0.89; // -1 dBFS
const KNEE = 0.55;
/** Transparent below the knee, then bends toward the ceiling. Only transients ever get there. */
export const softClip = v => {
  const a = Math.abs(v);
  return a <= KNEE ? v : Math.sign(v) * (KNEE + (CEILING - KNEE) * Math.tanh((a - KNEE) / (CEILING - KNEE)));
};

/**
 * Finish a rendered sound: cut silence, set the loudness, tame peaks, remove edge clicks.
 * @param {Float32Array[]} channels
 * @param {number} level  Target loudness in LUFS (see `punch`)
 * @returns {Float32Array[]} trimmed copies, ready to play at gain 1
 */
export function master(channels, level) {
  const peak = peakOf(channels);
  if (!(peak > 1e-6)) return channels.map(() => new Float32Array(64));
  const floor = peak * 10 ** (-46 / 20), n = channels[0].length;
  let from = n, to = 0;
  for (const ch of channels) {
    let a = 0, b = n - 1;
    while (a < n && Math.abs(ch[a]) < floor) a++;
    while (b > a && Math.abs(ch[b]) < floor) b--;
    from = Math.min(from, a); to = Math.max(to, b + 1);
  }
  from = Math.max(0, from - 8);
  let out = channels.map(ch => ch.slice(from, to));
  // Bending the peaks costs a little loudness, so measure, clip, and correct once.
  for (let pass = 0; pass < 2; pass++) {
    const g = gainOf(level - punch(out));
    if (pass && g < 1.02) break;
    for (const ch of out) for (let i = 0; i < ch.length; i++) ch[i] = softClip(ch[i] * g);
  }
  const len = out[0].length, head = Math.min(14, len >> 2), tail = Math.min(Math.round(0.045 * RATE), len >> 2);
  for (const ch of out) {
    for (let i = 0; i < head; i++) ch[i] *= i / head;
    for (let i = 0; i < tail; i++) ch[len - 1 - i] *= (i / tail) ** 2;
  }
  return out;
}
