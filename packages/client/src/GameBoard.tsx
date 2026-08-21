import { useEffect, useRef, useState } from 'react';
import type { Card, PlayerId } from '@cardia/engine';
import { CARD_ABILITY_TEXT } from './card-text.js';
import type { MatchPresentation } from './store.js';
import type { PhaseCopy } from './phase-text.js';
import { PlayArea } from './PlayArea.js';
import { CardTooltip } from './CardTooltip.js';
import { measureRect } from './animation/flip.js';
import { setPendingFlipOrigin } from './animation/flip-origin.js';
import { playSound } from './sound.js';

export interface FilteredPlayedCard {
  card: Card;
  owner: PlayerId;
  /** Present on the real wire payload even though earlier versions of this type omitted them. */
  modifiers?: number[];
  ongoingTokens?: string[];
  extraSignets?: number;
}

export interface FilteredEncounter {
  cardA: FilteredPlayedCard;
  cardB: FilteredPlayedCard;
  signetHolder: PlayerId | null;
  reclaimedBy?: PlayerId;
  forcedTie?: boolean;
  discarded?: boolean;
}

export interface FilteredGame {
  players: Record<PlayerId, { hand: (Card | null)[]; deck: Card[]; discard: Card[] }>;
  encounters: FilteredEncounter[];
  winner: PlayerId | 'draw' | null;
}

export interface GameBoardProps {
  slot: PlayerId;
  phase: string;
  /** Structured phase copy (headline + detail + tone). Falls back to `phase` if omitted. */
  phaseDescription?: PhaseCopy | string;
  game: FilteredGame;
  /** Player-facing identity for the scoreboard. Omitted when unavailable (older payload / mid-deploy). */
  presentation?: MatchPresentation;
  /** While true, the opponent (AI) is "thinking" — show a cue (cosmetic pacing). */
  aiThinking?: boolean;
  selectedCardIndex: number | null;
  onSelectCard: (index: number) => void;
  onPlayCard: (index: number) => void;
  /** Shown on the game-over overlay (Rematch). No-op when absent. */
  onRematch?: () => void;
  /** Shown on the game-over overlay (Exit to lobby). No-op when absent. */
  onExit?: () => void;
}

function countSignets(game: FilteredGame, player: PlayerId): number {
  return game.encounters.reduce((total, e) => {
    if (e.discarded || e.reclaimedBy) return total;
    const won = e.signetHolder === player ? 1 : 0;
    const extraA = e.cardA.owner === player ? e.cardA.extraSignets ?? 0 : 0;
    const extraB = e.cardB.owner === player ? e.cardB.extraSignets ?? 0 : 0;
    return total + won + extraA + extraB;
  }, 0);
}

function factionClass(faction: string | undefined): string {
  return faction ? faction.toLowerCase() : '';
}

function SignetTrack({ count, target = 5 }: { count: number; target?: number }) {
  return (
    <div className="signet-track" aria-label={`${count} of ${target} signets`}>
      {Array.from({ length: target }, (_, i) => (
        <span key={i} className={`signet-pip ${i < count ? 'filled' : ''}`} aria-hidden="true" />
      ))}
    </div>
  );
}

/** A public discard pile (graveyard). Discards are open information in Cardia. */
function DiscardPile({ label, cards, own = false }: { label: string; cards: Card[]; own?: boolean }) {
  return (
    <div className={`discard-pile ${own ? '' : 'opponent'}`} aria-label={`${label} discard pile`}>
      <span className="discard-pile-label">
        {label} · {cards.length} discarded
      </span>
      {cards.length === 0 ? (
        <span className="discard-pile-empty">—</span>
      ) : (
        <span className="discard-pile-cards" aria-label="discarded cards">
          {cards.map((c, i) => (
            <span key={i} className="discard-card-chip">
              {c.name}
            </span>
          ))}
        </span>
      )}
    </div>
  );
}

