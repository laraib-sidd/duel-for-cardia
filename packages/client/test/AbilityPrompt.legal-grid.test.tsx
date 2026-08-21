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

describe('AbilityPrompt renders engine legal-choice grid', () => {
  test('Void Mage (2): tap any active card, not just encounter 0', async () => {
    const onPick = vi.fn();
    // Void Mage (B) is the loser in encounter 1; legal choices target active cards.
    const game = makeGame([
      encounter(15, 'A', 'Inventor'),
      encounter(2, 'B', 'Void Mage'),
    ]);
    const choices: AbilityChoice[] = [
      { type: 'void-mage', target: { encounterIndex: 0, side: 'cardA' }, clear: 'modifiers' },
      { type: 'void-mage', target: { encounterIndex: 0, side: 'cardB' }, clear: 'ongoingTokens' },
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

    // The grid yields 2 tappable clear options (cardA / cardB targets).
    const buttons = screen.getAllByRole('button', { name: /clear/i });
    expect(buttons).toHaveLength(2);
    await userEvent.click(buttons[1]);
    expect(onPick).toHaveBeenCalledWith(choices[1]);
  });
});