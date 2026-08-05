import { describe, expect, test } from 'vitest';
import { resolveEncounter } from '../../src/encounter.js';
import { activatePhase2 } from '../../src/ability.js';
import { djinnResolver } from '../../src/cards/djinn.js';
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

describe('Djinn (16): "You immediately win the game."', () => {
  test('the player whose Djinn LOST the encounter wins the game immediately', () => {
    // Djinn only has an ability when it's the loser (lowest realistic influence
    // relative to what beat it) — here Djinn(B) loses to a hypothetical bigger card.
    // Since 16 is the max value, Djinn only loses via influence modifiers.
    const cardA: PlayedCard = { card: { value: 15, name: 'Inventor' }, owner: 'A', modifiers: [5] }; // 20
    const cardB: PlayedCard = { card: { value: 16, name: 'Djinn' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(cardA, cardB);
    expect(slot.signetHolder).toBe('A'); // sanity: Djinn is losing

    const state = makeState([slot]);
    const result = activatePhase2(state, { 16: djinnResolver });

    expect(result.winner).toBe('B');
  });

  test('winning does not activate the ability — no winner is set', () => {
    const cardA: PlayedCard = { card: { value: 1, name: 'Hired Blade' }, owner: 'A', modifiers: [] };
    const cardB: PlayedCard = { card: { value: 16, name: 'Djinn' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(cardA, cardB);
    expect(slot.signetHolder).toBe('B'); // Djinn wins here, so its ability never fires

    const state = makeState([slot]);
    const result = activatePhase2(state, { 16: djinnResolver });

    expect(result.winner).toBeNull();
  });
});
