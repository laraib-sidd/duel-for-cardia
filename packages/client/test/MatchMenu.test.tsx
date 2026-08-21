import { describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MatchMenu } from '../src/MatchMenu.js';

describe('MatchMenu', () => {
  test('Resume closes without leaving', async () => {
    const onResume = vi.fn();
    const onLeave = vi.fn();
    render(<MatchMenu onResume={onResume} onRules={vi.fn()} onLeave={onLeave} />);

    await userEvent.click(screen.getByRole('button', { name: /resume/i }));
    expect(onResume).toHaveBeenCalledTimes(1);
    expect(onLeave).not.toHaveBeenCalled();
  });

  test('How to play opens rules', async () => {
    const onRules = vi.fn();
    render(<MatchMenu onResume={vi.fn()} onRules={onRules} onLeave={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /how to play/i }));
    expect(onRules).toHaveBeenCalledTimes(1);
  });

  test('leaving requires confirmation before firing onLeave', async () => {
    const onLeave = vi.fn();
    render(<MatchMenu onResume={vi.fn()} onRules={vi.fn()} onLeave={onLeave} />);

    await userEvent.click(screen.getByRole('button', { name: /leave match/i }));
    await userEvent.click(screen.getByRole('button', { name: /^leave$/i }));
    expect(onLeave).toHaveBeenCalledTimes(1);
  });

  test('cancelling the leave confirmation does not leave', async () => {
    const onLeave = vi.fn();
    render(<MatchMenu onResume={vi.fn()} onRules={vi.fn()} onLeave={onLeave} />);

    await userEvent.click(screen.getByRole('button', { name: /leave match/i }));
    await userEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onLeave).not.toHaveBeenCalled();
  });
});