import type { AbilityResolver } from '../types.js';
import { previousEncounterIndex } from '../encounter-row.js';

/**
 * Treasurer (12): ongoing — "The card that wins the previous encounter is
 * worth 1 additional signet." Fixed positional reference (the active encounter
 * immediately before Treasurer's own, skipping removed slots) — not a
 * player-chosen target.
 */
export const treasurerResolver: AbilityResolver = (state, { encounterIndex, loser }) => {
  const previousIndex = previousEncounterIndex(state, encounterIndex);
  const previousSlot = previousIndex !== null ? state.encounters[previousIndex] : undefined;

  const encounters = state.encounters.map((slot, i) => {
    if (i === encounterIndex) {
      const loserSide: 'cardA' | 'cardB' = slot.cardA === loser ? 'cardA' : 'cardB';
      const updatedLoser = { ...loser, ongoingTokens: [...(loser.ongoingTokens ?? []), 'treasurer-active'] };
      return { ...slot, [loserSide]: updatedLoser };
    }
    if (i === previousIndex && previousSlot?.signetHolder) {
      const winnerSide: 'cardA' | 'cardB' = previousSlot.signetHolder === previousSlot.cardA.owner ? 'cardA' : 'cardB';
      const winner = previousSlot[winnerSide];
      return { ...slot, [winnerSide]: { ...winner, extraSignets: (winner.extraSignets ?? 0) + 1 } };
    }
    return slot;
  });

  return { ...state, encounters };
};
