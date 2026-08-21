import { describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Settings } from '../src/Settings.js';
import type { ClientSettings } from '../src/app-settings.js';

const base: ClientSettings = {
  profile: { displayName: 'Laraib', aiId: 'morrow', difficulty: 'recommended' },
  sound: { muted: false },
  accessibility: { reducedMotion: false },
  coaching: { seenHintIds: [] },
};

describe('Settings screen', () => {
  test('editing the display name and saving calls onChange with the sanitized name', async () => {
    const onChange = vi.fn();
    render(<Settings settings={base} onChange={onChange} onResetCoaching={vi.fn()} onResetAll={vi.fn()} onBack={vi.fn()} />);

    const input = screen.getByLabelText(/display name/i);
    await userEvent.clear(input);
    await userEvent.type(input, 'Ana');
    await userEvent.click(screen.getByRole('button', { name: /save/i }));

    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ profile: expect.objectContaining({ displayName: 'Ana' }) }));
  });

  test('toggling mute fires onChange with muted true', async () => {
    const onChange = vi.fn();
    render(<Settings settings={base} onChange={onChange} onResetCoaching={vi.fn()} onResetAll={vi.fn()} onBack={vi.fn()} />);

    await userEvent.click(screen.getByLabelText(/mute sound/i));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ sound: { muted: true } }));
  });

  test('clear-all requires confirmation before resetting', async () => {
    const onResetAll = vi.fn();
    render(<Settings settings={base} onChange={vi.fn()} onResetCoaching={vi.fn()} onResetAll={onResetAll} onBack={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: /clear all local data/i }));
    await userEvent.click(screen.getByRole('button', { name: /confirm clear/i }));
    expect(onResetAll).toHaveBeenCalledTimes(1);
  });
});