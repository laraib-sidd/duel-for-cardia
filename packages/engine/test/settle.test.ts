import { describe, expect, test } from 'vitest';
import {
  settleEncounter,
  settleAllEncounters,
  winnerOf,
  MEDIATOR_TOKEN,
  JUDGE_TOKEN,
} from '../src/settle.js';
import { influenceOf } from '../src/encounter.js';
import { countSignets } from '../src/win-conditions.js';
import { encounter, played, playedWithToken, makeGame, card } from './fixtures.js';

describe('settle / influence', () => {
  test('influenceOf sums base value plus all modifiers', () => {
    const p = played(card(7), 'A', [3, -5]);
    expect(influenceOf(p)).toBe(5);
  });
});

describe('settleEncounter', () => {
  test('a modifier flip moves the signet from former winner to new winner', () => {
    // A(7) beats B(4) → A holds signet.
    const a = played(card(7), 'A');
    const b = played(card(4), 'B');
    const game = makeGame([], [], [], [], [encounter(a, b, 'A')]);
    expect(game.encounters[0].signetHolder).toBe('A');

    // -7 to A → A=0, B=4 → B now wins; signet must move to B.
    const aMinus = played(card(7), 'A', [-7]);
    const withMod = makeGame([], [], [], [], [encounter(aMinus, b, 'A')]);
    const res = settleEncounter(withMod, 0, 'inventor');
    expect(res.changes).toHaveLength(1);
    expect(res.game.encounters[0].signetHolder).toBe('B');
  });

  test('a tie returns the signet to supply (no winner)', () => {
    const a = played(card(5), 'A');
    const b = played(card(5), 'B');
    const game = makeGame([], [], [], [], [encounter(a, b, 'A')]);
    const res = settleEncounter(game, 0, 'test');
    expect(res.game.encounters[0].signetHolder).toBeNull();
  });

  test('Mediator token forces a tie regardless of natural winner', () => {
    const a = played(card(15), 'A');
    const b = playedWithToken(card(2), 'B', MEDIATOR_TOKEN);
    const game = makeGame([], [], [], [], [encounter(a, b, 'A')]);
    const res = settleEncounter(game, 0, 'mediator');
    expect(res.game.encounters[0].signetHolder).toBeNull();
  });

  test('Judge claims a natural tie for its owner', () => {
    const a = playedWithToken(card(5), 'A', JUDGE_TOKEN);
    const b = played(card(5), 'B'); // equal → natural tie
    const game = makeGame([], [], [], [], [encounter(a, b, null)]);
    const res = settleEncounter(game, 0, 'judge');
    expect(res.game.encounters[0].signetHolder).toBe('A');
  });

  test('two active Judges on a tie cancel: neither wins', () => {
    const a = playedWithToken(card(5), 'A', JUDGE_TOKEN);
    const b = playedWithToken(card(5), 'B', JUDGE_TOKEN);
    const game = makeGame([], [], [], [], [encounter(a, b, null)]);
    const res = settleEncounter(game, 0, 'judge');
    expect(res.game.encounters[0].signetHolder).toBeNull();
  });

  test('settleAllEncounters reconciles every non-removed slot', () => {
    const g = makeGame(
      [], [], [], [],
      [
        encounter(played(card(9), 'A'), played(card(3), 'B'), 'B'), // A(9) actually wins → moves to A
        encounter(played(card(1), 'A'), played(card(1), 'B'), 'B'), // tie → null
      ],
    );
    const res = settleAllEncounters(g, 'test');
    expect(res.game.encounters[0].signetHolder).toBe('A');
    expect(res.game.encounters[1].signetHolder).toBeNull();
  });

  test('reconciliation never mutates a removed slot', () => {
    const a = played(card(1), 'A');
    const b = played(card(1), 'B');
    const slot = { ...encounter(a, b, 'A'), discarded: true };
    const game = makeGame([], [], [], [], [slot]);
    const res = settleEncounter(game, 0, 'test');
    expect(res.changes).toHaveLength(0);
    expect(res.game.encounters[0].signetHolder).toBe('A');
  });

  test('countSignets includes Treasurer extra signets and excludes discarded slots', () => {
    const won = { ...encounter(played(card(12), 'A'), played(card(3), 'B'), 'A') };
    won.cardA = { ...won.cardA, extraSignets: 1 };
    const discarded = { ...encounter(played(card(8), 'B'), played(card(1), 'A'), 'B'), discarded: true };
    const game = makeGame([], [], [], [], [won, discarded]);
    expect(countSignets(game, 'A')).toBe(2); // 1 main + 1 Treasurer extra
    expect(countSignets(game, 'B')).toBe(0); // discarded slot contributes nothing
  });

  test('winnerOf returns the higher-influence owner', () => {
    const slot = encounter(played(card(6), 'A'), played(card(2), 'B'));
    expect(winnerOf(slot)).toBe('A');
  });
});