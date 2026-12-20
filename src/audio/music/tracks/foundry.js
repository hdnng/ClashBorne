// "Anvil Weather". E minor with a flat second, 140 bpm: a machine with a storm inside.
//
// A riff that trips over its own rest, iron on the off-beats, an organ that stabs like a warning lamp. The motif is played
// low and slow by the brass, E B G F# E, as if it had been cast instead of written.
import { arp, bass, beat, four, hit, pad, section, tune } from '../score.js';

const RIFF = {
  E: 'E2:2^ E2:1 E2:1 -:2 E2:2 G2:2 E2:2 F2:2 E2:2', E2: 'E2:2^ E2:1 E2:1 -:2 E2:2 Bb2:2^ A2:2 G2:2 F2:2',
  F: 'F2:2^ F2:1 F2:1 -:2 F2:2 A2:2 F2:2 G2:2 F2:2', F2: 'F2:2^ F2:1 F2:1 -:2 F2:2 C3:2^ B2:2 A2:2 F2:2',
  C: 'C2:2^ C2:1 C2:1 -:2 C2:2 E2:2 C2:2 G2:2 E2:2', B: 'B1:2^ B1:1 B1:1 -:2 B1:2 D#2:2 F#2:2 A2:2 B2:2',
};
const riff = (...names) => names.map(n => RIFF[n]).join(' | ');

const VERSE = 'Em | Em | F | F | Em | Em | C | B';
const VERSE_RIFF = riff('E', 'E2', 'F', 'F2', 'E', 'E2', 'C', 'B');
const THEME = `
  E4:6^ B3:2 G4:8^ | F#4:4~ E4:12 | F4:6^ C4:2 A4:8^ | G4:4~ F4:12 |
  G4:6^ E4:2 B4:8^ | A4:4 G4:4 B4:4 E5:4^ | E5:6^ D5:2 C5:4 G4:4 | F#4:4 B4:4 D#5:8^`;
const BRIDGE = 'Am | Em | F | C | Am | Em | B | B7';
const STORM = `
  A4:4 C5:4 E5:8^ | D5:4 B4:4 G4:8 | A4:4 C5:4 F5:8^ | E5:6^ D5:2~ C5:8 |
  A4:4 C5:4 E5:8^ | G5:6^ F#5:2~ E5:8 | D#5:8^ F#5:8^ | B4:4 D#5:4 F#5:4 A5:4^`;
const BELOW = `
  C4:8 A3:8 | B3:8 E4:8 | C4:8 A4:8 | G4:8 E4:8 | C4:8 A3:8 | B3:8 G4:8 | F#4:8 B4:8 | D#4:8 F#4:8`;

const press = { kickiron: four('X...X...X...X...', 'X...X...X.x.X.x.'), snareiron: four('....X.......X...', '....X.......X..x'), hat: 'xoxoxoxoxoxoxoxo', anvil: '..........x..... / ..x.......x..x..', pipe: '......x......... / ......x.......x.' };
const storm = { kickiron: four('X..xX...X..xX.x.', 'X..xX.x.X.xxX.x.'), snareiron: four('....X.......X..o', '....X..o..x.X.xx'), hat: 'xxoxxxoxxxoxxxox', hatopen: '..x...x...x...x.', anvil: '..x..x....x..x..', taiko: 'X.......X..x....' };
const jam = { kickiron: 'X.X.X...X.X.X.X.', snareiron: '....X..XX..XX.XX', tomlow: '......x.......x.', anvil: 'x.x.......x.x...', hat: '' };
const collapse = { kickiron: 'X..X..X.X.......', snareiron: 'X..X..X.xxxxXXXX', tommid: '........X.X.....', tomlow: '............X.X.', hat: '' };
const STAB = 'x..x..x.....x.x.';
const pressure = [
  beat({ taiko: 'X.xxX.xxX.xxX.xx', anvil: '....X..x....X..x' }, { ch: 'war', last: true }),
  arp('siren', '4747474747474747', { n: 4, lo: 59, hi: 76, v: 0.62, len: 1, last: true }),
];

