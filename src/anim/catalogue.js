// What the Animation Viewer can show: every clip and every move, grouped, with the way to perform each of them (see take.js).
//
// `by` says who performs an entry:
//   'loop' 'once'  the clip alone, on an empty floor. `air`: off the ground, [vx, vy] = the speed at which it is usually seen
//   'gait'         the cycle at the speed of the character
//   'move'         an attack, thrown in a real match
//   a function     a scene in a real match: called with (t, sim) before every tick, returns the buttons held on that tick
// `note` is one or two sentences about what there is to see.
import { IN } from '../sim/constants.js';
import { getMove, moveIdFor } from '../sim/moves.js';
import { getClip } from './library.js';

const held = (t, from, to, bits) => (t >= from && t < to ? bits : 0);
/** Be hit on tick 4: launch speed in wu per tick, angle seen from the attacker. */
const struck = (speed, angle) => (t, sim) => { if (t === 4) sim.hit(speed, angle); return 0; };

const MOVEMENT = [
  { id: 'idle', label: 'Idle', by: 'loop', note: 'Every breath moves hips, chest, arms and head one after the other. The feet stay exactly where they are.' },
  { id: 'walk', label: 'Walk', by: 'gait', note: 'The cycle is driven by the distance covered, never by a clock. That is why the feet cannot slide at any speed.' },
  { id: 'run', label: 'Run', by: 'gait', note: 'Contact, down, passing, up. Twice per cycle both feet are off the ground, and the arms swing against the legs.' },
  { id: 'startStop', label: 'Start and stop', ticks: 92, by: t => held(t, 4, 46, IN.RIGHT), note: 'Runs off on the foot that is free, then brakes with the weight behind the front foot.' },
  { id: 'turn', label: 'Turn around', ticks: 164, by: t => held(t, 4, 40, IN.RIGHT) | held(t, 40, 96, IN.LEFT) | held(t, 96, 128, IN.RIGHT), note: 'Brakes while still sliding the old way, then pushes off. Planted feet stay planted through the turn.' },
  { id: 'dash', label: 'Dash', ticks: 50, by: t => held(t, 2, 3, IN.DASH), note: 'One push, one long stretched pose, and a step to catch the weight.' },
  { id: 'skid', label: 'Skid', ticks: 34, lead: 34, by: t => held(t, 0, 34, IN.RIGHT) | held(t, 34, 42, IN.LEFT), note: 'From full speed into the other direction.' },
  { id: 'dodgeSpot', label: 'Spot dodge', ticks: 44, by: t => held(t, 2, 3, IN.DODGE), note: 'Pulls everything in and lets the blow pass. In the air it can be broken off with an attack.' },
  { id: 'dodgeDir', label: 'Dodge forward', ticks: 44, by: t => held(t, 2, 3, IN.DODGE) | held(t, 2, 4, IN.RIGHT), note: 'The shimmer marks the ticks on which nothing can touch the fighter.' },
  { id: 'dodgeBack', label: 'Dodge back', ticks: 44, by: t => held(t, 2, 3, IN.DODGE | IN.LEFT), note: 'Leans away without losing sight of the opponent.' },
];

const AIR = [
  { id: 'jump', label: 'Full jump', ticks: 76, by: t => held(t, 4, 16, IN.JUMP), note: 'Take-off, rise, top, fall and landing. In the air the pose follows the vertical speed.' },
  { id: 'doubleJump', label: 'Double jump', ticks: 100, by: t => held(t, 4, 16, IN.JUMP) | held(t, 26, 34, IN.JUMP), note: 'The second jump is a gesture of its own on top of the flight.' },
  { id: 'runJump', label: 'Running jump', ticks: 78, lead: 30, by: t => held(t, 0, 60, IN.RIGHT) | held(t, 32, 46, IN.JUMP), note: 'Leaves the ground in the middle of a stride and runs on after the landing.' },
  { id: 'dodgeAir', label: 'Air dodge', ticks: 84, by: t => held(t, 4, 16, IN.JUMP) | held(t, 18, 19, IN.DODGE) | held(t, 18, 20, IN.RIGHT | IN.UP), note: 'The same dodge, aimed along the stick. There is only one until the next landing.' },
  { id: 'dive', label: 'Fast-fall', ticks: 66, by: t => held(t, 4, 16, IN.JUMP) | held(t, 32, 40, IN.DOWN), note: 'A tap down at the top of the jump folds the body into a dive.' },
  { id: 'jumpStart', label: 'Take-off', by: 'once', note: 'The crouch before the jump. It is short, because the jump must answer at once.' },
  { id: 'jumpRise', label: 'Rising', by: 'loop', air: [0, -11], note: 'Pulled up by the chest, legs trailing.' },
  { id: 'apex', label: 'Top of the jump', by: 'loop', air: [0, 0], note: 'The moment without weight between rising and falling.' },
  { id: 'fall', label: 'Falling', by: 'loop', air: [0, 10], note: 'Arms up, legs reaching for the ground.' },
  { id: 'fastFall', label: 'Diving', by: 'loop', air: [0, 20], note: 'As narrow as possible.' },
  { id: 'airJump', label: 'Air jump', by: 'once', air: [0, -7], note: 'Kicks off from nothing and unfolds again.' },
  { id: 'land', label: 'Landing', by: 'once', from: 'fall', note: 'The legs take the weight, then the body follows and comes back up.' },
  { id: 'wallCling', label: 'Wall cling', by: 'loop', air: [0, 0], wall: 1, note: 'Hands and feet on the stone, weight hanging below them.' },
  { id: 'wallJump', label: 'Wall jump', by: 'once', air: [-6, -8], from: 'wallCling', note: 'A push with both legs, and the body turns away from the wall.' },
];

