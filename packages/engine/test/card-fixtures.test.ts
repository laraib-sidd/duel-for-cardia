import { describe, expect, test } from 'vitest';
import { card, DECK_I_VALUES, makeGame, played, playedWithExtraSignets, playedWithToken, encounter } from './fixtures.js';

describe('rules fixtures', () => {
  test('DECK_I_VALUES spans 1..16 exactly', () => {
    expect(DECK_I_VALUES).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
  });

  test('card() assigns a deterministic faction from value', () => {
    expect(card(1).faction).toBe('Rebellion');
    expect(card(2).faction).toBe('Academy');
    expect(card(4).faction).toBe('Dynasty');
    expect(card(1, 'Hired Blade').name).toBe('Hired Blade');
  });

  test('makeGame initializes both players and no encounters by default', () => {
    const g = makeGame([card(1)], [], [card(2)], []);
    expect(g.players.A.hand).toHaveLength(1);
    expect(g.players.B.hand).toHaveLength(1);
    expect(g.encounters).toHaveLength(0);
    expect(g.winner).toBeNull();
  });

  test('played() fills every mutable field explicitly', () => {
    const p = played(card(5), 'A');
    expect(p.modifiers).toEqual([]);
    expect(p.ongoingTokens).toEqual([]);
    expect(p.card.value).toBe(5);
  });

  test('playedWithExtraSignets and playedWithToken set fields', () => {
    const extra = playedWithExtraSignets(card(12), 'B', 2);
    expect(extra.extraSignets).toBe(2);
    const tok = playedWithToken(card(8), 'A', 'judge-wins-ties');
    expect(tok.ongoingTokens).toEqual(['judge-wins-ties']);
  });

  test('a single player hand never contains duplicate Deck I values', () => {
    const seen = new Set<number>();
    for (let i = 1; i <= 16; i++) {
      const c = card(i);
      expect(seen.has(c.value)).toBe(false);
      seen.add(c.value);
    }
  });

  test('encounter() builds a slot with explicit signet owner', () => {
    const e = encounter(played(card(6), 'A'), played(card(3), 'B'), 'A');
    expect(e.signetHolder).toBe('A');
    expect(e.cardA.card.value).toBe(6);
  });
});