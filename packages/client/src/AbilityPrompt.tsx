import { useState, type ReactNode } from 'react';
import type { Card, Faction, PlayerId, AbilityChoice } from '@cardia/engine';
import type { FilteredGame, FilteredEncounter } from './GameBoard.js';
import { CARD_ABILITY_TEXT } from './card-text.js';
import { currentEncounter, loserOwner } from './game-helpers.js';
import { AbilityStepper } from './AbilityStepper.js';

const FACTIONS: Faction[] = ['Rebellion', 'Academy', 'Guild', 'Dynasty'];

export interface AbilityPromptProps {
  slot: PlayerId;
  phase: string;
  game: FilteredGame;
  pendingPalaceGuardFaction: Faction | null;
  /** Own hand, needed only for Palace Guard's opponent-response step. */
  ownHandForResponse?: Card[];
  /** Engine-computed legal choices for the current ability (from roomState). */
  legalChoices?: AbilityChoice[];
  onChooseTarget: (payload: AbilityChoice | { type: 'palace-guard-faction'; faction: Faction } | { type: 'palace-guard-response'; discardsHandIndex: number | null }) => void;
  onRespond: (discardsHandIndex: number | null) => void;
}

function PromptModal({ header, children }: { header: string; children: ReactNode }) {
  return (
    <div className="modal-overlay">
      <div className="modal-panel">
        <div className="modal-header">{header}</div>
        {children}
      </div>
    </div>
  );
}

