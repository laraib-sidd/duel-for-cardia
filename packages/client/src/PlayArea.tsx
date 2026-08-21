import { useLayoutEffect, useRef } from 'react';
import type { PlayerId } from '@cardia/engine';
import type { FilteredEncounter, FilteredPlayedCard } from './GameBoard.js';
import { CARD_ABILITY_TEXT } from './card-text.js';
import { loserOwner } from './game-helpers.js';
import { valueLabel, factionClass } from './card-render-helpers.js';
import { computeFlipTransform, invert, play } from './animation/flip.js';
import { takePendingFlipOrigin } from './animation/flip-origin.js';

export interface PlayAreaProps {
  /** The viewer's own slot — only the card belonging to this slot gets the FLIP travel animation. */
  slot: PlayerId;
  /** The most recently resolved encounter, or null if no card has been played yet this match. */
  encounter: FilteredEncounter | null;
  /**
   * Bumped by the parent whenever `encounter` is a NEW resolution (vs. the same one
   * re-rendering for unrelated reasons) — drives the reveal/flash/archive animation.
   */
  animationKey?: number;
  /** Player-facing identities, used to name the outcome ("You win" not "A wins"). */
  presentation?: { A: { displayName: string; isAi: boolean }; B: { displayName: string; isAi: boolean } };
}

function PlayAreaCard({ pc, isWinner, isLoser }: { pc: FilteredPlayedCard; isWinner: boolean; isLoser: boolean }) {
  const abilityText = CARD_ABILITY_TEXT[pc.card.value];
  const modifierSum = (pc.modifiers ?? []).reduce((t, m) => t + m, 0);
  const hasModifiers = modifierSum !== 0;
  const hasTokens = (pc.ongoingTokens ?? []).length > 0;
  const breakDown = hasModifiers || hasTokens;
  const status = isWinner ? 'won' : isLoser ? 'lost' : '';
  return (
    <div className={`play-area-card ${factionClass(pc.card.faction)} ${isWinner ? 'winner' : ''} ${status ? `status-${status}` : ''}`}>
      {isWinner && <span className="play-area-crown">👑</span>}
      {pc.card.faction && <span className={`faction-badge ${factionClass(pc.card.faction)}`}>{pc.card.faction}</span>}
      <div className="play-area-card-name">{pc.card.name}</div>
      <div className="play-area-card-value">{valueLabel(pc)}</div>
      {breakDown && (
        <div className="play-area-card-breakdown">
          <small>
            Base {pc.card.value}
            {modifierSum !== 0 && ` · ${modifierSum > 0 ? '+' : ''}${modifierSum} modifier`}
            {hasTokens && ` · ${pc.ongoingTokens!.length} ongoing`}
          </small>
        </div>
      )}
      {status && <div className={`play-area-card-status ${status}`}>{status === 'won' ? 'Wins' : 'Loses'}</div>}
      {abilityText && (
        <div className="play-area-card-ability">
          <small>{abilityText}</small>
        </div>
      )}
    </div>
  );
}

export function PlayArea({ slot, encounter, animationKey, presentation }: PlayAreaProps) {
  const ownCardRef = useRef<HTMLDivElement | null>(null);

  // FLIP the human's own card from its hand position into the Play Area on each new encounter.
  useLayoutEffect(() => {
    if (!encounter || animationKey === undefined || animationKey === 0) return;
    const ownCard = encounter.cardA.owner === slot ? encounter.cardA : encounter.cardB.owner === slot ? encounter.cardB : null;
    if (!ownCard || !ownCardRef.current) return;
    const origin = takePendingFlipOrigin();
    if (!origin) return;
    const last = ownCardRef.current.getBoundingClientRect();
    const t = computeFlipTransform(
      { top: origin.top, left: origin.left, width: origin.width, height: origin.height },
      { top: last.top, left: last.left, width: last.width, height: last.height },
    );
    invert(ownCardRef.current, t);
    play(ownCardRef.current);
  }, [animationKey, encounter, slot]);

  if (!encounter) {
    return (
      <div className="play-area play-area-empty" aria-label="play area">
        <span>No cards played yet — the next play appears here.</span>
      </div>
    );
  }

  const loser = loserOwner(encounter);
  const aIsWinner = encounter.signetHolder !== null && encounter.signetHolder === encounter.cardA.owner;
  const bIsWinner = encounter.signetHolder !== null && encounter.signetHolder === encounter.cardB.owner;
  const loserCard = loser === null ? null : encounter.cardA.owner === loser ? encounter.cardA.card : encounter.cardB.card;
  const winnerPres = encounter.signetHolder
    ? encounter.signetHolder === slot
      ? 'You'
      : presentation?.[encounter.signetHolder]?.displayName ?? `Player ${encounter.signetHolder}`
    : null;
  const outcomeText = winnerPres ? `${winnerPres} win${winnerPres === 'You' ? '' : 's'} the encounter` : 'Tied encounter';

  const ownSideIsA = encounter.cardA.owner === slot;

  return (
    <div className="play-area" aria-label="play area">
      {/* Keying by animationKey forces React to remount these nodes on every NEW encounter
          (not on unrelated re-renders), which makes the CSS `animation` on .play-area-card
          replay automatically — no manual double-rAF class toggling needed. */}
      <div className="play-area-cards" key={animationKey ?? 0}>
        <div ref={ownSideIsA ? ownCardRef : null}>
          <PlayAreaCard pc={encounter.cardA} isWinner={aIsWinner} isLoser={!aIsWinner && loser === encounter.cardA.owner} />
        </div>
        <div className="play-area-vs">VS</div>
        <div ref={ownSideIsA ? null : ownCardRef}>
          <PlayAreaCard pc={encounter.cardB} isWinner={bIsWinner} isLoser={!bIsWinner && loser === encounter.cardB.owner} />
        </div>
      </div>
      <div className="play-area-outcome">
        {outcomeText}
        {encounter.reclaimedBy && ' (reclaimed)'}
        {encounter.discarded && ' (discarded)'}
        {loserCard && CARD_ABILITY_TEXT[loserCard.value] && (
          <div className="play-area-ability-note">
            <small>Losing card's ability triggered: {CARD_ABILITY_TEXT[loserCard.value]}</small>
          </div>
        )}
      </div>
    </div>
  );
}
