import type { AbilityResolver } from '../types.js';

/** Hired Blade (1): "Both this card and the opposing card count as played, then discard both." */
export const hiredBladeResolver: AbilityResolver = (state, { encounterIndex }) => {
  const slot = state.encounters[encounterIndex];
  const encounters = state.encounters.map((s, i) => (i === encounterIndex ? { ...s, discarded: true } : s));

  return {
    ...state,
    encounters,
    players: {
      ...state.players,
      [slot.cardA.owner]: {
        ...state.players[slot.cardA.owner],
        discard: [...state.players[slot.cardA.owner].discard, slot.cardA.card],
      },
      [slot.cardB.owner]: {
        ...state.players[slot.cardB.owner],
        discard: [...state.players[slot.cardB.owner].discard, slot.cardB.card],
      },
    },
  };
};
