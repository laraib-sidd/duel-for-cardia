import { describe, expect, test, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../src/App.js';
import { saveProfile } from '../src/profile.js';
import { setAiThinkDelayForTests } from '../src/local-match.js';

const PROFILE = { displayName: 'Laraib', aiId: 'morrow', difficulty: 'recommended' } as const;

describe('App navigation', () => {
  beforeEach(() => {
    setAiThinkDelayForTests(0); // local AI acts synchronously in tests
    localStorage.clear();
  });

  test('shows onboarding first-run (no profile), then Home after completing it', async () => {
    render(<App />);
    expect(screen.getByText(/what should we call you/i)).toBeInTheDocument();

    // Use Player -> opponent -> Begin duel
    await userEvent.click(screen.getByRole('button', { name: /use player/i }));
    await userEvent.click(screen.getByRole('button', { name: /begin duel/i }));

    expect(screen.getByText(/welcome,/i)).toBeInTheDocument(); // Home
    expect(screen.getByRole('button', { name: /new duel/i })).toBeInTheDocument();
  });

  test('renders Home with identity when a profile exists', () => {
    localStorage.setItem('cardia.profile.v1', JSON.stringify(PROFILE));
    render(<App />);
    expect(screen.getByText(/welcome, laraib/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /new duel/i })).toBeInTheDocument();
  });

  test('New Duel flow: pick opponent + difficulty, then Start Duel enters a local match', async () => {
    localStorage.setItem('cardia.profile.v1', JSON.stringify(PROFILE));
    render(<App />);

    await userEvent.click(screen.getByRole('button', { name: /new duel/i }));
    expect(screen.getByText(/new duel/i)).toBeInTheDocument();

    // Practice vs AI is the default mode; Veyra is selectable.
    await userEvent.click(screen.getByRole('radio', { name: /veyra/i }));
    await userEvent.click(screen.getByRole('radio', { name: /competitive/i }));

    await userEvent.click(screen.getByRole('button', { name: /start duel/i }));

    // A local match should start: game board appears.
    await waitFor(() => expect(screen.getByText(/your turn/i)).toBeInTheDocument());
  });
});