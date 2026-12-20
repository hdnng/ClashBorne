// "Every Shard Still Rings". D mixolydian, 98 bpm: proud, unhurried, a procession that has somewhere to be.
//
// The first five notes, A E C B A, are the motif of the whole game: a fall, a leap over it, and three steps home. It has no
// third, so it belongs to bright and dark keys alike. Each stage bends it its own way.
import { arp, bass, beat, four, hit, pad, section, tune } from '../score.js';

const VERSE = 'D . C . | G | D/F# . G . | A | Dm . F . | C | Bb . C . | D';
const THEME = `
  A4:6^ E4:2 C5:4^ B4:2 A4:2 | G4:6^ D4:2 B4:4 A4:2 G4:2 | F#4:4 A4:4 D5:6^ D5:2 | E5:8^ -:4 A4:2 C#5:2 |
  D5:6^ A4:2 F5:4^ E5:2 D5:2 | C5:6^ G4:2 E5:4 D5:2 C5:2 | Bb4:4 D5:4 C5:4 E5:4 | F#5:12^ -:4`;
const SECOND = `
  F#4:6 D4:2 G4:4 G4:2 E4:2 | D4:6 B3:2 G4:4 F#4:2 D4:2 | D4:4 F#4:4 B4:6 B4:2 | C#5:8 -:4 E4:2 A4:2 |
  A4:6 F4:2 C5:4 C5:2 A4:2 | G4:6 E4:2 C5:4 B4:2 G4:2 | F4:4 Bb4:4 G4:4 C5:4 | D5:12 -:4`;
/** Moves against the theme: where it falls, the low strings rise. */
const COUNTER = `
  D4:8 E4:8 | D4:8 B3:8 | A3:8 B3:8 | C#4:8 E4:8 | F4:8 C4:8 | E4:8 G4:8 | F4:8 G4:8 | A4:8 F#4:8`;

const CHORUS = 'Bm | G | D/F# | Am7 | Bm | G | Em7 | Asus4 . A .';
const SONG = `
  F#5:8^ E5:4~ D5:4 | B4:4 D5:4 G5:8^ | F#5:6 E5:2~ D5:4 A4:4 | C5:8^ B4:4~ A4:4 |
  F#5:8^ E5:4~ F#5:4 | G5:6^ F#5:2~ E5:4 D5:4 | E5:6 F#5:2~ G5:4 B5:4^ | A5:8^ G5:4~ E5:4`;

const march = { kick: four('X.......x.x.....', 'X.......x.x...x.'), march: four('....x..o....x.oo', '....x..o.o.oxooo'), shaker: 'x.o.x.o.x.o.x.o.', taiko: 'X.....x.X.......' };
const full = { kick: four('X.....x.x.x.....', 'X.....x.x.x..xx.'), snare: four('....X..o....X.oo', '....X..o..o.X.xx'), hat: 'x.x.x.x.x.x.x.x.', tamb: '....x.......x...', taiko: four('X..x..x.X..x..x.', 'X..x..x.X.x.x.x.') };
const roll = { march: 'xxxx....xoxoXxXx', tomhi: '....xx..........', tommid: '......xx........', tomlow: '........x...x...' };
const lead = { tomhi: '........x.x.....', tommid: '...........xx...', tomlow: '.............xXX', march: '....x..oxoxoxxXX' };

const intro = section(4, 'D5 | C/D | G/D | G/D . A .', [
  tune('bell', 'A5:8^ E5:8 | C6:8^ B5:4 A5:4 | G5:8^ D5:8 | B5:4 A5:4 C#6:4 E6:4', { v: 0.75 }),
  pad('choir', { n: 4, lo: 50, hi: 71, v: 0.6 }),
  bass('bass', 'R---------------', { lo: 31, v: 0.6 }),
  beat({ taiko: 'X............... / X.........x.x...', march: '................ / ............o.oo' }, { fill: { taiko: 'X.....x.X..x..X.', march: 'o.o.ooooxxxxXxXx' } }),
  hit('boom'), hit('swell', -1, { step: 16, v: 0.8 }),
]);

const verse = section(8, VERSE, [
  tune('brass', THEME, { v: 0.78 }),
  pad('choir', { n: 4, lo: 50, hi: 71, v: 0.55 }),
  bass('bass', 'R-----r.R-----5.', { lo: 31 }),
  arp('pluck', '0...1...2...1...', { lo: 50, hi: 69, v: 0.45, len: 4 }),
  tune('bell', '-:12 A5:2 D6:2', { from: 7, v: 0.6 }),
  beat(march, { fill: roll, v: 0.88 }), hit('crash', 0, { v: 0.7 }),
]);

const verse2 = section(8, VERSE, [
  tune('brass', THEME, { v: 0.86 }),
  tune('low', COUNTER, { v: 0.7 }),
  pad('choir', { n: 4, lo: 52, hi: 74, v: 0.6 }),
  bass('bass', 'R..R..r.R..R..5.', { lo: 31 }),
  arp('spic', '0.1.2.1.3.1.2.1.', { lo: 50, hi: 69, v: 0.62 }),
  tune('bell', '-:8 E5:2 A5:2 C#6:2 E6:2', { from: 3, v: 0.6 }),
  beat(full, { fill: lead }), hit('crash'), hit('boom', 0, { v: 0.7 }),
]);

