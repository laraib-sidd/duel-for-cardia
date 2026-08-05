import type { EncounterSlot, PlayedCard } from './types.js';

export function influenceOf(played: PlayedCard): number {
  return played.card.value + played.modifiers.reduce((sum, m) => sum + m, 0);
}

export function resolveEncounter(cardA: PlayedCard, cardB: PlayedCard): EncounterSlot {
  const influenceA = influenceOf(cardA);
  const influenceB = influenceOf(cardB);

  let signetHolder: EncounterSlot['signetHolder'] = null;
  if (influenceA > influenceB) signetHolder = 'A';
  if (influenceB > influenceA) signetHolder = 'B';

  return { cardA, cardB, signetHolder };
}
