import { describe, expect, test, beforeEach } from 'vitest';
import { useMatchStore, type RoomStateSnapshot } from '../src/store.js';
import {
  startLocalMatch,
  playCard,
  chooseTarget,
  respond,
  stopLocalMatch,
} from '../src/local-match.js';

type StateValue = RoomStateSnapshot['value'];

/** True iff the state is the awaitingPlay parallel region with player A still waiting. */
function humanMustPlay(value: StateValue): boolean {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as { awaitingPlay?: { playerA?: string } };
  return !!v.awaitingPlay && v.awaitingPlay.playerA === 'waiting';
}

function isAbilityChoice(value: StateValue): boolean {
  return value === 'awaitingAbilityChoice';
}

function isOpponentResponse(value: StateValue): boolean {
  return value === 'awaitingOpponentResponse';
}

/** Drive the human (slot A) for one step based on the current store state. Returns true if the human acted. */
function humanAct(): boolean {
  const { roomState } = useMatchStore.getState();
  if (!roomState) return false;
  const value = roomState.value;
  const game = roomState.game as { players: Record<'A' | 'B', { hand: (unknown | null)[] }>; winner: unknown };

  if (game.winner) return false;

  if (humanMustPlay(value)) {
    const hand = game.players.A.hand;
    if (hand.length === 0) return false;
    playCard('A', 0);
    return true;
  }

  if (isAbilityChoice(value)) {
    // Human's card lost an encounter and needs a target. Use the same random-but-valid
    // defaults the AI would (Void Mage clear / faction picks etc.) — the exact payload
    // doesn't matter for proving the in-process path advances.
    chooseTarget({ side: 'cardA', clear: 'modifiers' });
    return true;
  }

  if (isOpponentResponse(value)) {
    respond(null);
    return true;
  }

  return false;
}

describe('local-match (zero WebSocket human-vs-AI)', () => {
  beforeEach(() => {
    stopLocalMatch();
    useMatchStore.getState().reset();
  });

  test('startLocalMatch sets local mode, slot A, and an initial board state', () => {
    startLocalMatch();
    const { mode, slot, roomState } = useMatchStore.getState();
    expect(mode).toBe('local');
    expect(slot).toBe('A');
    expect(roomState).not.toBeNull();
    expect(roomState!.game).not.toBeNull();
  });

  test('the AI opponent (slot B) responds and a full encounter resolves in-process', () => {
    startLocalMatch();

    // The human must end up with the AI having auto-played back, resolving an encounter.
    // Loop driving the human; the AI responds via the actor subscription (no WebSocket).
    let guards = 0;
    while (guards < 200) {
      const acted = humanAct();
      if (!acted) break;
      guards++;
    }

    const { roomState } = useMatchStore.getState();
    const game = roomState!.game as { encounters: unknown[] };
    expect(game.encounters.length).toBeGreaterThan(0);
  });

  test('a full human-vs-AI game reaches a winner entirely in-process', () => {
    startLocalMatch();

    let guards = 0;
    while (guards < 5000) {
      const { roomState } = useMatchStore.getState();
      const game = roomState!.game as { winner: unknown };
      if (game.winner) break;
      if (!humanAct()) break; // nothing for the human to do (stuck / not their turn)
      guards++;
    }

    const game = (useMatchStore.getState().roomState!.game as { winner: unknown });
    expect(game.winner).not.toBeNull();
  });
});
