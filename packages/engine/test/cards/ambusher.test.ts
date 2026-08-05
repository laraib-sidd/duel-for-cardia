import { describe, expect, test } from 'vitest';
import { resolveEncounter } from '../../src/encounter.js';
import { activatePhase2 } from '../../src/ability.js';
import { makeAmbusherResolver } from '../../src/cards/ambusher.js';
import type { Card, GameState, PlayedCard } from '../../src/types.js';

function makeState(encounters: GameState['encounters'], handA: Card[]): GameState {
  return {
    players: { A: { hand: handA, deck: [], discard: [] }, B: { hand: [], deck: [], discard: [] } },
    encounters,
    winner: null,
  };
}

describe('Ambusher (9): "Choose a faction. Your opponent discards all cards of that faction from their hand."', () => {
  test('discards every hand card of the chosen faction from the OPPONENT of the Ambusher\'s owner', () => {
    const cardA: PlayedCard = { card: { value: 15, name: 'Inventor', faction: 'Guild' }, owner: 'A', modifiers: [] };
    const ambusher: PlayedCard = { card: { value: 9, name: 'Ambusher', faction: 'Rebellion' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(cardA, ambusher); // B loses -> B's ability fires, targeting A's hand

    const handA: Card[] = [
      { value: 3, name: 'Surgeon', faction: 'Guild' },
      { value: 8, name: 'Judge', faction: 'Dynasty' },
      { value: 11, name: 'Clockmaker', faction: 'Guild' },
      { value: 4, name: 'Mediator', faction: 'Dynasty' },
    ];
    const state = makeState([slot], handA);

    const resolver = makeAmbusherResolver({ faction: 'Guild' });
    const result = activatePhase2(state, { 9: resolver });

    expect(result.players.A.hand).toEqual([
      { value: 8, name: 'Judge', faction: 'Dynasty' },
      { value: 4, name: 'Mediator', faction: 'Dynasty' },
    ]);
    expect(result.players.A.discard).toEqual([
      { value: 3, name: 'Surgeon', faction: 'Guild' },
      { value: 11, name: 'Clockmaker', faction: 'Guild' },
    ]);
  });
});
