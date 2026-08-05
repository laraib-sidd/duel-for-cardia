import { describe, expect, test } from 'vitest';
import { render, screen } from '@testing-library/react';
import { EncounterRow } from '../src/EncounterRow.js';
import type { FilteredEncounter } from '../src/GameBoard.js';

describe('EncounterRow', () => {
  test('renders nothing when there are no encounters yet', () => {
    const { container } = render(<EncounterRow encounters={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  test('renders each encounter with both card names/values and who won the signet', () => {
    const encounters: FilteredEncounter[] = [
      {
        cardA: { card: { value: 9, name: 'Ambusher' }, owner: 'A' },
        cardB: { card: { value: 1, name: 'Hired Blade' }, owner: 'B' },
        signetHolder: 'A',
      },
    ];
    render(<EncounterRow encounters={encounters} />);

    expect(screen.getByText(/Ambusher/)).toBeInTheDocument();
    expect(screen.getByText(/Hired Blade/)).toBeInTheDocument();
    expect(screen.getByText(/A wins/i)).toBeInTheDocument();
  });

  test('shows a tie when signetHolder is null', () => {
    const encounters: FilteredEncounter[] = [
      {
        cardA: { card: { value: 8, name: 'Judge' }, owner: 'A' },
        cardB: { card: { value: 8, name: 'Judge' }, owner: 'B' },
        signetHolder: null,
      },
    ];
    render(<EncounterRow encounters={encounters} />);

    expect(screen.getByText(/tie/i)).toBeInTheDocument();
  });

  test('marks a reclaimed encounter distinctly', () => {
    const encounters: FilteredEncounter[] = [
      {
        cardA: { card: { value: 9, name: 'Ambusher' }, owner: 'A' },
        cardB: { card: { value: 3, name: 'Surgeon' }, owner: 'B' },
        signetHolder: 'A',
        reclaimedBy: 'A',
      },
    ];
    render(<EncounterRow encounters={encounters} />);

    expect(screen.getByText(/reclaimed/i)).toBeInTheDocument();
  });
});
