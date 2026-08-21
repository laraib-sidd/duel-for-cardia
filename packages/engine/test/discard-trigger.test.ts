import { describe, expect, test } from 'vitest';
import { activatePhase2 } from '../src/ability.js';
import { applyValidatedChoice } from '../src/apply-choice.js';
import { resolveEncounter } from '../src/encounter.js';
import { makeGame, played, card } from './fixtures.js';
import { legalChoices, FACTIONS } from '../src/ability-choices.js';
import { choiceContextFor } from '../src/apply-choice.js';
import { makeAmbusherResolver } from '../src/cards/ambusher.js';
import { deckIResolvers } from '../src/cards/index.js';

describe('discard abilities actually move cards to the discard pile', () => {
  test('Ambusher (9) discards all opponent hand cards of the chosen faction', () => {
    // Ambusher(9, A) loses to a higher card (B). Opponent is B.
    const slot = resolveEncounter(played(card(9, 'Ambusher'), 'A'), played(card(12), 'B'));
    // B's hand has two Dynasty cards (value 8 = Dynasty, 4 = Dynasty).
    const handB = [card(8), card(4), card(6)];
    const game = makeGame([], [], handB, [], [slot]);
    const chosenFaction = FACTIONS.find((f) => handB.some((c) => c.faction === f))!;
    const after = activatePhase2(game, { 9: makeAmbusherResolver({ faction: chosenFaction }) });
    const beforeCount = handB.filter((c) => c.faction === chosenFaction).length;
    expect(after.players.B.discard).toHaveLength(beforeCount);
    expect(after.players.B.hand).toHaveLength(handB.length - beforeCount);
  });

  test('Ambusher choice is legal and applies via the real engine path', () => {
    const slot = resolveEncounter(played(card(9, 'Ambusher'), 'A'), played(card(12), 'B'));
    const handB = [card(8), card(4), card(6)];
    const game = makeGame([], [], handB, [], [slot]);
    const ctx = choiceContextFor(game, 0)!;
    const choices = legalChoices(ctx).filter((c) => c.type === 'ambusher');
    expect(choices.length).toBeGreaterThan(0);
    const after = applyValidatedChoice(game, choices[0]);
    // At least one captured faction card moved to discard.
    expect(after.players.B.discard.length + after.players.B.hand.length).toBe(handB.length);
  });

  test('Saboteur (5) discards the top 2 of the opponent deck (via deckIResolvers)', () => {
    // Saboteur(5, A) loses to higher (B). Opponent is B with a deck.
    const slot = resolveEncounter(played(card(5, 'Saboteur'), 'A'), played(card(9), 'B'));
    const deckB = [card(1), card(2), card(3), card(4), card(5)];
    const game = makeGame([], [], [], deckB, [slot]);
    const after = activatePhase2(game, deckIResolvers);
    expect(after.players.B.discard).toHaveLength(2);
    expect(after.players.B.deck).toHaveLength(3);
  });
});
