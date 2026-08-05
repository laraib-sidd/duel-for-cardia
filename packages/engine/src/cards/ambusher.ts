import type { AbilityResolver, Faction } from '../types.js';

export interface AmbusherChoice {
  faction: Faction;
}

/** Ambusher (9): "Choose a faction. Your opponent discards all cards of that faction from their hand." */
export function makeAmbusherResolver(choice: AmbusherChoice): AbilityResolver {
  return (state, { loser }) => {
    const opponent = loser.owner === 'A' ? 'B' : 'A';
    const opponentState = state.players[opponent];
    const discarded = opponentState.hand.filter((c) => c.faction === choice.faction);
    const remainingHand = opponentState.hand.filter((c) => c.faction !== choice.faction);

    return {
      ...state,
      players: {
        ...state.players,
        [opponent]: {
          ...opponentState,
          hand: remainingHand,
          discard: [...opponentState.discard, ...discarded],
        },
      },
    };
  };
}
