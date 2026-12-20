// Who presses the buttons. Every controller has the same shape: think(match) → InputFrame bits.
import { createBot, createDummy } from '../ai/index.js';

/**
 * @param {import('../sim/state.js').SlotConfig & { device?: string }} slot
 * @param {number} index  Fighter index
 * @param {number} seed   Match seed; bots derive their own stream from it, so a match replays from its config alone
 * @param {{ sample(deviceId: string): number }} input
 */
export function makeController(slot, index, seed, input) {
  if (slot.control === 'human') return { think: () => input.sample(slot.device) };
  if (slot.control === 'dummy') return createDummy({ slot: index, behavior: 'stand', di: 'none' });
  return createBot({ level: slot.level, slot: index, seed: (Math.imul(seed, 2654435761) ^ ((index + 1) * 7919)) >>> 0 });
}
