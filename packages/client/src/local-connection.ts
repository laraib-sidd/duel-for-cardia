import type { PlayerId } from '@cardia/engine';
import type { PlayerProfile } from './profile.js';
import {
  startLocalMatch,
  stopLocalMatch,
  playCard as localPlayCard,
  chooseTarget as localChooseTarget,
  respond as localRespond,
} from './local-match.js';

/**
 * Local/offline backend. Mirrors `connection.ts`'s exact exported function
 * signatures (playCard, chooseTarget, respond) but drives the in-process
 * XState actor directly instead of `room.send(...)` over a WebSocket. Lets
 * App.tsx swap between "networked" and "local" with minimal branching.
 */

/** Start a local human-vs-AI match for the given profile. Returns undefined (no room id — nothing to share). */
export function startLocal(profile: PlayerProfile): void {
  startLocalMatch(profile);
}

/** Start a fresh local match (same as startLocal — used by the Rematch button). */
export function rematch(profile: PlayerProfile): void {
  startLocalMatch(profile);
}

/** Leave the current local match and return to the lobby. */
export function exitToLobby(): void {
  stopLocalMatch();
}

export function playCard(slot: PlayerId, handIndex: number): void {
  localPlayCard(slot, handIndex);
}

export function chooseTarget(payload: unknown): void {
  localChooseTarget(payload);
}

export function respond(discardsHandIndex: number | null): void {
  localRespond(discardsHandIndex);
}
