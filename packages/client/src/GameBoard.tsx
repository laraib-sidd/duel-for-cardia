import type { Card, PlayerId } from '@cardia/engine';
import { CARD_ABILITY_TEXT } from './card-text.js';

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
  players: Record<PlayerId, { hand: (Card | null)[]; discard: Card[] }>;
  encounters: FilteredEncounter[];
  winner: PlayerId | 'draw' | null;
}

export interface GameBoardProps {
  slot: PlayerId;
  phase: string;
  /** Plain-English description of the current phase, computed by describePhase() in App.tsx. Falls back to `phase` if omitted. */
  phaseDescription?: string;
  game: FilteredGame;
  selectedCardIndex: number | null;
  onSelectCard: (index: number) => void;
  onPlayCard: (index: number) => void;
}

function countSignets(game: FilteredGame, player: PlayerId): number {
  return game.encounters.filter((e) => e.signetHolder === player).length;
}

function factionClass(faction: string | undefined): string {
  return faction ? faction.toLowerCase() : '';
}

export function GameBoard({ slot, phase, phaseDescription, game, selectedCardIndex, onSelectCard, onPlayCard }: GameBoardProps) {
  const opponent: PlayerId = slot === 'A' ? 'B' : 'A';
  const ownHand = game.players[slot].hand;
  const opponentHand = game.players[opponent].hand;
  const isYourTurn = phase === 'awaitingPlay' || (typeof phase === 'string' && phase.includes('awaitingPlay'));
  const selectedCard = selectedCardIndex !== null ? ownHand[selectedCardIndex] : null;

  return (
    <>
      <div className="top-bar">
        <div className="scoreboard">
          <div className={`score-side ${slot === 'A' ? 'you' : 'opponent'}`}>
            <div className="label">{slot === 'A' ? 'You' : 'Opponent'}</div>
            <div className="value">{`A: ${countSignets(game, 'A')}`}</div>
          </div>
          <div className="score-divider" />
          <div className={`score-side ${slot === 'B' ? 'you' : 'opponent'}`}>
            <div className="label">{slot === 'B' ? 'You' : 'Opponent'}</div>
            <div className="value">{`B: ${countSignets(game, 'B')}`}</div>
          </div>
          <div className="score-target">first to 5 signets wins</div>
        </div>

        <div className={`phase-banner ${isYourTurn ? 'your-turn' : ''}`}>
          <div className="phase-dot" />
          <div className="phase-text">{phaseDescription ?? phase}</div>
        </div>
      </div>

      <div>
        <div className="section-label">Opponent's hand</div>
        <div aria-label="opponent's hand" className="opponent-hand">
          {opponentHand.map((_, i) => (
            <div key={i} aria-label="opponent's card" className="card-back">
              🂠
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="section-label">Your hand</div>
        <div aria-label="your hand" className="your-hand">
          {ownHand.map((card, i) =>
            card ? (
              <div key={i} className={`hand-card ${selectedCardIndex === i ? 'selected' : ''}`}>
                <button aria-pressed={selectedCardIndex === i} onClick={() => onSelectCard(i)}>
                  {card.name} ({card.value})
                </button>
                <div className="card-top">
                  {card.faction && <span className={`faction-badge ${factionClass(card.faction)}`}>{card.faction}</span>}
                </div>
                <div className="card-ability">
                  <small>{CARD_ABILITY_TEXT[card.value] ?? ''}</small>
                </div>
              </div>
            ) : null,
          )}
        </div>

        <div className="play-button-row">
          <button
            className="play-button"
            disabled={selectedCardIndex === null}
            onClick={() => onPlayCard(selectedCardIndex!)}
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
          </div>
        </div>
      )}
    </>
  );
}
