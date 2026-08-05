import type { AbilityResolver, Faction } from '../types.js';

export interface PalaceGuardChoice {
  faction: Faction;
  /** The opponent's chosen hand-card index to discard, or null if they decline (or have none of that faction). */
  opponentDiscardsHandIndex: number | null;
}

/**
 * Palace Guard (7): "Choose a faction. Your opponent may discard 1 card of
 * the chosen faction from their hand. If they do not, add +7 influence to
 * this card." The opponent's decision is made outside the engine (their
 * choice) and passed in already resolved — same pattern as every other
 * player-choice ability here.
 */
export function makePalaceGuardResolver(choice: PalaceGuardChoice): AbilityResolver {
  return (state, { encounterIndex, loser }) => {
    if (choice.opponentDiscardsHandIndex === null) {
      const encounters = state.encounters.map((slot, i) => {
        if (i !== encounterIndex) return slot;
        const side: 'cardA' | 'cardB' = slot.cardA === loser ? 'cardA' : 'cardB';
        const target = slot[side];
        return { ...slot, [side]: { ...target, modifiers: [...target.modifiers, 7] } };
      });
      return { ...state, encounters };
    }

    const opponent = loser.owner === 'A' ? 'B' : 'A';
    const opponentState = state.players[opponent];
    const index = choice.opponentDiscardsHandIndex;
    const discardedCard = opponentState.hand[index];
    const remainingHand = opponentState.hand.filter((_, i) => i !== index);

    return {
      ...state,
      players: {
        ...state.players,
        [opponent]: {
          ...opponentState,
          hand: remainingHand,
          discard: [...opponentState.discard, discardedCard],
        },
      },
    };
  };
}
