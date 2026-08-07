import { describe, expect, test } from 'vitest';
import { newMatchState } from '../src/match-state.js';

describe('newMatchState', () => {
  test('deals a 5-card hand and an 11-card deck to each player, from the real 16-card Deck I', () => {
    const state = newMatchState();

    expect(state.players.A.hand).toHaveLength(5);
    expect(state.players.A.deck).toHaveLength(11);
    expect(state.players.B.hand).toHaveLength(5);
    expect(state.players.B.deck).toHaveLength(11);
  });

  test('each player\'s hand+deck together contain all 16 distinct card values exactly once', () => {
    const state = newMatchState();

    const valuesA = [...state.players.A.hand, ...state.players.A.deck].map((c) => c.value).sort((a, b) => a - b);
    const valuesB = [...state.players.B.hand, ...state.players.B.deck].map((c) => c.value).sort((a, b) => a - b);

    expect(valuesA).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    expect(valuesB).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
  });

  test('starts with no encounters and no winner', () => {
    const state = newMatchState();

    expect(state.encounters).toEqual([]);
    expect(state.winner).toBeNull();
  });
});
