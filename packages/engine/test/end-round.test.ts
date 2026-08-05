import { describe, expect, test } from 'vitest';
import { endRound } from '../src/end-round.js';
import type { Card, GameState } from '../src/types.js';

function makeState(deckA: Card[], deckB: Card[]): GameState {
  return {
    players: {
      A: { hand: [], deck: deckA, discard: [] },
      B: { hand: [], deck: deckB, discard: [] },
    },
    encounters: [],
    winner: null,
  };
}

describe('endRound (Phase 3 draw step)', () => {
  test('each player draws exactly 1 card from their own deck into their hand', () => {
    const state = makeState(
      [{ value: 5, name: 'Saboteur' }, { value: 9, name: 'Ambusher' }],
      [{ value: 2, name: 'Void Mage' }],
    );

    const result = endRound(state);

    expect(result.players.A.hand).toEqual([{ value: 5, name: 'Saboteur' }]);
    expect(result.players.A.deck).toEqual([{ value: 9, name: 'Ambusher' }]);
    expect(result.players.B.hand).toEqual([{ value: 2, name: 'Void Mage' }]);
    expect(result.players.B.deck).toEqual([]);
  });

  test('an empty deck means no draw — not a loss condition here', () => {
    const state = makeState([], [{ value: 2, name: 'Void Mage' }]);

    const result = endRound(state);

    expect(result.players.A.hand).toEqual([]);
    expect(result.winner).toBeNull();
  });

  test('discard piles are never reshuffled back into the deck', () => {
    const state: GameState = {
      players: {
        A: { hand: [], deck: [], discard: [{ value: 1, name: 'Hired Blade' }] },
        B: { hand: [], deck: [], discard: [] },
      },
      encounters: [],
      winner: null,
    };

    const result = endRound(state);

    expect(result.players.A.deck).toEqual([]);
    expect(result.players.A.discard).toEqual([{ value: 1, name: 'Hired Blade' }]);
  });
});
