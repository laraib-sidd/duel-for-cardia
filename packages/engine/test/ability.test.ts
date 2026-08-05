import { describe, expect, test } from 'vitest';
import { resolveEncounter } from '../src/encounter.js';
import { activatePhase2, loserOf } from '../src/ability.js';
import type { AbilityResolver, GameState, PlayedCard } from '../src/types.js';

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

describe('loserOf', () => {
  test('returns the card that did not win the signet', () => {
    const cardA: PlayedCard = { card: { value: 9, name: 'Ambusher' }, owner: 'A', modifiers: [] };
    const cardB: PlayedCard = { card: { value: 8, name: 'Judge' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(cardA, cardB);

    expect(loserOf(slot)).toBe(cardB);
  });

  test('returns null on a tie', () => {
    const cardA: PlayedCard = { card: { value: 8, name: 'Judge' }, owner: 'A', modifiers: [] };
    const cardB: PlayedCard = { card: { value: 8, name: 'Judge' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(cardA, cardB);

    expect(loserOf(slot)).toBeNull();
  });
});

describe('activatePhase2', () => {
  test('calls the resolver registered for the losing card\'s value', () => {
    const cardA: PlayedCard = { card: { value: 9, name: 'Ambusher' }, owner: 'A', modifiers: [] };
    const cardB: PlayedCard = { card: { value: 5, name: 'Saboteur' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(cardA, cardB);
    const state = makeState([slot]);

    const calls: Array<{ encounterIndex: number; loser: PlayedCard }> = [];
    const saboteurResolver: AbilityResolver = (s, ctx) => {
      calls.push(ctx);
      return s;
    };

    activatePhase2(state, { 5: saboteurResolver });

    expect(calls[0]?.loser).toBe(cardB);
    expect(calls[0]?.encounterIndex).toBe(0);
  });

  test('does not call any resolver on a tie', () => {
    const cardA: PlayedCard = { card: { value: 8, name: 'Judge' }, owner: 'A', modifiers: [] };
    const cardB: PlayedCard = { card: { value: 8, name: 'Judge' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(cardA, cardB);
    const state = makeState([slot]);

    let called = false;
    const judgeResolver: AbilityResolver = (s) => {
      called = true;
      return s;
    };

    activatePhase2(state, { 8: judgeResolver });

    expect(called).toBe(false);
  });

  test('an unregistered card value (e.g. the unsourced card 7) is a safe no-op', () => {
    const cardA: PlayedCard = { card: { value: 9, name: 'Ambusher' }, owner: 'A', modifiers: [] };
    const cardB: PlayedCard = { card: { value: 7, name: 'Unknown' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(cardA, cardB);
    const state = makeState([slot]);

    const result = activatePhase2(state, {});

    expect(result).toBe(state);
  });

  test('only the current (latest) encounter is checked, never past encounters', () => {
    const pastA: PlayedCard = { card: { value: 9, name: 'Ambusher' }, owner: 'A', modifiers: [] };
    const pastB: PlayedCard = { card: { value: 5, name: 'Saboteur' }, owner: 'B', modifiers: [] };
    const pastSlot = resolveEncounter(pastA, pastB); // B (Saboteur) lost this one already

    const currentA: PlayedCard = { card: { value: 8, name: 'Judge' }, owner: 'A', modifiers: [] };
    const currentB: PlayedCard = { card: { value: 8, name: 'Judge' }, owner: 'B', modifiers: [] };
    const currentSlot = resolveEncounter(currentA, currentB); // tie, no phase 2 this round

    const state = makeState([pastSlot, currentSlot]);

    let saboteurCalledAgain = false;
    activatePhase2(state, {
      5: (s) => {
        saboteurCalledAgain = true;
        return s;
      },
    });

    expect(saboteurCalledAgain).toBe(false);
  });
});
