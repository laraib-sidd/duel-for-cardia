import { describe, expect, test } from 'vitest';
import { DECK_I } from '../src/deck.js';

describe('DECK_I', () => {
  test('has exactly 16 cards with unique values 1 through 16', () => {
    expect(DECK_I).toHaveLength(16);
    expect(DECK_I.map((c) => c.value).sort((a, b) => a - b)).toEqual(
      Array.from({ length: 16 }, (_, i) => i + 1),
    );
  });

  test('every card has a name and a faction', () => {
    for (const card of DECK_I) {
      expect(card.name.length).toBeGreaterThan(0);
      expect(['Rebellion', 'Academy', 'Guild', 'Dynasty']).toContain(card.faction);
    }
  });
});
