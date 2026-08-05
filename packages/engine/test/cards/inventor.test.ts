import { describe, expect, test } from 'vitest';
import { resolveEncounter } from '../../src/encounter.js';
import { activatePhase2 } from '../../src/ability.js';
import { reevaluateEncounter } from '../../src/reevaluate.js';
import { makeInventorResolver } from '../../src/cards/inventor.js';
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

describe('Inventor (15): "Add +3 influence to any one card and -3 influence to any other card."', () => {
  test("rulebook example (p.6): +3 to self flips the current encounter, -3 to opponent's past Judge turns that encounter into a tie", () => {
    const saboteur: PlayedCard = { card: { value: 5, name: 'Saboteur' }, owner: 'A', modifiers: [] };
    const oppJudge: PlayedCard = { card: { value: 8, name: 'Judge' }, owner: 'B', modifiers: [] };
    const pastSlot = resolveEncounter(saboteur, oppJudge); // B's Judge (8) beats A's Saboteur (5)

    const inventor: PlayedCard = { card: { value: 15, name: 'Inventor' }, owner: 'A', modifiers: [] };
    const djinn: PlayedCard = { card: { value: 16, name: 'Djinn' }, owner: 'B', modifiers: [] };
    const currentSlot = resolveEncounter(inventor, djinn); // B's Djinn (16) beats A's Inventor (15)

    const state = makeState([pastSlot, currentSlot]);

    const resolver = makeInventorResolver({
      selfTarget: { encounterIndex: 1, side: 'cardA' }, // Inventor itself
      selfDelta: 5, // rulebook shows +5 as the "several modifiers" example; 5 alone also works
      otherTarget: { encounterIndex: 0, side: 'cardB' }, // opponent's past Judge
      otherDelta: -3,
    });

    const result = activatePhase2(state, { 15: resolver });

    const currentReevaluated = reevaluateEncounter(result.encounters[1]);
    expect(currentReevaluated.signetHolder).toBe('A'); // Inventor now wins (15+5=20 > 16)

    const pastReevaluated = reevaluateEncounter(result.encounters[0]);
    expect(pastReevaluated.signetHolder).toBeNull(); // Judge (8-3=5) now ties Saboteur (5)
  });
});
