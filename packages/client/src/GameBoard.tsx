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

export function GameBoard({ slot, phase, phaseDescription, game, selectedCardIndex, onSelectCard, onPlayCard }: GameBoardProps) {
  const opponent: PlayerId = slot === 'A' ? 'B' : 'A';
  const ownHand = game.players[slot].hand;
  const opponentHand = game.players[opponent].hand;

  return (
    <div>
      <div>
        Signets — A: {countSignets(game, 'A')} B: {countSignets(game, 'B')}
      </div>

      <div aria-label="opponent's hand">
        {opponentHand.map((_, i) => (
          <div key={i} aria-label="opponent's card">
            🂠
          </div>
        ))}
      </div>

      <div aria-label="your hand">
        {ownHand.map((card, i) =>
          card ? (
            <div key={i}>
              <button onClick={() => onSelectCard(i)} aria-pressed={selectedCardIndex === i}>
                {card.name} ({card.value})
              </button>
              <div>
                <small>{CARD_ABILITY_TEXT[card.value] ?? ''}</small>
              </div>
            </div>
          ) : null,
        )}
      </div>

      <button disabled={selectedCardIndex === null} onClick={() => onPlayCard(selectedCardIndex!)}>
        Play
      </button>

      <div>Phase: {phaseDescription ?? phase}</div>

      {game.winner && (
        <div role="status">{game.winner === 'draw' ? 'The game is a draw.' : game.winner === slot ? 'You win!' : 'You lose.'}</div>
      )}
    </div>
  );
}
