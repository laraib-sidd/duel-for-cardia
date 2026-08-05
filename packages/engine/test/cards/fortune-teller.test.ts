import { describe, expect, test } from 'vitest';
import { resolveEncounter } from '../../src/encounter.js';
import { activatePhase2 } from '../../src/ability.js';
import { fortuneTellerResolver } from '../../src/cards/fortune-teller.js';
import type { GameState, PlayedCard } from '../../src/types.js';

function makeState(encounters: GameState['encounters']): GameState {
  return {
    players: { A: { hand: [], deck: [], discard: [] }, B: { hand: [], deck: [], discard: [] } },
    encounters,
    winner: null,
  };
}

describe('Fortune Teller (6): "In the next encounter, your opponent plays their card face up before you play your card."', () => {
  test('flags the opponent to reveal first in the next encounter', () => {
    const cardA: PlayedCard = { card: { value: 15, name: 'Inventor' }, owner: 'A', modifiers: [] };
    const fortuneTeller: PlayedCard = { card: { value: 6, name: 'Fortune Teller' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(cardA, fortuneTeller); // B loses -> ability fires, targets opponent (A)

    const state = makeState([slot]);
    const result = activatePhase2(state, { 6: fortuneTellerResolver });

    expect(result.nextEncounterFaceUpFor).toBe('A');
  });
});
