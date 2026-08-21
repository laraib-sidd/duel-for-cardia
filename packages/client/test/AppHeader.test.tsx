import { describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppHeader } from '../src/AppHeader.js';

describe('AppHeader', () => {
  test('clicking the rules icon calls onOpenRules', async () => {
    const onOpenRules = vi.fn();
    render(<AppHeader onOpenRules={onOpenRules} />);
    await userEvent.click(screen.getByRole('button', { name: /how to play/i }));
    expect(onOpenRules).toHaveBeenCalledOnce();
  });

  test('mute button is absent when onToggleMute is not provided (lobby context)', () => {
    render(<AppHeader onOpenRules={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /toggle sound/i })).toBeNull();
  });

  test('mute button reflects the muted prop and calls onToggleMute', async () => {
    const onToggleMute = vi.fn();
    render(<AppHeader onOpenRules={vi.fn()} onToggleMute={onToggleMute} muted={false} />);
    const btn = screen.getByRole('button', { name: /toggle sound/i });
    expect(btn.textContent).toBe('🔊');
    await userEvent.click(btn);
    expect(onToggleMute).toHaveBeenCalledOnce();
  });
});