import { describe, expect, test, beforeEach } from 'vitest';
import { useMatchStore } from '../src/store.js';
import { startLocalMatch, stopLocalMatch, setAiThinkDelayForTests } from '../src/local-match.js';
import type { PlayerProfile } from '../src/profile.js';
import type { FilteredGame } from '../src/GameBoard.js';

/**
 * Transport-parity contract: every field the UI reads must be present in the
 * LOCAL payload (this test) AND the NETWORKED payload (match-room buildStatePayload).
 * Keeps the two transports honest so adding a wire field to only one is caught.
 *
 * `legalChoices` is conditional (present only while awaiting an ability choice).
 * `aiThinking` is local-only (the server has no AI to think) — asserted separately.
 */
const SHARED_KEYS = ['value', 'game', 'pendingPalaceGuardFaction', 'presentation', 'eventLog'];

const PROFILE: PlayerProfile = { displayName: 'Laraib', aiId: 'morrow', difficulty: 'recommended' };

describe('transport parity — local payload contract', () => {
  beforeEach(() => {
    setAiThinkDelayForTests(0);
    stopLocalMatch();
    useMatchStore.getState().reset();
  });

  test('the local payload exposes every SHARED wire key the UI reads', () => {
    startLocalMatch(PROFILE);
    const rs = useMatchStore.getState().roomState!;
    for (const key of SHARED_KEYS) {
      expect(rs, `missing wire key: ${key}`).toHaveProperty(key);
    }
  });

  test('the local payload does not leak the opponent hand', () => {
    startLocalMatch(PROFILE);
    const game = useMatchStore.getState().roomState!.game as FilteredGame;
    expect(game.players.B.hand.every((c) => c === null)).toBe(true);
    expect(game.players.A.hand.every((c) => c !== null)).toBe(true);
  });

  test('the local payload carries names in presentation, never in the rules game state', () => {
    startLocalMatch(PROFILE);
    const rs = useMatchStore.getState().roomState!;
    expect(rs.presentation?.A?.displayName).toBe('Laraib');
    expect(rs.presentation?.B?.isAi).toBe(true);
    const game = rs.game as Record<string, unknown>;
    expect(game).not.toHaveProperty('presentation');
    expect(game).not.toHaveProperty('displayName');
  });
});