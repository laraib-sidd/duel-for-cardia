import { describe, expect, test } from 'vitest';
import { resolveEncounter } from '../../src/encounter.js';
import { activatePhase2 } from '../../src/ability.js';
import { makeMagistraResolver } from '../../src/cards/magistra.js';
import { djinnResolver } from '../../src/cards/djinn.js';
import type { GameState, PlayedCard } from '../../src/types.js';

function makeState(encounters: GameState['encounters']): GameState {
  return {
    players: { A: { hand: [], deck: [], discard: [] }, B: { hand: [], deck: [], discard: [] } },
    encounters,
    winner: null,
  };
}

describe("Magistra (14): copy & activate another played card's ability, at Magistra's own position", () => {
  test("copying Djinn's ability wins the game for Magistra's owner, using Magistra's own loser context", () => {
    const cardA: PlayedCard = { card: { value: 16, name: 'Djinn' }, owner: 'A', modifiers: [] };
    const magistra: PlayedCard = { card: { value: 14, name: 'Magistra' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(cardA, magistra); // B (Magistra) loses -> ability fires

    const state = makeState([slot]);
    const resolver = makeMagistraResolver(djinnResolver);
    const result = activatePhase2(state, { 14: resolver });

    // Djinn's ability says "you win" where "you" = whoever activates it — here that's
    // Magistra's owner (B), even though the copied text lives on A's card.
    expect(result.winner).toBe('B');
  });
});
