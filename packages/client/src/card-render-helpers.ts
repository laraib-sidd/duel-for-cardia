import type { FilteredPlayedCard } from './GameBoard.js';

/** Shared card-rendering helpers used by EncounterRow (history log) and PlayArea (active battlefield). */

export function effectiveInfluence(pc: FilteredPlayedCard): number {
  const modifierSum = (pc.modifiers ?? []).reduce((total, m) => total + m, 0);
  return pc.card.value + modifierSum;
}

export function valueLabel(pc: FilteredPlayedCard): string {
  const effective = effectiveInfluence(pc);
  return effective !== pc.card.value ? `${pc.card.value} → ${effective}` : `${pc.card.value}`;
}

export function factionClass(faction: string | undefined): string {
  return faction ? faction.toLowerCase() : '';
}
