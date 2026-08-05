import { describe, expect, test } from 'vitest';
import { resolveEncounter } from '../../src/encounter.js';
import { activatePhase2 } from '../../src/ability.js';
import { clockmakerResolver } from '../../src/cards/clockmaker.js';
import type { GameState, PlayedCard } from '../../src/types.js';

function makeState(encounters: GameState['encounters']): GameState {
  return {
    players: { A: { hand: [], deck: [], discard: [] }, B: { hand: [], deck: [], discard: [] } },
    encounters,
    winner: null,
  };
}

describe('Clockmaker (11): "Add +3 influence to your card in the previous encounter as well as to the next card you play."', () => {
  test('adds +3 to its own card in the previous encounter, and queues +3 for its next play', () => {
    const prevA: PlayedCard = { card: { value: 3, name: 'Surgeon' }, owner: 'A', modifiers: [] };
    const prevB: PlayedCard = { card: { value: 4, name: 'Mediator' }, owner: 'B', modifiers: [] };
    const prevSlot = resolveEncounter(prevA, prevB);

    const cardA: PlayedCard = { card: { value: 15, name: 'Inventor' }, owner: 'A', modifiers: [] };
    const clockmaker: PlayedCard = { card: { value: 11, name: 'Clockmaker' }, owner: 'B', modifiers: [] };
    const currentSlot = resolveEncounter(cardA, clockmaker); // B (Clockmaker) loses -> ability fires

    const state = makeState([prevSlot, currentSlot]);
    const result = activatePhase2(state, { 11: clockmakerResolver });

    expect(result.encounters[0].cardB.modifiers).toEqual([3]); // Clockmaker owner's card in previous encounter
    expect(result.players.B.pendingModifiers).toEqual([3]);
  });

  test('if there is no previous encounter, only the "next card you play" part resolves', () => {
    const cardA: PlayedCard = { card: { value: 15, name: 'Inventor' }, owner: 'A', modifiers: [] };
    const clockmaker: PlayedCard = { card: { value: 11, name: 'Clockmaker' }, owner: 'B', modifiers: [] };
    const currentSlot = resolveEncounter(cardA, clockmaker);

    const state = makeState([currentSlot]);
    const result = activatePhase2(state, { 11: clockmakerResolver });

    expect(result.players.B.pendingModifiers).toEqual([3]);
  });
});
