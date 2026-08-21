import { describe, expect, test } from 'vitest';
import { describePhase } from '../src/phase-text.js';
import type { PlayerId } from '@cardia/engine';
import type { FilteredGame } from '../src/GameBoard.js';

function makeGame(encounters: FilteredGame['encounters'], nextEncounterFaceUpFor?: PlayerId): FilteredGame {
  return {
    players: { A: { hand: [], deck: [], discard: [] }, B: { hand: [], deck: [], discard: [] } },
    encounters,
    winner: null,
    ...(nextEncounterFaceUpFor ? { nextEncounterFaceUpFor } : {}),
  } as FilteredGame;
}

const presentation = {
  A: { displayName: 'Laraib', isAi: false },
  B: { displayName: 'Morrow', isAi: true, difficulty: 'recommended' },
  mode: 'local' as const,
};

describe('describePhase — Fortune Teller reveal', () => {
  const awaitingPlay = { awaitingPlay: { playerA: 'waiting', playerB: 'waiting' } };

  test('the non-flagged player is told the opponent reveals face-up first', () => {
    const game = makeGame([], 'B');
    const r = describePhase(awaitingPlay, game, 'A', presentation);
    expect(r.headline).toBe('FORTUNE TELLER');
    expect(r.detail).toContain('Morrow');
  });

  test('the flagged player sees the normal your-turn prompt', () => {
    const game = makeGame([], 'B');
    const r = describePhase(awaitingPlay, game, 'B', presentation);
    expect(r.headline).toBe('YOUR TURN');
  });

  test('without a reveal flag the prompt is YOUR TURN', () => {
    const game = makeGame([]);
    const r = describePhase(awaitingPlay, game, 'A', presentation);
    expect(r.headline).toBe('YOUR TURN');
  });
});

describe('describePhase — structured copy', () => {
  test('opponent waiting for play shows their turn', () => {
    const r = describePhase({ awaitingPlay: { playerA: 'submitted', playerB: 'waiting' } }, makeGame([]), 'A', presentation);
    expect(r.headline).toBe("MORROW'S TURN");
    expect(r.detail).toBe('Morrow is choosing a card…');
    expect(r.tone).toBe('opponent');
  });

  test('both submitted shows RESOLVING', () => {
    const r = describePhase({ awaitingPlay: { playerA: 'submitted', playerB: 'submitted' } }, makeGame([]), 'A', presentation);
    expect(r.headline).toBe('RESOLVING');
    expect(r.tone).toBe('resolving');
  });

  test('own ability choice shows YOUR ABILITY', () => {
    const encounter = {
      cardA: { card: { value: 2, name: 'Void Mage' }, owner: 'A' },
      cardB: { card: { value: 15, name: 'Inventor' }, owner: 'B' },
      signetHolder: 'B' as const,
    };
    const r = describePhase('awaitingAbilityChoice', makeGame([encounter]), 'A', presentation);
    expect(r.headline).toBe('YOUR ABILITY');
    expect(r.tone).toBe('you');
  });

  test('the opponent making the ability choice shows WAITING with their name', () => {
    const encounter = {
      cardA: { card: { value: 15, name: 'Inventor' }, owner: 'A' },
      cardB: { card: { value: 2, name: 'Void Mage' }, owner: 'B' },
      signetHolder: 'A' as const,
    };
    const r = describePhase('awaitingAbilityChoice', makeGame([encounter]), 'A', presentation);
    expect(r.headline).toBe('WAITING');
    expect(r.detail).toContain('Morrow');
  });

  test('Palace Guard response for the respondent shows the discard prompt', () => {
    const encounter = {
      cardA: { card: { value: 15, name: 'Inventor' }, owner: 'A' },
      cardB: { card: { value: 7, name: 'Palace Guard' }, owner: 'B' },
      signetHolder: 'A' as const,
    };
    const r = describePhase('awaitingOpponentResponse', makeGame([encounter]), 'A', presentation);
    expect(r.headline).toBe('PALACE GUARD');
    expect(r.tone).toBe('you');
  });

  test('game over uses the GAME OVER headline', () => {
    const r = describePhase('gameOver', makeGame([]), 'A', presentation);
    expect(r.headline).toBe('GAME OVER');
    expect(r.tone).toBe('over');
  });
});