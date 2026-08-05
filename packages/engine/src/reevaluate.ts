import { resolveEncounter } from './encounter.js';
import type { EncounterSlot } from './types.js';

/**
 * Recomputes signetHolder for a slot from its cards' current modifiers.
 * Never re-fires abilities — per the rulebook, a passive influence change
 * only moves/clears the signet, it does not retrigger the newly-losing card.
 */
export function reevaluateEncounter(slot: EncounterSlot): EncounterSlot {
  return resolveEncounter(slot.cardA, slot.cardB);
}
