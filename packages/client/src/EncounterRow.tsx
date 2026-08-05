import type { FilteredEncounter, FilteredPlayedCard } from './GameBoard.js';
import { CARD_ABILITY_TEXT } from './card-text.js';
import { loserOwner } from './game-helpers.js';

export interface EncounterRowProps {
  encounters: FilteredEncounter[];
}

function effectiveInfluence(pc: FilteredPlayedCard): number {
  const modifierSum = (pc.modifiers ?? []).reduce((total, m) => total + m, 0);
  return pc.card.value + modifierSum;
}

function cardLabel(pc: FilteredPlayedCard): string {
  const effective = effectiveInfluence(pc);
  const base = `${pc.card.name} (${pc.card.value})`;
  return effective !== pc.card.value ? `${base} → effective ${effective}` : base;
}

export function EncounterRow({ encounters }: EncounterRowProps) {
  if (encounters.length === 0) return null;

  return (
    <div aria-label="encounter row">
      {encounters.map((e, i) => {
        const loser = loserOwner(e);
        const loserCard = loser === null ? null : e.cardA.owner === loser ? e.cardA.card : e.cardB.card;
        const abilityText = loserCard ? CARD_ABILITY_TEXT[loserCard.value] : null;

        return (
          <div key={i}>
            <div>
              {cardLabel(e.cardA)} vs {cardLabel(e.cardB)} — {e.signetHolder ? `${e.signetHolder} wins` : 'Tie'}
              {e.reclaimedBy && ' (reclaimed)'}
              {e.discarded && ' (discarded)'}
            </div>
            {abilityText && (
              <div>
                <small>Losing card's ability triggered: {abilityText}</small>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
