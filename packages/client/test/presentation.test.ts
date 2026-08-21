import { describe, expect, test, beforeEach } from 'vitest';
import { useMatchStore } from '../src/store.js';
import { startLocalMatch, stopLocalMatch } from '../src/local-match.js';
import type { PlayerProfile } from '../src/profile.js';

const PROFILE: PlayerProfile = { displayName: 'Laraib', aiId: 'morrow', difficulty: 'competitive' };

describe('local match presentation', () => {
  beforeEach(() => {
    stopLocalMatch();
    useMatchStore.getState().reset();
  });

  test('local mode publishes a presentation block with both sides named', () => {
    startLocalMatch(PROFILE);
    const p = useMatchStore.getState().roomState!.presentation!;
    expect(p.mode).toBe('local');
    expect(p.A).toMatchObject({ displayName: 'Laraib', isAi: false });
    expect(p.B).toMatchObject({ displayName: 'Morrow', isAi: true });
  });

  test('the AI side carries its epithet, difficulty, and accent', () => {
    startLocalMatch(PROFILE);
    const p = useMatchStore.getState().roomState!.presentation!;
    expect(p.B).toMatchObject({
      isAi: true,
      epithet: 'The Archivist',
      difficulty: 'competitive',
      accent: 'academy',
    });
  });

  test('the presentation block never leaks into the rules GameState', () => {
    startLocalMatch(PROFILE);
    const game = useMatchStore.getState().roomState!.game as Record<string, unknown>;
    expect(game).not.toHaveProperty('presentation');
    expect(game).not.toHaveProperty('displayName');
    expect(game).not.toHaveProperty('isAi');
  });
});