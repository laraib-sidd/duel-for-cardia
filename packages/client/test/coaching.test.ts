import { describe, expect, test, beforeEach } from 'vitest';
import { nextHint, loadSeenHints, saveSeenHints, COACH_STORAGE_KEY } from '../src/coaching.js';
import type { GameEvent } from '@cardia/engine';

const cardEvent: GameEvent = { type: 'card-played', round: 1, owner: 'A', card: { value: 15, name: 'Inventor' } };

describe('nextHint', () => {
  test('an empty log yields no hint', () => {
    expect(nextHint([], new Set(), 'A')).toBeNull();
  });

  test('the first card played triggers the higher-influence hint exactly once', () => {
    expect(nextHint([cardEvent], new Set(), 'A')?.id).toBe('firstCard');
    // Already seen -> not offered again.
    expect(nextHint([cardEvent], new Set(['firstCard']), 'A')).toBeNull();
  });

  test('winning the first encounter triggers the signet hint', () => {
    const won: GameEvent = {
      type: 'encounter-resolved', round: 1, winner: 'A',
      influence: { A: { base: 15, modifiers: [], total: 15 }, B: { base: 1, modifiers: [], total: 1 } },
      forcedTie: false,
    };
    expect(nextHint([won], new Set(), 'A')?.id).toBe('firstSignetWon');
  });

  test('a tie triggers the tie hint', () => {
    const tie: GameEvent = {
      type: 'encounter-resolved', round: 1, winner: null,
      influence: { A: { base: 7, modifiers: [], total: 7 }, B: { base: 7, modifiers: [], total: 7 } },
      forcedTie: false,
    };
    expect(nextHint([tie], new Set(), 'A')?.id).toBe('tie');
  });

  test('signet-moved with a prior owner triggers the changed-result hint', () => {
    const moved: GameEvent = { type: 'signet-moved', round: 2, encounterIndex: 0, from: 'B', to: 'A', reason: 'phase-2-ability' };
    expect(nextHint([moved], new Set(['firstCard', 'firstSignetWon']), 'A')?.id).toBe('signetChanged');
  });

  test('a seen hint never re-fires; skip disables all', () => {
    const seen = new Set(['firstCard', 'firstSignetWon', 'losingAbility', 'signetChanged', 'tie', 'forturnReveal']);
    expect(nextHint([cardEvent], seen, 'A')).toBeNull();
  });
});

describe('seen-hint persistence', () => {
  beforeEach(() => localStorage.clear());

  test('empty by default', () => {
    expect(loadSeenHints().size).toBe(0);
  });

  test('round-trips a set', () => {
    saveSeenHints(new Set(['firstCard', 'tie']));
    const loaded = loadSeenHints();
    expect(loaded.has('firstCard')).toBe(true);
    expect(loaded.has('tie')).toBe(true);
  });

  test('corrupt storage returns an empty set without throwing', () => {
    localStorage.setItem(COACH_STORAGE_KEY, 'not json');
    expect(loadSeenHints().size).toBe(0);
  });
});