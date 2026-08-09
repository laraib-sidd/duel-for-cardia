import { describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DECK_I } from '@cardia/engine';
import { RulesModal } from '../src/RulesModal.js';

describe('RulesModal', () => {
  test('cards tab lists every real card by name — sourced from DECK_I, never hand-duplicated', async () => {
    render(<RulesModal onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /card reference/i }));
    for (const card of DECK_I) {
      expect(screen.getByText(card.name)).toBeInTheDocument();
    }
    expect(DECK_I.length).toBe(16); // sanity guard against a future deck-size change silently going unnoticed
  });

  test('calls onClose when the close control is activated', async () => {
    const onClose = vi.fn();
    render(<RulesModal onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: /close/i }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});