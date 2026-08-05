import type { Card, GameState } from '@cardia/engine';

export function makeGame(handA: Card[], deckA: Card[], handB: Card[], deckB: Card[]): GameState {
  return {
    players: {
      A: { hand: handA, deck: deckA, discard: [] },
      B: { hand: handB, deck: deckB, discard: [] },
    },
    encounters: [],
    winner: null,
  };
}
