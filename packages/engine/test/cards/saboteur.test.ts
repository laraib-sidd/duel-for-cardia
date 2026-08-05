import { describe, expect, test } from 'vitest';
import { resolveEncounter } from '../../src/encounter.js';
import { activatePhase2 } from '../../src/ability.js';
import { saboteurResolver } from '../../src/cards/saboteur.js';
import type { Card, GameState, PlayedCard } from '../../src/types.js';

function makeState(encounters: GameState['encounters'], deckB: Card[]): GameState {
  return {
    players: { A: { hand: [], deck: [], discard: [] }, B: { hand: [], deck: deckB, discard: [] } },
    encounters,
    winner: null,
  };
}

describe('Saboteur (5): "Your opponent discards the top 2 cards of their deck."', () => {
  test('the top 2 cards of the OPPONENT\'s deck move face up to their own discard pile', () => {
    const cardA: PlayedCard = { card: { value: 5, name: 'Saboteur' }, owner: 'A', modifiers: [] };
    const cardB: PlayedCard = { card: { value: 9, name: 'Ambusher' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(cardA, cardB); // B wins, Saboteur (A) loses -> A's ability fires on B's deck
    const deckB: Card[] = [
      { value: 3, name: 'Surgeon' },
      { value: 7, name: 'Unknown' },
      { value: 12, name: 'Treasurer' },
    ];
    const state = makeState([slot], deckB);

    const result = activatePhase2(state, { 5: saboteurResolver });

    expect(result.players.B.deck).toEqual([{ value: 12, name: 'Treasurer' }]);
    expect(result.players.B.discard).toEqual([
      { value: 3, name: 'Surgeon' },
      { value: 7, name: 'Unknown' },
    ]);
  });

  test('if the opponent has fewer than 2 cards left, discard as many as there are', () => {
    const cardA: PlayedCard = { card: { value: 5, name: 'Saboteur' }, owner: 'A', modifiers: [] };
    const cardB: PlayedCard = { card: { value: 9, name: 'Ambusher' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(cardA, cardB);
    const deckB: Card[] = [{ value: 3, name: 'Surgeon' }];
    const state = makeState([slot], deckB);

    const result = activatePhase2(state, { 5: saboteurResolver });

    expect(result.players.B.deck).toEqual([]);
    expect(result.players.B.discard).toEqual([{ value: 3, name: 'Surgeon' }]);
  });
});
