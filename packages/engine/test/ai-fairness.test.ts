import { describe, expect, test } from 'vitest';
import { createActor } from 'xstate';
import { buildAiView, AiOpponent, createMatchMachine, DECK_I } from '../src/index.js';
import { makeGame, card } from './fixtures.js';

/** A card whose every property access throws — poisons a hand so any AI peek explodes. */
function poison(c: { value: number; name: string }): unknown {
  return new Proxy(c, {
    get() {
      throw new Error('AI PEEKED hidden hand');
    },
    ownKeys() {
      throw new Error('AI PEEKED hidden hand');
    },
  });
}

describe('buildAiView', () => {
  test('nulls every opponent hand card', () => {
    const game = makeGame([card(15), card(3), card(9)], [], [card(1), card(5)], []);
    const view = buildAiView(game, 'B');
    expect(view.game.players.A.hand.every((c) => c === null)).toBe(true);
  });

  test('opponentHandCount is exposed but contents are not', () => {
    const game = makeGame([card(15), card(3), card(9)], [], [card(1), card(5)], []);
    const view = buildAiView(game, 'B');
    expect(view.opponentHandCount).toBe(3);
    expect(view.game.players.A.hand).toHaveLength(3);
  });

  test('unseenValues never contains a card in my own hand', () => {
    const game = makeGame([card(15), card(3), card(9)], [], [card(1), card(5)], []);
    const view = buildAiView(game, 'B');
    const mine = game.players.B.hand.map((c) => c.value);
    for (const v of view.unseenValues) {
      expect(mine).not.toContain(v);
    }
  });

  test('unseenValues includes only cards not yet visible anywhere', () => {
    const game = makeGame([card(15)], [], [card(1)], []);
    const view = buildAiView(game, 'B');
    const others = DECK_I.filter((c) => c.value !== 1).map((c) => c.value);
    expect(view.unseenValues.sort((a, b) => a - b)).toEqual(others.sort((a, b) => a - b));
  });
});

describe('AI fairness tripwire', () => {
  test('buildAiView never dereferences the opponent hand', () => {
    // A's hand is poisoned: any property read of an A card throws.
    const poisonedHand = [card(15), card(3), card(9), card(7), card(12)].map(poison);
    const game = makeGame(poisonedHand as never, [], [card(1), card(5), card(8), card(11), card(14)], []);

    // If the view ever touches an A card, this throws and the test fails.
    const view = buildAiView(game, 'B');
    expect(view.game.players.A.hand.every((c) => c === null)).toBe(true);
    expect(view.opponentHandCount).toBe(5);
  });

  test('the AI turn never reads the opponent hand during play', () => {
    // Poison A's hand (B's opponent). Drive AI B only. B's own hand is intact in
    // the view; only A's is nulled. If B's step ever touches an A card, the
    // proxy throws and the tripwire fails.
    const poisonedHand = [card(15), card(3), card(9), card(7), card(12)].map(poison);
    const game = makeGame(poisonedHand as never, [], [card(1), card(5), card(8), card(11), card(14)], []);
    const actor = createActor(createMatchMachine(game));
    const ai = new AiOpponent('B', () => 0.5);
    actor.start();

    try {
      // Let B act through its turns. A is never driven, so the round may stall;
      // we only need B's decisions to complete without touching A's hand.
      for (let i = 0; i < 50; i++) {
        const snapshot = actor.getSnapshot();
        if (snapshot.value === 'gameOver') break;
        // If it's B's turn to play, take it; otherwise break (A must act, but we never drive A).
        if (typeof snapshot.value === 'object' && snapshot.value !== null && 'awaitingPlay' in snapshot.value) {
          const sub = (snapshot.value as { awaitingPlay: Record<'playerA' | 'playerB', string> }).awaitingPlay;
          if (sub.playerB === 'waiting') {
            ai.step(actor);
            continue;
          }
          break; // A's turn or both submitted — stop; we only prove B's lone decisions are clean.
        }
        const acted = ai.step(actor);
        if (!acted) break;
      }
    } catch (e) {
      expect.fail(`AI touched hidden hand: ${(e as Error).message}`);
    }
    // Reached here with no throw: B's play decisions never dereferenced A's cards.
    expect(true).toBe(true);
  });
});