import { Client } from '@colyseus/sdk';
import type { PlayerId } from '@cardia/engine';
import { useMatchStore, type RoomStateSnapshot } from './store.js';
import { resolveServerUrl } from './resolveServerUrl.js';

const SERVER_URL = resolveServerUrl(window.location.hostname, import.meta.env.VITE_SERVER_URL);

let client: Client | null = null;
let room: Awaited<ReturnType<Client['joinOrCreate']>> | null = null;

function wireRoom(joined: NonNullable<typeof room>) {
  room = joined;
  joined.onMessage('assignedSlot', (msg: { slot: PlayerId }) => useMatchStore.getState().setSlot(msg.slot));
  joined.onMessage('state', (msg: RoomStateSnapshot) => useMatchStore.getState().setRoomState(msg));
  joined.send('REQUEST_STATE', {});
}

export async function createMatch(displayName: string): Promise<string> {
  client = new Client(SERVER_URL);
  const joined = await client.create('match', { displayName });
  wireRoom(joined);
  return joined.roomId;
}

export async function joinMatch(roomId: string, displayName: string): Promise<void> {
  client = new Client(SERVER_URL);
  const joined = await client.joinById(roomId, { displayName });
  wireRoom(joined);
}

export function playCard(slot: PlayerId, handIndex: number): void {
  room?.send(slot === 'A' ? 'PLAY_CARD_A' : 'PLAY_CARD_B', { handIndex });
}

export function chooseTarget(payload: unknown): void {
  room?.send('CHOOSE_TARGET', { payload });
}

export function respond(discardsHandIndex: number | null): void {
  room?.send('RESPOND', { payload: { discardsHandIndex } });
}
