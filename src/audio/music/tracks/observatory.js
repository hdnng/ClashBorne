// "The Moon Under the Floor". B minor, 124 bpm: bells counting in threes over a floor that is mostly water.
//
// In a minor key the motif becomes 1 5 3 2 1: B F# D C# B. The bridge slides between B minor and G minor, two chords that share
// one note and no key, which is the oldest trick there is for moonlight.
import { arp, bass, beat, four, hit, pad, section, tune } from '../score.js';

const VERSE = 'Bmadd9 | Bmadd9 | Gmaj7 | Gmaj7 | Em9 | Em9 | F#sus4 | F#';
const THEME = `
  B4:6^ F#4:2 D5:8 | C#5:4~ B4:12 | B4:6^ G4:2 E5:8 | D5:4~ B4:12 |
  G5:6^ E5:2 B4:8 | A4:4 G4:4 B4:8 | C#5:8^ B4:8 | A#4:12^ -:4`;
const THEME2 = `
  B4:6^ F#4:2 D5:8 | C#5:4 B4:4 F#5:8^ | E5:6^ B4:2 G5:8 | F#5:4~ D5:12 |
  E5:6^ D5:2 B4:8 | G5:4^ F#5:4 E5:8 | C#5:6 D5:2 E5:4 F#5:4 | A#5:8^ F#5:8`;
const BRIDGE = 'Bm | Gm | Bm | Gm | Em | C | F#sus4 | F#';
const TIDE = `
  F#5:8^ D5:8 | D5:4 Bb4:4 D5:8 | F#5:6^ G5:2~ F#5:8 | G5:8^ D5:8 |
  E5:6^ F#5:2 G5:8 | E5:4 G5:4 C6:8^ | B5:8^ F#5:8 | A#5:12^ -:4`;
/** Bells in threes: 3+3+3+3+4, the second bar answering the first. */
const ORRERY = '0..2..4..3..1.2.0..2..3..4..3.1.';

const still = { kicksoft: four('X.....x...x.....', 'X.....x...x..x..'), rim: four('....x.......x..o', '....x..o....x.oo'), shaker: 'o.x.o.x.o.x.o.x.', drop: '..............x. / ......x.........' };
const tide = { kick: four('X.....x..x......', 'X.....x..x....x.'), snare: four('....x.......x...', '....x..o....x.oo'), hat: 'x.x.x.x.x.x.x.x.', shaker: 'oxoxoxoxoxoxoxox', taikorim: '..x..x....x..x..' };
const full = { kick: four('X.....x.X.x.....', 'X..x..x.X.x...x.'), snare: four('....X.......X..o', '....X..o....X.xx'), hat: 'xoxxxoxxxoxxxoxx', hatopen: '..............x.', taiko: 'X..x..x.......x.', taikorim: '..x..x....x..x..' };
const fall = { tomhi: 'x..x............', tommid: '......x..x......', tomlow: '............x.x.', snare: '........x...xxXX', hat: '' };
const pressure = [
  beat({ taikorim: 'X.xoX.xoX.xoX.xo', taiko: 'X..X............' }, { ch: 'war', last: true }), // a heart under the water
  arp('siren', '6.6.7.6.6.6.5.6.', { n: 4, lo: 62, hi: 78, v: 0.6, len: 1.5, last: true }),
];

