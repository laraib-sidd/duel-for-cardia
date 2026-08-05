import { describe, expect, test } from 'vitest';
import { resolveEncounter } from '../../src/encounter.js';
import { activatePhase2 } from '../../src/ability.js';
import { makeVoidMageResolver } from '../../src/cards/void-mage.js';
import type { GameState, PlayedCard } from '../../src/types.js';

function makeState(encounters: GameState['encounters']): GameState {
  return {
    players: { A: { hand: [], deck: [], discard: [] }, B: { hand: [], deck: [], discard: [] } },
    encounters,
    winner: null,
  };
}

describe('Void Mage (2): "Remove all modifiers or all ongoing tokens from any one card."', () => {
  test('removes all modifiers from the chosen card', () => {
    const cardA: PlayedCard = { card: { value: 9, name: 'Ambusher' }, owner: 'A', modifiers: [3, -1] };
    const cardB: PlayedCard = { card: { value: 2, name: 'Void Mage' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(cardA, cardB);
    const state = makeState([slot]);

    const resolver = makeVoidMageResolver({ target: { encounterIndex: 0, side: 'cardA' }, clear: 'modifiers' });
    const result = activatePhase2(state, { 2: resolver });

    expect(result.encounters[0].cardA.modifiers).toEqual([]);
  });

  test('removes all ongoing tokens from the chosen card, leaving modifiers untouched', () => {
    const cardA: PlayedCard = { card: { value: 4, name: 'Mediator' }, owner: 'A', modifiers: [1], ongoingTokens: ['mediator-forced-tie'] };
    const cardB: PlayedCard = { card: { value: 2, name: 'Void Mage' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(cardA, cardB);
    const state = makeState([slot]);

    const resolver = makeVoidMageResolver({ target: { encounterIndex: 0, side: 'cardA' }, clear: 'ongoingTokens' });
    const result = activatePhase2(state, { 2: resolver });

    expect(result.encounters[0].cardA.ongoingTokens).toEqual([]);
    expect(result.encounters[0].cardA.modifiers).toEqual([1]);
  });
});
