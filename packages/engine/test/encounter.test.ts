import { describe, expect, test } from 'vitest';
import { influenceOf, resolveEncounter } from '../src/encounter.js';
import type { PlayedCard } from '../src/types.js';

describe('influenceOf', () => {
  test('equals the card value when there are no modifiers', () => {
    const played: PlayedCard = { card: { value: 6, name: 'Fortune Teller' }, owner: 'A', modifiers: [] };
    expect(influenceOf(played)).toBe(6);
  });

  test('sums positive and negative modifiers onto the base value', () => {
    const played: PlayedCard = { card: { value: 3, name: 'Surgeon' }, owner: 'A', modifiers: [5, -3] };
    expect(influenceOf(played)).toBe(5);
  });

  test('can go negative', () => {
    const played: PlayedCard = { card: { value: 3, name: 'Surgeon' }, owner: 'A', modifiers: [-5, -3] };
    expect(influenceOf(played)).toBe(-5);
  });
});

describe('resolveEncounter', () => {
  test('the higher-influence card wins the signet', () => {
    const cardA: PlayedCard = { card: { value: 9, name: 'Ambusher' }, owner: 'A', modifiers: [] };
    const cardB: PlayedCard = { card: { value: 8, name: 'Judge' }, owner: 'B', modifiers: [] };

    const slot = resolveEncounter(cardA, cardB);

    expect(slot.signetHolder).toBe('A');
  });

  test('equal influence is a tie: no signet holder', () => {
    const cardA: PlayedCard = { card: { value: 8, name: 'Judge' }, owner: 'A', modifiers: [] };
    const cardB: PlayedCard = { card: { value: 8, name: 'Judge' }, owner: 'B', modifiers: [] };

    const slot = resolveEncounter(cardA, cardB);

    expect(slot.signetHolder).toBeNull();
  });
});
