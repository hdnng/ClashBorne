// "Mostly Safe". A minor, 112 bpm, swung: a night market that has decided to ignore the creaking.
//
// The lute has the tune and never sits down; the organ answers on every off-beat. The motif hides in the bells of the second
// verse, A E C B A, above everybody's heads like the lanterns.
import { arp, bass, beat, four, hit, pad, section, tune } from '../score.js';

const VERSE = 'Am | Am . G . | F | C . G . | Am | Am . G . | F . G . | Am';
const THEME = `
  A4:3^ C5:1 D5:2 E5:2^ -:2 G5:2^ E5:2 D5:2 | E5:3^ D5:1 C5:2 A4:2 B4:2^ D5:2 B4:2 G4:2 |
  A4:3^ C5:1 F5:2 E5:2^ -:2 C5:2^ D5:2 C5:2 | E5:4^ -:2 C5:2 D5:4^ B4:2 -:2 |
  A4:3^ C5:1 D5:2 E5:2^ -:2 G5:2^ E5:2 G5:2 | A5:3^ G5:1 E5:2 D5:2 D5:2^ B4:2 D5:2 G5:2 |
  F5:3^ E5:1 C5:2 A4:2 G4:2^ B4:2 D5:2 B4:2 | A4:4^ -:2 E5:2 A5:4^ -:4`;
const LANTERNS = `
  A5:6^ E5:2 C6:4 B5:2 A5:2 | E5:8 G5:4 B5:4 | F5:6^ C5:2 A5:8 | G5:8 B5:8 |
  A5:6^ E5:2 C6:4 B5:2 A5:2 | E5:8 D5:8 | C6:8 B5:8 | A5:16`;

const BRIDGE = 'Dm | Am | G | C | Dm | Am | E7 | Am';
const FIDDLE = `
  F5:4^ E5:2 D5:2 A5:6^ G5:2~ | E5:6 D5:2 C5:4 A4:4 | D5:4^ C5:2 B4:2 G5:6^ F5:2~ | E5:8 -:4 C5:2 D5:2 |
  F5:4^ E5:2 D5:2 A5:4^ C6:4^ | B5:2 A5:2 E5:4 C5:4 A4:4 | G#4:4^ B4:4 D5:4 E5:4^ | A4:8^ -:4 E4:2 G4:2`;

const stroll = { kicksoft: 'X.......X..x....', frame: four('...x..x....x..x.', '...x..x.x.xx.xx.'), clap: four('....x.......x...', '....x.......x.x.'), shaker: 'xoxoxoxoxoxoxoxo', block: '..x..x....x..x..', blocklow: 'x.......x.......' };
const dance = { kick: four('X..x....X..x....', 'X..x....X..x..x.'), snare: four('....x..o....x..o', '....x..o..o.x.xo'), clap: '....X.......X...', shaker: 'xoxoxoxoxoxoxoxo', tamb: '..x...x...x...x.', frame: '...x..x....x..x.', block: '..x..x....x..x..' };
const turn = { clap: '....x...x.x.xx..', frame: 'x.xx.xx.x.xx.xxx', block: '', tomhi: '............x...', tommid: '..............x.' };
const tumble = { snare: '....x...x.xxxoxX', tomhi: 'x.x.............', tommid: '....x.x.........', tomlow: '........x.x...x.', clap: '....X.......X...' };
const OOMPAH = 'R..R5...R..R5.a.';
const pressure = [
  beat({ taiko: 'X..x..x.X..x..x.', taikorim: 'oxxoxxoxoxxoxxox' }, { ch: 'war', last: true }),
  arp('siren', '4.5.4.6.4.5.4.3.', { n: 4, lo: 57, hi: 74, v: 0.62, len: 1.4, last: true }),
];

