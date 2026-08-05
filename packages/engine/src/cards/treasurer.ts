import type { AbilityResolver } from '../types.js';

/**
 * Treasurer (12): ongoing — "The card that wins the previous encounter is
 * worth 1 additional signet." Fixed positional reference (the encounter
 * immediately before Treasurer's own) — not a player-chosen target.
 */
export const treasurerResolver: AbilityResolver = (state, { encounterIndex, loser }) => {
  const previousIndex = encounterIndex - 1;
  const previousSlot = state.encounters[previousIndex];

  const encounters = state.encounters.map((slot, i) => {
    if (i === encounterIndex) {
      const loserSide: 'cardA' | 'cardB' = slot.cardA === loser ? 'cardA' : 'cardB';
      const updatedLoser = { ...loser, ongoingTokens: [...(loser.ongoingTokens ?? []), 'treasurer-active'] };
      return { ...slot, [loserSide]: updatedLoser };
    }
    if (i === previousIndex && previousSlot?.signetHolder) {
      const winnerSide = previousSlot.signetHolder === previousSlot.cardA.owner ? 'cardA' : 'cardB';
      const winner = previousSlot[winnerSide];
      return { ...slot, [winnerSide]: { ...winner, extraSignets: (winner.extraSignets ?? 0) + 1 } };
    }
    return slot;
  });

  return { ...state, encounters };
};
