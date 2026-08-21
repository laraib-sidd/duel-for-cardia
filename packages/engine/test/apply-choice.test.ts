import { describe, expect, test } from 'vitest';
import { resolveEncounter, type GameState, type PlayedCard } from '@cardia/engine';
import { applyAbilityChoice, type ChooseTargetEvent } from '../src/apply-choice.js';

function makeGame(encounters: GameState['encounters']): GameState {
  return {
    players: { A: { hand: [], deck: [], discard: [] }, B: { hand: [], deck: [], discard: [] } },
    encounters,
    winner: null,
  };
}

describe('applyAbilityChoice', () => {
  test('Void Mage (2): clears modifiers from the chosen side', () => {
    const cardA: PlayedCard = { card: { value: 15, name: 'Inventor' }, owner: 'A', modifiers: [3] };
    const voidMage: PlayedCard = { card: { value: 2, name: 'Void Mage' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(cardA, voidMage); // A wins, Void Mage (B) loses -> ability fires
    const game = makeGame([slot]);

    const event: ChooseTargetEvent = {
      type: 'CHOOSE_TARGET',
      payload: { type: 'void-mage', target: { encounterIndex: 0, side: 'cardA' }, clear: 'modifiers' },
    };
    const result = applyAbilityChoice(game, 0, event);

    expect(result.status).toBe('resolved');
    expect(result.game.encounters[0].cardA.modifiers).toEqual([]);
  });

  test('invalid payload is rejected and leaves the state untouched', () => {
    const cardA: PlayedCard = { card: { value: 15, name: 'Inventor' }, owner: 'A', modifiers: [3] };
    const voidMage: PlayedCard = { card: { value: 2, name: 'Void Mage' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(cardA, voidMage);
    const game = makeGame([slot]);

    // Wrong choice family (Ambusher) for a Void Mage.
    const event: ChooseTargetEvent = { type: 'CHOOSE_TARGET', payload: { type: 'ambusher', faction: 'Rebellion' } };
    const result = applyAbilityChoice(game, 0, event);

    expect(result.status).toBe('rejected');
    expect(result.game.encounters[0].cardA.modifiers).toEqual([3]);
  });
});
