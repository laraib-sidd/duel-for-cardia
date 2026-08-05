import { describe, expect, test } from 'vitest';
import { resolveEncounter } from '../../src/encounter.js';
import { activatePhase2 } from '../../src/ability.js';
import { makeSwampGuardianResolver } from '../../src/cards/swamp-guardian.js';
import { countSignets } from '../../src/win-conditions.js';
import type { GameState, PlayedCard } from '../../src/types.js';

function makeState(encounters: GameState['encounters']): GameState {
  return {
    players: { A: { hand: [], deck: [], discard: [] }, B: { hand: [], deck: [], discard: [] } },
    encounters,
    winner: null,
  };
}

describe('Swamp Guardian (13): "Take one of your other played cards back into your hand and discard its opposing card."', () => {
  test("reclaims the owner's chosen past card to hand, and discards that encounter's opposing card", () => {
    const pastA: PlayedCard = { card: { value: 3, name: 'Surgeon' }, owner: 'A', modifiers: [] };
    const pastB: PlayedCard = { card: { value: 9, name: 'Ambusher' }, owner: 'B', modifiers: [] };
    const pastSlot = resolveEncounter(pastA, pastB); // B's Ambusher (9) beat A's Surgeon (3)

    const cardA: PlayedCard = { card: { value: 15, name: 'Inventor' }, owner: 'A', modifiers: [] };
    const swampGuardian: PlayedCard = { card: { value: 13, name: 'Swamp Guardian' }, owner: 'B', modifiers: [] };
    const currentSlot = resolveEncounter(cardA, swampGuardian); // B (Swamp Guardian) loses -> ability fires

    const state = makeState([pastSlot, currentSlot]);
    const resolver = makeSwampGuardianResolver({ targetEncounterIndex: 0 });
    const result = activatePhase2(state, { 13: resolver });

    // B reclaims their own Ambusher back to hand; A's Surgeon (the opposing card) is discarded.
    expect(result.players.B.hand).toEqual([{ value: 9, name: 'Ambusher' }]);
    expect(result.players.A.discard).toEqual([{ value: 3, name: 'Surgeon' }]);
    expect(result.encounters[0].reclaimedBy).toBe('B');
  });

  test('a reclaimed encounter no longer contributes to either player\'s signet count', () => {
    const pastA: PlayedCard = { card: { value: 3, name: 'Surgeon' }, owner: 'A', modifiers: [] };
    const pastB: PlayedCard = { card: { value: 9, name: 'Ambusher' }, owner: 'B', modifiers: [] };
    const pastSlot = resolveEncounter(pastA, pastB); // B held 1 signet here before the reclaim

    const cardA: PlayedCard = { card: { value: 15, name: 'Inventor' }, owner: 'A', modifiers: [] };
    const swampGuardian: PlayedCard = { card: { value: 13, name: 'Swamp Guardian' }, owner: 'B', modifiers: [] };
    const currentSlot = resolveEncounter(cardA, swampGuardian);

    const state = makeState([pastSlot, currentSlot]);
    expect(countSignets(state, 'B')).toBe(1);

    const resolver = makeSwampGuardianResolver({ targetEncounterIndex: 0 });
    const result = activatePhase2(state, { 13: resolver });

    expect(countSignets(result, 'B')).toBe(0);
  });
});
