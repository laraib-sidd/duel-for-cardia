import type { AbilityResolver } from '../types.js';

/**
 * Fortune Teller (6): "In the next encounter, your opponent plays their card
 * face up before you play your card." This only flags intent — the actual
 * reveal-order sequencing is a multiplayer-layer (Phase 2) concern, since it's
 * about what the network shows each client, not pure game state.
 */
export const fortuneTellerResolver: AbilityResolver = (state, { loser }) => {
  const opponent = loser.owner === 'A' ? 'B' : 'A';
  return { ...state, nextEncounterFaceUpFor: opponent };
};
