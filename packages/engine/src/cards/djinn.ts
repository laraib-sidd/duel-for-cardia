import type { AbilityResolver } from '../types.js';

/** Djinn (16): "You immediately win the game. Even if your opponent has 5+ signets." */
export const djinnResolver: AbilityResolver = (state, { loser }) => {
  return { ...state, winner: loser.owner };
};
