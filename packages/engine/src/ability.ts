import type { AbilityResolver, EncounterSlot, GameState, PlayedCard } from './types.js';

/** The card that did NOT win the signet. Null on a tie (no loser, no phase 2). */
export function loserOf(slot: EncounterSlot): PlayedCard | null {
  if (slot.signetHolder === null) return null;
  return slot.signetHolder === 'A' ? slot.cardB : slot.cardA;
}

/**
 * Phase 2 (Activate ability): only the loser of the CURRENT (latest) encounter
 * activates its ability. Past encounters are never re-checked here — that's the
 * "no cascading ability triggers" rule from the rulebook.
 */
export function activatePhase2(
  state: GameState,
  resolvers: Partial<Record<number, AbilityResolver>>
): GameState {
  const currentIndex = state.encounters.length - 1;
  const currentSlot = state.encounters[currentIndex];
  if (!currentSlot) return state;

  const loser = loserOf(currentSlot);
  if (!loser) return state;

  const resolver = resolvers[loser.card.value];
  if (!resolver) return state;

  return resolver(state, { encounterIndex: currentIndex, loser });
}