const song = section(8, CHORUS, [
  tune('strings', SONG, { v: 0.85 }),
  pad('choir', { n: 4, lo: 50, hi: 71, v: 0.5 }),
  arp('pluck', '0.1.2.3.2.1.2.1.', { lo: 50, hi: 69, v: 0.55, len: 3 }),
  bass('bass', 'R-------r---5---', { lo: 31, v: 0.75 }),
  beat({ kick: 'X.......x.......', rim: '....x.......x...', shaker: 'x.o.x.o.x.o.x.o.' }, { to: 6 }),
  beat({ kick: 'X.......X.......', march: 'o.o.o.o.o.o.o.o.', taiko: 'X.......X.......' }, { from: 6, fill: { march: 'ooooxxxxxxxxXXXX', tomlow: 'x...x...x...x...' } }),
  hit('crash', 0, { v: 0.5 }), hit('swell', -1, { step: 16 }),
]);

const quiet = section(8, 'D5 | C/D | G/D | Gm/D | D5 | C/D | Bb . C . | Asus4 . A .', [
  tune('bell', 'A5:12^ E5:4 | C6:8^ B5:4 A5:4 | G5:12 D5:4 | Bb5:8^ A5:4 G5:4 | A5:12^ E5:4 | C6:8 D6:4 E6:4 | F6:8^ E6:8 | D6:8 C#6:8', { v: 0.8 }),
  pad('choir', { n: 4, lo: 50, hi: 71, v: 0.6 }),
  arp('pluck', '0.1.2.1.3.1.2.1.', { lo: 50, hi: 69, v: 0.42, len: 4 }),
  bass('bass', 'R---------------', { lo: 31, v: 0.55 }),
  beat({ taiko: 'x..o............' }, { to: 6, v: 0.8 }),
  beat({ taiko: 'x..o....x..o....', march: '................' }, { from: 6, v: 0.9, fill: { march: 'o.o.o.o.ooooxxxx' } }),
  hit('swell', -1, { step: 16 }),
]);

const climb = section(4, 'Bb | C | Dm | A7', [
  tune('brass', 'D5:6^ A4:2 F5:8 | E5:6^ C5:2 G5:8 | F5:6^ D5:2 A5:8 | C#5:4^ E5:4^ G5:4^ A5:4^', { v: 0.8 }),
  pad('choir', { n: 4, lo: 52, hi: 74, v: 0.6 }),
  arp('spic', '0121', { lo: 50, hi: 69, v: 0.6 }),
  bass('bass', 'R.r.R.r.R.r.R.r.', { lo: 31 }),
  beat({ march: 'o.o.o.o.o.o.o.o. / x.x.x.x.x.x.x.x. / xoxoxoxoxoxoxoxo', taiko: 'X.......X....... / X...X...X...X... / X.x.X.x.X.x.X.x.', kick: 'X.......X....... / X...X...X...X...' },
    { fill: { march: 'xxxxxxxxXXXXXXXX', taiko: 'X...X...X.X.X.X.', kick: 'X...X...X...X...' } }),
  hit('crash', 0, { v: 0.6 }), hit('swell', -1, { step: 16 }),
]);

const verse3 = section(8, VERSE, [
  tune('brass', THEME, { v: 0.95 }),
  tune('second', SECOND, { v: 0.75 }),
  tune('low', COUNTER, { v: 0.8 }),
  tune('strings', THEME, { up: 12, v: 0.4 }),
  pad('choir', { n: 4, lo: 52, hi: 74, v: 0.65 }),
  bass('bass', 'R..R..r.R..R..5.', { lo: 31, v: 0.95 }),
  arp('spic', '0121312101213121', { lo: 50, hi: 69, v: 0.62 }),
  beat(full, { fill: lead }), beat({ crash: 'X............... / ................' }), hit('boom'), hit('boom', 4),
]);

const song2 = section(8, CHORUS, [
  tune('brass', SONG, { v: 0.85 }),
  tune('strings', SONG, { up: 12, v: 0.4 }),
  pad('choir', { n: 4, lo: 52, hi: 74, v: 0.65 }),
  arp('spic', '0.1.2.1.3.1.2.1.', { lo: 50, hi: 69, v: 0.58 }),
  arp('pluck', '0.1.2.3.2.1.2.1.', { lo: 62, hi: 81, v: 0.4, len: 3 }),
  bass('bass', 'R..R..r.R..R..5.', { lo: 31, v: 0.9 }),
  beat(full, { fill: roll }), hit('crash'), hit('crash', 4, { v: 0.7 }), hit('boom'),
]);

export default {
  id: 'menu', title: 'Every Shard Still Rings', key: 'D mixolydian', scale: 'D E F# G A B C', bpm: 98, level: -3.4,
  channels: {
    brass: { kind: 'brass', gain: -10.5, pan: 0.08, hall: -13, echo: -24, hp: 160 },
    second: { kind: 'brass', gain: -14, pan: -0.3, hall: -12, hp: 160 },
    low: { kind: 'strings', gain: -6.5, pan: -0.2, hall: -12, wide: true },
    strings: { kind: 'strings', gain: -5.5, pan: 0.1, hall: -9, echo: -22, wide: true },
    choir: { kind: 'choir', gain: -8, hall: -9, pump: 0.25, wide: true, hp: 150 },
    pluck: { kind: 'pluck', gain: -1.5, pan: -0.32, hall: -14, echo: -16 },
    spic: { kind: 'spic', gain: -5, pan: 0.32, hall: -14, pump: 0.15 },
    bell: { kind: 'bell', gain: -5.5, pan: 0.25, hall: -7, echo: -14 },
    bass: { kind: 'bass', gain: -10.5, pump: 0.35 },
    drums: { kind: 'drums', gain: -4 },
  },
  form: [['intro', intro], ['verse', verse], ['verse 2', verse2], ['song', song], ['quiet', quiet], ['climb', climb], ['verse 3', verse3], ['song 2', song2]],
  loop: 1,
};
