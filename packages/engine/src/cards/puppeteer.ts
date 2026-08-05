import { resolveEncounter } from '../encounter.js';
import type { AbilityResolver } from '../types.js';

export interface PuppeteerChoice {
  /** Index into the opponent's hand for the randomly-drawn replacement (rolled by the caller). */
  handIndex: number;
}

/**
 * Puppeteer (10): "Discard the opposing card. Replace it with a card you
 * randomly draw from your opponent's hand. Its ability is not triggered."
 * The replacement card's influence re-resolves the encounter, but since
 * Phase 2's single activation slot is already used by Puppeteer, the
 * replacement never gets its own ability check — even if it now loses.
 */
export function makePuppeteerResolver(choice: PuppeteerChoice): AbilityResolver {
  return (state, { encounterIndex, loser }) => {
    const opponent = loser.owner === 'A' ? 'B' : 'A';
    const opponentState = state.players[opponent];

    if (opponentState.hand.length === 0) {
      return { ...state, winner: loser.owner };
    }

    const slot = state.encounters[encounterIndex];
    const opponentSide: 'cardA' | 'cardB' = slot.cardA.owner === opponent ? 'cardA' : 'cardB';
    const discardedCard = slot[opponentSide].card;

    const replacementCard = opponentState.hand[choice.handIndex];
    const remainingHand = opponentState.hand.filter((_, i) => i !== choice.handIndex);

    const replacedSlot = {
      ...slot,
      [opponentSide]: { ...slot[opponentSide], card: replacementCard },
    };
    const reresolved = resolveEncounter(replacedSlot.cardA, replacedSlot.cardB);

    const encounters = state.encounters.map((s, i) => (i === encounterIndex ? reresolved : s));

    return {
      ...state,
      encounters,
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
