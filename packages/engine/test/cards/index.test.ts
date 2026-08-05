import { describe, expect, test } from 'vitest';
import { deckIResolvers } from '../../src/cards/index.js';

describe('deckIResolvers', () => {
  test('exposes exactly the fixed-function abilities that need no player-chosen target', () => {
    expect(Object.keys(deckIResolvers).map(Number).sort((a, b) => a - b)).toEqual([1, 3, 4, 5, 6, 8, 11, 12, 16]);
  });

  test('excludes cards that need a per-activation target (built as resolver factories instead)', () => {
    expect(deckIResolvers[2]).toBeUndefined(); // Void Mage
    expect(deckIResolvers[7]).toBeUndefined(); // Palace Guard
    expect(deckIResolvers[9]).toBeUndefined(); // Ambusher
    expect(deckIResolvers[10]).toBeUndefined(); // Puppeteer
    expect(deckIResolvers[13]).toBeUndefined(); // Swamp Guardian
    expect(deckIResolvers[14]).toBeUndefined(); // Magistra
    expect(deckIResolvers[15]).toBeUndefined(); // Inventor
  });
});
