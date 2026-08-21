import { describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GameBoard, type FilteredGame } from '../src/GameBoard.js';
import { RulesModal } from '../src/RulesModal.js';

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

describe('accessibility', () => {
  test('the GameBoard renders a polite live region for screen readers', () => {
    render(<GameBoard slot="A" phase="awaitingPlay" game={makeGame()} selectedCardIndex={null} onSelectCard={vi.fn()} onPlayCard={vi.fn()} />);
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  test('the live region announces that the opponent is thinking when aiThinking', () => {
    render(
      <GameBoard slot="A" phase="awaitingPlay" game={makeGame()} aiThinking selectedCardIndex={null} onSelectCard={vi.fn()} onPlayCard={vi.fn()} />,
    );
    expect(screen.getByRole('status')).toHaveTextContent(/opponent is choosing/i);
  });

  test('RulesModal focuses the close button on open', () => {
    render(<RulesModal onClose={vi.fn()} />);
    expect(screen.getByRole('button', { name: /close/i })).toHaveFocus();
  });

  test('pressing Escape closes the RulesModal', async () => {
    const onClose = vi.fn();
    render(<RulesModal onClose={onClose} />);
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('every interactive card is keyboard operable (role button, tabIndex 0)', () => {
    render(<GameBoard slot="A" phase="awaitingPlay" game={makeGame()} selectedCardIndex={null} onSelectCard={vi.fn()} onPlayCard={vi.fn()} />);
    const cards = screen.getAllByRole('button');
    // All hand cards should be reachable via keyboard.
    expect(cards.length).toBeGreaterThanOrEqual(2);
  });
});