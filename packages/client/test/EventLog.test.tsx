import { describe, expect, test } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EventLog } from '../src/EventLog.js';
import type { GameEvent } from '@cardia/engine';

const presentation = {
  A: { displayName: 'Laraib', isAi: false },
  B: { displayName: 'Morrow', isAi: true, difficulty: 'recommended' },
  mode: 'local' as const,
};

const events: GameEvent[] = [
  { type: 'card-played', round: 1, owner: 'A', card: { value: 15, name: 'Inventor' } },
  { type: 'card-played', round: 1, owner: 'B', card: { value: 1, name: 'Hired Blade' } },
  {
    type: 'encounter-resolved', round: 1, winner: 'A',
    influence: { A: { base: 15, modifiers: [3], total: 18 }, B: { base: 1, modifiers: [], total: 1 } },
    forcedTie: false,
  },
  { type: 'ability-triggered', round: 1, owner: 'B', card: { value: 1, name: 'Hired Blade' }, summary: "Losing Hired Blade's ability triggered." },
  { type: 'signet-moved', round: 2, encounterIndex: 0, from: null, to: 'A', reason: 'phase-2-ability' },
];

describe('EventLog', () => {
  test('groups events by round and shows player names', () => {
    render(<EventLog events={events} presentation={presentation} />);
    expect(screen.getByText('ROUND 1')).toBeInTheDocument();
    expect(screen.getByText(/Laraib played Inventor/)).toBeInTheDocument();
    expect(screen.getByText(/Morrow played Hired Blade/)).toBeInTheDocument();
  });

  test('renders the encounter outcome', () => {
    render(<EventLog events={events} presentation={presentation} />);
    expect(screen.getByText(/Laraib won the encounter/)).toBeInTheDocument();
  });

  test('the Why? button expands the influence breakdown', async () => {
    render(<EventLog events={events} presentation={presentation} />);
    // Before expansion no influence breakdown is present.
    expect(screen.queryByText('A', { selector: '.event-why-label' })).not.toBeInTheDocument();
    // Rounds render newest-first, so ROUND 1 (which holds the influence data) is the LAST Why button.
    const whyButtons = screen.getAllByRole('button', { name: /why/i });
    await userEvent.click(whyButtons[whyButtons.length - 1]);
    expect(screen.getByText('A', { selector: '.event-why-label' })).toBeInTheDocument(); // breakdown expanded
  });

  test('renders a placeholder when empty', () => {
    render(<EventLog events={[]} />);
    expect(screen.getByText(/no rounds played yet/i)).toBeInTheDocument();
  });
});