const intro = section(4, 'Bmadd9 | Bmadd9 | Gmaj7 | F#', [
  arp('bell', ORRERY, { n: 5, lo: 64, hi: 86, v: 0.55, len: 3 }),
  pad('choir', { plain: true, n: 4, lo: 54, hi: 73, v: 0.6 }),
  bass('bass', 'R---------------', { lo: 31, v: 0.6 }),
  beat({ drop: '......x......... / ..........x...x.', kicksoft: 'X...............' }, { fill: { tomlow: '........x..x..x.' } }),
  hit('boom', 0, { v: 0.8 }), hit('swell', -1, { step: 16 }), ...pressure,
]);
const verse = section(8, VERSE, [
  tune('whistle', THEME, { v: 0.85 }),
  arp('bell', ORRERY, { n: 5, lo: 64, hi: 86, v: 0.5, len: 3 }),
  pad('choir', { plain: true, n: 4, lo: 54, hi: 73, v: 0.55 }),
  bass('bass', 'R-------..r.R---', { lo: 31, v: 0.8 }),
  beat(still, { fill: { rim: '....x...x.x.x.xx' } }), ...pressure,
]);
const verse2 = section(8, VERSE, [
  tune('whistle', THEME2, { v: 0.9 }),
  tune('strings', THEME2, { up: -12, v: 0.62 }),
  arp('bell', ORRERY, { n: 5, lo: 64, hi: 86, v: 0.5, len: 3 }),
  arp('pluck', '0.1.2.3.', { plain: true, lo: 54, hi: 73, v: 0.45 }),
  pad('choir', { plain: true, n: 4, lo: 54, hi: 73, v: 0.6 }),
  bass('bass', 'R..R..r.R..R..5.', { lo: 31 }),
  beat(tide, { fill: fall }), hit('crash', 0, { v: 0.7 }), hit('swell', -1, { step: 16 }), ...pressure,
]);
const bridge = section(8, BRIDGE, [
  tune('brass', TIDE, { v: 0.72 }),
  tune('strings', 'D5:16 | Bb4:16 | B4:16 | D5:16 | B4:16 | E5:16 | C#5:16 | C#5:16', { v: 0.6 }),
  arp('bell', '0.1.2.3.2.1.', { n: 4, lo: 66, hi: 86, v: 0.45, len: 3 }),
  pad('choir', { plain: true, n: 4, lo: 54, hi: 74, v: 0.65 }),
  bass('bass', 'R..R..R.R..R..5.', { lo: 31 }),
  beat(full, { fill: fall }), hit('crash'), hit('crash', 4, { v: 0.7 }), hit('boom', 0, { v: 0.8 }), ...pressure,
]);
const quiet = section(8, 'Bm | A/B | G/B | Em/B | Bm | A | G | F#', [
  tune('bell', 'B5:6^ F#5:2 D6:8 | C#6:4 E6:12 | D6:6^ B5:2 G5:8 | B5:12 -:4 | B5:6^ F#5:2 D6:8 | E6:8^ C#6:8 | D6:8^ B5:8 | A#5:16', { v: 0.85 }),
  tune('whistle', '-:16 | -:8 E5:8 | -:16 | -:8 G5:4 E5:4 | -:8 F#5:8 | -:8 E5:8 | -:8 D5:8 | C#5:16', { v: 0.75 }),
  pad('choir', { plain: true, n: 4, lo: 54, hi: 73, v: 0.65 }),
  bass('bass', 'R---------------', { lo: 31, v: 0.6 }),
  beat({ kicksoft: 'x..o............', drop: '..........x..... / ....x.........x.' }, { to: 6 }),
  beat({ kicksoft: 'X...X...X...X...', march: 'o.o.o.o.o.o.o.o.' }, { from: 6, fill: { march: 'ooooooooxxxxxxxx', tomlow: 'x...x...x.x.x.x.' } }),
  hit('swell', -1, { step: 16 }), ...pressure,
]);
const climb = section(4, 'G | A | Bm | F#', [
  tune('brass', 'D5:6^ B4:2 G5:8 | E5:6^ C#5:2 A5:8 | F#5:6^ D5:2 B5:8 | A#5:16^', { v: 0.8 }),
  arp('bell', '0.1.2.3.', { n: 4, lo: 66, hi: 86, v: 0.5 }),
  arp('spic', '0121', { lo: 54, hi: 73, v: 0.6 }),
  pad('choir', { plain: true, n: 4, lo: 54, hi: 76, v: 0.65 }),
  bass('bass', 'R.r.R.r.R.r.R.r.', { lo: 31 }),
  beat({ kick: 'X...X...X...X...', snare: 'o...o...o...o... / o.o.o.o.o.o.o.o. / xoxoxoxoxoxoxoxo', tomlow: 'X.......X.......' }, { fill: { snare: 'xxxxxxxxXXXXXXXX', kick: 'X.X.X.X.X.X.X.X.' } }),
  hit('swell', -1, { step: 16 }), ...pressure,
]);
const verse3 = section(8, VERSE, [
  tune('brass', THEME2, { v: 0.82 }),
  tune('whistle', THEME2, { up: 12, v: 0.5 }),
  arp('bell', ORRERY, { n: 5, lo: 64, hi: 86, v: 0.55, len: 3 }),
  arp('spic', '0.1.2.1.3.1.2.1.', { lo: 54, hi: 73, v: 0.6 }),
  pad('choir', { plain: true, n: 4, lo: 54, hi: 76, v: 0.68 }),
  bass('bass', 'R..R..r.R..R..5.', { lo: 31, v: 0.95 }),
  beat(full, { fill: fall }), hit('crash'), hit('boom'), hit('crash', 4, { v: 0.7 }), ...pressure,
]);

export default {
  id: 'observatory', title: 'The Moon Under the Floor', key: 'B minor', scale: 'B C# D E F# G A A#', bpm: 124, level: -3.8, air: 6,
  channels: {
    whistle: { kind: 'whistle', gain: -9.5, pan: 0.05, hall: -8, echo: -15 },
    brass: { kind: 'brass', gain: -11.5, pan: -0.08, hall: -11, echo: -22, hp: 170 },
    strings: { kind: 'strings', gain: -6.5, hall: -9, wide: true },
    choir: { kind: 'choir', gain: -9.5, hall: -7, pump: 0.25, wide: true, hp: 160 },
    bell: { kind: 'bell', gain: -4, pan: 0.22, hall: -8, echo: -13 },
    pluck: { kind: 'pluck', gain: -2.5, pan: -0.35, hall: -12, echo: -14 },
    spic: { kind: 'spic', gain: -6, pan: -0.32, hall: -13, pump: 0.15 },
    siren: { kind: 'spic', gain: -2.5, pan: 0.35, hall: -13, pump: 0.15 },
    bass: { kind: 'bass', gain: -10.5, pump: 0.35 },
    drums: { kind: 'drums', gain: -4, mix: { shaker: 4, rim: 2, drop: 3, hat: 2 } },
    war: { kind: 'drums', gain: -2.5 },
  },
  form: [['intro', intro], ['verse', verse], ['verse 2', verse2], ['bridge', bridge], ['quiet', quiet], ['climb', climb], ['verse 3', verse3], ['bridge 2', bridge]],
  loop: 1,
};
