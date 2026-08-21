import { create } from 'zustand';
import type { Faction, PlayerId, AbilityChoice } from '@cardia/engine';

export interface RoomStateSnapshot {
  value: unknown;
  game: unknown;
  pendingPalaceGuardFaction?: Faction | null;
  /** Engine-computed legal choices for the current ability request (when in awaitingAbilityChoice). */
  legalChoices?: AbilityChoice[];
}

export interface MatchStore {
  /** Which transport this match runs over: Colyseus WebSocket, or fully in-browser (AI opponent). */
  mode: 'networked' | 'local';

  /** Mirrors the Colyseus room — server-authoritative, never mutated locally except via setRoomState. */
  slot: PlayerId | null;
  roomState: RoomStateSnapshot | null;

  /** UI-only, never sent to the server directly — cleared explicitly, not by every state update. */
  selectedCardIndex: number | null;

  setMode: (mode: 'networked' | 'local') => void;
  setSlot: (slot: PlayerId) => void;
  setRoomState: (snapshot: RoomStateSnapshot) => void;
  selectCard: (index: number) => void;
  clearSelection: () => void;
  reset: () => void;
}

const initialState = {
  mode: 'networked',
  slot: null,
  roomState: null,
  selectedCardIndex: null,
} as const;

export const useMatchStore = create<MatchStore>((set) => ({
  ...initialState,
  setMode: (mode) => set({ mode }),
  setSlot: (slot) => set({ slot }),
  setRoomState: (snapshot) => set({ roomState: snapshot }),
  selectCard: (index) => set({ selectedCardIndex: index }),
  clearSelection: () => set({ selectedCardIndex: null }),
  reset: () => set({ ...initialState }),
}));
