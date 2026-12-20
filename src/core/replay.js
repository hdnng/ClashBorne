// Replays. A match is its config plus the buttons that were pressed, so that is all a replay holds, together with state hashes that prove
// the playback is the same match. Buttons are stored as runs: players hold them far longer than one tick.
import { Match } from '../sim/match.js';

const VERSION = 1;

/**
 * @typedef {Object} Replay        Plain data, ready for JSON
 * @property {number} version
 * @property {import('../sim/state.js').MatchConfig} config
 * @property {number} ticks
 * @property {number[][]} tracks   Per fighter: [bits, ticks, bits, ticks, ...]
 * @property {number} hashEvery    Distance between two entries of `hashes` in ticks
 * @property {number[]} hashes     State hash after tick hashEvery, 2 * hashEvery, ...
 * @property {number} finalHash    State hash after the last tick
 */

export class ReplayRecorder {
  /**
   * @param {Match} match  The match to record, before its first step
   * @param {{ hashEvery?: number }} [options]  1 pins a divergence down to the tick; larger values make the file smaller
   */
  constructor(match, { hashEvery = 1 } = {}) {
    this.match = match;
    this.hashEvery = hashEvery;
    this.tracks = match.fighters.map(() => []);
    this.hashes = [];
    this.ticks = 0;
  }

  /** Call after every match.step(inputs), with the same inputs. */
  add(inputs) {
    this.tracks.forEach((track, i) => {
      const bits = inputs[i] | 0, end = track.length;
      if (end > 0 && track[end - 2] === bits) track[end - 1]++; else track.push(bits, 1);
    });
    this.ticks++;
    if (this.ticks % this.hashEvery === 0) this.hashes.push(this.match.hash());
  }

  /** @returns {Replay} everything recorded so far. Recording may go on afterwards. */
  finish() {
    return {
      version: VERSION, config: structuredCloneOf(this.match.config), ticks: this.ticks, tracks: this.tracks.map(t => t.slice()),
      hashEvery: this.hashEvery, hashes: this.hashes.slice(), finalHash: this.match.hash(),
    };
  }
}

const structuredCloneOf = plain => JSON.parse(JSON.stringify(plain));

/** Reads the tracks of a replay back, one tick at a time. */
export class ReplayReader {
  /** @param {Replay} replay */
  constructor(replay) {
    if (replay.version !== VERSION) throw new Error(`Replay version ${replay.version} cannot be played, expected ${VERSION}`);
    this.replay = replay;
    this.tick = 0;
    this.at = replay.tracks.map(() => 0);       // position in each track
    this.left = replay.tracks.map(t => t[1] ?? 0); // ticks left of the run at that position
    this.inputs = replay.tracks.map(() => 0);
  }

  /** Inputs of the next tick for match.step(), in an array that is reused; null after the last one. */
  next() {
    if (this.tick >= this.replay.ticks) return null;
    this.tick++;
    this.replay.tracks.forEach((track, i) => {
      if (this.left[i] === 0) { this.at[i] += 2; this.left[i] = track[this.at[i] + 1]; }
      this.inputs[i] = track[this.at[i]];
      this.left[i]--;
    });
    return this.inputs;
  }
}

/**
 * Play a replay from the start and compare it with the recording.
 * @param {Replay} replay
 * @param {{ onTick?: (match: Match, inputs: number[]) => void, stopOnDivergence?: boolean }} [options]
 * @returns {{ match: Match, ticks: number, ok: boolean, divergedAt: number }}
 *   divergedAt: first recorded tick whose hash differs, 0 if there is none. Exact when the replay has a hash for every tick
 */
export function playReplay(replay, { onTick, stopOnDivergence = true } = {}) {
  const match = new Match(replay.config), reader = new ReplayReader(replay);
  let divergedAt = 0;
  const compare = expected => { if (divergedAt === 0 && match.hash() !== expected) divergedAt = match.tick; };
  for (let inputs = reader.next(); inputs; inputs = reader.next()) {
    match.step(inputs);
    if (match.tick % replay.hashEvery === 0) compare(replay.hashes[match.tick / replay.hashEvery - 1]);
    onTick?.(match, inputs);
    if (divergedAt > 0 && stopOnDivergence) break;
  }
  if (match.tick === replay.ticks) compare(replay.finalHash);
  return { match, ticks: match.tick, ok: divergedAt === 0, divergedAt };
}
