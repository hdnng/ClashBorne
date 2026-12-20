// "Names on the Shard". D major, 92 bpm: two bars of trumpets for whoever is left standing, then boots off and a lute.
//
// The menu theme again, at home at last: the motif gets its major seventh, A E C# B A, and turns minor for one bar in the
// middle, B F# D C# B, for whoever is not.
import { arp, bass, beat, hit, pad, section, tune } from '../score.js';

const HOME = 'D | G/D | D | A/C# | Bm | G | Em7 | A';
const THEME = `
  A4:6^ E4:2 C#5:4^ B4:2 A4:2 | G4:6^ D4:2 B4:4 A4:2 G4:2 | F#4:6 A4:2 D5:8^ | C#5:4~ B4:4 A4:8 |
  B4:6^ F#4:2 D5:4^ C#5:2 B4:2 | B4:6^ G4:2 D5:8 | E5:6^ D5:2 B4:4 G4:4 | A4:8^ C#5:4 E5:4`;

const fanfare = section(2, 'Bb . C . | D', [
  tune('brass', 'D5:3^ D5:1 F5:4^ E5:3^ E5:1 G5:4^ | F#5:12^ -:4', { v: 0.95 }),
  tune('second', 'Bb4:3 Bb4:1 D5:4 C5:3 C5:1 E5:4 | D5:12 -:4', { v: 0.85 }),
  tune('second', 'F4:8 G4:8 | A4:12 -:4', { v: 0.75 }),
  pad('choir', { n: 4, lo: 54, hi: 76, v: 0.7 }),
  bass('bass', 'R--RR---R--RR---', { lo: 31 }),
  beat({ taiko: 'X..xX...X..xX...', march: 'x.xxx.x.x.xxxxXX', kick: 'X...X...X...X...' }, { fill: { taiko: 'X...............', march: 'X...............', kick: 'X...............' } }),
  hit('crash', 0, { v: 0.7 }), hit('crash', 1), hit('boom', 1),
]);
const rest = { kicksoft: 'X.......x.x.....', rim: '....x.......x...', shaker: 'x.o.x.o.x.o.x.o.' };
const home = section(8, HOME, [
  tune('pluck', THEME, { v: 0.85 }),
  pad('choir', { n: 4, lo: 50, hi: 71, v: 0.5 }),
  arp('pluck2', '0.1.2.1.', { lo: 50, hi: 66, v: 0.42, len: 3 }),
  bass('bass', 'R-------r---5---', { lo: 31, v: 0.7 }),
  beat(rest, { fill: { rim: '....x.......x.oo' } }),
]);
const home2 = section(8, HOME, [
  tune('strings', THEME, { v: 0.75 }),
  tune('bell', '-:8 E5:2 A5:2 C#6:4 | -:8 D6:8 | -:8 F#5:2 A5:2 D6:4 | -:8 E6:4 C#6:4 | -:8 F#5:2 B5:2 D6:4 | -:8 B5:8 | -:8 G5:2 B5:2 E6:4 | C#6:8 E6:8', { v: 0.6 }),
  arp('pluck', '0.1.2.3.2.1.2.1.', { lo: 50, hi: 69, v: 0.55, len: 3 }),
  pad('choir', { n: 4, lo: 50, hi: 71, v: 0.6 }),
  bass('bass', 'R-----r-R---5---', { lo: 31, v: 0.75 }),
  beat({ ...rest, tamb: '....x.......x...' }, { fill: { rim: '....x...x.x.x.xx' } }), hit('crash', 0, { v: 0.35 }),
]);

export default {
  id: 'results', title: 'Names on the Shard', key: 'D major', scale: 'D E F# G A B C#', bpm: 92, level: -2.7,
  channels: {
    brass: { kind: 'brass', gain: -8.5, pan: 0.1, hall: -11, hp: 160 },
    second: { kind: 'brass', gain: -12.5, pan: -0.25, hall: -11, hp: 160 },
    strings: { kind: 'strings', gain: -4, hall: -10, wide: true },
    pluck: { kind: 'pluck', gain: 0.5, pan: 0.12, hall: -13, echo: -18 },
    pluck2: { kind: 'pluck', gain: 0.5, pan: -0.35, hall: -13 },
    bell: { kind: 'bell', gain: -3, pan: 0.3, hall: -7, echo: -14 },
    choir: { kind: 'choir', gain: -7, hall: -9, wide: true, hp: 150 },
    bass: { kind: 'bass', gain: -10, pump: 0.2 },
    drums: { kind: 'drums', gain: -3 },
  },
  form: [['fanfare', fanfare], ['home', home], ['home 2', home2]],
  loop: 1,
};