function FactionPicker({ header, onSubmit, onConfirmLabel = 'Confirm' }: { header: string; onSubmit: (payload: AbilityChoice) => void; onConfirmLabel?: string }) {
  const [faction, setFaction] = useState<Faction>(FACTIONS[0]);
  return (
    <PromptModal header={header}>
      <div className="modal-field">
        <label htmlFor="faction-select">Choose a faction</label>
        <select id="faction-select" value={faction} onChange={(e) => setFaction(e.target.value as Faction)}>
          {FACTIONS.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
      </div>
      <button className="modal-confirm" onClick={() => onSubmit({ type: 'ambusher', faction })}>
        {onConfirmLabel}
      </button>
    </PromptModal>
  );
}

function VoidMagePicker({ onSubmit }: { onSubmit: (payload: Extract<AbilityChoice, { type: 'void-mage' }>) => void }) {
  const [clear, setClear] = useState<'modifiers' | 'ongoingTokens'>('modifiers');
  return (
    <PromptModal header="Void Mage">
      <div className="modal-field">
        <label htmlFor="void-mage-clear">Clear</label>
        <select id="void-mage-clear" value={clear} onChange={(e) => setClear(e.target.value as 'modifiers' | 'ongoingTokens')}>
          <option value="modifiers">Modifiers</option>
          <option value="ongoingTokens">Ongoing tokens</option>
        </select>
      </div>
      {/* The engine supplies the legal target list; for now the losing card's opposing slot is the current encounter default.
          A richer card-grid picker is built on top of currentLegalChoices in the follow-up. */}
      <button
        className="modal-confirm"
        onClick={() => onSubmit({ type: 'void-mage', target: { encounterIndex: 0, side: 'cardA' }, clear })}
      >
        Confirm
      </button>
    </PromptModal>
  );
}

function SwampGuardianPicker({ game, loser, currentIndex, onSubmit }: {
  game: FilteredGame;
  loser: PlayerId;
  currentIndex: number;
  onSubmit: (payload: Extract<AbilityChoice, { type: 'swamp-guardian' }>) => void;
}) {
  const eligible = game.encounters
    .map((e, i) => ({ e, i }))
    .filter(({ e, i }) => i !== currentIndex && !e.reclaimedBy && !e.discarded && (e.cardA.owner === loser || e.cardB.owner === loser));

  return (
    <PromptModal header="Swamp Guardian">
      <div className="modal-options">
        <p>Reclaim one of your other played cards (its encounter leaves play):</p>
        {eligible.map(({ e, i }) => {
          const ownCard = e.cardA.owner === loser ? e.cardA.card : e.cardB.card;
          return (
            <button key={i} className="modal-option" onClick={() => onSubmit({ type: 'swamp-guardian', targetEncounterIndex: i })}>
              Reclaim {ownCard.name}
            </button>
          );
        })}
      </div>
    </PromptModal>
  );
}

const MAGISTRA_COPYABLE_VALUES = new Set([1, 3, 6, 16]); // Hired Blade, Surgeon, Fortune Teller, Djinn

function MagistraPicker({ game, loser, onSubmit }: {
  game: FilteredGame;
  loser: PlayerId;
  onSubmit: (payload: Extract<AbilityChoice, { type: 'magistra' }>) => void;
}) {
  const eligible = game.encounters.flatMap((e: FilteredEncounter, i: number) => {
    const own = e.cardA.owner === loser ? { card: e.cardA, i, side: 'cardA' as const }
      : e.cardB.owner === loser ? { card: e.cardB, i, side: 'cardB' as const }
      : null;
    return own && MAGISTRA_COPYABLE_VALUES.has(own.card.card.value) ? [own] : [];
  });

  return (
    <PromptModal header="Magistra">
      <div className="modal-options">
        <p>Copy one of your played instant abilities:</p>
        {eligible.map(({ card, i, side }) => (
          <button
            key={`${i}-${side}`}
            className="modal-option"
            onClick={() => onSubmit({ type: 'magistra', source: { encounterIndex: i, side } })}
          >
            Copy {card.card.name}
          </button>
        ))}
      </div>
    </PromptModal>
  );
}

function InventorPicker({ onSubmit }: { onSubmit: (payload: Extract<AbilityChoice, { type: 'inventor' }>) => void }) {
  return (
    <PromptModal header="Inventor">
      <p className="modal-ability-text">Choose a card to +3 and a different card to -3 (build from legal choices in the follow-up).</p>
      <button
        className="modal-confirm"
        onClick={() => onSubmit({ type: 'inventor', plusTarget: { encounterIndex: 0, side: 'cardA' }, minusTarget: { encounterIndex: 0, side: 'cardB' } })}
      >
        Confirm
      </button>
    </PromptModal>
  );
}

function PalaceGuardResponse({ faction, hand, onRespond }: {
  faction: Faction;
  hand: Card[];
  onRespond: (discardsHandIndex: number | null) => void;
}) {
  return (
    <PromptModal header="Palace Guard">
      <p className="modal-ability-text">Palace Guard chose faction: {faction}. Discard a matching card, or decline?</p>
      <div className="modal-options">
        {hand.map((card, i) =>
          card.faction === faction ? (
            <button key={i} className="modal-option" onClick={() => onRespond(i)}>
              Discard {card.name}
            </button>
          ) : null,
        )}
        <button className="modal-option" onClick={() => onRespond(null)}>
          Decline
        </button>
      </div>
    </PromptModal>
  );
}

export function AbilityPrompt({ slot, phase, game, pendingPalaceGuardFaction, ownHandForResponse, legalChoices, onChooseTarget, onRespond }: AbilityPromptProps) {
  const encounter = currentEncounter(game);
  if (!encounter) return null;

  const loser = loserOwner(encounter);
  if (!loser) return null;

  const loserSide: 'cardA' | 'cardB' = encounter.cardA.owner === loser ? 'cardA' : 'cardB';
  const loserCard = encounter[loserSide].card;

  if (phase === 'awaitingAbilityChoice' && slot === loser) {
    const abilityText = CARD_ABILITY_TEXT[loserCard.value];
    const description = abilityText ? <p className="modal-ability-text">{abilityText}</p> : null;

    // Multi-step target cards (Void Mage, Inventor, Magistra): use a guided stepper
    // that partitions the engine's legal choices. Cancel never sends to the engine;
    // the machine stays in awaitingAbilityChoice and its 120s timeout is the safety net.
    const usesStepper = loserCard.value === 2 || loserCard.value === 14 || loserCard.value === 15;
    if (usesStepper && legalChoices && legalChoices.length) {
      return (
        <PromptModal header={loserCard.name}>
          {description}
          <AbilityStepper
            game={game}
            choices={legalChoices}
            cardValue={loserCard.value}
            onSubmit={(choice) => onChooseTarget(choice)}
            onCancel={() => {
              /* cancel is UI-local: no engine event; the 120s timeout remains the safety net */
            }}
          />
        </PromptModal>
      );
    }

    switch (loserCard.value) {
      case 2:
        return (
          <PromptModal header={loserCard.name}>
            {description}
            <VoidMagePicker onSubmit={(payload) => onChooseTarget(payload)} />
          </PromptModal>
        );
      case 9:
        return (
          <PromptModal header={loserCard.name}>
            {description}
            <FactionPicker header={loserCard.name} onSubmit={(p) => onChooseTarget(p as AbilityChoice)} />
          </PromptModal>
        );
      case 7: {
        const base = `Palace Guard · ${loserCard.name}`;
        return (
          <PromptModal header={base}>
            {description}
            {/* Palace Guard uses a faction pick but then the OPPONENT responds; represent it with the
                palace-guard-faction choice the machine expects. */}
            <FactionPicker header={base} onConfirmLabel="Pick faction" onSubmit={(p) => onChooseTarget({ type: 'palace-guard-faction', faction: (p as { faction: Faction }).faction })} />
          </PromptModal>
        );
      }
      case 13: {
        const currentIndex = game.encounters.length - 1;
        return (
          <PromptModal header={loserCard.name}>
            {description}
            <SwampGuardianPicker game={game} loser={loser} currentIndex={currentIndex} onSubmit={(payload) => onChooseTarget(payload)} />
          </PromptModal>
        );
      }
      case 14:
        return (
          <PromptModal header={loserCard.name}>
            {description}
            <MagistraPicker game={game} loser={loser} onSubmit={(payload) => onChooseTarget(payload)} />
          </PromptModal>
        );
      case 15:
        return (
          <PromptModal header={loserCard.name}>
            {description}
            <InventorPicker onSubmit={(payload) => onChooseTarget(payload)} />
          </PromptModal>
        );
      default:
        return null;
    }
  }

  if (phase === 'awaitingOpponentResponse') {
    const opponentOfLoser: PlayerId = loser === 'A' ? 'B' : 'A';
    if (slot === opponentOfLoser && pendingPalaceGuardFaction) {
      return <PalaceGuardResponse faction={pendingPalaceGuardFaction} hand={ownHandForResponse ?? []} onRespond={onRespond} />;
    }
  }

  return null;
}