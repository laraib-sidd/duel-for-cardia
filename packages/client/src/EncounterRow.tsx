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

function valueLabel(pc: FilteredPlayedCard): string {
  const effective = effectiveInfluence(pc);
  return effective !== pc.card.value ? `${pc.card.value} → ${effective}` : `${pc.card.value}`;
}

function factionClass(faction: string | undefined): string {
  return faction ? faction.toLowerCase() : '';
}

function MiniCard({ pc, isWinner }: { pc: FilteredPlayedCard; isWinner: boolean }) {
  return (
    <div className={`mini-card ${isWinner ? 'winner' : ''}`}>
      {isWinner && <span className="crown">👑</span>}
      {pc.card.faction && <span className={`faction-chip ${factionClass(pc.card.faction)}`} />}
      <div className="name">{pc.card.name}</div>
      <div className="value">{valueLabel(pc)}</div>
    </div>
  );
}

export function EncounterRow({ encounters }: EncounterRowProps) {
  if (encounters.length === 0) return null;

  return (
    <div aria-label="encounter row" className="encounter-row">
      {encounters.map((e, i) => {
        const loser = loserOwner(e);
        const loserCard = loser === null ? null : e.cardA.owner === loser ? e.cardA.card : e.cardB.card;
        const abilityText = loserCard ? CARD_ABILITY_TEXT[loserCard.value] : null;
        const aIsWinner = e.signetHolder !== null && e.signetHolder === e.cardA.owner;
        const bIsWinner = e.signetHolder !== null && e.signetHolder === e.cardB.owner;

        return (
          <div key={i} className="encounter-pair">
            <div className="encounter-cards">
              <MiniCard pc={e.cardA} isWinner={aIsWinner} />
              <div className="vs-indicator">VS</div>
              <MiniCard pc={e.cardB} isWinner={bIsWinner} />
            </div>
            <div className="encounter-caption">
              {e.signetHolder ? `${e.signetHolder} wins` : 'Tie'}
              {e.reclaimedBy && ' (reclaimed)'}
              {e.discarded && ' (discarded)'}
            </div>
            {abilityText && (
              <div className="encounter-caption">
                <small>Losing card's ability triggered: {abilityText}</small>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
