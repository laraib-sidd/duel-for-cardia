import { describe, expect, test } from 'vitest';
import {
  removeEncounter,
  previousEncounterIndex,
  activePlayedCards,
  totalSignetsInRow,
} from '../src/encounter-row.js';
import { encounter, played, playedWithExtraSignets, makeGame, card } from './fixtures.js';
import type { EncounterSlot } from '../src/types.js';

function row(encounters: EncounterSlot[]) {
  return makeGame([], [], [], [], encounters);
}

describe('removeEncounter', () => {
  test('removing the middle encounter compacts later positions and returns its signets', () => {
    const e0 = encounter(played(card(9), 'A'), played(card(3), 'B'), 'A'); // A won
    const e1 = encounter(played(card(1), 'A'), played(card(2), 'B'), 'B'); // B won (middle, removed)
    const e2 = encounter(played(card(6), 'A'), played(card(4), 'B'), 'A'); // A won

    const game = row([e0, e1, e2]);
    expect(totalSignetsInRow(game)).toBe(3);

    const res = removeEncounter(game, 1, 'swamp-guardian');
    expect(res.event.returnedSignets).toBe(1);
    expect(res.game.encounters).toHaveLength(2);
    // The compacted row: e0 followed by what used to be e2.
    expect(res.game.encounters[0].cardA.card.value).toBe(9);
    expect(res.game.encounters[1].cardA.card.value).toBe(6);
  });

  test('removing an encounter with a Treasurer extra signet returns all its signets', () => {
    const e0 = encounter(
      playedWithExtraSignets(card(12), 'A', 1), // 1 main + 1 Treasurer extra
      played(card(3), 'B'),
      'A',
    );
    const game = row([e0]);
    expect(totalSignetsInRow(game)).toBe(2);
    const res = removeEncounter(game, 0, 'hired-blade');
    expect(res.event.returnedSignets).toBe(2);
    expect(res.game.encounters).toHaveLength(0);
  });

  test('previousEncounterIndex skips removed slots', () => {
    const e0 = encounter(played(card(9), 'A'), played(card(3), 'B'), 'A');
    const e1: EncounterSlot = { ...encounter(played(card(1), 'A'), played(card(2), 'B'), 'B'), discarded: true };
    const e2 = encounter(played(card(6), 'A'), played(card(4), 'B'), 'A');

    const game = row([e0, e1, e2]);
    // Previous of index 2 (e2) — e1 is discarded, so it should resolve to e0 (index 0).
    expect(previousEncounterIndex(game, 2)).toBe(0);
  });

  test('activePlayedCards skips removed slots and exposes both sides', () => {
    const e0 = encounter(played(card(9), 'A'), played(card(3), 'B'), 'A');
    const e1: EncounterSlot = { ...encounter(played(card(1), 'A'), played(card(2), 'B'), 'B'), reclaimedBy: 'A' };
    const game = row([e0, e1]);
    const refs = activePlayedCards(game);
    expect(refs).toHaveLength(2); // only e0's two cards
    expect(refs[0]).toEqual({ encounterIndex: 0, side: 'cardA' });
    expect(refs[1]).toEqual({ encounterIndex: 0, side: 'cardB' });
  });
});