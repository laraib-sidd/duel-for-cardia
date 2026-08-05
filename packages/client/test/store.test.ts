import { beforeEach, describe, expect, test } from 'vitest';
import { useMatchStore } from '../src/store.js';

describe('useMatchStore', () => {
  beforeEach(() => {
    useMatchStore.getState().reset();
  });

  test('starts with no slot, no room state, and nothing selected', () => {
    const state = useMatchStore.getState();
    expect(state.slot).toBeNull();
    expect(state.roomState).toBeNull();
    expect(state.selectedCardIndex).toBeNull();
  });

  test('setSlot records the assigned player slot', () => {
    useMatchStore.getState().setSlot('A');
    expect(useMatchStore.getState().slot).toBe('A');
  });

  test('setRoomState mirrors the server-authoritative snapshot verbatim', () => {
    const snapshot = { value: 'awaitingPlay', game: { winner: null } };
    useMatchStore.getState().setRoomState(snapshot);
    expect(useMatchStore.getState().roomState).toEqual(snapshot);
  });

  test('selectCard sets the UI-only selected index, independent of room state', () => {
    useMatchStore.getState().selectCard(2);
    expect(useMatchStore.getState().selectedCardIndex).toBe(2);
  });

  test('clearSelection resets the selected card back to null', () => {
    useMatchStore.getState().selectCard(2);
    useMatchStore.getState().clearSelection();
    expect(useMatchStore.getState().selectedCardIndex).toBeNull();
  });

  test('setRoomState does not clear an in-progress card selection', () => {
    useMatchStore.getState().selectCard(1);
    useMatchStore.getState().setRoomState({ value: 'awaitingPlay', game: { winner: null } });
    expect(useMatchStore.getState().selectedCardIndex).toBe(1);
  });
});