const intro = section(4, 'Em | Em | F | B', [
  tune('iron', riff('E', 'E2', 'F', 'B'), { v: 0.82, staccato: 0.8 }),
  pad('choir', { n: 3, lo: 52, hi: 71, v: 0.6 }),
  beat({ anvil: 'x..x..x.x..x..x.', pipe: '....x.......x...', hat: 'x.o.x.o.x.o.x.o.' }, { fill: jam }),
  beat({ kickiron: 'X.......X.......' }, { to: 3 }),
  hit('boom'), hit('crash', 0, { v: 0.8 }), hit('swell', -1, { step: 16 }), ...pressure,
]);
const verse = section(8, VERSE, [
  tune('iron', VERSE_RIFF, { v: 0.84, staccato: 0.8 }),
  tune('brass', THEME, { v: 0.86 }),
  pad('organ', { n: 3, lo: 59, hi: 74, v: 0.55, hits: STAB, len: 1.2 }),
  beat(press, { fill: jam }), hit('crash', 0, { v: 0.8 }), ...pressure,
]);
const verse2 = section(8, VERSE, [
  tune('iron', VERSE_RIFF, { v: 0.86, staccato: 0.8 }),
  tune('brass', THEME, { v: 0.92 }),
  tune('second', THEME, { up: 12, v: 0.4 }),
  pad('organ', { n: 3, lo: 59, hi: 76, v: 0.6, hits: STAB, len: 1.2 }),
  pad('choir', { n: 4, lo: 52, hi: 71, v: 0.6 }),
  arp('spic', '0.0.2.0.0.1.0.2.', { n: 3, lo: 52, hi: 71, v: 0.6 }),
  beat(storm, { fill: collapse }), hit('crash'), hit('crash', 4, { v: 0.7 }), hit('boom', 0, { v: 0.8 }), ...pressure,
]);
const bridge = section(8, BRIDGE, [
  tune('second', STORM, { v: 0.9 }),
  tune('low', BELOW, { v: 0.8 }),
  pad('choir', { n: 4, lo: 55, hi: 76, v: 0.72 }),
  arp('organ', '0123210123210123', { n: 4, lo: 64, hi: 81, v: 0.4, len: 1 }),
  bass('iron', 'R.rrR.rrR.rrR.5.', { lo: 35, v: 0.82 }),
  beat({ ...storm, kickiron: 'X.....x.X.x.....', hat: 'x.x.x.x.x.x.x.x.' }, { fill: jam }), hit('crash'), hit('crash', 4, { v: 0.8 }), hit('boom', 0, { v: 0.8 }), ...pressure,
]);
/** The hammers alone, and a slow line from the organ loft. */
const quiet = section(8, 'Em | Em | F | F | Em | Em | F | B', [
  tune('organ', 'E5:12^ D5:4~ | B4:16 | C5:12^ B4:4~ | A4:16 | G4:12^ A4:4~ | B4:16 | C5:8^ A4:8 | B4:8^ D#5:8', { v: 0.8 }),
  pad('choir', { n: 4, lo: 52, hi: 71, v: 0.68 }),
  bass('bass', 'R...r...R...r...', { lo: 31, v: 0.75 }),
  beat({ anvil: 'x..x..x...x..x..', pipe: '....x.......x..x', taiko: 'X......x........', rim: 'o.o.o.o.o.o.o.o.' }, { to: 6 }),
  beat({ anvil: 'x..x..x...x..x..', kickiron: 'X...X...X...X...', snareiron: 'o.o.o.o.o.o.o.o.' }, { from: 6, fill: { snareiron: 'ooooxxxxxxxxXXXX', kickiron: 'X.X.X.X.X.X.X.X.' } }),
  hit('boom', 0, { v: 0.7 }), hit('swell', -1, { step: 16 }), ...pressure,
]);
const climb = section(4, 'C | D | B | B7', [
  tune('brass', 'E4:6^ C4:2 G4:8 | F#4:6^ D4:2 A4:8 | F#4:6^ D#4:2 B4:8 | D#5:4^ F#5:4^ A5:4^ B5:4^', { v: 0.9 }),
  pad('choir', { n: 4, lo: 54, hi: 76, v: 0.66 }),
  bass('iron', 'RrRrRrRrRrRrRrRr', { lo: 35, v: 0.78, legato: 0.7 }),
  beat({ kickiron: 'X...X...X...X...', snareiron: 'o...o...o...o... / o.o.o.o.o.o.o.o. / xoxoxoxoxoxoxoxo', tomlow: 'X.......X.......', anvil: '..x...x...x...x.' }, { fill: { snareiron: 'xxxxxxxxXXXXXXXX', kickiron: 'X.X.X.X.X.X.X.X.' } }),
  hit('crash', 0, { v: 0.6 }), hit('swell', -1, { step: 16 }), ...pressure,
]);

export default {
  id: 'foundry', title: 'Anvil Weather', key: 'E minor', scale: 'E F F# G A B C D D#', bpm: 140, level: -4.3, air: 6,
  channels: {
    iron: { kind: 'iron', gain: -17, pump: 0.45 },
    bass: { kind: 'bass', gain: -8.5, pump: 0.4 },
    brass: { kind: 'brass', gain: -10, pan: 0.05, hall: -14, echo: -24, hp: 120 },
    second: { kind: 'brass', gain: -10.7, pan: -0.14, hall: -13, echo: -22, hp: 200 },
    low: { kind: 'strings', gain: -8, pan: 0.2, hall: -12, wide: true },
    organ: { kind: 'organ', gain: -1.5, hall: -13, wide: true, hp: 200, pump: 0.2 },
    choir: { kind: 'choir', gain: -7.5, hall: -9, pump: 0.35, wide: true, hp: 150 },
    spic: { kind: 'spic', gain: -5, pan: 0.35, hall: -15, pump: 0.2 },
    siren: { kind: 'spic', gain: -1.5, pan: -0.35, hall: -14, pump: 0.2 },
    drums: { kind: 'drums', gain: -7, mix: { hat: 5, hatopen: 5, anvil: 2, snareiron: 1 } },
    war: { kind: 'drums', gain: -2.5 },
  },
  form: [['intro', intro], ['verse', verse], ['verse 2', verse2], ['bridge', bridge], ['quiet', quiet], ['climb', climb], ['verse 3', verse2], ['bridge 2', bridge]],
  loop: 1,
};
