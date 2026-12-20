// Written music. Turns compact notation into plain events, so that a track can be read, checked and played as a score.
//
// Time is counted in steps: 16 to a bar of 4/4.
//   melody   'A4:6 E4:2 C5:4 B4:4 | G4:16'    note:length, '-' is a rest, '^' accents, '~' slurs into the next note
//   chords   'D . C . | G | D/F# . A .'       a bar is divided evenly between its tokens, '.' holds
//   rhythm   'X..x..o. / x.x.x...'            X accent, x normal, o ghost; '/' separates bars that take turns
//   bass     'R..R..5.'                       R root, r root played softly, 3 third, 5 fifth, 8 octave, a = step into the next chord
//   arpeggio '0.1.2.1.'                       index into the chord voicing, counting upward through the octaves
import { Rng } from '../../sim/rng.js';

export const STEPS = 16;
/** Sounds that are written where they arrive and have to start this many seconds earlier. */
export const LEAD = { swell: 1.6 };
const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const ACCIDENTAL = { '#': 1, b: -1 };
const QUALITY = {
  '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7], sus2: [0, 2, 7], sus4: [0, 5, 7], 6: [0, 4, 7, 9], 7: [0, 4, 7, 10], '7sus4': [0, 5, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10],
  add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14], m9: [0, 3, 7, 10, 14], maj9: [0, 4, 7, 11, 14], dim: [0, 3, 6],
};

const pitchClass = name => (LETTER[name[0]] + (ACCIDENTAL[name[1]] ?? 0) + 12) % 12;
/** 'F#4' -> 66 */
export function midi(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`Not a note: ${name}`);
  return LETTER[m[1]] + (ACCIDENTAL[m[2]] ?? 0) + (+m[3] + 1) * 12;
}
export const hz = m => 440 * 2 ** ((m - 69) / 12);

/** 'D/F#' -> { root, bass, tones } as pitch classes; `tones` keeps the order root, third, fifth, colour. */
export function chord(symbol) {
  const m = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(symbol);
  const shape = m && QUALITY[m[2]];
  if (!shape) throw new Error(`Not a chord: ${symbol}`);
  const root = pitchClass(m[1]);
  return { symbol, root, bass: m[3] ? pitchClass(m[3]) : root, tones: shape.map(i => (root + i) % 12), shape };
}

const bars = text => text.trim().split('|').map(b => b.trim().split(/\s+/));

/** Chord at every step of the section. */
function harmony(text) {
  const out = [];
  let cur = null;
  for (const tokens of bars(text)) {
    const each = STEPS / tokens.length;
    if (!Number.isInteger(each)) throw new Error(`Cannot divide a bar by ${tokens.length}: ${tokens.join(' ')}`);
    for (const t of tokens) {
      if (t !== '.' && t !== cur?.symbol) cur = chord(t); // a repeated chord is held, not struck again
      for (let i = 0; i < each; i++) out.push(cur);
    }
  }
  return out;
}

/** Parse a melody. Every bar must add up, which catches nearly every writing mistake. */
export function melody(text) {
  const out = [];
  let at = 0;
  bars(text).forEach((tokens, bar) => {
    for (const t of tokens) {
      const m = /^([^:]+):(\d+)([\^~]*)$/.exec(t);
      if (!m) throw new Error(`Bar ${bar + 1}: cannot read "${t}"`);
      if (m[1] !== '-') out.push({ at, len: +m[2], m: midi(m[1]), accent: m[3].includes('^'), slur: m[3].includes('~') });
      at += +m[2];
    }
    if (at !== (bar + 1) * STEPS) throw new Error(`Bar ${bar + 1} has ${at - bar * STEPS} steps: ${tokens.join(' ')}`);
  });
  return { notes: out, length: at };
}

/** Rhythm string to [step, velocity] pairs per bar variant. */
const VELOCITY = { X: 1, x: 0.76, o: 0.4 };
const pattern = text => text.split('/').map(b => {
  const s = b.replace(/\s/g, '');
  if (s.length % STEPS && STEPS % s.length) throw new Error(`Pattern of ${s.length} steps: ${s}`);
  return s.length < STEPS ? s.repeat(STEPS / s.length) : s;
});

