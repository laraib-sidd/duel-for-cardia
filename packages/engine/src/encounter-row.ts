import type { EncounterSlot, GameState } from './types.js';

/**
 * Encounter-row surgery: removing encounters (Hired Blade discarding both cards,
 * Swamp Guardian reclaiming) and resolving relative positional references.
 *
 * Per the rulebook, when both cards of a past encounter are discarded the row
 * closes the gap — later encounters shift one position. All abilities that
 * reference "previous encounter" / "following encounter" must resolve against
 * the CURRENT active row, never a stale absolute index.
 */

export type RemovedEncounterReason = 'hired-blade' | 'swamp-guardian' | 'other';

export interface RemovedEncounterEvent {
  removed: EncounterSlot;
  reason: RemovedEncounterReason;
  /** All signets that returned to supply because of this removal. */
  returnedSignets: number;
}

export interface CardRef {
  encounterIndex: number;
  side: 'cardA' | 'cardB';
}

function signetsOnSlot(slot: EncounterSlot): number {
  return (slot.signetHolder !== null ? 1 : 0) + (slot.cardA.extraSignets ?? 0) + (slot.cardB.extraSignets ?? 0);
}

/**
 * Remove an encounter from the active rules row. Its signets return to supply.
 * Cards are NOT auto-moved to hand/discard here — the caller decides the card
 * destinations (Hired Blade discards both; Swamp Guardian returns own + discards
 * opponent). The removed slot is dropped so later positions compact; the removed
 * slot is returned via the event for the UI history log.
 */
export function removeEncounter(
  game: GameState,
  encounterIndex: number,
  reason: RemovedEncounterReason,
): { game: GameState; event: RemovedEncounterEvent } {
  const removed = game.encounters[encounterIndex];
  if (!removed) return { game, event: { removed, reason, returnedSignets: 0 } };

  const encounters = game.encounters.filter((_, i) => i !== encounterIndex);
  const returnedSignets = signetsOnSlot(removed);

  return {
    game: { ...game, encounters },
    event: { removed, reason, returnedSignets },
  };
}

/** The last active encounter before the given index in the compacted row, or null. */
export function previousEncounterIndex(game: GameState, currentIndex: number): number | null {
  for (let i = currentIndex - 1; i >= 0; i--) {
    const slot = game.encounters[i];
    if (slot && !slot.discarded && !slot.reclaimedBy) return i;
  }
  return null;
}

/** All active (non-removed) played cards in the row, for legal-target generation. */
export function activePlayedCards(game: GameState): CardRef[] {
  const refs: CardRef[] = [];
  game.encounters.forEach((slot, i) => {
    if (slot.discarded || slot.reclaimedBy) return;
    refs.push({ encounterIndex: i, side: 'cardA' });
    refs.push({ encounterIndex: i, side: 'cardB' });
  });
  return refs;
}

/** Total signets physically on the row (for tests / invariants). */
export function totalSignetsInRow(game: GameState): number {
  return game.encounters.reduce((sum, slot) => sum + signetsOnSlot(slot), 0);
}