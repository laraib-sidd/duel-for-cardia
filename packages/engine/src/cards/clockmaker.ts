import type { AbilityResolver } from '../types.js';
import { previousEncounterIndex } from '../encounter-row.js';

const CLOCKMAKER_BONUS = 3;

/**
 * Clockmaker (11): "Add +3 influence to your card in the previous encounter
 * as well as to the next card you play. If there is no previous encounter,
 * ignore the first part and resolve the second part as usual."
 */
export const clockmakerResolver: AbilityResolver = (state, { encounterIndex, loser }) => {
  const previousIndex = previousEncounterIndex(state, encounterIndex);

  const encounters =
    previousIndex !== null
      ? state.encounters.map((slot, i) => {
          if (i !== previousIndex) return slot;
          const ownCard = slot.cardA.owner === loser.owner ? 'cardA' : 'cardB';
          const target = slot[ownCard];
          return { ...slot, [ownCard]: { ...target, modifiers: [...target.modifiers, CLOCKMAKER_BONUS] } };
        })
      : state.encounters;

  const ownerState = state.players[loser.owner];
  return {
    ...state,
    encounters,
    players: {
      ...state.players,
      [loser.owner]: {
        ...ownerState,
        pendingModifiers: [...(ownerState.pendingModifiers ?? []), CLOCKMAKER_BONUS],
      },
    },
  };
};
