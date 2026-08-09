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

    expect(screen.getByText(/A:\s*1/)).toBeInTheDocument();
    expect(screen.getByText(/B:\s*0/)).toBeInTheDocument();
  });

  test('shows a winner banner once the game is over', () => {
    render(
      <GameBoard slot="A" phase="gameOver" game={makeGame({ winner: 'A' })} selectedCardIndex={null} onSelectCard={vi.fn()} onPlayCard={vi.fn()} />,
    );

    expect(screen.getByText(/you win/i)).toBeInTheDocument();
  });
});