export function GameBoard({ slot, phase, phaseDescription, game, presentation, aiThinking, selectedCardIndex, onSelectCard, onPlayCard, onRematch, onExit }: GameBoardProps) {
  const opponent: PlayerId = slot === 'A' ? 'B' : 'A';
  const ownHand = game.players[slot].hand;
  const opponentHand = game.players[opponent].hand;
  const isYourTurn = phase === 'awaitingPlay' || (typeof phase === 'string' && phase.includes('awaitingPlay'));
  const selectedCard = selectedCardIndex !== null ? ownHand[selectedCardIndex] : null;
  const round = game.encounters.length;
  const handCardRefs = useRef(new Map<number, HTMLDivElement>());
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  // Scoreboard identity — falls back to slot labels when presentation is unavailable (older payload / mid-deploy).
  const ownPres = presentation?.[slot] ?? { displayName: slot === 'A' ? 'Player A' : 'Player B', isAi: false };
  const oppPres = presentation?.[opponent] ?? { displayName: opponent === 'A' ? 'Player A' : 'Player B', isAi: false };

  // Encounter resolution sound (win / lose / none for a tie).
  const prevEncounterCount = useRef(game.encounters.length);
  useEffect(() => {
    if (game.encounters.length > prevEncounterCount.current) {
      const last = game.encounters[game.encounters.length - 1];
      if (last.signetHolder === slot) playSound('win');
      else if (last.signetHolder !== null) playSound('lose');
      // tie (signetHolder === null): no sound, by design
    }
    prevEncounterCount.current = game.encounters.length;
  }, [game.encounters.length, slot]);

  // Game-over sound, fired exactly once when winner becomes non-null.
  const gameOverFired = useRef(false);
  useEffect(() => {
    if (game.winner && !gameOverFired.current) {
      gameOverFired.current = true;
      playSound('gameOver');
    }
    if (!game.winner) gameOverFired.current = false;
  }, [game.winner]);

  const handlePlayButtonClick = () => {
    if (selectedCardIndex === null) return;
    const card = ownHand[selectedCardIndex];
    if (card) {
      const el = handCardRefs.current.get(card.value);
      if (el) setPendingFlipOrigin(measureRect(el));
    }
    onPlayCard(selectedCardIndex);
  };

  return (
    <>
      {/* Screen-reader live region: announces state changes that are otherwise visual-only. */}
      <div aria-live="polite" role="status" className="sr-only">
        {aiThinking
          ? 'Your opponent is choosing a card.'
          : game.winner
            ? `${game.winner === slot ? 'You win' : game.winner === 'draw' ? 'The game is a draw' : 'You lose'} the game.`
            : game.encounters.length
              ? `Encounter ${game.encounters.length} resolved.`
              : ''}
      </div>
      <div className="top-bar">
        <div className="scoreboard">
          <div className={`score-side ${slot === 'A' ? 'you' : 'opponent'}`}>
            <div className="score-name">{ownPres.displayName}</div>
            <SignetTrack count={countSignets(game, slot)} />
            <div className="value">{`${countSignets(game, slot)} / 5`}</div>
            <div className="score-role">{ownPres.isAi ? 'AI' : 'YOU'}</div>
            <div className="deck-count">{game.players[slot].deck.length} in deck</div>
          </div>
          <div className="score-divider" />
          <div className={`score-side ${slot === 'B' ? 'you' : 'opponent'}`}>
            <div className="score-name">{oppPres.displayName}</div>
            <SignetTrack count={countSignets(game, opponent)} />
            <div className="value">{`${countSignets(game, opponent)} / 5`}</div>
            <div className="score-role">
              {oppPres.isAi ? `AI${oppPres.difficulty ? ` · ${oppPres.difficulty.toUpperCase()}` : ''}` : 'YOU'}
            </div>
            <div className="deck-count">{game.players[opponent].deck.length} in deck</div>
          </div>
          <div className="score-target">first to 5 signets wins · Encounter {round}</div>
        </div>

        <div className={`phase-banner ${isYourTurn ? 'your-turn' : ''} ${typeof phaseDescription === 'object' ? `tone-${phaseDescription.tone}` : ''}`}>
          <div className="phase-dot" />
          <div className="phase-text">
            {typeof phaseDescription === 'object' ? (
              <>
                <div className="phase-headline">{phaseDescription.headline}</div>
                <div>{phaseDescription.detail}</div>
              </>
            ) : (
              phaseDescription ?? phase
            )}
          </div>
        </div>
      </div>

      <div>
        <div className="section-label">
          Opponent's hand
          {aiThinking && <span className="ai-thinking-cue"> is choosing a card…</span>}
        </div>
        <div aria-label="opponent's hand" className="opponent-hand">
          {opponentHand.map((_, i) => (
            <div key={i} aria-label="opponent's card" className="card-back">
              🂠
            </div>
          ))}
        </div>
      </div>

      {/* Discard piles (graveyard) — public information, shown so discarded cards have a visible home. */}
      <div className="discard-row">
        <DiscardPile label={oppPres.displayName} cards={game.players[opponent].discard} />
        <DiscardPile label="you" cards={game.players[slot].discard} own />
      </div>

      <PlayArea
        slot={slot}
        encounter={game.encounters[game.encounters.length - 1] ?? null}
        animationKey={game.encounters.length}
        presentation={presentation}
      />

      <div>
        <div className="section-label">Your hand</div>
        <div aria-label="your hand" className="your-hand">
          {ownHand.map((card, i) =>
            card ? (
              <div
                key={card.value}
                role="button"
                tabIndex={0}
                aria-pressed={selectedCardIndex === i}
                className={`hand-card ${selectedCardIndex === i ? 'selected' : ''}`}
                ref={(el) => {
                  if (el) handCardRefs.current.set(card.value, el);
                  else handCardRefs.current.delete(card.value);
                }}
                onClick={() => onSelectCard(i)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectCard(i);
                  }
                }}
                onMouseEnter={() => setHoveredIndex(i)}
                onMouseLeave={() => setHoveredIndex(null)}
                onFocus={() => setHoveredIndex(i)}
                onBlur={() => setHoveredIndex(null)}
              >
                <div className={`card-faction-strip ${factionClass(card.faction)}`} aria-hidden="true" />
                <div className="card-value">{card.value}</div>
                <span className="card-name-line">{card.name}</span>
                <div className="card-top">
                  {card.faction && <span className={`faction-badge ${factionClass(card.faction)}`}>{card.faction}</span>}
                </div>
              </div>
            ) : null,
          )}
        </div>

        {/* Tooltips render OUTSIDE .hand-card (which has a hover transform) — a transformed
            ancestor would make the fixed-position tooltip position relative to the card, not
            the viewport. */}
        {hoveredIndex !== null && ownHand[hoveredIndex] && (
          <CardTooltip
            anchorRef={{ current: handCardRefs.current.get(ownHand[hoveredIndex]!.value) ?? null }}
            visible
            abilityText={CARD_ABILITY_TEXT[ownHand[hoveredIndex]!.value] ?? ''}
          />
        )}

        <div className="play-button-row">
          <button
            className="play-button"
            disabled={selectedCardIndex === null}
            onClick={handlePlayButtonClick}
          >
            {selectedCard ? `Play ${selectedCard.name}` : 'Play'}
          </button>
        </div>
      </div>

      {game.winner && (
        <div className="game-over-overlay">
          <div>
            <div className={`game-over-title ${game.winner === 'draw' ? 'draw' : game.winner !== slot ? 'lose' : ''}`}>
              Game Over
            </div>
            <div className="game-over-sub" role="status">
              {game.winner === 'draw' ? 'The game is a draw.' : game.winner === slot ? 'You win!' : 'You lose.'}
            </div>
            <div className="game-over-actions">
              {onRematch && (
                <button className="game-over-button primary" onClick={onRematch}>
                  Rematch
                </button>
              )}
              {onExit && (
                <button className="game-over-button" onClick={onExit}>
                  Exit to lobby
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
