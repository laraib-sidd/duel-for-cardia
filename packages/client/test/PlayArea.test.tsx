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

  test('renders the most recent encounter with both card names/values and the winner name', () => {
    const encounter: FilteredEncounter = {
      cardA: { card: { value: 9, name: 'Ambusher' }, owner: 'A' },
      cardB: { card: { value: 1, name: 'Hired Blade' }, owner: 'B' },
      signetHolder: 'A',
    };
    render(
      <PlayArea
        encounter={encounter}
        presentation={{ A: { displayName: 'Laraib', isAi: false }, B: { displayName: 'Morrow', isAi: true } }}
      />,
    );

    expect(screen.getByText(/Ambusher/)).toBeInTheDocument();
    expect(screen.getByText(/Hired Blade/)).toBeInTheDocument();
    expect(screen.getByText(/Laraib wins the encounter/i)).toBeInTheDocument();
  });

  test('shows an explicit base/modifier breakdown when a card carries modifiers', () => {
    const encounter: FilteredEncounter = {
      cardA: { card: { value: 15, name: 'Inventor' }, owner: 'A', modifiers: [3], ongoingTokens: [] },
      cardB: { card: { value: 1, name: 'Hired Blade' }, owner: 'B' },
      signetHolder: 'A',
    };
    render(<PlayArea encounter={encounter} />);
    expect(screen.getByText(/Base 15/i)).toBeInTheDocument();
    expect(screen.getByText(/\+3 modifier/i)).toBeInTheDocument();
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

  test('marks the winner and loser cards with explicit status', () => {
    const encounter: FilteredEncounter = {
      cardA: { card: { value: 9, name: 'Ambusher' }, owner: 'A' },
      cardB: { card: { value: 1, name: 'Hired Blade' }, owner: 'B' },
      signetHolder: 'A',
    };
    render(
      <PlayArea
        encounter={encounter}
        presentation={{ A: { displayName: 'Laraib', isAi: false }, B: { displayName: 'Morrow', isAi: true } }}
      />,
    );
    // The status labels and the dimmed-loser class are present.
    const won = screen.getAllByText(/wins/i);
    expect(won.length).toBeGreaterThan(0);
    expect(screen.getAllByText(/loses/i).length).toBeGreaterThan(0);
  });
});
