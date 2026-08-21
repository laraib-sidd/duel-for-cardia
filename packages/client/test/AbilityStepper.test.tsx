import { describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AbilityStepper } from '../src/AbilityStepper.js';
import type { AbilityChoice } from '@cardia/engine';
import type { FilteredGame } from '../src/GameBoard.js';

function makeGame(encounters: FilteredGame['encounters']): FilteredGame {
  return {
    players: { A: { hand: [], deck: [], discard: [] }, B: { hand: [], deck: [], discard: [] } },
    encounters,
    winner: null,
  };
}

const VOID_MAGE_CHOICES: AbilityChoice[] = [
  { type: 'void-mage', target: { encounterIndex: 0, side: 'cardA' }, clear: 'modifiers' },
  { type: 'void-mage', target: { encounterIndex: 1, side: 'cardB' }, clear: 'modifiers' },
  { type: 'void-mage', target: { encounterIndex: 0, side: 'cardA' }, clear: 'ongoingTokens' },
];

const INVENTOR_CHOICES: AbilityChoice[] = [
  { type: 'inventor', plusTarget: { encounterIndex: 0, side: 'cardA' }, minusTarget: { encounterIndex: 1, side: 'cardA' } },
  { type: 'inventor', plusTarget: { encounterIndex: 0, side: 'cardA' }, minusTarget: { encounterIndex: 1, side: 'cardB' } },
  { type: 'inventor', plusTarget: { encounterIndex: 1, side: 'cardB' }, minusTarget: { encounterIndex: 0, side: 'cardB' } },
];

const game = makeGame([
  { cardA: { card: { value: 15, name: 'Inventor' }, owner: 'A' }, cardB: { card: { value: 2, name: 'Void Mage' }, owner: 'B' }, signetHolder: null },
  { cardA: { card: { value: 9, name: 'Ambusher' }, owner: 'A' }, cardB: { card: { value: 3, name: 'Surgeon' }, owner: 'B' }, signetHolder: null },
]);

describe('AbilityStepper — Void Mage', () => {
  test('choosing a clear type then a card submits one exact legal choice', async () => {
    const onSubmit = vi.fn();
    render(<AbilityStepper game={game} choices={VOID_MAGE_CHOICES} cardValue={2} onSubmit={onSubmit} onCancel={vi.fn()} />);

    // Step 1: pick clear type.
    await userEvent.click(screen.getByRole('button', { name: /clear modifiers/i }));
    // Step 2: pick a card. Two "modifiers" cards are offered.
    const cards = screen.getAllByRole('button', { name: /encounter/i });
    await userEvent.click(cards[0]);
    // Confirm.
    await userEvent.click(screen.getByRole('button', { name: /^confirm$/i }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    // The submitted choice must be one of the "modifiers" choices for cardA encounter 0.
    const submitted = onSubmit.mock.calls[0][0];
    expect(submitted).toMatchObject({ type: 'void-mage', target: { encounterIndex: 0, side: 'cardA' }, clear: 'modifiers' });
  });

  test('step 2 only offers cards matching the chosen clear type', async () => {
    render(<AbilityStepper game={game} choices={VOID_MAGE_CHOICES} cardValue={2} onSubmit={vi.fn()} onCancel={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /clear ongoing tokens/i }));
    // Only one ongoingTokens choice exists (cardA encounter 0).
    expect(screen.getAllByRole('button', { name: /encounter/i })).toHaveLength(1);
  });

  test('Cancel never submits anything', async () => {
    const onSubmit = vi.fn();
    const onCancel = vi.fn();
    render(<AbilityStepper game={game} choices={VOID_MAGE_CHOICES} cardValue={2} onSubmit={onSubmit} onCancel={onCancel} />);
    await userEvent.click(screen.getByRole('button', { name: /^cancel$/i }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('AbilityStepper — Inventor', () => {
  test('step 2 excludes the step-1 card (distinct targets only)', async () => {
    const onSubmit = vi.fn();
    render(<AbilityStepper game={game} choices={INVENTOR_CHOICES} cardValue={15} onSubmit={onSubmit} onCancel={vi.fn()} />);

    // Step 1: choose the +3 on Inventor (enc 0 cardA).
    await userEvent.click(screen.getByRole('button', { name: /strengthen inventor/i }));
    // Step 2: two distinct -3 targets share plusTarget enc0cardA (enc1 cardA & cardB).
    const weaken = screen.getAllByRole('button', { name: /weaken/i });
    expect(weaken).toHaveLength(2);
    // Confirm choosing the first.
    await userEvent.click(weaken[0]);
    await userEvent.click(screen.getByRole('button', { name: /^confirm$/i }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    const submitted = onSubmit.mock.calls[0][0];
    expect(submitted).toMatchObject({ type: 'inventor', plusTarget: { encounterIndex: 0, side: 'cardA' }, minusTarget: { encounterIndex: 1, side: 'cardA' } });
  });
});

describe('AbilityStepper — Magistra', () => {
  test('picking a card to copy submits immediately', async () => {
    const onSubmit = vi.fn();
    const choices: AbilityChoice[] = [{ type: 'magistra', source: { encounterIndex: 0, side: 'cardA' } }];
    render(<AbilityStepper game={game} choices={choices} cardValue={14} onSubmit={onSubmit} onCancel={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /copy/i }));
    expect(onSubmit).toHaveBeenCalledWith(choices[0]);
  });
});