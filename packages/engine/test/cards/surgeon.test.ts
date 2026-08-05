import { describe, expect, test } from 'vitest';
import { resolveEncounter } from '../../src/encounter.js';
import { activatePhase2 } from '../../src/ability.js';
import { surgeonResolver } from '../../src/cards/surgeon.js';
import type { GameState, PlayedCard } from '../../src/types.js';

function makeState(encounters: GameState['encounters']): GameState {
  return {
    players: { A: { hand: [], deck: [], discard: [] }, B: { hand: [], deck: [], discard: [] } },
    encounters,
    winner: null,
  };
}

describe('Surgeon (3): "Add -5 influence to the next card you play."', () => {
  test('queues a -5 modifier for its owner\'s next played card', () => {
    const cardA: PlayedCard = { card: { value: 15, name: 'Inventor' }, owner: 'A', modifiers: [] };
    const surgeon: PlayedCard = { card: { value: 3, name: 'Surgeon' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(cardA, surgeon); // B loses -> ability fires

    const state = makeState([slot]);
    const result = activatePhase2(state, { 3: surgeonResolver });

    expect(result.players.B.pendingModifiers).toEqual([-5]);
  });
});
