import { useState, type ReactNode } from 'react';
import type { Card, Faction, PlayerId } from '@cardia/engine';
import type { FilteredGame } from './GameBoard.js';
import { CARD_ABILITY_TEXT } from './card-text.js';
import { currentEncounter, loserOwner } from './game-helpers.js';

const FACTIONS: Faction[] = ['Rebellion', 'Academy', 'Guild', 'Dynasty'];

export interface AbilityPromptProps {
  slot: PlayerId;
  phase: string;
  game: FilteredGame;
  pendingPalaceGuardFaction: Faction | null;
  /** Own hand, needed only for Palace Guard's opponent-response step (hand isn't otherwise in FilteredGame's own view here). */
  ownHandForResponse?: Card[];
  onChooseTarget: (payload: unknown) => void;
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

function FactionPicker({ onSubmit }: { onSubmit: (faction: Faction) => void }) {
  const [faction, setFaction] = useState<Faction>(FACTIONS[0]);
  return (
    <div>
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
      <button className="modal-confirm" onClick={() => onSubmit(faction)}>
        Confirm
      </button>
    </div>
  );
}

function VoidMagePicker({ onSubmit }: { onSubmit: (payload: { target: 'own' | 'opponent'; clear: 'modifiers' | 'ongoingTokens' }) => void }) {
  const [target, setTarget] = useState<'own' | 'opponent'>('own');
  const [clear, setClear] = useState<'modifiers' | 'ongoingTokens'>('modifiers');
  return (
    <div>
      <div className="modal-field">
        <label htmlFor="void-mage-target">Target</label>
        <select id="void-mage-target" value={target} onChange={(e) => setTarget(e.target.value as 'own' | 'opponent')}>
          <option value="own">Your card</option>
          <option value="opponent">Opponent's card</option>
        </select>
      </div>
      <div className="modal-field">
        <label htmlFor="void-mage-clear">Clear</label>
        <select id="void-mage-clear" value={clear} onChange={(e) => setClear(e.target.value as 'modifiers' | 'ongoingTokens')}>
          <option value="modifiers">Modifiers</option>
          <option value="ongoingTokens">Ongoing tokens</option>
        </select>
      </div>
      <button className="modal-confirm" onClick={() => onSubmit({ target, clear })}>
        Confirm
      </button>
    </div>
  );
}

function SwampGuardianPicker({
  game,
  loser,
  currentIndex,
  onSubmit,
}: {
  game: FilteredGame;
  loser: PlayerId;
  currentIndex: number;
  onSubmit: (targetEncounterIndex: number) => void;
}) {
  const eligible = game.encounters
    .map((e, i) => ({ e, i }))
    .filter(({ e, i }) => i !== currentIndex && !e.reclaimedBy && (e.cardA.owner === loser || e.cardB.owner === loser));

  return (
    <div className="modal-options">
      <p>Reclaim one of your other played cards:</p>
      {eligible.map(({ e, i }) => {
        const ownCard = e.cardA.owner === loser ? e.cardA.card : e.cardB.card;
        return (
          <button key={i} className="modal-option" onClick={() => onSubmit(i)}>
            Reclaim {ownCard.name}
          </button>
        );
      })}
    </div>
  );
}

const MAGISTRA_COPYABLE_VALUES = new Set([1, 3, 6, 16]); // Hired Blade, Surgeon, Fortune Teller, Djinn — fixed-function instants only

function MagistraPicker({
  game,
  loser,
  onSubmit,
}: {
  game: FilteredGame;
  loser: PlayerId;
  onSubmit: (copiedCardValue: number) => void;
}) {
  const eligible = game.encounters.flatMap((e) => {
    const own = e.cardA.owner === loser ? e.cardA.card : e.cardB.owner === loser ? e.cardB.card : null;
    return own && MAGISTRA_COPYABLE_VALUES.has(own.value) ? [own] : [];
  });

  return (
    <div className="modal-options">
      <p>Copy one of your played instant abilities:</p>
      {eligible.map((card) => (
        <button key={card.value} className="modal-option" onClick={() => onSubmit(card.value)}>
          Copy {card.name}
        </button>
      ))}
    </div>
  );
}

function InventorPicker({
  currentIndex,
  otherSide,
  onSubmit,
}: {
  currentIndex: number;
  otherSide: 'cardA' | 'cardB';
  onSubmit: (payload: { selfDelta: number; otherEncounterIndex: number; otherSide: 'cardA' | 'cardB'; otherDelta: number }) => void;
}) {
  const [selfDelta, setSelfDelta] = useState(3);
  const [otherMagnitude, setOtherMagnitude] = useState(3);

  return (
    <div>
      <div className="modal-field">
        <label htmlFor="inventor-self">Influence to add to your card</label>
        <input id="inventor-self" type="number" value={selfDelta} onChange={(e) => setSelfDelta(Number(e.target.value))} />
      </div>
      <div className="modal-field">
        <label htmlFor="inventor-other">Influence to subtract from opponent</label>
        <input id="inventor-other" type="number" value={otherMagnitude} onChange={(e) => setOtherMagnitude(Number(e.target.value))} />
      </div>
      <button
        className="modal-confirm"
        onClick={() => onSubmit({ selfDelta, otherEncounterIndex: currentIndex, otherSide, otherDelta: -Math.abs(otherMagnitude) })}
      >
        Confirm
      </button>
    </div>
  );
}

function PalaceGuardResponse({
  faction,
  hand,
  onRespond,
}: {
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

export function AbilityPrompt({ slot, phase, game, pendingPalaceGuardFaction, ownHandForResponse, onChooseTarget, onRespond }: AbilityPromptProps) {
  const encounter = currentEncounter(game);
  if (!encounter) return null;

  const loser = loserOwner(encounter);
  if (!loser) return null;

  const loserSide: 'cardA' | 'cardB' = encounter.cardA.owner === loser ? 'cardA' : 'cardB';
  const loserCard = encounter[loserSide].card;

  if (phase === 'awaitingAbilityChoice' && slot === loser) {
    const abilityText = CARD_ABILITY_TEXT[loserCard.value];
    const description = abilityText ? <p className="modal-ability-text">{abilityText}</p> : null;

    switch (loserCard.value) {
      case 2: {
        const otherSide: 'cardA' | 'cardB' = loserSide === 'cardA' ? 'cardB' : 'cardA';
        return (
          <PromptModal header={loserCard.name}>
            {description}
            <VoidMagePicker
              onSubmit={(payload) => onChooseTarget({ side: payload.target === 'own' ? loserSide : otherSide, clear: payload.clear })}
            />
          </PromptModal>
        );
      }
      case 9:
      case 7:
        return (
          <PromptModal header={loserCard.name}>
            {description}
            <FactionPicker onSubmit={(faction) => onChooseTarget({ faction })} />
          </PromptModal>
        );
      case 13: {
        const currentIndex = game.encounters.length - 1;
        return (
          <PromptModal header={loserCard.name}>
            {description}
            <SwampGuardianPicker game={game} loser={loser} currentIndex={currentIndex} onSubmit={(targetEncounterIndex) => onChooseTarget({ targetEncounterIndex })} />
          </PromptModal>
        );
      }
      case 14:
        return (
          <PromptModal header={loserCard.name}>
            {description}
            <MagistraPicker game={game} loser={loser} onSubmit={(copiedCardValue) => onChooseTarget({ copiedCardValue })} />
          </PromptModal>
        );
      case 15: {
        const currentIndex = game.encounters.length - 1;
        const otherSide: 'cardA' | 'cardB' = loserSide === 'cardA' ? 'cardB' : 'cardA';
        return (
          <PromptModal header={loserCard.name}>
            {description}
            <InventorPicker currentIndex={currentIndex} otherSide={otherSide} onSubmit={onChooseTarget} />
          </PromptModal>
        );
      }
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
