import { describe, expect, test } from 'vitest';
import { resolveEncounter } from '../../src/encounter.js';
import { activatePhase2 } from '../../src/ability.js';
import { treasurerResolver } from '../../src/cards/treasurer.js';
import type { GameState, PlayedCard } from '../../src/types.js';

function makeState(encounters: GameState['encounters']): GameState {
  return {
    players: { A: { hand: [], deck: [], discard: [] }, B: { hand: [], deck: [], discard: [] } },
    encounters,
    winner: null,
  };
}

describe('Treasurer (12): ongoing — "The card that wins the previous encounter is worth 1 additional signet."', () => {
  test("adds 1 extraSignet to whichever card won the encounter immediately before Treasurer's own", () => {
    const prevA: PlayedCard = { card: { value: 9, name: 'Ambusher' }, owner: 'A', modifiers: [] };
    const prevB: PlayedCard = { card: { value: 3, name: 'Surgeon' }, owner: 'B', modifiers: [] };
    const prevSlot = resolveEncounter(prevA, prevB); // A won the previous encounter
    expect(prevSlot.signetHolder).toBe('A');

    const cardA: PlayedCard = { card: { value: 15, name: 'Inventor' }, owner: 'A', modifiers: [] };
    const treasurer: PlayedCard = { card: { value: 12, name: 'Treasurer' }, owner: 'B', modifiers: [] };
    const currentSlot = resolveEncounter(cardA, treasurer); // B (Treasurer) loses -> ability fires

    const state = makeState([prevSlot, currentSlot]);
    const result = activatePhase2(state, { 12: treasurerResolver });

    expect(result.encounters[0].cardA.extraSignets).toBe(1);
    expect(result.encounters[0].cardB.extraSignets).toBeUndefined();
    expect(result.encounters[1].cardB.ongoingTokens).toContain('treasurer-active');
  });

  test('if the previous encounter was a tie, no card gets the bonus', () => {
    const prevA: PlayedCard = { card: { value: 8, name: 'Judge' }, owner: 'A', modifiers: [] };
    const prevB: PlayedCard = { card: { value: 8, name: 'Judge' }, owner: 'B', modifiers: [] };
    const prevSlot = resolveEncounter(prevA, prevB); // tie
    expect(prevSlot.signetHolder).toBeNull();

    const cardA: PlayedCard = { card: { value: 15, name: 'Inventor' }, owner: 'A', modifiers: [] };
    const treasurer: PlayedCard = { card: { value: 12, name: 'Treasurer' }, owner: 'B', modifiers: [] };
    const currentSlot = resolveEncounter(cardA, treasurer);

    const state = makeState([prevSlot, currentSlot]);
    const result = activatePhase2(state, { 12: treasurerResolver });

    expect(result.encounters[0].cardA.extraSignets).toBeUndefined();
    expect(result.encounters[0].cardB.extraSignets).toBeUndefined();
  });

  test('if there is no previous encounter, the ability simply has nothing to apply to', () => {
    const cardA: PlayedCard = { card: { value: 15, name: 'Inventor' }, owner: 'A', modifiers: [] };
    const treasurer: PlayedCard = { card: { value: 12, name: 'Treasurer' }, owner: 'B', modifiers: [] };
    const currentSlot = resolveEncounter(cardA, treasurer);

    const state = makeState([currentSlot]);
    const result = activatePhase2(state, { 12: treasurerResolver });

    expect(result.encounters[0].cardB.ongoingTokens).toContain('treasurer-active');
  });
});