const intro = section(4, 'Am | Am | F | E7', [
  bass('bass', 'R..R5...R..R5... / R..R5...R..R5.a.', { lo: 31, v: 0.85 }),
  pad('organ', { n: 3, lo: 57, hi: 72, v: 0.45, hits: '..x...x...x...x.', len: 1.1 }),
  tune('pluck', '-:8 A4:2 C5:2 D5:2 E5:2 | -:16 | -:8 F5:2 E5:2 C5:2 A4:2 | B4:2^ -:2 D5:2^ -:2 G#5:2 E5:2 D5:2 B4:2', { v: 0.8 }),
  beat({ frame: 'X..x..x.X..x..x.', block: '..x..x....x..x..', blocklow: 'x.......x.......', shaker: '................ / xoxoxoxoxoxoxoxo' }, { fill: turn }),
  hit('crash', 0, { v: 0.5 }), hit('swell', -1, { step: 16, v: 0.8 }), ...pressure,
]);
const verse = section(8, VERSE, [
  tune('pluck', THEME, { v: 0.92 }),
  bass('bass', OOMPAH, { lo: 31 }),
  pad('organ', { n: 3, lo: 57, hi: 72, v: 0.45, hits: '..x...x...x...x.', len: 1.1 }),
  beat(stroll, { fill: turn }), hit('crash', 0, { v: 0.4 }), ...pressure,
]);
const verse2 = section(8, VERSE, [
  tune('pluck', THEME, { v: 0.95 }),
  tune('pluck2', THEME, { up: -12, v: 0.6 }),
  tune('bell', LANTERNS, { v: 0.55 }),
  bass('bass', OOMPAH, { lo: 31 }),
  pad('organ', { n: 3, lo: 57, hi: 74, v: 0.48, hits: '..x...x...x...x.', len: 1.1 }),
  pad('choir', { n: 3, lo: 57, hi: 74, v: 0.4 }),
  beat(dance, { fill: tumble }), hit('crash', 0, { v: 0.6 }), ...pressure,
]);
const bridge = section(8, BRIDGE, [
  tune('strings', FIDDLE, { v: 0.9 }),
  arp('pluck', '0.2.1.2.3.2.1.2.', { lo: 57, hi: 76, v: 0.55 }),
  bass('bass', 'R..R5...R..R5.a.', { lo: 31 }),
  pad('choir', { n: 4, lo: 55, hi: 74, v: 0.5 }),
  pad('organ', { n: 3, lo: 57, hi: 72, v: 0.35, hits: '......x.......x.', len: 1.1 }),
  beat({ ...dance, kick: 'X.....x.X.......', block: '' }, { fill: tumble }), hit('crash', 0, { v: 0.6 }), hit('swell', -1, { step: 16, v: 0.8 }), ...pressure,
]);
/** Hands and wood; the low strings ask, the bells answer. */
const quiet = section(8, 'Am | Am | F | F | Dm | Dm | E7 | E7', [
  tune('pluck', `A4:3^ C5:1 D5:2 E5:2^ -:8 | -:16 | F4:3^ A4:1 C5:2 E5:2^ -:8 | -:16 | D4:3^ F4:1 A4:2 C5:2^ -:8 | -:16 | E4:3^ G#4:1 B4:2 D5:2^ -:8 |
    E5:2 E5:2 G#5:2 G#5:2 B5:2^ B5:2 D6:2^ D6:2`, { v: 0.92 }),
  tune('bell', `-:8 E5:3 G5:1 A5:4 | C6:2 B5:2 A5:4 -:8 | -:8 C5:3 E5:1 F5:4 | A5:2 G5:2 F5:4 -:8 | -:8 A5:3 C6:1 D6:4 | F6:2 E6:2 D6:4 -:8 |
    -:8 B5:3 D6:1 E6:4 | G#5:8 B5:8`, { v: 0.75 }),
  bass('bass', 'R..r....r..R....', { lo: 31, v: 0.8 }),
  beat({ clap: 'x..x..x...x.x...', frame: 'X.......X.......', block: '..x..x....x..x..', blocklow: 'x.......x.......' }, { to: 6 }),
  beat({ clap: 'x..x..x...x.x...', frame: 'X..x..x.X..x..x.', snare: 'o.o.o.o.o.o.o.o.' }, { from: 6, fill: { snare: 'ooooxxxxxxxxXXXX', tomlow: 'x...x...x.x.x.x.' } }),
  hit('swell', -1, { step: 16 }), ...pressure,
]);
const verse3 = section(8, VERSE, [
  tune('pluck', THEME, { v: 1 }),
  tune('strings', THEME, { v: 0.62, staccato: 0.85 }),
  tune('bell', LANTERNS, { v: 0.6 }),
  bass('bass', 'R.rR5.r.R.rR5.a.', { lo: 31, v: 0.95 }),
  pad('organ', { n: 3, lo: 57, hi: 74, v: 0.5, hits: '..x...x...x...x.', len: 1.1 }),
  pad('choir', { n: 4, lo: 57, hi: 76, v: 0.5 }),
  beat({ ...dance, taiko: 'X.......X.......' }, { fill: tumble }), hit('crash'), hit('crash', 4, { v: 0.6 }), hit('boom', 0, { v: 0.7 }), ...pressure,
]);

export default {
  id: 'lantern', title: 'Mostly Safe', key: 'A minor', scale: 'A B C D E F G G#', bpm: 112, swing: 0.26, level: -3.2, air: 0,
  channels: {
    pluck: { kind: 'pluck', gain: -1, pan: 0.06, hall: -16, echo: -20 },
    pluck2: { kind: 'pluck', gain: -5, pan: -0.35, hall: -15 },
    strings: { kind: 'strings', gain: -4.5, pan: 0.12, hall: -12, echo: -24, wide: true },
    bell: { kind: 'bell', gain: -5, pan: 0.3, hall: -8, echo: -15 },
    organ: { kind: 'organ', gain: 1.5, pan: -0.1, hall: -15, wide: true, hp: 220, pump: 0.1 },
    choir: { kind: 'choir', gain: -7, hall: -9, pump: 0.2, wide: true, hp: 160 },
    siren: { kind: 'spic', gain: -1.5, pan: -0.35, hall: -14 },
    bass: { kind: 'bass', gain: -10.5, pump: 0.25 },
    drums: { kind: 'drums', gain: -3, mix: { shaker: -4, block: -2, blocklow: -1, tamb: -3 } },
    war: { kind: 'drums', gain: -2.5 },
  },
  form: [['intro', intro], ['verse', verse], ['verse 2', verse2], ['bridge', bridge], ['quiet', quiet], ['verse 3', verse3], ['bridge 2', bridge], ['verse 4', verse2]],
  loop: 1,
};
