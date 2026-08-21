import { describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AbilityPrompt } from '../src/AbilityPrompt.js';
import type { FilteredGame } from '../src/GameBoard.js';

function encounterWith(loserValue: number, loserOwner: 'A' | 'B', loserName: string) {
  const winnerOwner = loserOwner === 'A' ? 'B' : 'A';
  return {
    cardA: loserOwner === 'A' ? { card: { value: loserValue, name: loserName }, owner: 'A' as const } : { card: { value: 15, name: 'Inventor' }, owner: 'A' as const },
    cardB: loserOwner === 'B' ? { card: { value: loserValue, name: loserName }, owner: 'B' as const } : { card: { value: 15, name: 'Inventor' }, owner: 'B' as const },
    signetHolder: winnerOwner,
  };
}

function makeGame(encounters: FilteredGame['encounters']): FilteredGame {
  return {
    players: { A: { hand: [], deck: [], discard: [] }, B: { hand: [], deck: [], discard: [] } },
    encounters,
    winner: null,
  };
}

describe('AbilityPrompt', () => {
  test('renders nothing when the phase has no pending ability', () => {
    const { container } = render(
      <AbilityPrompt
        slot="A"
        phase="awaitingPlay"
        game={makeGame([encounterWith(9, 'A', 'Ambusher')])}
        pendingPalaceGuardFaction={null}
        onChooseTarget={vi.fn()}
        onRespond={vi.fn()}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  test('renders nothing for the player whose card did NOT lose (not their choice to make)', () => {
    const { container } = render(
      <AbilityPrompt
        slot="B"
        phase="awaitingAbilityChoice"
        game={makeGame([encounterWith(9, 'A', 'Ambusher')])}
        pendingPalaceGuardFaction={null}
        onChooseTarget={vi.fn()}
        onRespond={vi.fn()}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  test('Ambusher (9): shows a faction picker to the losing player, submits typed ambusher choice', async () => {
    const onChooseTarget = vi.fn();
    render(
      <AbilityPrompt
        slot="A"
        phase="awaitingAbilityChoice"
        game={makeGame([encounterWith(9, 'A', 'Ambusher')])}
        pendingPalaceGuardFaction={null}
        onChooseTarget={onChooseTarget}
        onRespond={vi.fn()}
      />,
    );

    await userEvent.selectOptions(screen.getByLabelText(/choose a faction/i), 'Guild');
    await userEvent.click(screen.getByRole('button', { name: /confirm/i }));

    expect(onChooseTarget).toHaveBeenCalledWith({ type: 'ambusher', faction: 'Guild' });
  });

  test("Palace Guard (7) step 1: the losing player picks a faction (typed palace-guard-faction)", async () => {
    const onChooseTarget = vi.fn();
    render(
      <AbilityPrompt
        slot="B"
        phase="awaitingAbilityChoice"
        game={makeGame([encounterWith(7, 'B', 'Palace Guard')])}
        pendingPalaceGuardFaction={null}
        onChooseTarget={onChooseTarget}
        onRespond={vi.fn()}
      />,
    );

    await userEvent.selectOptions(screen.getByLabelText(/choose a faction/i), 'Dynasty');
    await userEvent.click(screen.getByRole('button', { name: /pick faction/i }));

    expect(onChooseTarget).toHaveBeenCalledWith({ type: 'palace-guard-faction', faction: 'Dynasty' });
  });

  test('Palace Guard (7) step 2: the OPPONENT of the loser sees the discard-or-decline prompt', async () => {
    const onRespond = vi.fn();
    render(
      <AbilityPrompt
        slot="A"
        phase="awaitingOpponentResponse"
        game={makeGame([encounterWith(7, 'B', 'Palace Guard')])}
        pendingPalaceGuardFaction="Guild"
        ownHandForResponse={[{ value: 3, name: 'Surgeon', faction: 'Guild' }, { value: 8, name: 'Judge', faction: 'Dynasty' }]}
        onChooseTarget={vi.fn()}
        onRespond={onRespond}
      />,
    );

    expect(screen.getByText(/Guild/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /discard surgeon/i }));

    expect(onRespond).toHaveBeenCalledWith(0);
  });

  test('Palace Guard (7) step 2: declining calls onRespond(null)', async () => {
    const onRespond = vi.fn();
    render(
      <AbilityPrompt
        slot="A"
        phase="awaitingOpponentResponse"
        game={makeGame([encounterWith(7, 'B', 'Palace Guard')])}
        pendingPalaceGuardFaction="Guild"
        ownHandForResponse={[{ value: 8, name: 'Judge', faction: 'Dynasty' }]}
        onChooseTarget={vi.fn()}
        onRespond={onRespond}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: /decline/i }));

    expect(onRespond).toHaveBeenCalledWith(null);
  });

  test('Void Mage (2) without legalChoices does NOT submit a guessed target (safe waiting state)', async () => {
    // Regression: the old fallback submitted a hardcoded encounterIndex 0 payload.
    // With no engine legalChoices, the UI must refuse to guess and never call onChooseTarget.
    const onChooseTarget = vi.fn();
    render(
      <AbilityPrompt
        slot="A"
        phase="awaitingAbilityChoice"
        game={makeGame([encounterWith(2, 'A', 'Void Mage')])}
        pendingPalaceGuardFaction={null}
        onChooseTarget={onChooseTarget}
        onRespond={vi.fn()}
      />,
    );

    expect(screen.queryByRole('button', { name: /confirm/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/clear/i)).not.toBeInTheDocument();
    expect(screen.getByText(/waiting for legal choices/i)).toBeInTheDocument();
    expect(onChooseTarget).not.toHaveBeenCalled();
  });

  test('Swamp Guardian (13): lists other past encounters where the losing player has a card, picks one (typed)', async () => {
    const onChooseTarget = vi.fn();
    const pastEncounter = {
      cardA: { card: { value: 9, name: 'Ambusher' }, owner: 'A' as const },
      cardB: { card: { value: 3, name: 'Surgeon' }, owner: 'B' as const },
      signetHolder: 'A' as const,
    };
    const currentEncounterFixture = encounterWith(13, 'A', 'Swamp Guardian');

    render(
      <AbilityPrompt
        slot="A"
        phase="awaitingAbilityChoice"
        game={makeGame([pastEncounter, currentEncounterFixture])}
        pendingPalaceGuardFaction={null}
        onChooseTarget={onChooseTarget}
        onRespond={vi.fn()}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: /reclaim ambusher/i }));

    expect(onChooseTarget).toHaveBeenCalledWith({ type: 'swamp-guardian', targetEncounterIndex: 0 });
  });

  test("Magistra (14): lists eligible instant abilities among the player's own played cards, picks one (typed)", async () => {
    const onChooseTarget = vi.fn();
    const pastEncounter = {
      cardA: { card: { value: 16, name: 'Djinn' }, owner: 'A' as const },
      cardB: { card: { value: 1, name: 'Hired Blade' }, owner: 'B' as const },
      signetHolder: 'A' as const,
    };
    render(
      <AbilityPrompt
        slot="A"
        phase="awaitingAbilityChoice"
        game={makeGame([pastEncounter, encounterWith(14, 'A', 'Magistra')])}
        pendingPalaceGuardFaction={null}
        onChooseTarget={onChooseTarget}
        onRespond={vi.fn()}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: /copy djinn/i }));

    expect(onChooseTarget).toHaveBeenCalledWith({ type: 'magistra', source: { encounterIndex: 0, side: 'cardA' } });
  });

  test('Inventor (15) without legalChoices does NOT submit a guessed target (safe waiting state)', async () => {
    // Regression: the old fallback submitted hardcoded encounter 0 / cardA / cardB.
    // The distinct +3/-3 flow is engine-legal; without legalChoices the UI must refuse.
    const onChooseTarget = vi.fn();
    render(
      <AbilityPrompt
        slot="A"
        phase="awaitingAbilityChoice"
        game={makeGame([encounterWith(15, 'A', 'Inventor')])}
        pendingPalaceGuardFaction={null}
        onChooseTarget={onChooseTarget}
        onRespond={vi.fn()}
      />,
    );

    expect(screen.queryByRole('button', { name: /confirm/i })).not.toBeInTheDocument();
    expect(screen.getByText(/waiting for legal choices/i)).toBeInTheDocument();
    expect(onChooseTarget).not.toHaveBeenCalled();
  });
});