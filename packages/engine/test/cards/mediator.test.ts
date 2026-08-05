import { describe, expect, test } from 'vitest';
import { resolveEncounter } from '../../src/encounter.js';
import { activatePhase2 } from '../../src/ability.js';
import { mediatorResolver } from '../../src/cards/mediator.js';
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

describe('Mediator (4): ongoing — "This encounter is a tie."', () => {
  test('placing the ongoing token clears the signet and marks the slot a forced tie', () => {
    const cardA: PlayedCard = { card: { value: 9, name: 'Ambusher' }, owner: 'A', modifiers: [] };
    const cardB: PlayedCard = { card: { value: 4, name: 'Mediator' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(cardA, cardB); // A wins, Mediator (B) loses -> ability fires
    expect(slot.signetHolder).toBe('A');
    const state = makeState([slot]);

    const result = activatePhase2(state, { 4: mediatorResolver });

    expect(result.encounters[0].signetHolder).toBeNull();
    expect(result.encounters[0].forcedTie).toBe(true);
    expect(result.encounters[0].cardB.ongoingTokens).toContain('mediator-forced-tie');
  });
});
