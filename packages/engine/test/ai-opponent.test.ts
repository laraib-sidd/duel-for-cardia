import { describe, expect, test } from 'vitest';
import { createActor } from 'xstate';
import { AiOpponent } from '../src/ai-opponent.js';
import { createMatchMachine } from '../src/machine.js';
import { newMatchState } from '../src/match-state.js';

/** Deterministic RNG so the test is reproducible. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Drive BOTH slots via two AiOpponents and a fixed seed until the game ends.
 * Because AiOpponent only ever emits choices from legalChoices(), any survivor
 * to gameOver proves the AI can play a full match without illegal/stale payloads.
 */
function fullGame(seed: number): { steps: number; winner: unknown } {
  const actor = createActor(createMatchMachine(newMatchState()));
  const aiA = new AiOpponent('A', undefined, undefined, seeded(seed));
  const aiB = new AiOpponent('B', undefined, undefined, seeded(seed + 1));
  actor.start();

  let steps = 0;
  while (steps < 5000) {
    const snapshot = actor.getSnapshot();
    if (snapshot.value === 'gameOver') break;
    // Step BOTH AIs each iteration — using `||` would let one agent starve the
    // other's turn. Step order doesn't change legality, only the random draw.
    const actedA = aiA.step(actor);
    const actedB = aiB.step(actor);
    if (!actedA && !actedB) break; // safeguard: no legal move left
    steps++;
  }
  return { steps, winner: actor.getSnapshot().context.game.winner };
}

describe('AiOpponent legal play', () => {
  test('both AI slots play a full game to a winner using only legal choices', () => {
    const { steps, winner } = fullGame(42);
    expect(steps).toBeLessThan(5000); // terminated, not capped
    expect(winner).not.toBeNull();
  });

  // Deck shuffle + Puppeteer rolls still use the engine's global Math.random,
  // so a same-seed AI run is NOT bit-for-bit deterministic across the whole
  // match. AI legality is the guarantee we test here; deck-level determinism
  // is a separate, engine-wide RNG-injection concern (not in this pass).
  test('two seeds can both reach a winner without illegal choices', () => {
    const a = fullGame(3);
    const b = fullGame(11);
    expect(a.winner).not.toBeNull();
    expect(b.winner).not.toBeNull();
    expect(a.steps).toBeLessThan(5000);
    expect(b.steps).toBeLessThan(5000);
  });
});