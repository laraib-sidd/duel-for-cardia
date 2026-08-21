import { describe, expect, test } from 'vitest';
import { buildAiView } from '../src/ai-view.js';
import { chooseAbility, chooseHandIndex, type AiSkill } from '../src/ai-opponent-policy.js';
import { resolveEncounter } from '../src/encounter.js';
import { makeGame, played, card } from './fixtures.js';
import { countSignets } from '../src/win-conditions.js';

const q: AiSkill = { simulateAbilities: true, modelOpponent: true, topN: 1, volatilityBonus: 0 };
const nq: AiSkill = { simulateAbilities: false, modelOpponent: false, topN: 1, volatilityBonus: 0 };
const det = () => 0.5;

describe('chooseAbility', () => {
  test('returns one of the given legal choices without throwing', () => {
    const current = resolveEncounter(played(card(7), 'A'), played(card(2, 'Void Mage'), 'B'));
    const game = makeGame([], [], [], [], [current]);
    const view = buildAiView(game, 'B');
    const choices = [
      { type: 'void-mage' as const, target: { encounterIndex: 0, side: 'cardA' }, clear: 'modifiers' as const },
    ];
    const pick = chooseAbility(view, choices, 0, undefined, q, det);
    expect(choices).toContainEqual(pick);
    void nq;
  });

  test('does not mutate the live game state during scoring', () => {
    const current = resolveEncounter(played(card(7), 'A'), played(card(2, 'Void Mage'), 'B'));
    const game = makeGame([], [], [], [], [current]);
    const snapshot = JSON.stringify(game);
    const view = buildAiView(game, 'B');
    const choices = [
      { type: 'void-mage' as const, target: { encounterIndex: 0, side: 'cardA' }, clear: 'modifiers' as const },
    ];
    chooseAbility(view, choices as never, 0, undefined, q, det);
    expect(JSON.stringify(game)).toBe(snapshot); // unchanged
  });
});

describe('chooseHandIndex', () => {
  test('returns an in-range index for a full hand', () => {
    const game = makeGame([card(15), card(3), card(9)], [], [card(1), card(5)], []);
    const view = buildAiView(game, 'A');
    for (let i = 0; i < 50; i++) {
      const idx = chooseHandIndex(view, undefined, q, det);
      expect(idx).toBeGreaterThanOrEqual(0);
      expect(idx).toBeLessThan(3);
    }
  });

  test('a high card is preferred when the unseen pool is mostly low', () => {
    // A hand: Inventor(15) and Hired Blade(1). Unseen pool is unknown; with topN=1 and
    // a 15 in hand, the policy should pick the 15 over the 1 (lower lose-probability).
    const game = makeGame([card(15), card(1)], [], [card(8)], []);
    const view = buildAiView(game, 'A');
    const idx = chooseHandIndex(view, undefined, q, det);
    expect(view.game.players.A.hand[idx]).toMatchObject({ value: 15 });
  });

  test('Surgeon is preferred when Djinn is in hand (combo setup)', () => {
    const game = makeGame([card(3), card(16)], [], [card(8)], []);
    const view = buildAiView(game, 'A');
    const idx = chooseHandIndex(view, { abilityAppetite: 0.6, volatility: 0, denial: 0.5, comboAppetite: 1.0 }, q, det);
    expect(view.game.players.A.hand[idx]).toMatchObject({ value: 3 }); // Surgeon for the combo
  });

  test('signet count is unaffected by the policy (purity smoke)', () => {
    const game = makeGame([card(15), card(3)], [], [card(1)], []);
    const view = buildAiView(game, 'A');
    const before = countSignets(game, 'A');
    chooseHandIndex(view, undefined, q, det);
    expect(countSignets(game, 'A')).toBe(before);
  });
});