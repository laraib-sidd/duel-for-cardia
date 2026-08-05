import type { AbilityResolver, GameState } from '../types.js';

export interface InventorTarget {
  encounterIndex: number;
  side: 'cardA' | 'cardB';
}

export interface InventorChoice {
  selfTarget: InventorTarget;
  selfDelta: number;
  otherTarget: InventorTarget;
  otherDelta: number;
}

function addModifier(state: GameState, target: InventorTarget, delta: number): GameState {
  const encounters = state.encounters.map((slot, i) => {
    if (i !== target.encounterIndex) return slot;
    const played = slot[target.side];
    return { ...slot, [target.side]: { ...played, modifiers: [...played.modifiers, delta] } };
  });
  return { ...state, encounters };
}

/**
 * Inventor (15): "Add +3 influence to any one card and -3 influence to any other card."
 * The player chooses both targets (may include itself, may reach into a past encounter),
 * so this ability needs a resolver *factory* rather than a fixed function — the UI collects
 * the choice, then builds the concrete resolver to pass into activatePhase2.
 */
export function makeInventorResolver(choice: InventorChoice): AbilityResolver {
  return (state) => {
    const afterSelf = addModifier(state, choice.selfTarget, choice.selfDelta);
    return addModifier(afterSelf, choice.otherTarget, choice.otherDelta);
  };
}
