// Decides who is heard. Three voices per sound, 28 in total, and when the house is full the voice that matters least leaves.
// Knows nothing about WebAudio: a voice only has to offer `stop()` and `boost(vol)`.

export const PER_SOUND = 3;
export const TOTAL = 28;
/** The same sound again within this time is one louder sound, not two. A little under one simulation tick. */
export const MERGE = 0.0145;

/**
 * @typedef {Object} Voice
 * @property {string} id
 * @property {number} start   Context time
 * @property {number} end     Context time at which it will have finished
 * @property {number} vol     Linear gain
 * @property {number} rank    0 = scenery, 1 = action, 2 = must be heard (KO, countdown, ui)
 * @property {() => void} stop
 * @property {(vol: number) => void} boost
 */

/** How much would be missed if this voice stopped now: louder, younger and more important voices score higher. */
export function worth(voice, now) {
  const age = Math.max(0, Math.min(1, (now - voice.start) / Math.max(0.05, voice.end - voice.start)));
  return voice.rank * 10 + voice.vol * 10 ** (-1.6 * age); // one-shots decay, so most of a sound is gone halfway through
}

export class VoicePool {
  constructor() { /** @type {Voice[]} */ this.list = []; }

  /** Forget voices that have ended. */
  sweep(now) {
    let keep = 0;
    for (const v of this.list) if (v.end > now) this.list[keep++] = v;
    this.list.length = keep;
  }

  /** A voice of `id` that started within the same tick, to be boosted instead of doubled. */
  twin(id, now) {
    for (const v of this.list) if (v.id === id && Math.abs(v.start - now) < MERGE) return v;
    return null;
  }

  /**
   * Make room for a new sound, stealing if needed.
   * @returns {boolean} false if everything that is playing matters more
   */
  admit(id, rank, vol, now) {
    this.sweep(now);
    let same = 0, weakest = null, weakestSame = null;
    for (const v of this.list) {
      if (!weakest || worth(v, now) < worth(weakest, now)) weakest = v;
      if (v.id !== id) continue;
      same++;
      if (!weakestSame || worth(v, now) < worth(weakestSame, now)) weakestSame = v;
    }
    if (same >= PER_SOUND) { this._drop(weakestSame); return true; }
    if (this.list.length >= TOTAL) {
      if (worth(weakest, now) > rank * 10 + vol) return false;
      this._drop(weakest);
    }
    return true;
  }

  add(voice) { this.list.push(voice); return voice; }

  _drop(voice) {
    voice.stop();
    this.list.splice(this.list.indexOf(voice), 1);
  }

  stopAll() {
    for (const v of this.list) v.stop();
    this.list.length = 0;
  }
}
