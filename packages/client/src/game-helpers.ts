import type { PlayerId } from '@cardia/engine';
import type { FilteredEncounter } from './GameBoard.js';

export function currentEncounter(game: { encounters: FilteredEncounter[] }): FilteredEncounter | null {
  return game.encounters[game.encounters.length - 1] ?? null;
}

/** Only an outright loss triggers an ability — ties never do (signetHolder is null on any tie, forced or natural). */
export function loserOwner(encounter: FilteredEncounter): PlayerId | null {
  if (!encounter.signetHolder) return null;
  return encounter.signetHolder === 'A' ? 'B' : 'A';
}
