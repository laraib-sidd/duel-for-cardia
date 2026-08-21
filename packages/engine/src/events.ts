import type { Card, PlayerId } from './types.js';

/**
 * Causal event log — a lightweight, player-facing narration of what happened
 * and why. Lives in MatchContext (NOT GameState) so it never touches resolver
 * signatures. The signet-moved entries come from `settleAllEncounters().changes`
 * (already computed — never recompute them here).
 */
export type GameEvent =
  | { type: 'card-played'; round: number; owner: PlayerId; card: Card }
  | {
      type: 'encounter-resolved';
      round: number;
      winner: PlayerId | null;
      influence: {
        A: { base: number; modifiers: number[]; total: number };
        B: { base: number; modifiers: number[]; total: number };
      };
      forcedTie: boolean;
    }
  | { type: 'ability-triggered'; round: number; owner: PlayerId; card: Card; summary: string }
  | {
      type: 'signet-moved';
      round: number;
      encounterIndex: number;
      from: PlayerId | null;
      to: PlayerId | null;
      reason: string;
    }
  | { type: 'card-removed'; round: number; encounterIndex: number; kind: 'discarded' | 'reclaimed'; owner: PlayerId }
  | { type: 'game-over'; winner: PlayerId | 'draw' };