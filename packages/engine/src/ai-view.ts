import { DECK_I } from './deck.js';
import type { GameState, PlayedCard, PlayerId } from './types.js';

/**
 * The AI fair view — exactly what a human occupying `slot` is allowed to see.
 *
 * The policy layer (ai-policy.ts) receives ONLY this view. It never gets the raw
 * GameState, so a scoring heuristic cannot peek at the opponent's hidden hand —
 * not by convention, but structurally. The Proxy tripwire test in ai-fairness
 * poisons the real opponent hand and asserts a full AI game never dereferences it.
 */
export interface AiView {
  slot: PlayerId;
  /** The game with the opponent's hand replaced by nulls (mirrors filteredViewFor). */
  game: GameState;
  /** The opponent's hand size (a count is public; the contents are not). */
  opponentHandCount: number;
  /** Deck I values I can no longer see anywhere: not in my hand, not played, not in a public discard. */
  unseenValues: number[];
}

export function buildAiView(game: GameState, slot: PlayerId): AiView {
  const opponent: PlayerId = slot === 'A' ? 'B' : 'A';
  const opponentHand = game.players[opponent].hand;
  const opponentHandCount = opponentHand.length;

  // Null every opponent hand card — the same rule both transports apply to a human viewer.
  const gameWithHiddenOpponent: GameState = {
    ...game,
    players: {
      ...game.players,
      [opponent]: { ...game.players[opponent], hand: opponentHand.map(() => null) },
    },
  };

  // Visible values: my hand + all cards that have been played or discarded (public history).
  const myHand = game.players[slot].hand.map((c) => c.value);
  const seen = new Set(myHand);
  for (const slotEnc of game.encounters) {
    addPlayed(seen, slotEnc.cardA);
    addPlayed(seen, slotEnc.cardB);
  }
  for (const p of [game.players.A, game.players.B]) {
    for (const c of p.discard) seen.add(c.value);
  }

  const unseenValues = DECK_I.filter((c) => !seen.has(c.value)).map((c) => c.value);

  return { slot, game: gameWithHiddenOpponent, opponentHandCount, unseenValues };
}

function addPlayed(seen: Set<number>, card: PlayedCard | { card: { value: number } }): void {
  seen.add(card.card.value);
}