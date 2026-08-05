import type { FilteredEncounter } from './GameBoard.js';

export interface EncounterRowProps {
  encounters: FilteredEncounter[];
}

export function EncounterRow({ encounters }: EncounterRowProps) {
  if (encounters.length === 0) return null;

  return (
    <div aria-label="encounter row">
      {encounters.map((e, i) => (
        <div key={i}>
          {e.cardA.card.name} ({e.cardA.card.value}) vs {e.cardB.card.name} ({e.cardB.card.value}) —{' '}
          {e.signetHolder ? `${e.signetHolder} wins` : 'Tie'}
          {e.reclaimedBy && ' (reclaimed)'}
        </div>
      ))}
    </div>
  );
}
