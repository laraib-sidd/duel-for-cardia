import { describe, expect, test } from 'vitest';
import { resolveEncounter } from '../src/encounter.js';
import { reevaluateEncounter } from '../src/reevaluate.js';
import type { PlayedCard } from '../src/types.js';

describe('reevaluateEncounter', () => {
  test('flips the signet to the card that gained a modifier making it higher influence', () => {
    // Rulebook example (p.6): Inventor (15) adds +5 to itself, flipping a loss into a win
    // against a Djinn (16) it was previously losing to.
    const inventor: PlayedCard = { card: { value: 15, name: 'Inventor' }, owner: 'A', modifiers: [] };
    const djinn: PlayedCard = { card: { value: 16, name: 'Djinn' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(inventor, djinn);
    expect(slot.signetHolder).toBe('B');

    inventor.modifiers.push(5);
    const reevaluated = reevaluateEncounter(slot);

    expect(reevaluated.signetHolder).toBe('A');
  });

  test('a modifier that equalizes influence turns a win into a tie and clears the signet', () => {
    const clockmaker: PlayedCard = { card: { value: 11, name: 'Clockmaker' }, owner: 'A', modifiers: [] };
    const judge: PlayedCard = { card: { value: 8, name: 'Judge' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(clockmaker, judge);
    expect(slot.signetHolder).toBe('A');

    judge.modifiers.push(3);
    const reevaluated = reevaluateEncounter(slot);

    expect(reevaluated.signetHolder).toBeNull();
  });
});
