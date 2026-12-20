// "Golden Hour". G major, 148 bpm: heroic and wide open, always leaning forward.
//
// The motif in its brightest form, D A F# E D, syncopated 3+3+4+2+4 over a bass that walks down the scale. The last time
// round the whole band steps up to A major.
import { arp, bass, beat, four, hit, pad, raise, section, tune } from '../score.js';

const VERSE = 'G | D/F# | Em7 | Cmaj7 | G/B | C | Am7 | D';
const CLOSE = 'G | D/F# | Em7 | Cmaj7 | G/B | C | Am7 . D . | G';
const THEME = `
  D5:3^ A4:3 F#5:4^ E5:2 D5:4 | A4:3 D5:3 F#5:4^ G5:2 A5:4 | B5:6^ A5:2~ G5:4 E5:4 | G5:6^ F#5:2~ E5:8 |
  D5:3^ A4:3 F#5:4^ E5:2 D5:4 | E5:3 G5:3 B5:4^ A5:2 G5:4 |`;
const OPEN_END = ' A5:6^ G5:2~ E5:4 C5:4 | D5:4 E5:2 F#5:2 A5:8^';
const FULL_END = ' A5:4^ C6:4^ B5:4 A5:4 | G5:12^ -:4';
const SECOND = `
  B4:3 E4:3 D5:4 C5:2 B4:4 | F#4:3 A4:3 D5:4 E5:2 F#5:4 | G5:6 F#5:2 E5:4 B4:4 | E5:6 D5:2 B4:8 |
  B4:3 E4:3 D5:4 C5:2 B4:4 | C5:3 E5:3 G5:4 F#5:2 E5:4 | E5:4 E5:4 D5:4 F#5:4 | D5:12 -:4`;

const BRIDGE = 'Em | C | G | D | Em | C | A | D';
const SOAR = `
  E5:4 G5:4 B5:8^ | A5:4 G5:4 E5:8 | D5:4 G5:4 A5:4 B5:4 | A5:12^ F#5:4 |
  G5:6^ F#5:2~ E5:4 B4:4 | C5:4 E5:4 G5:8^ | A5:6^ B5:2 C#6:8^ | D6:8^ A5:4 F#5:4`;
const ANCHOR = `
  B4:8 E4:8 | G4:8 C5:8 | B4:8 D5:8 | F#4:8 A4:8 | B4:8 G4:8 | E4:8 C5:8 | C#5:8 E5:8 | F#5:8 D5:8`;

const drive = { kick: four('X...X...X...X..x', 'X...X...X..XX.x.'), snare: four('....X.......X...', '....X.......X..x'), hat: 'xooxxooxxooxxoox', hatopen: '..x...x...x...x.' };
const charge = { ...drive, snare: four('....X..o....X..o', '....X..o.oo.X.xx'), tamb: 'x.xxx.xxx.xxx.xx', taiko: four('X..x..x...x.x...', 'X..x..x.x.x.xxx.') };
const fillA = { snare: 'X..X..X.xxxxXXXX', tomhi: '........X.......', tommid: '..........X.....', tomlow: '............X.X.', hatopen: '', hat: 'x...x...........' };
const fillB = { snare: 'X.X.XX..X.X.XXXX', tomlow: '......XX......XX', hat: '' };
const GALLOP = 'R.rrR.rrR.rrR.5a';
/** Last stock: the drums on the edge of the shard close in. */
const pressure = [
  beat({ taikorim: 'XoxXoxXoxXoxXoxx', taiko: 'X.....X...X.x...' }, { ch: 'war', last: true }),
  arp('siren', '7676767676767676', { n: 4, lo: 62, hi: 78, v: 0.62, len: 1, last: true }),
];

const intro = section(4, 'C | D | C | D', [
  arp('spic', '0121312101213121', { lo: 55, hi: 74, v: 0.62 }),
  pad('choir', { n: 4, lo: 55, hi: 76, v: 0.6 }),
  bass('bass', 'R-------R---R--- / R...R...R.R.R.R.', { lo: 31 }),
  tune('brass', '-:8 A4:4 D5:4', { from: 3, v: 0.8 }),
  beat({ taiko: 'X.....x.X....... / X.....x.X..x..X.', hat: 'x.o.x.o.x.o.x.o.' }, { fill: { snare: 'o.o.ooooxxxxXXXX', kick: 'X...X...X...X...' } }),
  hit('boom'), hit('crash', 0, { v: 0.8 }), hit('swell', -1, { step: 16 }), ...pressure,
]);