/** Spread a chord over `n` notes in [lo, hi] so that every voice moves as little as possible from the last chord. */
export function voicing({ root, shape }, n, lo, hi, prev) {
  const pool = [];
  for (let m = lo; m <= hi; m++) if (shape.some(i => (root + i) % 12 === m % 12)) pool.push(m);
  let best = null, bestCost = Infinity;
  const pick = (from, notes) => {
    if (notes.length === n) {
      let cost = 0;
      for (const i of shape) if (!notes.some(m => m % 12 === (root + i) % 12)) cost += i === 7 ? 2 : 9;       // only the fifth may be left out
      for (let i = 1; i < n; i++) { const gap = notes[i] - notes[i - 1]; cost += gap < 3 ? (i === 1 ? 8 : 3) : gap > 9 ? 3 : 0; }
      for (let i = 1; i < n; i++) for (let j = 0; j < i; j++) if (notes[i] - notes[j] === 1 || notes[i] - notes[j] === 13) cost += 7; // these rub
      if (prev) for (let i = 0; i < n; i++) cost += Math.abs(notes[i] - prev[i]) * 0.9;
      else cost += Math.abs(notes[0] - lo - 3) * 0.5;
      if (cost < bestCost) { bestCost = cost; best = notes.slice(); }
      return;
    }
    for (let i = from; i < pool.length; i++) { notes.push(pool[i]); pick(i + 1, notes); notes.pop(); }
  };
  pick(0, []);
  if (!best) throw new Error(`No room for ${n} notes of the chord between ${lo} and ${hi}`);
  return best;
}

// ------------------------------------------------------------------------------------------------------------- parts
// A part is a function (section) -> events. `o.last` marks it as belonging to the last-stock layer.
// An event: { at, len, ch, m, v, [last], [accent], [slur] }; `m` is a midi note, or the name of a drum.

const triadOf = c => ({ root: c.root, shape: c.shape.slice(0, 3) });

/** A written melody. `up` transposes by semitones, `from` starts it at a later bar. */
export const tune = (ch, text, { up = 0, v = 0.8, from = 0, last = false, staccato = 1 } = {}) => sec => {
  const { notes, length } = melody(text);
  if (from * STEPS + length > sec.length) throw new Error(`${ch}: ${length / STEPS} bars do not fit`);
  return notes.map(n => ({ at: n.at + from * STEPS, len: n.len * staccato, ch, m: n.m + up, v: n.accent ? Math.min(1, v * 1.25) : v, last, accent: n.accent, slur: n.slur }));
};

/** Held chords, re-struck on every change, or in a rhythm if `hits` is given. `plain` leaves sevenths and ninths to others. */
export const pad = (ch, { n = 4, lo = 52, hi = 74, v = 0.7, hits = null, len = 2, plain = false, last = false } = {}) => sec => {
  const out = [];
  let prev = null;
  sec.eachChord((c, at, length) => {
    prev = voicing(plain ? triadOf(c) : c, n, lo, hi, prev);
    if (!hits) { for (const m of prev) out.push({ at, len: length, ch, m, v, last }); return; }
    const rows = pattern(hits);
    for (let s = at; s < at + length; s++) {
      const k = VELOCITY[rows[Math.floor(s / STEPS) % rows.length][s % STEPS]];
      if (k) for (const m of prev) out.push({ at: s, len, ch, m, v: v * k, last });
    }
  });
  return out;
};

/** Broken chords. Patterns may have any length, so a 3-step figure can roll over the bar lines. */
export const arp = (ch, figure, { n = 4, lo = 55, hi = 76, v = 0.6, len = 2, plain = false, last = false } = {}) => sec => {
  const fig = figure.replace(/\s/g, ''), out = [];
  let prev = null;
  sec.eachChord((c, at, length) => {
    prev = voicing(plain ? triadOf(c) : c, n, lo, hi, prev);
    for (let s = at; s < at + length; s++) {
      const i = parseInt(fig[s % fig.length], 10);
      if (Number.isNaN(i)) continue;
      out.push({ at: s, len, ch, m: prev[i % n] + 12 * Math.floor(i / n), v: v * (s % 4 === 0 ? 1.1 : s % 2 ? 0.82 : 0.94), last });
    }
  });
  return out;
};

/** A bass line that follows the chords. `lo` is the lowest note it may use. */
export const bass = (ch, rhythm, { lo = 31, v = 0.85, last = false, legato = 0.92 } = {}) => sec => {
  const rows = pattern(rhythm), out = [];
  const low = pc => lo + ((pc - lo) % 12 + 12) % 12;
  for (let s = 0; s < sec.length; s++) {
    const row = rows[Math.floor(s / STEPS) % rows.length], k = row[s % STEPS];
    if (k === '.' || k === '-') continue;
    const c = sec.chords[s], root = low(c.bass);
    let len = 1;
    while (s + len < sec.length && len < STEPS && sec.chords[s + len] === c && rows[Math.floor((s + len) / STEPS) % rows.length][(s + len) % STEPS] === '-') len++;
    if (len === 1) while (s + len < sec.length && len < 3 && rows[Math.floor((s + len) / STEPS) % rows.length][(s + len) % STEPS] === '.') len++;
    let m = root;
    if (k === '8') m = root + 12;
    else if (k === '5') m = low((c.root + 7) % 12);
    else if (k === '3') m = low((c.root + c.shape[1]) % 12);
    else if (k === 'a') { // lean into the next root from below: B-C, E-F and leading notes by a half step, the rest by a whole one
      const next = low(sec.chords[(s + 2) % sec.length].bass), pc = next % 12;
      m = next - (pc === 0 || pc === 5 || c.tones.includes((pc + 11) % 12) ? 1 : 2);
    }
    out.push({ at: s, len: len * legato, ch, m, v: v * (k === 'r' ? 0.7 : 1), last });
  }
  return out;
};

