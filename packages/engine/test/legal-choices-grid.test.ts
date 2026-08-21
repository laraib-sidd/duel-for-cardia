import { describe, expect, test } from 'vitest';
import { currentLegalChoices, applyAbilityChoice, isLegalAbilityChoice } from '../src/apply-choice.js';
import { resolveEncounter } from '../src/encounter.js';
import { makeGame, played, card } from './fixtures.js';

describe('currentLegalChoices from a state', () => {
  test('exposes void-mage target+clear options over all active cards', () => {
    // Two past encounters + current (Void Mage losing). Void Mage may clear any active card.
    const past1 = resolveEncounter(played(card(9), 'A'), played(card(4), 'B')); // A wins
    const past2 = resolveEncounter(played(card(12), 'A'), played(card(3), 'B')); // A wins
    const current = resolveEncounter(played(card(7), 'A'), played(card(2, 'Void Mage'), 'B')); // A wins -> B's Void Mage loses
    const game = makeGame([], [], [], [], [past1, past2, current]);

    const choices = currentLegalChoices(game, 2);
    const voidMage = choices.filter((c) => c.type === 'void-mage');
    expect(voidMage.length).toBeGreaterThan(0);
    // Should offer multiple encounter targets (all active cards), not just index 0.
    const targets = new Set(voidMage.map((c) => (c.type === 'void-mage' ? c.target.encounterIndex : null)));
    expect(targets.has(0)).toBe(true);
    expect(targets.has(1)).toBe(true);
    expect(targets.has(2)).toBe(true);
    expect(voidMage.some((c) => c.clear === 'modifiers')).toBe(true);
    expect(voidMage.some((c) => c.clear === 'ongoingTokens')).toBe(true);
  });

  test('isLegalAbilityChoice accepts genuine options and rejects stale refs', () => {
    const current = resolveEncounter(played(card(7), 'A'), played(card(2, 'Void Mage'), 'B'));
    const game = makeGame([], [], [], [], [current]);
    expect(isLegalAbilityChoice(game, 0, { type: 'void-mage', target: { encounterIndex: 0, side: 'cardA' }, clear: 'modifiers' })).toBe(true);
    // Stale encounter index (beyond the row) is rejected.
    expect(isLegalAbilityChoice(game, 0, { type: 'void-mage', target: { encounterIndex: 5, side: 'cardA' }, clear: 'modifiers' })).toBe(false);
  });

  test('applying a legal void-mage over a past encounter clears it and settles', () => {
    const past1 = resolveEncounter(played(card(9), 'A', [3]), played(card(4), 'B')); // A(12) beats B(4)
    const current = resolveEncounter(played(card(7), 'A'), played(card(2, 'Void Mage'), 'B'));
    const game = makeGame([], [], [], [], [past1, current]);
    // Void Mage clears A's +3 modifier in encounter 0.
    const res = applyAbilityChoice(game, 1, {
      type: 'CHOOSE_TARGET',
      payload: { type: 'void-mage', target: { encounterIndex: 0, side: 'cardA' }, clear: 'modifiers' },
    });
    expect(res.status).toBe('resolved');
    expect(res.game.encounters[0].cardA.modifiers).toEqual([]);
  });
});