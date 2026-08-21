import { describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Onboarding } from '../src/Onboarding.js';
import { AI_ROSTER, DEFAULT_NAME } from '../src/profile.js';

describe('Onboarding', () => {
  test('the name field has a real visible label', () => {
    render(<Onboarding onComplete={vi.fn()} />);
    expect(screen.getByLabelText(/what should we call you/i)).toBeInTheDocument();
  });

  test('Continue with a typed name advances to opponent selection', async () => {
    render(<Onboarding onComplete={vi.fn()} />);
    await userEvent.type(screen.getByLabelText(/what should we call you/i), 'Laraib');
    await userEvent.click(screen.getByRole('button', { name: /^continue$/i }));
    expect(screen.getByRole('radiogroup', { name: /choose your opponent/i })).toBeInTheDocument();
  });

  test('pressing Enter in the name field advances', async () => {
    render(<Onboarding onComplete={vi.fn()} />);
    await userEvent.type(screen.getByLabelText(/what should we call you/i), 'Laraib{Enter}');
    expect(screen.getByRole('radiogroup', { name: /choose your opponent/i })).toBeInTheDocument();
  });

  test('Use Player skips naming immediately (no name typed)', async () => {
    const onComplete = vi.fn();
    render(<Onboarding onComplete={onComplete} />);
    await userEvent.click(screen.getByRole('button', { name: /use player/i }));
    expect(screen.getByRole('radiogroup', { name: /choose your opponent/i })).toBeInTheDocument();
  });

  test('the opponent step labels every option as AI', async () => {
    render(<Onboarding onComplete={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /^continue$/i }));
    expect(screen.getAllByText(/AI OPPONENT/i)).toHaveLength(AI_ROSTER.length);
  });

  test('Begin duel calls onComplete with the sanitized profile', async () => {
    const onComplete = vi.fn();
    render(<Onboarding onComplete={onComplete} />);
    await userEvent.type(screen.getByLabelText(/what should we call you/i), '  Laraib   S ');
    await userEvent.click(screen.getByRole('button', { name: /^continue$/i }));
    await userEvent.click(screen.getByRole('button', { name: /begin duel/i }));
    expect(onComplete).toHaveBeenCalledWith({
      displayName: 'Laraib S',
      aiId: AI_ROSTER[0].id,
      difficulty: 'recommended',
    });
  });

  test('Use Player emits the default name', async () => {
    const onComplete = vi.fn();
    render(<Onboarding onComplete={onComplete} />);
    await userEvent.click(screen.getByRole('button', { name: /use player/i }));
    await userEvent.click(screen.getByRole('button', { name: /begin duel/i }));
    expect(onComplete).toHaveBeenCalledWith({
      displayName: DEFAULT_NAME,
      aiId: AI_ROSTER[0].id,
      difficulty: 'recommended',
    });
  });

  test('the difficulty choice is visible and defaults to recommended', async () => {
    render(<Onboarding onComplete={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /^continue$/i }));
    const group = screen.getByRole('radiogroup', { name: /difficulty/i });
    expect(group).toBeInTheDocument();
    const recommended = screen.getByRole('radio', { name: /recommended/i });
    expect(recommended).toHaveAttribute('aria-checked', 'true');
  });
});