/** Four-bar phrase for a drum row: the same bar three times, then a turn. */
export const four = (bar, turn) => [bar, bar, bar, turn].join(' / ');

/** Drums: { kick: 'X...x...', ... }, from bar `from` up to bar `to`. `fill` replaces the named rows in the last of these bars. */
export const beat = (rows, { fill = null, from = 0, to = Infinity, ch = 'drums', v = 1, last = false } = {}) => sec => {
  const out = [], finale = Math.min(to, sec.length / STEPS) - 1;
  for (const name of new Set([...Object.keys(rows), ...Object.keys(fill ?? {})])) {
    const own = rows[name] && pattern(rows[name]), end = fill && name in fill ? pattern(fill[name] || '.')[0] : null;
    for (let bar = from; bar <= finale; bar++) {
      const row = bar === finale && end ? end : own?.[(bar - from) % own.length];
      if (row) for (let s = 0; s < STEPS; s++) if (VELOCITY[row[s]]) out.push({ at: bar * STEPS + s, len: 1, ch, m: name, v: v * VELOCITY[row[s]], last });
    }
  }
  return out;
};

/** A single drum or effect. A negative bar counts from the end: hit('swell', -1, { step: 16 }) lands on the next section. */
export const hit = (name, bar = 0, { step = 0, v = 1, ch = 'drums', last = false } = {}) => sec => [{ at: (bar < 0 ? bar + sec.length / STEPS : bar) * STEPS + step, len: 1, ch, m: name, v, last }];

// ---------------------------------------------------------------------------------------------------------- sections

/** @param {number} count  Bars  @param {string} chords  @param {Array} parts */
export function section(count, chords, parts) {
  const perStep = harmony(chords);
  while (perStep.length < count * STEPS) perStep.push(...harmony(chords)); // a short progression repeats
  if (perStep.length !== count * STEPS) throw new Error(`Chords fill ${perStep.length / STEPS} bars, not ${count}`);
  const sec = {
    bars: count, length: perStep.length, chords: perStep, parts,
    eachChord(fn) {
      let at = 0;
      for (let s = 1; s <= perStep.length; s++) if (s === perStep.length || perStep[s] !== perStep[at]) { fn(perStep[at], at, s - at); at = s; }
    },
  };
  sec.events = parts.flatMap(p => p(sec)).sort((a, b) => a.at - b.at);
  return sec;
}

/** The same section in another key. */
export const raise = (sec, semitones) => ({
  ...sec,
  events: sec.events.map(e => (typeof e.m === 'number' ? { ...e, m: e.m + semitones } : e)),
  chords: sec.chords.map(c => ({ ...c, root: (c.root + semitones) % 12, bass: (c.bass + semitones) % 12, tones: c.tones.map(t => (t + semitones) % 12) })),
});

/**
 * Lay the sections out in time.
 * @param {{ id:string, bpm:number, swing?:number, form:[string, Object][], loop:number }} track  `loop`: index in `form` to return to
 * @returns {{ bars: Object[][], step: number, loopBar: number, marks: {bar:number, name:string}[] }}
 */
export function compile(track) {
  const out = [], marks = [], step = 60 / track.bpm / 4, rng = new Rng(track.bpm);
  let loopBar = 0;
  track.form.forEach(([name, sec], i) => {
    if (i === track.loop) loopBar = out.length;
    marks.push({ bar: out.length, name });
    for (let b = 0; b < sec.bars; b++) out.push([]);
  });
  track.form.forEach(([, sec], i) => {
    for (const e of sec.events) {
      // Swing delays every second 16th. Humanising: people are a few milliseconds and a few percent off, always differently.
      const late = (e.at % 2 === 1 ? (track.swing ?? 0) : 0) + (rng.next() - 0.5) * (typeof e.m === 'string' ? 0.006 : 0.011) / step;
      const at = marks[i].bar * STEPS + Math.max(0, e.at + late) - (LEAD[e.m] ?? 0) / step, bar = Math.floor(at / STEPS);
      if (bar >= 0) out[Math.min(bar, out.length - 1)].push({ ...e, at: at - bar * STEPS, v: Math.min(1, e.v * rng.range(0.93, 1.05)) });
    }
  });
  for (const bar of out) bar.sort((a, b) => a.at - b.at);
  return { bars: out, step, loopBar, marks };
}
