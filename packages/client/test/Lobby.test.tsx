import { describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Lobby } from '../src/Lobby.js';

describe('Lobby', () => {
  test('clicking "Create game" calls onCreate', async () => {
    const onCreate = vi.fn();
    render(<Lobby onCreate={onCreate} onJoin={vi.fn()} onPlayVsAI={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: /create game/i }));

    expect(onCreate).toHaveBeenCalledOnce();
  });

  test('typing a room code and clicking "Join" calls onJoin with that code', async () => {
    const onJoin = vi.fn();
    render(<Lobby onCreate={vi.fn()} onJoin={onJoin} onPlayVsAI={vi.fn()} />);

    await userEvent.type(screen.getByLabelText(/room code/i), 'ABC123');
    await userEvent.click(screen.getByRole('button', { name: /^join$/i }));

    expect(onJoin).toHaveBeenCalledWith('ABC123');
  });

  test('the Join button is disabled until a code is entered', () => {
    render(<Lobby onCreate={vi.fn()} onJoin={vi.fn()} onPlayVsAI={vi.fn()} />);

    expect(screen.getByRole('button', { name: /^join$/i })).toBeDisabled();
  });

  test('clicking "Play vs AI" calls onPlayVsAI', async () => {
    const onPlayVsAI = vi.fn();
    render(<Lobby onCreate={vi.fn()} onJoin={vi.fn()} onPlayVsAI={onPlayVsAI} />);

    await userEvent.click(screen.getByRole('button', { name: /play vs ai/i }));

    expect(onPlayVsAI).toHaveBeenCalledOnce();
  });
});