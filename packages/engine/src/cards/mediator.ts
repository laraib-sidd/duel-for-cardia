import type { AbilityResolver } from '../types.js';

/**
 * Mediator (4): ongoing — "This encounter is a tie."
 * While the ongoing token remains, the signet returns to supply and no card wins.
 * If the token is later removed, the higher-influence card immediately wins
 * (that reversal is handled by reevaluateEncounter + the token-removal effect,
 * not here — this resolver only handles the initial activation).
 */
export const mediatorResolver: AbilityResolver = (state, { encounterIndex, loser }) => {
  const slot = state.encounters[encounterIndex];
  const loserSide: 'cardA' | 'cardB' = slot.cardA === loser ? 'cardA' : 'cardB';

  const updatedLoser = {
    ...loser,
    ongoingTokens: [...(loser.ongoingTokens ?? []), 'mediator-forced-tie'],
  };

  const updatedSlot = {
    ...slot,
    [loserSide]: updatedLoser,
    signetHolder: null,
    forcedTie: true,
  };

  const encounters = state.encounters.map((s, i) => (i === encounterIndex ? updatedSlot : s));
  return { ...state, encounters };
};
