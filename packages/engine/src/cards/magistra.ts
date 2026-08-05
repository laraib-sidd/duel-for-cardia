import type { AbilityResolver } from '../types.js';

/**
 * Magistra (14): "Choose one of your played cards with influence >= Magistra's
 * current influence. Resolve the copied ability as if it were Magistra's, and
 * activate it at Magistra's position." The player's choice of which card to
 * copy happens in the UI; this takes the ALREADY-CHOSEN card's resolver and
 * re-runs it with Magistra's own (encounterIndex, loser) context, so the effect
 * lands at Magistra's position/owner rather than the copied card's original one.
 */
export function makeMagistraResolver(copiedResolver: AbilityResolver): AbilityResolver {
  return (state, context) => copiedResolver(state, context);
}