const REACTIONS = [
  { id: 'hurtLight', label: 'Light hit', ticks: 48, by: struck(7, -160), note: 'Both fighters freeze on the moment of impact. Then the blow travels from the head through the spine.' },
  { id: 'hurtHeavy', label: 'Heavy hit', ticks: 84, by: struck(15, -135), note: 'Lifted off the feet, bent around the point of impact.' },
  { id: 'tumble', label: 'Launched', ticks: 132, by: struck(25, -125), note: 'Out of control: the body turns along its flight path until the hitstun ends.' },
  { id: 'spiral', label: 'Tumble', clip: 'tumble', by: 'loop', air: [-13, -9], note: 'The spin of a strong launch, on its own.' },
  { id: 'ko', label: 'Knocked out', by: 'loop', air: [-26, -6], note: 'The last thing anybody sees before the edge of the picture.' },
];

const ACTING = [
  { id: 'intro', label: 'Entrance', by: 'once', note: 'Plays during the countdown.' },
  { id: 'taunt', label: 'Taunt', by: 'once', note: 'Can be broken off at any time, if somebody does not see the joke.' },
  { id: 'victory', label: 'Victory', by: 'loop', note: 'On the results screen, with the winning line.' },
  { id: 'defeat', label: 'Defeat', by: 'loop', note: 'Second place, or worse.' },
  { id: 'respawn', label: 'Back in the fight', by: 'loop', note: 'Waiting on the floating shard, until the player moves.' },
  { id: 'pickup', label: 'Pick up', by: 'once', note: 'A quick grab that does not stop the fight.' },
  { id: 'throw', label: 'Throw the weapon', ticks: 44, by: t => held(t, 2, 3, IN.PICKUP), armed: true, cut: true, note: 'The arm that holds it throws it, so a bow flies from the far hand. It leaves on tick 4 of the throw.' },
  { id: 'throwGadget', label: 'Throw a gadget', ticks: 44, by: t => held(t, 2, 3, IN.PICKUP), gadget: 'bomb', cut: true, note: 'From the free hand. The other one keeps the weapon where it is.' },
];

const moves = list => list.map(([id, label]) => ({ id, label, by: 'move' }));
const ATTACKS = moves([
  ['nlight', 'Neutral light'], ['slight', 'Side light'], ['dlight', 'Down light'], ['nair', 'Neutral air'], ['sair', 'Side air'], ['dair', 'Down air'],
  ['recovery', 'Recovery'], ['gpound', 'Ground pound'],
]);
const SIGNATURES = moves([['nsig', 'Neutral signature'], ['ssig', 'Side signature'], ['dsig', 'Down signature']]);
/** The attacks of the mannequin: the worked examples of docs/ANIMATION_GUIDE.md. */
const EXAMPLES = moves([['slash', 'Slash'], ['kick', 'Kick'], ['flip', 'Somersault']]);

/**
 * @typedef {Object} Entry
 * @property {string} id               The name of the clip or the slot of the move, unless `clip` says otherwise
 * @property {string} label
 * @property {'loop'|'once'|'gait'|'move'|Function} by
 * @property {string} [clip]
 * @property {number} [ticks]          Scenes: length of the recording
 * @property {number} [lead]           Scenes: ticks that run before the recording begins
 * @property {[number, number]} [air]  Clips shown off the ground: usual velocity
 * @property {1} [wall]                There is a wall in front of the fighter
 * @property {string} [from]           'once' clips: what the fighter was doing before
 * @property {string} [gadget]         Scenes: what the fighter holds besides the weapon
 * @property {boolean} [cut]           Scenes: they cannot lead back into their own beginning
 * @property {boolean} [armed]         Only with a weapon
 * @property {string} [note]
 */
/** @type {{ id: string, label: string, entries: Entry[] }[]} */
export const CATALOGUE = [
  { id: 'movement', label: 'Movement', entries: MOVEMENT }, { id: 'air', label: 'Air', entries: AIR }, { id: 'reactions', label: 'Reactions', entries: REACTIONS },
  { id: 'acting', label: 'Acting', entries: ACTING }, { id: 'attacks', label: 'Attacks', entries: [...ATTACKS, ...EXAMPLES] }, { id: 'signatures', label: 'Signatures', entries: SIGNATURES },
];

/**
 * 'full': there is something to see. 'data': the move has numbers but no animation yet. '': neither.
 * @param {string} charId @param {string} weapon @param {Entry} entry
 */
export function entryStatus(charId, weapon, entry) {
  if (entry.armed && weapon === 'unarmed') return '';
  if (typeof entry.by === 'function' || getClip(charId, weapon, entry.clip ?? entry.id)) return 'full';
  return entry.by === 'move' && getMove(moveIdFor(charId, weapon, entry.id)) ? 'data' : '';
}

/** What an entry is called with this loadout: bare hands have heavy attacks where a weapon has signatures. */
export const labelOf = (entry, weapon) => (weapon === 'unarmed' ? entry.label.replace('signature', 'heavy') : entry.label);

/** The entries of a group that exist for this loadout. @returns {Entry[]} */
export const entriesOf = (charId, weapon, groupId) => CATALOGUE.find(g => g.id === groupId).entries.filter(e => entryStatus(charId, weapon, e));
