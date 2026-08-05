import type { AbilityResolver } from '../types.js';

export interface SwampGuardianChoice {
  /** One of the owner's OTHER encounters (never the current one) to reclaim from. */
  targetEncounterIndex: number;
}

/**
 * Swamp Guardian (13): "Take one of your other played cards back into your
 * hand and discard its opposing card." Needs a player-chosen target (which
 * past encounter), so this is a resolver factory like the other choice-based
 * cards. The reclaimed card leaves play entirely — see countSignets, which
 * excludes any slot marked reclaimedBy.
 */
export function makeSwampGuardianResolver(choice: SwampGuardianChoice): AbilityResolver {
  return (state, { loser }) => {
    const targetSlot = state.encounters[choice.targetEncounterIndex];
    const ownSide: 'cardA' | 'cardB' = targetSlot.cardA.owner === loser.owner ? 'cardA' : 'cardB';
    const opposingSide: 'cardA' | 'cardB' = ownSide === 'cardA' ? 'cardB' : 'cardA';

    const reclaimedCard = targetSlot[ownSide].card;
    const discardedCard = targetSlot[opposingSide].card;
    const opponent = targetSlot[opposingSide].owner;

    const encounters = state.encounters.map((slot, i) =>
      i === choice.targetEncounterIndex ? { ...slot, reclaimedBy: loser.owner } : slot,
    );

    return {
      ...state,
      encounters,
      players: {
        ...state.players,
        [loser.owner]: { ...state.players[loser.owner], hand: [...state.players[loser.owner].hand, reclaimedCard] },
        [opponent]: { ...state.players[opponent], discard: [...state.players[opponent].discard, discardedCard] },
      },
    };
  };
}
