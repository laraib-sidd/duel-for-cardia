import { describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AbilityPrompt } from '../src/AbilityPrompt.js';
import type { AbilityChoice } from '@cardia/engine';
import type { FilteredGame } from '../src/GameBoard.js';

function encounter(loserValue: number, loserOwner: 'A' | 'B', loserName: string): FilteredGame['encounters'][number] {
  const winnerOwner: 'A' | 'B' = loserOwner === 'A' ? 'B' : 'A';
  const cardA = loserOwner === 'A' ? { card: { value: loserValue, name: loserName }, owner: 'A' as const } : { card: { value: 15, name: 'Inventor' }, owner: 'A' as const, modifiers: [] as number[] };
  const cardB = loserOwner === 'B' ? { card: { value: loserValue, name: loserName }, owner: 'B' as const } : { card: { value: 15, name: 'Inventor' }, owner: 'B' as const, modifiers: [] as number[] };
  return { cardA, cardB, signetHolder: winnerOwner };
}

function makeGame(encounters: FilteredGame['encounters']): FilteredGame {
  return {
    players: { A: { hand: [], deck: [], discard: [] }, B: { hand: [], deck: [], discard: [] } },
    encounters,
    winner: null,
  };
}

describe('AbilityPrompt renders the guided legal-choice stepper', () => {
  test('Void Mage (2): pick a clear type, then tap any active card, then confirm', async () => {
    const onPick = vi.fn();
    // Void Mage (B) is the loser; legal choices target active cards across the row.
    const game = makeGame([
      encounter(15, 'A', 'Inventor'),
      encounter(2, 'B', 'Void Mage'),
    ]);
    const choices: AbilityChoice[] = [
      { type: 'void-mage', target: { encounterIndex: 0, side: 'cardA' }, clear: 'modifiers' },
      { type: 'void-mage', target: { encounterIndex: 0, side: 'cardB' }, clear: 'modifiers' },
      { type: 'void-mage', target: { encounterIndex: 1, side: 'cardA' }, clear: 'ongoingTokens' },
    ];

    render(
      <AbilityPrompt
        slot="B"
        phase="awaitingAbilityChoice"
        game={game}
        legalChoices={choices}
        pendingPalaceGuardFaction={null}
        onChooseTarget={onPick}
        onRespond={vi.fn()}
      />,
    );

    // Step 1: the stepper surfaces the two clear types.
    await userEvent.click(screen.getByRole('button', { name: /clear modifiers/i }));

    // Step 2: two "modifiers" target cards are offered (enc0 cardA and enc0 cardB).
    const targets = screen.getAllByRole('button', { name: /encounter/i });
    expect(targets).toHaveLength(2);

    // Pick the second target (enc0 cardB) and confirm.
    await userEvent.click(targets[1]);
    await userEvent.click(screen.getByRole('button', { name: /^confirm$/i }));

    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenCalledWith({ type: 'void-mage', target: { encounterIndex: 0, side: 'cardB' }, clear: 'modifiers' });
  });
});