import type { AbilityResolver } from '../types.js';

/**
 * Saboteur (5): "Your opponent discards the top 2 cards of their deck.
 * Your opponent places both cards face up onto their discard pile."
 */
export const saboteurResolver: AbilityResolver = (state, { loser }) => {
  const opponent = loser.owner === 'A' ? 'B' : 'A';
  const opponentState = state.players[opponent];
  const discarded = opponentState.deck.slice(0, 2);
  const remainingDeck = opponentState.deck.slice(2);

  return {
    ...state,
    players: {
      ...state.players,
      [opponent]: {
        ...opponentState,
        deck: remainingDeck,
        discard: [...opponentState.discard, ...discarded],
      },
    },
  };
};
