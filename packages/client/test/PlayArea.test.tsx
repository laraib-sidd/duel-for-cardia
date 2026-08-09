import { describe, expect, test } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PlayArea } from '../src/PlayArea.js';
import type { FilteredEncounter } from '../src/GameBoard.js';

describe('PlayArea', () => {
  test('shows a placeholder before any card has been played', () => {
    render(<PlayArea encounter={null} />);
    expect(screen.getByLabelText(/play area/i)).toBeInTheDocument();
    expect(screen.getByText(/no cards played yet/i)).toBeInTheDocument();
  });

  test('renders the most recent encounter with both card names/values and the winner', () => {
    const encounter: FilteredEncounter = {
      cardA: { card: { value: 9, name: 'Ambusher' }, owner: 'A' },
      cardB: { card: { value: 1, name: 'Hired Blade' }, owner: 'B' },
      signetHolder: 'A',
    };
    render(<PlayArea encounter={encounter} />);

    expect(screen.getByText(/Ambusher/)).toBeInTheDocument();
    expect(screen.getByText(/Hired Blade/)).toBeInTheDocument();
    expect(screen.getByText(/A wins the encounter/i)).toBeInTheDocument();
  });

  test('shows a tie when signetHolder is null', () => {
    const encounter: FilteredEncounter = {
      cardA: { card: { value: 8, name: 'Judge' }, owner: 'A' },
      cardB: { card: { value: 8, name: 'Judge' }, owner: 'B' },
      signetHolder: null,
    };
    render(<PlayArea encounter={encounter} />);

    expect(screen.getByText(/^tied encounter$/i)).toBeInTheDocument();
  });

  test('marks a reclaimed encounter distinctly', () => {
    const encounter: FilteredEncounter = {
      cardA: { card: { value: 9, name: 'Ambusher' }, owner: 'A' },
      cardB: { card: { value: 3, name: 'Surgeon' }, owner: 'B' },
      signetHolder: 'A',
      reclaimedBy: 'A',
    };
    render(<PlayArea encounter={encounter} />);

    expect(screen.getByText(/reclaimed/i)).toBeInTheDocument();
  });

  test("shows the losing card's triggered ability text", () => {
    const encounter: FilteredEncounter = {
      cardA: { card: { value: 9, name: 'Ambusher' }, owner: 'A' },
      cardB: { card: { value: 1, name: 'Hired Blade' }, owner: 'B' },
      signetHolder: 'A',
    };
    render(<PlayArea encounter={encounter} />);

    expect(screen.getByText(/losing card's ability triggered/i)).toBeInTheDocument();
  });
});
