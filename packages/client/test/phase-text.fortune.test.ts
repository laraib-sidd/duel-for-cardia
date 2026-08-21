import { describe, expect, test } from 'vitest';
import { describePhase } from '../src/phase-text.js';
import type { PlayerId } from '@cardia/engine';
import type { FilteredGame } from '../src/GameBoard.js';

function makeGame(nextEncounterFaceUpFor?: PlayerId): FilteredGame {
  return {
    players: { A: { hand: [], deck: [], discard: [] }, B: { hand: [], deck: [], discard: [] } },
    encounters: [],
    winner: null,
    // allow the optional field for the Forture Teller path
    ...(nextEncounterFaceUpFor ? { nextEncounterFaceUpFor } : {}),
  } as FilteredGame;
}

describe('describePhase with Fortune Teller reveal', () => {
  const awaitingPlay = { awaitingPlay: { playerA: 'waiting', playerB: 'waiting' } };

  test('the non-flagged player is told the opponent reveals face-up first', () => {
    // B is flagged (by A's Fortune Teller). A (slot A) must wait for B to reveal first.
    const game = makeGame('B');
    expect(describePhase(awaitingPlay, game, 'A')).toBe('Fortune Teller: your opponent reveals their card face-up before you play.');
  });

  test('the flagged player sees the normal choose-a-card prompt (they go first)', () => {
    const game = makeGame('B');
    // Slot B is the flagged revealer — they play normally.
    expect(describePhase(awaitingPlay, game, 'B')).toBe('Choose a card to play.');
  });

  test('without a reveal flag the prompt is unchanged', () => {
    const game = makeGame();
    expect(describePhase(awaitingPlay, game, 'A')).toBe('Choose a card to play.');
  });
});