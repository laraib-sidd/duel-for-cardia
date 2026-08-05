import type { Faction, GameState } from '@cardia/engine';

/** Machine context: the engine's GameState plus transient per-round choices the machine tracks between events. */
export interface MatchContext {
  game: GameState;
  /** Set once both players have submitted a card for the current AWAITING_PLAY round. */
  pendingCardA: number | null;
  pendingCardB: number | null;
  /** Palace Guard's faction pick, stored while awaiting the opponent's discard-or-not response. */
  pendingPalaceGuardFaction: Faction | null;
}

export function initialContext(game: GameState): MatchContext {
  return { game, pendingCardA: null, pendingCardB: null, pendingPalaceGuardFaction: null };
}
