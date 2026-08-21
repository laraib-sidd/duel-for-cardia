import type { Faction, GameState } from './types.js';
import type { GameEvent } from './events.js';

/** Machine context: the engine's GameState plus transient per-round choices the machine tracks between events. */
export interface MatchContext {
  game: GameState;
  /** Set once both players have submitted a card for the current AWAITING_PLAY round. */
  pendingCardA: number | null;
  pendingCardB: number | null;
  /** Palace Guard's faction pick, stored while awaiting the opponent's discard-or-not response. */
  pendingPalaceGuardFaction: Faction | null;
  /** Human-readable narration of what happened and why (never in GameState). */
  eventLog: GameEvent[];
  /** Random source. Defaults to Math.random; seedable for reproducible tests/harness. */
  rng: () => number;
}

export function initialContext(game: GameState, rng: () => number = Math.random): MatchContext {
  return { game, pendingCardA: null, pendingCardB: null, pendingPalaceGuardFaction: null, eventLog: [], rng };
}
