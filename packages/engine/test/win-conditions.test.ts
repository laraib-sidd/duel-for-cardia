import { describe, expect, test } from 'vitest';
import { resolveEncounter } from '../src/encounter.js';
import { countSignets, checkEndOfRoundWin, checkPhase1Win } from '../src/win-conditions.js';
import type { GameState, PlayedCard } from '../src/types.js';

function makeState(encounters: GameState['encounters'], handSizes: { A: number; B: number } = { A: 5, B: 5 }): GameState {
  return {
    players: {
      A: { hand: new Array(handSizes.A).fill({ value: 1, name: 'x' }), deck: [], discard: [] },
      B: { hand: new Array(handSizes.B).fill({ value: 1, name: 'x' }), deck: [], discard: [] },
    },
    encounters,
    winner: null,
  };
}

function win(owner: 'A' | 'B', opponent: 'A' | 'B'): ReturnType<typeof resolveEncounter> {
  const winnerCard: PlayedCard = { card: { value: 9, name: 'Ambusher' }, owner, modifiers: [] };
  const loserCard: PlayedCard = { card: { value: 1, name: 'Hired Blade' }, owner: opponent, modifiers: [] };
  return owner === 'A' ? resolveEncounter(winnerCard, loserCard) : resolveEncounter(loserCard, winnerCard);
}

describe('countSignets', () => {
  test('counts one signet per encounter won, plus any extraSignets on that player\'s cards', () => {
    const slot1 = win('A', 'B');
    const slot2 = win('A', 'B');
    const slot3 = { ...win('B', 'A'), cardB: { ...win('B', 'A').cardB, extraSignets: 2 } };
    const state = makeState([slot1, slot2, slot3]);

    expect(countSignets(state, 'A')).toBe(2);
    expect(countSignets(state, 'B')).toBe(1 + 2);
  });
});

describe('checkEndOfRoundWin (Phase 3)', () => {
  test('a player with 5+ signets, strictly ahead of their opponent, wins', () => {
    const slots = Array.from({ length: 5 }, () => win('A', 'B'));
    const state = makeState(slots);

    const result = checkEndOfRoundWin(state);

    expect(result.winner).toBe('A');
  });

  test('a tie at 5+ signets each does not end the game', () => {
    const slots = [...Array.from({ length: 5 }, () => win('A', 'B')), ...Array.from({ length: 5 }, () => win('B', 'A'))];
    const state = makeState(slots);

    const result = checkEndOfRoundWin(state);

    expect(result.winner).toBeNull();
  });

  test('fewer than 5 signets does not end the game', () => {
    const slots = Array.from({ length: 4 }, () => win('A', 'B'));
    const state = makeState(slots);

    const result = checkEndOfRoundWin(state);

    expect(result.winner).toBeNull();
  });
});

describe('checkPhase1Win', () => {
  test('a player with an empty hand loses immediately', () => {
    const state = makeState([], { A: 0, B: 5 });

    const result = checkPhase1Win(state);

    expect(result.winner).toBe('B');
  });

  test('both players unable to play: the one with more signets wins', () => {
    const slots = Array.from({ length: 2 }, () => win('A', 'B'));
    const state = makeState(slots, { A: 0, B: 0 });

    const result = checkPhase1Win(state);

    expect(result.winner).toBe('A');
  });

  test('both players unable to play, tied signets: the game is a draw', () => {
    const state = makeState([], { A: 0, B: 0 });

    const result = checkPhase1Win(state);

    expect(result.winner).toBe('draw');
  });

  test('both players can still play: no winner yet', () => {
    const state = makeState([], { A: 5, B: 5 });

    const result = checkPhase1Win(state);

    expect(result.winner).toBeNull();
  });
});
