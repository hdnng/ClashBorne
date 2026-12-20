// Matches without a screen, as fast as the machine allows: tests, balance runs, determinism checks.
import { PHASE } from '../sim/constants.js';
import { Match } from '../sim/match.js';
import { T } from '../data/tuning.js';
import { ReplayRecorder } from './replay.js';

/** With neither a time limit nor a decision a match would never end. This is 20 minutes. */
const ENDLESS = 20 * 60 * 60;

/** @typedef {{ think(match: Match): number } | ((match: Match, index: number) => number)} Controller  Returns InputFrame bits */

/**
 * Run a match to its end, or for `maxTicks` ticks.
 * @param {Object} o
 * @param {Partial<import('../sim/state.js').MatchConfig>} o.config
 * @param {Controller[]} [o.controllers]   One per slot, bots for example. Whoever has none stands still
 * @param {number} [o.maxTicks]
 * @param {boolean | { hashEvery?: number }} [o.record]   Keep a replay, optionally with the recorder's options
 * @param {(match: Match, inputs: number[]) => boolean | void} [o.onTick]   After every tick; return false to stop
 * @returns {{ match: Match, ticks: number, hash: number, replay: ?import('./replay.js').Replay }}
 */
export function runHeadless({ config, controllers = [], maxTicks, record = false, onTick }) {
  const match = new Match(config);
  const recorder = record ? new ReplayRecorder(match, record === true ? {} : record) : null;
  const inputs = match.fighters.map(() => 0);
  const limit = maxTicks ?? (match.config.timeLimit ? T.match.countdown + match.config.timeLimit + T.match.finish + 1 : ENDLESS);

  while (match.tick < limit && match.phase !== PHASE.OVER) {
    for (let i = 0; i < inputs.length; i++) {
      const c = controllers[i];
      inputs[i] = !c ? 0 : typeof c === 'function' ? c(match, i) : c.think(match);
    }
    match.step(inputs);
    recorder?.add(inputs);
    if (onTick?.(match, inputs) === false) break;
  }
  return { match, ticks: match.tick, hash: match.hash(), replay: recorder?.finish() ?? null };
}