const verse = section(8, VERSE, [
  tune('brass', THEME + OPEN_END, { v: 0.84 }),
  arp('spic', '0.1.2.1.3.1.2.1.', { lo: 55, hi: 74, v: 0.62 }),
  pad('choir', { n: 4, lo: 55, hi: 74, v: 0.5 }),
  bass('bass', GALLOP, { lo: 31 }),
  beat(drive, { fill: fillA }), hit('crash'), ...pressure,
]);
const verse2 = section(8, CLOSE, [
  tune('brass', THEME + FULL_END, { v: 0.92 }),
  tune('strings', THEME + FULL_END, { v: 0.5 }),
  arp('spic', '0121312101213121', { lo: 55, hi: 74, v: 0.62 }),
  arp('pluck', '3.2.1.2.', { lo: 67, hi: 84, v: 0.42 }),
  pad('choir', { n: 4, lo: 55, hi: 74, v: 0.55 }),
  bass('bass', GALLOP, { lo: 31 }),
  beat(charge, { fill: fillB }), hit('crash'), hit('crash', 4, { v: 0.7 }), ...pressure,
]);
const bridge = section(8, BRIDGE, [
  tune('brass', SOAR, { v: 0.9 }),
  tune('strings', ANCHOR, { v: 0.75 }),
  arp('pluck', '0.2.1.3.2.3.1.2.', { lo: 64, hi: 83, v: 0.42 }),
  arp('spic', '0.1.2.1.3.1.2.1.', { lo: 52, hi: 71, v: 0.55 }),
  pad('choir', { n: 4, lo: 55, hi: 76, v: 0.65 }),
  bass('bass', 'R..R..R.R..R..5a', { lo: 31 }),
  beat({ kick: 'X.....x.X.x...x.', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.', taiko: 'X.......X..x....', tamb: '....x.......x...' }, { fill: fillA }),
  hit('crash'), hit('crash', 4, { v: 0.8 }), hit('boom', 0, { v: 0.8 }), ...pressure,
]);
const quiet = section(8, 'Cmaj7 | G/B | Am7 | Em7 | Cmaj7 | G/B | Am7 | Dsus4 . D .', [
  tune('pluck', 'E5:6^ D5:2 B4:8 | D5:12^ -:4 | C5:6^ B4:2 A4:8 | B4:12^ -:4 | E5:6^ F#5:2 G5:8 | B5:6^ A5:2 G5:8 | A5:6^ G5:2 E5:8 | G5:8^ F#5:8', { v: 0.9 }),
  tune('bell', '-:16 | -:8 B5:2 D6:2 G6:4 | -:16 | -:8 G5:2 B5:2 E6:4 | -:8 D6:4 B5:4 | -:8 D6:8 | -:8 C6:8 | D6:16', { v: 0.55 }),
  pad('choir', { n: 4, lo: 55, hi: 74, v: 0.62 }),
  bass('bass', 'R---------r-R---', { lo: 31, v: 0.65 }),
  beat({ kicksoft: 'X.........x.....', rim: '........X.......', shaker: 'x.o.x.o.x.o.x.o.' }, { to: 6 }),
  beat({ kicksoft: 'X...X...X...X...', march: 'o.o.o.o.o.o.o.o.' }, { from: 6, fill: { march: 'ooooooooxxxxxxxx', kicksoft: 'X.X.X.X.XXXXXXXX' } }),
  hit('swell', -1, { step: 16 }), hit('crash', 0, { v: 0.5 }), ...pressure,
]);
const climb = section(4, 'Em | C | D | D', [
  tune('brass', 'E5:3^ B4:3 G5:4^ F#5:2 E5:4 | G5:3^ E5:3 B5:4^ A5:2 G5:4 | A5:3^ F#5:3 D6:4^ C6:2 A5:4 | F#5:2^ F#5:2 A5:2^ A5:2 C6:2^ C6:2 E6:4^', { v: 0.84 }),
  arp('spic', '0123', { lo: 55, hi: 74, v: 0.62 }),
  pad('choir', { n: 4, lo: 55, hi: 76, v: 0.6 }),
  bass('bass', 'R.R.R.R.R.R.R.R.', { lo: 31 }),
  beat({ kick: 'X...X...X...X...', snare: 'o...o...o...o... / o.o.o.o.o.o.o.o. / xoxoxoxoxoxoxoxo', tomlow: 'X.......X.......' }, { fill: { snare: 'xxxxxxxxXXXXXXXX', kick: 'X.X.X.X.X.X.X.X.' } }),
  hit('crash', 0, { v: 0.6 }), hit('swell', -1, { step: 16 }), ...pressure,
]);

const last = chords => [
  tune('second', SECOND.replace('E5:4 E5:4 D5:4 F#5:4 | D5:12 -:4', chords === VERSE ? 'E5:6 E5:2 C5:4 A4:4 | A4:4 C5:2 D5:2 F#5:8' : 'E5:4 E5:4 D5:4 F#5:4 | D5:12 -:4'), { v: 0.75 }),
  arp('spic', '0121312101213121', { lo: 55, hi: 74, v: 0.64 }),
  arp('pluck', '3.2.1.2.', { lo: 67, hi: 84, v: 0.42 }),
  pad('choir', { n: 4, lo: 55, hi: 76, v: 0.65 }),
  bass('bass', GALLOP, { lo: 31, v: 0.95 }),
  hit('crash'), hit('crash', 4, { v: 0.8 }), hit('boom'), ...pressure,
];
const triumph = raise(section(8, VERSE, [tune('brass', THEME + OPEN_END, { v: 0.95 }), tune('strings', THEME + OPEN_END, { up: 12, v: 0.42 }), beat(charge, { fill: fillA }), ...last(VERSE)]), 2);
const triumph2 = raise(section(8, CLOSE, [tune('brass', THEME + FULL_END, { v: 1 }), tune('strings', THEME + FULL_END, { up: 12, v: 0.42 }), beat(charge, { fill: fillB }), ...last(CLOSE)]), 2);
const homeward = section(4, 'F | C/E | D | D', [
  tune('brass', 'F5:6^ E5:2 F5:4 A5:4 | G5:12^ E5:4 | F#5:6^ E5:2 F#5:4 A5:4 | D6:8^ -:4 A4:4', { v: 0.88 }),
  arp('spic', '0121312101213121', { lo: 55, hi: 74, v: 0.6 }),
  pad('choir', { n: 4, lo: 55, hi: 76, v: 0.65 }),
  bass('bass', 'R..R..R.R..R..R.', { lo: 31 }),
  beat({ ...drive, taiko: 'X..x..x.X..x..x.' }, { fill: fillB }), hit('crash'), hit('swell', -1, { step: 16 }), ...pressure,
]);

export default {
  id: 'sunspire', title: 'Golden Hour', key: 'G major', scale: 'G A B C D E F#', bpm: 148, level: -3.9,
  channels: {
    brass: { kind: 'brass', gain: -11, pan: 0.06, hall: -15, echo: -24, hp: 180 },
    second: { kind: 'brass', gain: -15, pan: -0.32, hall: -14, hp: 180 },
    strings: { kind: 'strings', gain: -6, hall: -11, wide: true },
    choir: { kind: 'choir', gain: -7.5, hall: -11, pump: 0.35, wide: true, hp: 170 },
    spic: { kind: 'spic', gain: -6, pan: 0.35, hall: -17, pump: 0.2 },
    siren: { kind: 'spic', gain: -2.5, pan: -0.35, hall: -14, pump: 0.2 },
    pluck: { kind: 'pluck', gain: 1, pan: -0.35, hall: -15, echo: -15 },
    bell: { kind: 'bell', gain: -2, pan: 0.3, hall: -8, echo: -14 },
    bass: { kind: 'bass', gain: -11, pump: 0.4 },
    drums: { kind: 'drums', gain: -6 },
    war: { kind: 'drums', gain: -2.5 },
  },
  form: [['intro', intro], ['verse', verse], ['verse 2', verse2], ['bridge', bridge], ['quiet', quiet], ['climb', climb], ['triumph', triumph], ['triumph 2', triumph2], ['homeward', homeward]],
  loop: 1,
};
