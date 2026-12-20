// The roster: who they are and what they can do. Art lives in src/render/skins/<id>.js, moves in src/data/moves/,
// animation in src/anim/clips/. Stats are 3..9 and always total 22.

/**
 * @typedef {Object} CharacterData
 * @property {string} id
 * @property {string} name
 * @property {string} short
 * @property {string} title
 * @property {{str:number, dex:number, def:number, spd:number}} stats
 * @property {[string, string]} weapons
 * @property {string} lore
 * @property {string} personality
 * @property {string[]} palettes     Colour variant names, index = slot.color
 * @property {Object<string, {nsig:string, ssig:string, dsig:string}>} signatures   Display names per weapon
 * @property {string} taunt
 * @property {string} koLine         Shown when this fighter scores a KO
 * @property {string[]} winLines
 * @property {string[]} loseLines
 */

/** @type {CharacterData[]} */
export const CHARACTERS = [
  {
    id: 'brannoc', name: 'Brannoc Kilnheart', short: 'Brannoc', title: 'The Walking Forge',
    stats: { str: 8, dex: 3, def: 7, spd: 4 }, weapons: ['hammer', 'fists'],
    lore: 'The sky broke over his workshop and took his heart with it. He built another one out of the furnace.',
    personality: 'Booming, gentle, and a hugger. Names his hammers. The current one is Marta.',
    palettes: ['Ember', 'Verdigris', 'Glacier', 'Sovereign'],
    signatures: {
      hammer: { nsig: 'Bellows Burst', ssig: 'Anvil Express', dsig: 'Quench' },
      fists: { nsig: 'Rivet Rain', ssig: 'Piston Line', dsig: 'Tremor Clap' },
    },
    taunt: 'Chest-fire sausage', koLine: 'Back to the anvil with ya!',
    winLines: ['Good bout! Who wants a hug?', 'Marta says you fought well.'],
    loseLines: ['Ha! Took the fire right out of me.'],
  },
  {
    id: 'sorrel', name: 'Sorrel Windear', short: 'Sorrel', title: 'Courier of the Upside-Down Roads',
    stats: { str: 4, dex: 7, def: 3, spd: 8 }, weapons: ['bow', 'blade'],
    lore: 'The roads between shards only exist for a few minutes a day. She has never been late.',
    personality: 'Cheeky, impatient, professionally offended by delays.',
    palettes: ['Dune Post', 'Night Mail', 'Snowfall', 'Bramble'],
    signatures: {
      bow: { nsig: 'Skyletter', ssig: 'Express Delivery', dsig: 'Return to Sender' },
      blade: { nsig: 'Tail-Spin', ssig: 'Priority Dash', dsig: 'Paper Cuts' },
    },
    taunt: 'Stamp and flick', koLine: 'Delivered. Sign here.',
    winLines: ['On time, as always.', 'No refunds, no returns.'],
    loseLines: ['This goes in the complaints box.'],
  },
  {
    id: 'maelis', name: 'Maelis Hollowbell', short: 'Maelis', title: 'The Last Bell-Ringer',
    stats: { str: 6, dex: 6, def: 4, spd: 6 }, weapons: ['scythe', 'lance'],
    lore: 'Every bell in Aurel rang once when it broke. She was holding the rope of the last one and has not let go.',
    personality: 'Deadpan and unfailingly polite. Apologises before hitting you.',
    palettes: ['Vesper', 'Requiem', 'Mossgrave', 'Dawnmass'],
    signatures: {
      scythe: { nsig: 'Evensong', ssig: 'Toll the Hour', dsig: 'Grave Pendulum' },
      lance: { nsig: 'Steeple', ssig: 'Procession', dsig: 'Last Rites' },
    },
    taunt: 'One small ring', koLine: 'It tolled for you. Sorry.',
    winLines: ['Thank you for your time.', 'That was very loud. I liked it.'],
    loseLines: ['Oh. It was for me.'],
  },
  {
    id: 'veyra', name: 'Veyra Sundergard', short: 'Veyra', title: 'Knight of the Broken Sun',
    stats: { str: 6, dex: 5, def: 7, spd: 4 }, weapons: ['blade', 'hammer'],
    lore: 'She swore to guard the sun. It broke anyway. She is still deciding whose fault that was.',
    personality: 'Haughty and dry. Hides romance novels in her breastplate.',
    palettes: ['Oathgold', 'Eclipse', 'Seaguard', 'Rosethorn'],
    signatures: {
      blade: { nsig: 'Sundial', ssig: 'Broken Oath', dsig: 'Kneel' },
      hammer: { nsig: 'High Noon', ssig: 'Verdict', dsig: 'Gavel' },
    },
    taunt: 'One more chapter', koLine: 'Oath kept. This time.',
    winLines: ['You may kneel. Or not. I have a book to finish.', 'Adequate. For you.'],
    loseLines: ['The sun was in my eyes. Ironically.'],
  },
  {
    id: 'tavi', name: 'Tavi Sparkstep', short: 'Tavi', title: "The Thunder's Apprentice",
    stats: { str: 5, dex: 8, def: 4, spd: 5 }, weapons: ['fists', 'scythe'],
    lore: 'Struck by lightning nine times. After the fourth they started waving.',
    personality: 'Hyperactive. Narrates their own combos. Always mid-snack.',
    palettes: ['Static', 'Magenta Arc', 'Copperline', 'Cloudburst'],
    signatures: {
      fists: { nsig: 'Static Crown', ssig: 'Skipping Bolt', dsig: 'Grounded!' },
      scythe: { nsig: 'Kite String', ssig: 'Yo-Yo Storm', dsig: 'Jump Rope' },
    },
    taunt: 'Dumpling break', koLine: 'Did you SEE that?!',
    winLines: ['And the crowd goes WILD!', 'Ten out of ten. Eleven with the lightning.'],
    loseLines: ['Okay. Okay! Best of five?'],
  },
  {
    id: 'oriane', name: 'Oriane Saltmere', short: 'Oriane', title: 'Captain of the Ship That Sank Upward',
    stats: { str: 5, dex: 5, def: 6, spd: 6 }, weapons: ['lance', 'bow'],
    lore: 'Her ship went down in the wrong direction. She intends to be aboard when it lands.',
    personality: 'Grand and theatrical. Insists the ship is "merely elsewhere".',
    palettes: ['High Tide', 'Red Tide', 'Abyss', 'Lagoon'],
    signatures: {
      lance: { nsig: 'Breach', ssig: 'Ramming Speed', dsig: 'Drop Anchor' },
      bow: { nsig: 'Flare', ssig: 'Broadside', dsig: 'Depth Charge' },
    },
    taunt: 'Horizon check', koLine: 'Mind the gangplank, darling.',
    winLines: ['Applause is customary.', 'My ship saw that. From elsewhere.'],
    loseLines: ['A tactical descent. Ascent. One of those.'],
  },
];

const byId = new Map(CHARACTERS.map(c => [c.id, c]));
export const CHARACTER_IDS = CHARACTERS.map(c => c.id);
/** @returns {CharacterData} */
export function getCharacter(id) {
  const c = byId.get(id);
  if (!c) throw new Error(`Unknown character: ${id}`);
  return c;
}
