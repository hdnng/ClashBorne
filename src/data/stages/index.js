import sunspire from './sunspire.js';
import observatory from './observatory.js';
import foundry from './foundry.js';
import lantern from './lantern.js';

export const STAGES = [sunspire, observatory, foundry, lantern];
export const STAGE_IDS = STAGES.map(s => s.id);
const byId = new Map(STAGES.map(s => [s.id, s]));
export function getStage(id) {
  const s = byId.get(id);
  if (!s) throw new Error(`Unknown stage: ${id}`);
  return s;
}
