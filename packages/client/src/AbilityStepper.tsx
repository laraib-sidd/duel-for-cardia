import { useMemo, useState, type ReactNode } from 'react';
import type { AbilityChoice } from '@cardia/engine';
import type { FilteredGame } from './GameBoard.js';

export interface AbilityStepperProps {
  game: FilteredGame;
  /** Engine truth — the stepper only partitions these, never re-derives legality. */
  choices: AbilityChoice[];
  cardValue: number;
  onSubmit: (choice: AbilityChoice) => void;
  onCancel: () => void;
}

function cardRefLabel(game: FilteredGame, ref: { encounterIndex: number; side: 'cardA' | 'cardB' }): string {
  const slot = game.encounters[ref.encounterIndex];
  if (!slot) return '? card';
  const played = slot[ref.side];
  return `${played.card.name} (${played.card.value}) · Encounter ${ref.encounterIndex + 1}`;
}

/** Two-step stepper generic over the narrowed choice type C. */
function TwoStep<C extends AbilityChoice>({
  game,
  choices,
  onSubmit,
  onCancel,
  partition,
  firstLabel,
  secondPrompt,
  stepTwoLabel,
  topText,
  confirmLabel,
}: {
  game: FilteredGame;
  choices: C[];
  onSubmit: (c: C) => void;
  onCancel: () => void;
  partition: (c: C) => { first: unknown; second: unknown };
  firstLabel: (g: FilteredGame, c: C) => string;
  /** Label shown for each step-2 option. */
  secondPrompt: string;
  stepTwoLabel: (g: FilteredGame, c: C) => string;
  topText: string;
  confirmLabel: string;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [pickedFirst, setPickedFirst] = useState<unknown>(null);
  const [pickedSecond, setPickedSecond] = useState<C | null>(null);

  const firstChoices = useMemo(() => {
    const seen = new Set<string>();
    return choices.filter((c) => {
      const k = JSON.stringify(partition(c).first);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [choices, partition]);

  const secondChoices = useMemo(() => {
    if (pickedFirst === null) return [];
    const seen = new Set<string>();
    return choices.filter((c) => {
      if (JSON.stringify(partition(c).first) !== JSON.stringify(pickedFirst)) return false;
      const k = JSON.stringify(partition(c).second);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [choices, pickedFirst, partition]);

  // The exact choice that pairs the picked first+second selections — found in the ORIGINAL
  // legal set, so we never synthesise an unvalidated payload.
  const resolvedChoice = useMemo(() => {
    if (pickedFirst === null || pickedSecond === null) return null;
    return (
      choices.find(
        (c) =>
          JSON.stringify(partition(c).first) === JSON.stringify(pickedFirst) &&
          JSON.stringify(partition(c).second) === JSON.stringify(partition(pickedSecond).second),
      ) ?? null
    );
  }, [choices, pickedFirst, pickedSecond, partition]);

  const selectFirst = (c: C) => {
    setPickedFirst(partition(c).first);
    setPickedSecond(null);
    setStep(2);
  };

  const back = () => {
    setStep(1);
    setPickedSecond(null);
  };

  return (
    <>
      <p className="modal-ability-text">{topText}</p>
      {step === 1 ? (
        <div className="modal-options">
          {firstChoices.map((c, i) => (
            <button key={i} className="modal-option" onClick={() => selectFirst(c)}>
              {firstLabel(game, c)}
            </button>
          ))}
        </div>
      ) : (
        <div className="modal-options">
          <p className="modal-step-hint">{secondPrompt}</p>
          {secondChoices.map((c, i) => (
            <button key={i} className="modal-option" onClick={() => setPickedSecond(c)}>
              {stepTwoLabel(game, c)}
            </button>
          ))}
        </div>
      )}

      <div className="modal-actions">
        {step === 2 && (
          <button className="modal-cancel" onClick={back}>
            Back
          </button>
        )}
        <button className="modal-cancel" onClick={onCancel}>
          Cancel
        </button>
        {step === 2 && pickedSecond !== null && (
          <button className="modal-confirm" onClick={() => resolvedChoice && onSubmit(resolvedChoice)} disabled={!resolvedChoice}>
            {confirmLabel}
          </button>
        )}
      </div>
    </>
  );
}

type VoidMageChoice = Extract<AbilityChoice, { type: 'void-mage' }>;
type InventorChoice = Extract<AbilityChoice, { type: 'inventor' }>;
type MagistraChoice = Extract<AbilityChoice, { type: 'magistra' }>;

function VoidMageStepper(props: { game: FilteredGame; choices: AbilityChoice[]; onSubmit: (c: VoidMageChoice) => void; onCancel: () => void }) {
  const { game, choices, onSubmit, onCancel } = props;
  const voidMage = choices.filter((c): c is VoidMageChoice => c.type === 'void-mage');
  return (
    <TwoStep<VoidMageChoice>
      game={game}
      choices={voidMage}
      onSubmit={onSubmit}
      onCancel={onCancel}
      partition={(c) => ({ first: c.clear, second: { encounterIndex: c.target.encounterIndex, side: c.target.side } })}
      firstLabel={(_g, c) => `Clear ${c.clear === 'modifiers' ? 'modifiers' : 'ongoing tokens'}`}
      secondPrompt="Choose a card to clear from:"
      stepTwoLabel={(g, c) => cardRefLabel(g, c.target)}
      topText="What should be removed?"
      confirmLabel="Confirm"
    />
  );
}

function InventorStepper(props: { game: FilteredGame; choices: AbilityChoice[]; onSubmit: (c: InventorChoice) => void; onCancel: () => void }) {
  const { game, choices, onSubmit, onCancel } = props;
  const inventor = choices.filter((c): c is InventorChoice => c.type === 'inventor');
  return (
    <TwoStep<InventorChoice>
      game={game}
      choices={inventor}
      onSubmit={onSubmit}
      onCancel={onCancel}
      partition={(c) => ({ first: { encounterIndex: c.plusTarget.encounterIndex, side: c.plusTarget.side }, second: { encounterIndex: c.minusTarget.encounterIndex, side: c.minusTarget.side } })}
      firstLabel={(_g, c) => `Strengthen ${cardRefLabel(game, c.plusTarget)} (+3)`}
      secondPrompt="Choose a different card to weaken (−3):"
      stepTwoLabel={(g, c) => `Weaken ${cardRefLabel(g, c.minusTarget)} (−3)`}
      topText="Choose a card to strengthen by +3."
      confirmLabel="Confirm"
    />
  );
}

function MagistraStepper(props: { game: FilteredGame; choices: AbilityChoice[]; onSubmit: (c: MagistraChoice) => void; onCancel: () => void }) {
  const { game, choices, onSubmit, onCancel } = props;
  const magistra = choices.filter((c): c is MagistraChoice => c.type === 'magistra');
  if (!magistra.length) return null;
  return (
    <>
      <p className="modal-ability-text">Choose an eligible ability to copy.</p>
      <div className="modal-options">
        {magistra.map((c, i) => (
          <button key={i} className="modal-option" onClick={() => onSubmit(c)}>
            Copy {cardRefLabel(game, c.source)}
          </button>
        ))}
      </div>
      <div className="modal-actions">
        <button className="modal-cancel" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </>
  );
}

/** Root: pick the right stepper for the losing card. Returns null for non-stepper cards. */
export function AbilityStepper(props: AbilityStepperProps): ReactNode {
  switch (props.cardValue) {
    case 2:
      return <VoidMageStepper {...props} onSubmit={(c) => props.onSubmit(c)} />;
    case 15:
      return <InventorStepper {...props} onSubmit={(c) => props.onSubmit(c)} />;
    case 14:
      return <MagistraStepper {...props} onSubmit={(c) => props.onSubmit(c)} />;
    default:
      return null;
  }
}