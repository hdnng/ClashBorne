// What the results screen says about a match: the table and one nice word per fighter. Plain data, so the tests run it in Node.

/** Share of moves that connected, or null for someone who never attacked. */
export const accuracy = s => (s.attacks > 0 ? s.hits / s.attacks : null);

/** The table. `best`: which end of the scale earns the gold, 1 = more is better. */
export const ROWS = Object.freeze([
  { label: 'Damage dealt', value: s => Math.round(s.dealt), best: 1 },
  { label: 'Knockouts', value: s => s.kos, best: 1 },
  { label: 'Falls', value: s => s.falls, best: -1 },
  { label: 'Accuracy', value: s => (accuracy(s) === null ? null : Math.round(accuracy(s) * 100)), unit: '%', best: 1 },
  { label: 'Longest combo', value: s => s.longestCombo, best: 1 },
]);

/** Who leads a row: the indices with the best value. Nobody when all are equal. @param {{ stats: Object }[]} fighters */
export function leaders(row, fighters) {
  const values = fighters.map(f => row.value(f.stats)), known = values.filter(v => v !== null), top = row.best * Math.max(...known.map(v => v * row.best));
  return known.length < 2 || known.every(v => v === known[0]) ? [] : values.flatMap((v, i) => (v === top ? [i] : []));
}

/** Most telling first. Every award goes to the one fighter with the highest value, if it is worth mentioning at all. */
const AWARDS = [
  ['Most damage', s => s.dealt, 1],
  ['Most knockouts', s => s.kos, 1],
  ['Longest string', s => s.longestCombo, 3],
  ['Sharpest eye', s => (s.attacks >= 8 ? accuracy(s) : 0), 0.2],
  ['Hardest to move', s => Math.max(0, ...s.koDamages), 100],   // needed the most damage before flying
  ['Thickest skin', s => s.taken, 100],
  ['Busiest hands', s => s.attacks, 20],
  ['Biggest burst', s => s.bestComboDmg, 15],
  ['Own worst enemy', s => s.selfDestructs, 1],
];
/** For those who led in nothing, better places first. As many as there can be fighters, so nobody has to share. */
export const CONSOLATIONS = Object.freeze(['Good sport', 'Brave soul', 'Nice try', 'Next time']);

/** One award per fighter, in the order of the list, all of them different. @param {{ stats: Object }[]} fighters @returns {string[]} */
export function awards(fighters) {
  const out = fighters.map(() => '');
  for (const [label, value, least] of AWARDS) {
    const all = fighters.map(f => value(f.stats)), top = Math.max(...all), i = all.indexOf(top);
    if (top >= least && !out[i]) out[i] = label;
  }
  let spare = 0;
  return out.map(label => label || CONSOLATIONS[spare++]);
}
