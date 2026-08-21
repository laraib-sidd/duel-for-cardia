import { influenceOf } from './encounter.js';
import type { EncounterSlot, GameState, PlayedCard, PlayerId } from './types.js';

/**
 * Central encounter settlement/reconciliation.
 *
 * Every mutation that can change influence, ongoing tokens, or removals must be
 * followed by re-settling the affected encounters THROUGH these functions, so
 * signet placement always agrees with the current card state. Settlement never
 * triggers abilities — a passive influence change only moves signets.
 */

export const MEDIATOR_TOKEN = 'mediator-forced-tie';
export const JUDGE_TOKEN = 'judge-wins-ties';
export const TREASURER_TOKEN = 'treasurer-active';

/** True if a played card currently carries the given ongoing token. */
export function hasToken(played: PlayedCard, token: string): boolean {
  return (played.ongoingTokens ?? []).includes(token);
}

/**
 * Decide who currently owns the signet(s) of this encounter, given influence and
 * ongoing tokens. Returns:
 *  - PlayerId when one side wins;
 *  - null on a plain tie;
 *  - null when a Mediator forces a tie;
 *  - 'A'/'B' when a Judge claims a tied encounter (or both judges cancel to null).
 */
export function winnerOf(slot: EncounterSlot): PlayerId | null {
  const a = influenceOf(slot.cardA);
  const b = influenceOf(slot.cardB);
  const aMediator = hasToken(slot.cardA, MEDIATOR_TOKEN);
  const bMediator = hasToken(slot.cardB, MEDIATOR_TOKEN);
  const aJudge = hasToken(slot.cardA, JUDGE_TOKEN);
  const bJudge = hasToken(slot.cardB, JUDGE_TOKEN);

  // A Mediator on either side forces this encounter to be a tie (signet returns/shifts off).
  if (aMediator || bMediator) return null;

  if (a > b) return 'A';
  if (b > a) return 'B';

  // Natural tie — a Judge may claim it.
  if (aJudge && bJudge) return null;
  if (aJudge) return 'A';
  if (bJudge) return 'B';
  return null;
}

export interface SettlementChange {
  encounterIndex: number;
  before: EncounterSlot;
  after: EncounterSlot;
  reason: string;
}

export interface SettlementResult {
  game: GameState;
  changes: SettlementChange[];
}

/** Reconcile a single encounter slot. No-op when the slot is removed or already correct. */
export function settleEncounter(game: GameState, encounterIndex: number, reason: string): SettlementResult {
  const slot = game.encounters[encounterIndex];
  if (!slot || slot.discarded || slot.reclaimedBy) return { game, changes: [] };

  const holder = winnerOf(slot);
  if (holder === slot.signetHolder) return { game, changes: [] };

  const after: EncounterSlot = { ...slot, signetHolder: holder };
  const encounters = game.encounters.map((s, i) => (i === encounterIndex ? after : s));
  return {
    game: { ...game, encounters },
    changes: [{ encounterIndex, before: slot, after, reason }],
  };
}

/** Reconcile every non-removed encounter, in index order. */
export function settleAllEncounters(game: GameState, reason: string): SettlementResult {
  let current = game;
  const changes: SettlementChange[] = [];
  game.encounters.forEach((_, i) => {
    const res = settleEncounter(current, i, reason);
    if (res.changes.length) {
      current = res.game;
      changes.push(...res.changes);
    }
  });
  return { game: current, changes };
}