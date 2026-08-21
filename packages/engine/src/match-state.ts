import { DECK_I } from './deck.js';
import type { Card, GameState } from './types.js';

/** Deterministic PRNG (mulberry32) so matches can be reproduced for tests/harness. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(cards: Card[], rng: () => number): Card[] {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Fresh match: both players get their own shuffled Deck I, 5-card starting hand.
 * When `seed` is provided the shuffle is deterministic (seeded), which makes tests
 * and the AI tuning harness reproducible; production omits it and uses Math.random.
 */
export function newMatchState(seed?: number): GameState {
  const rng = seed !== undefined ? mulberry32(seed) : Math.random;
  const deckA = shuffled(DECK_I, rng);
  const deckB = shuffled(DECK_I, rng);
  return {
    players: {
      A: { hand: deckA.slice(0, 5), deck: deckA.slice(5), discard: [] },
      B: { hand: deckB.slice(0, 5), deck: deckB.slice(5), discard: [] },
    },
    encounters: [],
    winner: null,
  };
}