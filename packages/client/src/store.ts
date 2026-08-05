import { create } from 'zustand';
import type { Faction, PlayerId } from '@cardia/engine';

export interface RoomStateSnapshot {
  value: unknown;
  game: unknown;
  pendingPalaceGuardFaction?: Faction | null;
}

export interface MatchStore {
  /** Mirrors the Colyseus room — server-authoritative, never mutated locally except via setRoomState. */
  slot: PlayerId | null;
  roomState: RoomStateSnapshot | null;

  /** UI-only, never sent to the server directly — cleared explicitly, not by every state update. */
  selectedCardIndex: number | null;

  setSlot: (slot: PlayerId) => void;
  setRoomState: (snapshot: RoomStateSnapshot) => void;
  selectCard: (index: number) => void;
  clearSelection: () => void;
  reset: () => void;
}

const initialState = {
  slot: null,
  roomState: null,
  selectedCardIndex: null,
} as const;

export const useMatchStore = create<MatchStore>((set) => ({
  ...initialState,
  setSlot: (slot) => set({ slot }),
  setRoomState: (snapshot) => set({ roomState: snapshot }),
  selectCard: (index) => set({ selectedCardIndex: index }),
  clearSelection: () => set({ selectedCardIndex: null }),
  reset: () => set({ ...initialState }),
}));
