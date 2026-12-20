// The four levels. They differ in how late they see, how well they think and how clean their hands are, never in what their fighter can do.

/**
 * @typedef {Object} Skill
 * @property {string} name
 * @property {[number, number]} reaction   Ticks between something happening and the bot seeing it
 * @property {[number, number]} think      Ticks between two decisions
 * @property {number} foresight            Share of the reaction time it makes up for by extrapolating, 0..1
 * @property {boolean} knowsBlows          Knows where its own hits send people without having to look
 * @property {import('./pad.js').Hands} hands
 * @property {number} futures              How many things it thinks the target might do next, 1..5
 * @property {number} ways                 Ways into an attack it knows: 1 from where it stands, 2 dashes, hops and dodges in, 3 every trick
 * @property {number} slack                Aiming error it does not notice, in wu
 * @property {number} noise                Random part of every judgement, in damage points
 * @property {number} picky                Expected damage an attack must promise before a calm bot goes for it
 * @property {number} hesitates            Chance to let an opening pass
 * @property {number} heavies              Fondness of heavy attacks, as a factor. Slow attacks are cheap wins against people who cannot dodge yet
 * @property {number} checks               Chance to call off an attack at the last moment when it would miss
 * @property {number} strings              Chance to go on after a hit
 * @property {number} longest              Hits in a row it can keep track of
 * @property {number} charges              Chance to charge a heavy attack when there is time
 * @property {number} notices              Chance to react to an attack it sees coming
 * @property {number} catches             Chance to catch a weapon that is thrown at it
 * @property {number} reads                How much it takes the dodge habits of others into account, 0..1
 * @property {number} habits              Chance to fall into a habit: the same attack by the same way in, two or three times in a row. Also
 *                                        makes it dodge the way it dodged before. Whoever watches can wait for it
 * @property {number} doubts               How well it knows that others will not stand still for a slow attack, 0..1
 * @property {number} bends                Chance to use directional influence, and to use it well
 * @property {number} plans                Recovery: 0 jumps and hopes, 1 rehearses the way home, 2 also varies it
 * @property {number} careful              Chance to check that it can come back before it goes over the edge
 * @property {number} reserve              Jumps or recovery it wants left after an excursion
 * @property {number} hunts                How far it goes after others beyond the edge, 0..1
 * @property {number} arms                How much it wants a weapon while it has none, 0..1
 * @property {number} gadgets              Interest in gadgets and in throwing things, 0..1
 * @property {number} idles                Share of its time it spends strolling about
 * @property {[number, number]} patience   Ticks until it wants to force something
 */

/** @type {Skill[]} Easy, Medium, Hard, Expert */
export const LEVELS = [
  {
    name: 'Easy', reaction: [30, 38], think: [18, 34], foresight: 0.35, knowsBlows: false, hands: { lag: [2, 9], hold: [3, 5], drop: 0.15 },
    futures: 1, ways: 1, slack: 40, noise: 9, picky: 2, hesitates: 0.3, heavies: 0.18, checks: 0, strings: 0, longest: 1, charges: 0.35, notices: 0.12, catches: 0, reads: 0, habits: 0, doubts: 0, bends: 0.15,
    plans: 0, careful: 0.7, reserve: 1, hunts: 0, arms: 0.35, gadgets: 0.35, idles: 0.45, patience: [160, 340],
  },
  {
    name: 'Medium', reaction: [20, 25], think: [16, 28], foresight: 0.8, knowsBlows: false, hands: { lag: [2, 7], hold: [2, 5], drop: 0.1 },
    futures: 1, ways: 2, slack: 22, noise: 6, picky: 2.2, hesitates: 0.2, heavies: 0.3, checks: 0.1, strings: 0.15, longest: 2, charges: 0.3, notices: 0.2, catches: 0.1, reads: 0, habits: 0.35, doubts: 0.1, bends: 0.35,
    plans: 1, careful: 1, reserve: 1, hunts: 0.1, arms: 0.75, gadgets: 0.6, idles: 0.08, patience: [130, 270],
  },
  {
    name: 'Hard', reaction: [13, 16], think: [16, 26], foresight: 0.86, knowsBlows: false, hands: { lag: [2, 6], hold: [2, 4], drop: 0.08 },
    futures: 1, ways: 2, slack: 19, noise: 5, picky: 2.4, hesitates: 0.15, heavies: 0.35, checks: 0.15, strings: 0.22, longest: 2, charges: 0.4, notices: 0.25, catches: 0.3, reads: 0.1, habits: 0.25, doubts: 0.1, bends: 0.5,
    plans: 1, careful: 1, reserve: 1, hunts: 0.25, arms: 1, gadgets: 0.8, idles: 0.03, patience: [110, 230],
  },
  {
    name: 'Expert', reaction: [8, 10], think: [4, 6], foresight: 1, knowsBlows: true, hands: { lag: [0, 0], hold: [2, 4], drop: 0 },
    futures: 5, ways: 3, slack: 8, noise: 0.8, picky: 3, hesitates: 0, heavies: 1, checks: 0.95, strings: 1, longest: 9, charges: 0.6, notices: 0.9, catches: 0.5, reads: 0.85, habits: 0, doubts: 1, bends: 0.95,
    plans: 2, careful: 1, reserve: 1, hunts: 1, arms: 1, gadgets: 1, idles: 0, patience: [80, 180],
  },
];

/** Character of one bot. Rolled once per match, so that two bots of the same level do not play the same game. */
export function rollTemper(rng) {
  return {
    drive: rng.range(0.75, 1.3),       // how much it likes to attack
    caution: rng.range(0.75, 1.3),     // how much it minds being punished
    bounce: rng.range(0.5, 1.6),       // how much it jumps around
    flair: rng.range(0, 1),            // taunts and other nonsense
    roam: rng.range(0.7, 1.3),         // how far from its target it likes to be
  };
}
