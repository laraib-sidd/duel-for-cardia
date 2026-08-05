import type { Card, PlayerId } from '@cardia/engine';

export interface FilteredEncounter {
  cardA: { card: Card; owner: PlayerId };
  cardB: { card: Card; owner: PlayerId };
  signetHolder: PlayerId | null;
  reclaimedBy?: PlayerId;
}

export interface FilteredGame {
  players: Record<PlayerId, { hand: (Card | null)[]; discard: Card[] }>;
  encounters: FilteredEncounter[];
  winner: PlayerId | 'draw' | null;
}

export interface GameBoardProps {
  slot: PlayerId;
  phase: string;
  game: FilteredGame;
  selectedCardIndex: number | null;
  onSelectCard: (index: number) => void;
  onPlayCard: (index: number) => void;
}

function countSignets(game: FilteredGame, player: PlayerId): number {
  return game.encounters.filter((e) => e.signetHolder === player).length;
}

export function GameBoard({ slot, phase, game, selectedCardIndex, onSelectCard, onPlayCard }: GameBoardProps) {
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
            <button key={i} onClick={() => onSelectCard(i)} aria-pressed={selectedCardIndex === i}>
              {card.name} ({card.value})
            </button>
          ) : null,
        )}
      </div>

      <button disabled={selectedCardIndex === null} onClick={() => onPlayCard(selectedCardIndex!)}>
        Play
      </button>

      <div>Phase: {phase}</div>

      {game.winner && (
        <div role="status">{game.winner === 'draw' ? 'The game is a draw.' : game.winner === slot ? 'You win!' : 'You lose.'}</div>
      )}
    </div>
  );
}
