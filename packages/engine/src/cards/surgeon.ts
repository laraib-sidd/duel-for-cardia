import type { AbilityResolver } from '../types.js';

/** Surgeon (3): "Add -5 influence to the next card you play." */
export const surgeonResolver: AbilityResolver = (state, { loser }) => {
  const ownerState = state.players[loser.owner];
  return {
    ...state,
    players: {
      ...state.players,
      [loser.owner]: {
        ...ownerState,
        pendingModifiers: [...(ownerState.pendingModifiers ?? []), -5],
      },
    },
  };
};
