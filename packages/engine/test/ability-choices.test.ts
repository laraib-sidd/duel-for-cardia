import { describe, expect, test } from 'vitest';
import {
  legalChoices,
  isValidChoice,
  choiceTypeForCardValue,
  type AbilityChoiceContext,
} from '../src/ability-choices.js';
import { resolveEncounter } from '../src/encounter.js';
import { makeGame, played, card } from './fixtures.js';
import type { GameState } from '../src/types.js';

function ctxFor(game: GameState, currentIndex: number, loserValue: number): AbilityChoiceContext {
  const slot = game.encounters[currentIndex];
  const loser = loserOfByValue(slot, loserValue);
  return { game, currentEncounterIndex: currentIndex, loser, chooser: loser.owner };
}

function loserOfByValue(slot: GameState['encounters'][number], value: number) {
  const a = slot.cardA;
  const b = slot.cardB;
  const loser = a.card.value === value ? a : b.card.value === value ? b : a;
  return loser;
}

describe('ability-choices', () => {
  test('maps each target-choosing card to its choice family', () => {
    expect(choiceTypeForCardValue(2)).toBe('void-mage');
    expect(choiceTypeForCardValue(7)).toBe('palace-guard-faction');
    expect(choiceTypeForCardValue(9)).toBe('ambusher');
    expect(choiceTypeForCardValue(13)).toBe('swamp-guardian');
    expect(choiceTypeForCardValue(14)).toBe('magistra');
    expect(choiceTypeForCardValue(15)).toBe('inventor');
    expect(choiceTypeForCardValue(1)).toBeNull();
  });

  test('Void Mage offers modifier and token clears over active cards', () => {
    const slot = resolveEncounter(played(card(4), 'A'), played(card(2), 'B')); // B's Void Mage loses
    const game = makeGame([], [], [], [], [slot]);
    const choices = legalChoices(ctxFor(game, 0, 2));
    expect(choices.length).toBeGreaterThan(0);
    expect(choices.every((c) => c.type === 'void-mage')).toBe(true);
    expect(choices.some((c) => c.clear === 'modifiers')).toBe(true);
    expect(choices.some((c) => c.clear === 'ongoingTokens')).toBe(true);
  });

  test('Ambusher / Palace Guard offer faction choices', () => {
    const ambush = resolveEncounter(played(card(9), 'B'), played(card(4), 'A')); // B's Ambusher loses? no: 9>4 A wins... loser is B's Ambusher
    const game = makeGame([], [], [], [], [ambush]);
    const choices = legalChoices(ctxFor(game, 0, 9));
    expect(choices.length).toBe(4);
    expect(choices.every((c) => c.type === 'ambusher')).toBe(true);
  });

  test('isValidChoice rejects a choice whose family does not match the card', () => {
    const slot = resolveEncounter(played(card(4), 'A'), played(card(2), 'B'));
    const game = makeGame([], [], [], [], [slot]);
    const ctx = ctxFor(game, 0, 2); // Void Mage
    expect(isValidChoice(ctx, { type: 'ambusher', faction: 'Rebellion' })).toBe(false);
  });

  test('isValidChoice accepts a generated legal choice', () => {
    const slot = resolveEncounter(played(card(4), 'A'), played(card(2), 'B'));
    const game = makeGame([], [], [], [], [slot]);
    const ctx = ctxFor(game, 0, 2);
    const legal = legalChoices(ctx);
    expect(legal.length).toBeGreaterThan(0);
    expect(isValidChoice(ctx, legal[0])).toBe(true);
  });

  test('Void Mage target indices stay within the active row', () => {
    const slot = resolveEncounter(played(card(4), 'A'), played(card(2), 'B'));
    const game = makeGame([], [], [], [], [slot]);
    const choices = legalChoices(ctxFor(game, 0, 2));
    for (const c of choices) {
      if (c.type === 'void-mage') {
        expect(c.target.encounterIndex).toBeGreaterThanOrEqual(0);
        expect(c.target.encounterIndex).toBeLessThan(game.encounters.length);
      }
    }
  });
});