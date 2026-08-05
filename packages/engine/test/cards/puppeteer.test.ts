import { describe, expect, test } from 'vitest';
import { resolveEncounter } from '../../src/encounter.js';
import { activatePhase2 } from '../../src/ability.js';
import { makePuppeteerResolver } from '../../src/cards/puppeteer.js';
import type { Card, GameState, PlayedCard } from '../../src/types.js';

function makeState(encounters: GameState['encounters'], handA: Card[]): GameState {
  return {
    players: { A: { hand: handA, deck: [], discard: [] }, B: { hand: [], deck: [], discard: [] } },
    encounters,
    winner: null,
  };
}

describe('Puppeteer (10): "Discard the opposing card. Replace it with a card you randomly draw from your opponent\'s hand. Its ability is not triggered."', () => {
  test("discards the opponent's played card and replaces it with the chosen hand card, re-resolving the encounter", () => {
    const djinn: PlayedCard = { card: { value: 16, name: 'Djinn' }, owner: 'A', modifiers: [] };
    const puppeteer: PlayedCard = { card: { value: 10, name: 'Puppeteer' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(djinn, puppeteer); // B loses -> B's ability fires on A's played card

    const handA: Card[] = [{ value: 3, name: 'Surgeon' }, { value: 5, name: 'Saboteur' }];
    const state = makeState([slot], handA);

    // The "random" draw is a caller-supplied index (see makePuppeteerResolver docs) — this
    // demo/test picks it deterministically; a real UI would roll it before building the resolver.
    const resolver = makePuppeteerResolver({ handIndex: 0 });
    const result = activatePhase2(state, { 10: resolver });

    expect(result.encounters[0].cardA.card).toEqual({ value: 3, name: 'Surgeon' });
    expect(result.players.A.hand).toEqual([{ value: 5, name: 'Saboteur' }]);
    expect(result.players.A.discard).toEqual([{ value: 16, name: 'Djinn' }]);
  });

  test('the replacement card\'s ability does NOT trigger even if it ends up losing the re-resolved encounter', () => {
    const djinn: PlayedCard = { card: { value: 16, name: 'Djinn' }, owner: 'A', modifiers: [] };
    const puppeteer: PlayedCard = { card: { value: 10, name: 'Puppeteer' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(djinn, puppeteer);

    // Replacement (Hired Blade, value 1) will now lose to Puppeteer (10) -- but its
    // "discard both" ability must NOT fire, since Puppeteer already used this phase's activation.
    const handA: Card[] = [{ value: 1, name: 'Hired Blade' }];
    const state = makeState([slot], handA);

    const resolver = makePuppeteerResolver({ handIndex: 0 });
    const result = activatePhase2(state, { 10: resolver });

    expect(result.encounters[0].signetHolder).toBe('B'); // Puppeteer (10) now beats Hired Blade (1)
    expect(result.encounters[0].discarded).toBeFalsy(); // Hired Blade's discard-both never activated
    expect(result.winner).toBeNull();
  });

  test('if the opponent has no cards in hand to replace with, that counts as unable to play — Puppeteer\'s owner wins', () => {
    const djinn: PlayedCard = { card: { value: 16, name: 'Djinn' }, owner: 'A', modifiers: [] };
    const puppeteer: PlayedCard = { card: { value: 10, name: 'Puppeteer' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(djinn, puppeteer);
    const state = makeState([slot], []);

    const resolver = makePuppeteerResolver({ handIndex: 0 });
    const result = activatePhase2(state, { 10: resolver });

    expect(result.winner).toBe('B');
  });
});
