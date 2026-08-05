import { describe, expect, test } from 'vitest';
import { resolveEncounter } from '../../src/encounter.js';
import { activatePhase2 } from '../../src/ability.js';
import { makePalaceGuardResolver } from '../../src/cards/palace-guard.js';
import type { Card, GameState, PlayedCard } from '../../src/types.js';

function makeState(encounters: GameState['encounters'], handA: Card[]): GameState {
  return {
    players: { A: { hand: handA, deck: [], discard: [] }, B: { hand: [], deck: [], discard: [] } },
    encounters,
    winner: null,
  };
}

describe('Palace Guard (7): "Choose a faction. Your opponent may discard 1 card of that faction from their hand. If they do not, add +7 influence to this card."', () => {
  test('if the opponent chooses to discard, that specific card leaves their hand and no influence is added', () => {
    const cardA: PlayedCard = { card: { value: 15, name: 'Inventor' }, owner: 'A', modifiers: [] };
    const palaceGuard: PlayedCard = { card: { value: 7, name: 'Palace Guard' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(cardA, palaceGuard); // B loses -> ability fires
    const handA: Card[] = [{ value: 3, name: 'Surgeon', faction: 'Guild' }, { value: 8, name: 'Judge', faction: 'Dynasty' }];
    const state = makeState([slot], handA);

    const resolver = makePalaceGuardResolver({ faction: 'Guild', opponentDiscardsHandIndex: 0 });
    const result = activatePhase2(state, { 7: resolver });

    expect(result.players.A.hand).toEqual([{ value: 8, name: 'Judge', faction: 'Dynasty' }]);
    expect(result.players.A.discard).toEqual([{ value: 3, name: 'Surgeon', faction: 'Guild' }]);
    expect(result.encounters[0].cardB.modifiers).toEqual([]);
  });

  test('if the opponent declines (or has none of that faction), Palace Guard gains +7 influence instead', () => {
    const cardA: PlayedCard = { card: { value: 15, name: 'Inventor' }, owner: 'A', modifiers: [] };
    const palaceGuard: PlayedCard = { card: { value: 7, name: 'Palace Guard' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(cardA, palaceGuard);
    const handA: Card[] = [{ value: 8, name: 'Judge', faction: 'Dynasty' }];
    const state = makeState([slot], handA);

    const resolver = makePalaceGuardResolver({ faction: 'Guild', opponentDiscardsHandIndex: null });
    const result = activatePhase2(state, { 7: resolver });

    expect(result.players.A.hand).toEqual(handA); // untouched
    expect(result.encounters[0].cardB.modifiers).toEqual([7]);
  });
});
