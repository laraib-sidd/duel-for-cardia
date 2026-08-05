import { describe, expect, test } from 'vitest';
import { resolveEncounter } from '../../src/encounter.js';
import { activatePhase2 } from '../../src/ability.js';
import { hiredBladeResolver } from '../../src/cards/hired-blade.js';
import type { GameState, PlayedCard } from '../../src/types.js';

function makeState(encounters: GameState['encounters']): GameState {
  return {
    players: {
      A: { hand: [], deck: [], discard: [] },
      B: { hand: [], deck: [], discard: [] },
    },
    encounters,
    winner: null,
  };
}

describe('Hired Blade (1): "Discard both this card and the opposing card."', () => {
  test('both cards go to their owning player\'s discard pile face up', () => {
    const cardA: PlayedCard = { card: { value: 9, name: 'Ambusher' }, owner: 'A', modifiers: [] };
    const cardB: PlayedCard = { card: { value: 1, name: 'Hired Blade' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(cardA, cardB); // A wins, Hired Blade (B) loses -> its ability fires
    const state = makeState([slot]);

    const result = activatePhase2(state, { 1: hiredBladeResolver });

    expect(result.players.A.discard).toContainEqual(cardA.card);
    expect(result.players.B.discard).toContainEqual(cardB.card);
  });

  test('the encounter slot itself is marked as discarded (both sides)', () => {
    const cardA: PlayedCard = { card: { value: 9, name: 'Ambusher' }, owner: 'A', modifiers: [] };
    const cardB: PlayedCard = { card: { value: 1, name: 'Hired Blade' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(cardA, cardB);
    const state = makeState([slot]);

    const result = activatePhase2(state, { 1: hiredBladeResolver });

    expect(result.encounters[0].discarded).toBe(true);
  });
});
