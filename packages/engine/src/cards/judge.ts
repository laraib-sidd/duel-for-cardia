import type { AbilityResolver, EncounterSlot, PlayedCard } from '../types.js';

const JUDGE_TOKEN = 'judge-wins-ties';

/**
 * Judge (8): ongoing — "You win all tied encounters (including upcoming ones)."
 * Judge activates like any other card: only when it LOSES the current encounter
 * outright (ties skip Phase 2 entirely, per the general rules — Judge does not
 * activate off its own tie). Per the rulebook's worked example (p.7): activating
 * places the ongoing token AND immediately claims every already-tied PAST
 * encounter for this player. The current (losing) encounter itself is untouched.
 * Future ties are handled separately by reevaluateWithJudges.
 */
export const judgeResolver: AbilityResolver = (state, { encounterIndex, loser }) => {
  const slot = state.encounters[encounterIndex];
  const loserSide: 'cardA' | 'cardB' = slot.cardA === loser ? 'cardA' : 'cardB';
  const updatedLoser = { ...loser, ongoingTokens: [...(loser.ongoingTokens ?? []), JUDGE_TOKEN] };
  const updatedCurrentSlot: EncounterSlot = { ...slot, [loserSide]: updatedLoser };

  const encounters = state.encounters.map((s, i) => {
    if (i === encounterIndex) return updatedCurrentSlot;
    if (i < encounterIndex && s.signetHolder === null) return { ...s, signetHolder: loser.owner };
    return s;
  });

  return { ...state, encounters };
};

function hasActiveJudge(card: PlayedCard): boolean {
  return (card.ongoingTokens ?? []).includes(JUDGE_TOKEN);
}

/**
 * Reapplies Judge's "win all ties" rule to an already-resolved slot. If both
 * sides have an active Judge, neither signet is awarded (each wins their "own"
 * tie, netting to no signet either way — per rulebook clarification).
 */
export function reevaluateWithJudges(slot: EncounterSlot): EncounterSlot {
  if (slot.signetHolder !== null) return slot; // not a tie, Judge doesn't apply

  const aHasJudge = hasActiveJudge(slot.cardA);
  const bHasJudge = hasActiveJudge(slot.cardB);

  if (aHasJudge && bHasJudge) return slot;
  if (aHasJudge) return { ...slot, signetHolder: 'A' };
  if (bHasJudge) return { ...slot, signetHolder: 'B' };
  return slot;
}
