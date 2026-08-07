import { DECK_I } from './deck.js';
import type { Card, GameState } from './types.js';

function shuffled(cards: Card[]): Card[] {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Fresh match: both players get their own shuffled Deck I, 5-card starting hand. */
export function newMatchState(): GameState {
  const deckA = shuffled(DECK_I);
  const deckB = shuffled(DECK_I);
  return {
    players: {
      A: { hand: deckA.slice(0, 5), deck: deckA.slice(5), discard: [] },
      B: { hand: deckB.slice(0, 5), deck: deckB.slice(5), discard: [] },
    },
    encounters: [],
    winner: null,
  };
}
