import type { AbilityChoice } from '@cardia/engine';
import type { FilteredGame } from './GameBoard.js';

/** Render the engine-computed legal choice options for the current ability request. */
export interface LegalChoiceGridProps {
  game: FilteredGame;
  choices: AbilityChoice[];
  onPick: (choice: AbilityChoice) => void;
}

function cardRefLabel(game: FilteredGame, ref: { encounterIndex: number; side: 'cardA' | 'cardB' }): string {
  const slot = game.encounters[ref.encounterIndex];
  if (!slot) return '? card';
  const played = slot[ref.side];
  return `${played.card.name} (${played.card.value}) · Encounter ${ref.encounterIndex + 1}`;
}

function choiceLabel(game: FilteredGame, choice: AbilityChoice): string {
  switch (choice.type) {
    case 'void-mage':
      return `${cardRefLabel(game, choice.target)} · Clear ${choice.clear}`;
    case 'ambusher':
    case 'palace-guard-faction':
      return `Faction: ${choice.faction}`;
    case 'swamp-guardian':
      return `Reclaim Encounter ${choice.targetEncounterIndex + 1}`;
    case 'magistra':
      return `Copy ${cardRefLabel(game, choice.source)}`;
    case 'inventor':
      return `${cardRefLabel(game, choice.plusTarget)} (+3) → ${cardRefLabel(game, choice.minusTarget)} (−3)`;
    default:
      return choice.type;
  }
}

export function LegalChoiceGrid({ game, choices, onPick }: LegalChoiceGridProps) {
  if (!choices.length) return null;

  const seen = new Set<string>();
  return (
    <div className="modal-options">
      <p className="modal-ability-text">Choose a target:</p>
      {choices.map((choice, i) => {
        const label = choiceLabel(game, choice);
        if (seen.has(label)) return null;
        seen.add(label);
        return (
          <button key={i} className="modal-option" onClick={() => onPick(choice)}>
            {label}
          </button>
        );
      })}
    </div>
  );
}