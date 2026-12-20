// The names of everything that can be heard. Pure data: other systems and the tests read it without touching WebAudio.
import { WEAPONS } from '../sim/constants.js';

export const SURFACES = Object.freeze(['stone', 'wood', 'metal', 'grass']);
/** Everything a fighter can strike with, bare hands included. */
export const STRIKERS = Object.freeze(['unarmed', ...WEAPONS]);
export const ELEMENTS = Object.freeze(['fire', 'steam', 'thunder', 'water', 'bell', 'sun', 'paper', 'wind', 'stone', 'spirit', 'ice']);
export const TRACK_IDS = Object.freeze(['menu', 'sunspire', 'observatory', 'foundry', 'lantern', 'results']);
export const AMBIENCE_IDS = Object.freeze(['sunspire', 'observatory', 'foundry', 'lantern']);
export const BUS_NAMES = Object.freeze(['master', 'music', 'sfx', 'ambience', 'ui']);

const UI = ['ui.move', 'ui.ok', 'ui.back', 'ui.error', 'ui.start', 'ui.join', 'ui.ready'];
/** Heard within the first seconds of any match, so they are rendered before it starts. */
const COMBAT = [
  ...SURFACES.map(s => `step.${s}`),
  'jump', 'jump.air', 'jump.wall', 'land.soft', 'land.hard', 'bounce', 'dash', 'skid', 'dodge', 'dodge.chase', 'cling', 'fastfall',
  ...STRIKERS.flatMap(w => [`swing.${w}`, `swing.${w}.heavy`]),
  ...STRIKERS.flatMap(w => [1, 2, 3].map(n => `hit.${w}.${n}`)),
  'charge.start', 'charge.full', 'throw', 'pickup', 'catch', 'drop', 'arrow.shoot', 'arrow.hit', 'ko', 'respawn', 'count', 'go',
];
/** Rendered in idle time after the combat set. */
const LATER = ['bomb.stick', 'bomb.tick', 'bomb.boom', 'orb.bounce', 'mine.arm', 'mine.snap', 'ko.final', ...ELEMENTS.map(e => `sig.${e}`)];
/** Only heard on one stage, so they are rendered with it and forgotten after it. */
export const STAGE_SOUNDS = Object.freeze({ foundry: ['gust.warn', 'gust'], lantern: ['bridge.crack', 'bridge.fall', 'bridge.build'] });

/** Sound sets in the order in which they are prepared. */
export const SETS = Object.freeze({ ui: Object.freeze(UI), combat: Object.freeze(COMBAT), later: Object.freeze(LATER) });
export const SFX_IDS = Object.freeze([...COMBAT, ...LATER, ...Object.values(STAGE_SOUNDS).flat(), ...UI]);
