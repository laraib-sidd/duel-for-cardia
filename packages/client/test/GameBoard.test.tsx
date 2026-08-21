import { describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GameBoard, type FilteredGame } from '../src/GameBoard.js';

function makeGame(overrides: Partial<FilteredGame> = {}): FilteredGame {
  return {
    players: {
      A: { hand: [{ value: 15, name: 'Inventor' }, { value: 3, name: 'Surgeon' }], deck: [], discard: [] },
      B: { hand: [null, null, null], deck: [], discard: [] },
    },
    encounters: [],
    winner: null,
    ...overrides,
  };
}

describe('GameBoard', () => {
  test("renders the player's own hand with real card labels", () => {
    render(
      <GameBoard slot="A" phase="awaitingPlay" game={makeGame()} selectedCardIndex={null} onSelectCard={vi.fn()} onPlayCard={vi.fn()} />,
    );

    expect(screen.getByText(/Inventor/)).toBeInTheDocument();
    expect(screen.getByText(/Surgeon/)).toBeInTheDocument();
  });

  test("renders the opponent's hand as face-down placeholders, never their real cards", () => {
    render(
      <GameBoard slot="A" phase="awaitingPlay" game={makeGame()} selectedCardIndex={null} onSelectCard={vi.fn()} onPlayCard={vi.fn()} />,
    );

    expect(screen.getAllByLabelText(/opponent's card/i)).toHaveLength(3);
  });

  test('clicking an own-hand card calls onSelectCard with its index', async () => {
    const onSelectCard = vi.fn();
    render(
      <GameBoard slot="A" phase="awaitingPlay" game={makeGame()} selectedCardIndex={null} onSelectCard={onSelectCard} onPlayCard={vi.fn()} />,
    );

    await userEvent.click(screen.getByText(/Surgeon/));

    expect(onSelectCard).toHaveBeenCalledWith(1);
  });

  test('Play button is disabled until a card is selected', () => {
    render(
      <GameBoard slot="A" phase="awaitingPlay" game={makeGame()} selectedCardIndex={null} onSelectCard={vi.fn()} onPlayCard={vi.fn()} />,
    );

    expect(screen.getByRole('button', { name: /^play/i })).toBeDisabled();
  });

  test('clicking Play with a selected card calls onPlayCard with that index', async () => {
    const onPlayCard = vi.fn();
    render(
      <GameBoard slot="A" phase="awaitingPlay" game={makeGame()} selectedCardIndex={1} onSelectCard={vi.fn()} onPlayCard={onPlayCard} />,
    );

    await userEvent.click(screen.getByRole('button', { name: /^play/i }));

    expect(onPlayCard).toHaveBeenCalledWith(1);
  });

  test('hovering a hand card reveals its ability text; leaving hides it', async () => {
    render(
      <GameBoard slot="A" phase="awaitingPlay" game={makeGame()} selectedCardIndex={null} onSelectCard={vi.fn()} onPlayCard={vi.fn()} />,
    );
    const card = screen.getByText(/Inventor/).closest('.hand-card')!;
    const abilityText = 'Add +3 influence to any one card and -3 influence to any other card.';
    expect(screen.queryByText(abilityText)).toBeNull();
    await userEvent.hover(card);
    expect(screen.getByText(abilityText)).toBeInTheDocument();
    await userEvent.unhover(card);
    expect(screen.queryByText(abilityText)).toBeNull();
  });

  test('shows the current signet count for both players', () => {
    const game = makeGame({
      encounters: [
        { cardA: { card: { value: 9, name: 'Ambusher' }, owner: 'A' }, cardB: { card: { value: 1, name: 'Hired Blade' }, owner: 'B' }, signetHolder: 'A' },
      ],
    });
    render(<GameBoard slot="A" phase="awaitingPlay" game={game} selectedCardIndex={null} onSelectCard={vi.fn()} onPlayCard={vi.fn()} />);

    expect(screen.getByText('1 / 5')).toBeInTheDocument(); // A's signets
    expect(screen.getByText('0 / 5')).toBeInTheDocument(); // B's signets
  });

  test('the scoreboard shows display names, not engine slots', () => {
    const game = makeGame({ encounters: [] });
    const presentation = {
      A: { displayName: 'Laraib', isAi: false },
      B: { displayName: 'Morrow', isAi: true, difficulty: 'recommended' as const },
      mode: 'local' as const,
    };
    render(
      <GameBoard slot="A" phase="awaitingPlay" game={game} presentation={presentation} selectedCardIndex={null} onSelectCard={vi.fn()} onPlayCard={vi.fn()} />,
    );

    expect(screen.getByText('Laraib')).toBeInTheDocument();
    expect(screen.getByText('Morrow')).toBeInTheDocument();
    expect(screen.queryByText(/^A: \d/)).not.toBeInTheDocument();
    expect(screen.queryByText(/^B: \d/)).not.toBeInTheDocument();
  });

  test('the signet track exposes progress to assistive tech', () => {
    const game = makeGame({
      encounters: [
        { cardA: { card: { value: 9, name: 'Ambusher' }, owner: 'A' }, cardB: { card: { value: 1, name: 'Hired Blade' }, owner: 'B' }, signetHolder: 'A' },
        { cardA: { card: { value: 8, name: 'Judge' }, owner: 'A' }, cardB: { card: { value: 3, name: 'Surgeon' }, owner: 'B' }, signetHolder: 'A' },
      ],
    });
    render(<GameBoard slot="A" phase="awaitingPlay" game={game} selectedCardIndex={null} onSelectCard={vi.fn()} onPlayCard={vi.fn()} />);

    expect(screen.getByLabelText('2 of 5 signets')).toBeInTheDocument();
  });

  test('the AI side is explicitly tagged', () => {
    const game = makeGame({ encounters: [] });
    const presentation = {
      A: { displayName: 'Laraib', isAi: false },
      B: { displayName: 'Morrow', isAi: true, difficulty: 'recommended' as const },
      mode: 'local' as const,
    };
    render(
      <GameBoard slot="A" phase="awaitingPlay" game={game} presentation={presentation} selectedCardIndex={null} onSelectCard={vi.fn()} onPlayCard={vi.fn()} />,
    );

    expect(screen.getByText(/AI · RECOMMENDED/i)).toBeInTheDocument();
  });

  test('shows a winner banner once the game is over', () => {
    render(
      <GameBoard slot="A" phase="gameOver" game={makeGame({ winner: 'A' })} selectedCardIndex={null} onSelectCard={vi.fn()} onPlayCard={vi.fn()} />,
    );

    expect(screen.getByText('Game Over')).toBeInTheDocument();
    expect(screen.getByText('You win!', { selector: '.game-over-sub' })).toBeInTheDocument();
  });

  test('renders public discard piles so discarded cards have a visible home', () => {
    const game = makeGame({
      players: {
        A: { hand: [{ value: 15, name: 'Inventor' }], deck: [], discard: [{ value: 9, name: 'Ambusher' }, { value: 3, name: 'Surgeon' }] },
        B: { hand: [null], deck: [], discard: [{ value: 1, name: 'Hired Blade' }] },
      },
    });
    render(<GameBoard slot="A" phase="awaitingPlay" game={game} selectedCardIndex={null} onSelectCard={vi.fn()} onPlayCard={vi.fn()} />);

    expect(screen.getByLabelText(/you discard pile/i)).toHaveTextContent(/Ambusher/);
    expect(screen.getByLabelText(/you discard pile/i)).toHaveTextContent(/2 discarded/);
    expect(screen.getByLabelText(/player b discard pile/i)).toHaveTextContent(/Hired Blade/);
  });
});
