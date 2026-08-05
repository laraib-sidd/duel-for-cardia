import type { AbilityResolver } from '../types.js';
import type { InventorTarget } from './inventor.js';

export interface VoidMageChoice {
  target: InventorTarget;
  clear: 'modifiers' | 'ongoingTokens';
}

/** Void Mage (2): "Remove all modifiers or all ongoing tokens from any one card." */
export function makeVoidMageResolver(choice: VoidMageChoice): AbilityResolver {
  return (state) => {
    const encounters = state.encounters.map((slot, i) => {
      if (i !== choice.target.encounterIndex) return slot;
      const played = slot[choice.target.side];
      return { ...slot, [choice.target.side]: { ...played, [choice.clear]: [] } };
    });
    return { ...state, encounters };
  };
}
