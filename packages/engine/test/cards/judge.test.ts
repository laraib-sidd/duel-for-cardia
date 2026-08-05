import { describe, expect, test } from 'vitest';
import { resolveEncounter } from '../../src/encounter.js';
import { activatePhase2 } from '../../src/ability.js';
import { judgeResolver, reevaluateWithJudges } from '../../src/cards/judge.js';
import type { GameState, PlayedCard } from '../../src/types.js';

function makeState(encounters: GameState['encounters']): GameState {
  return {
    players: { A: { hand: [], deck: [], discard: [] }, B: { hand: [], deck: [], discard: [] } },
    encounters,
    winner: null,
  };
}

describe('Judge (8): ongoing — "You win all tied encounters, including upcoming ones."', () => {
  test('rulebook example (p.7): Judge loses outright to a higher card, then retroactively claims already-tied past encounters', () => {
    // Two earlier encounters ended in ties for this player.
    const pastTie1 = resolveEncounter(
      { card: { value: 4, name: 'Mediator' }, owner: 'A', modifiers: [] },
      { card: { value: 4, name: 'Surgeon' }, owner: 'B', modifiers: [] },
    );
    const pastTie2 = resolveEncounter(
      { card: { value: 6, name: 'Fortune Teller' }, owner: 'A', modifiers: [] },
      { card: { value: 6, name: 'Ambusher' }, owner: 'B', modifiers: [] },
    );
    expect(pastTie1.signetHolder).toBeNull();
    expect(pastTie2.signetHolder).toBeNull();

    // Judge (A, value 8) loses outright to Clockmaker (B, value 11) — this is what activates it.
    const judge: PlayedCard = { card: { value: 8, name: 'Judge' }, owner: 'A', modifiers: [] };
    const clockmaker: PlayedCard = { card: { value: 11, name: 'Clockmaker' }, owner: 'B', modifiers: [] };
    const currentSlot = resolveEncounter(judge, clockmaker);
    expect(currentSlot.signetHolder).toBe('B');

    const state = makeState([pastTie1, pastTie2, currentSlot]);
    const result = activatePhase2(state, { 8: judgeResolver });

    expect(result.encounters[0].signetHolder).toBe('A'); // past tie 1, retroactively claimed
    expect(result.encounters[1].signetHolder).toBe('A'); // past tie 2, retroactively claimed
    expect(result.encounters[2].signetHolder).toBe('B'); // the current (losing) encounter is untouched
    expect(result.encounters[2].cardA.ongoingTokens).toContain('judge-wins-ties');
  });

  test('a future tied encounter is also won by the active Judge, applied via reevaluateWithJudges', () => {
    const judgeA: PlayedCard = { card: { value: 8, name: 'Judge' }, owner: 'A', modifiers: [], ongoingTokens: ['judge-wins-ties'] };
    const cardB: PlayedCard = { card: { value: 8, name: 'Ambusher' }, owner: 'B', modifiers: [] };
    const slot = resolveEncounter(judgeA, cardB); // tie on value alone

    const result = reevaluateWithJudges(slot);

    expect(result.signetHolder).toBe('A');
  });

  test('if both players have an active Judge, both win their own tied encounters (no signet either way)', () => {
    const judgeA: PlayedCard = { card: { value: 3, name: 'Surgeon' }, owner: 'A', modifiers: [], ongoingTokens: ['judge-wins-ties'] };
    const judgeB: PlayedCard = { card: { value: 3, name: 'Surgeon' }, owner: 'B', modifiers: [], ongoingTokens: ['judge-wins-ties'] };
    const slot = resolveEncounter(judgeA, judgeB); // tie, both have active Judge

    const result = reevaluateWithJudges(slot);

    expect(result.signetHolder).toBeNull();
  });
});
