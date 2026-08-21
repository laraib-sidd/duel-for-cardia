import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { boot, type ColyseusTestServer } from '@colyseus/testing';
import appConfig from '../src/app-config.js';

function onceMessage<T>(client: { onMessage: (type: string, cb: (msg: T) => void) => void }, type: string): Promise<T> {
  return new Promise((resolve) => client.onMessage(type, resolve));
}

/** Resolves on the first message of `type` matching `predicate` — safer than onceMessage when multiple broadcasts fire in sequence. */
function waitForMatchingMessage<T>(
  client: { onMessage: (type: string, cb: (msg: T) => void) => void },
  type: string,
  predicate: (msg: T) => boolean,
): Promise<T> {
  return new Promise((resolve) => {
    client.onMessage(type, (msg) => {
      if (predicate(msg)) resolve(msg);
    });
  });
}

describe('MatchRoom', () => {
  let colyseus: ColyseusTestServer;

  beforeAll(async () => {
    colyseus = await boot(appConfig);
  });
  afterAll(async () => {
    await colyseus.shutdown();
  });
  beforeEach(async () => {
    await colyseus.cleanup();
  });

  test('a client that requests state gets its assigned slot and a filtered view (own hand full, opponent hidden)', async () => {
    const room = await colyseus.createRoom('match', {});
    const client = await colyseus.connectTo(room, {});

    const assignedSlot = onceMessage<{ slot: string }>(client, 'assignedSlot');
    const stateMsg = onceMessage<{ game: { players: { A: { hand: unknown[] }; B: { hand: unknown[] } } } }>(client, 'state');
    client.send('REQUEST_STATE', {});

    expect(await assignedSlot).toEqual({ slot: 'A' });
    const state = await stateMsg;
    expect(state.game.players.A.hand).toHaveLength(5); // own hand fully visible
    expect(state.game.players.B.hand).toEqual([null, null, null, null, null]); // opponent hand hidden

    await client.leave();
  });

  test('the second client to join is assigned slot B', async () => {
    const room = await colyseus.createRoom('match', {});
    const clientA = await colyseus.connectTo(room, {});
    const clientB = await colyseus.connectTo(room, {});

    const assignedB = onceMessage<{ slot: string }>(clientB, 'assignedSlot');
    clientB.send('REQUEST_STATE', {});
    expect(await assignedB).toEqual({ slot: 'B' });

    await clientA.leave();
    await clientB.leave();
  });

  test('a client cannot play a card on behalf of the other slot — the message is silently ignored', async () => {
    const room = await colyseus.createRoom('match', {});
    const clientA = await colyseus.connectTo(room, {});
    const clientB = await colyseus.connectTo(room, {});

    // Wrong slot: B tries to send PLAY_CARD_A. The machine should never receive it.
    clientB.send('PLAY_CARD_A', { handIndex: 0 });

    // Confirm the room is still waiting for a legitimate A submission by having A actually play,
    // then checking the round only completes once BOTH real slots have gone (not tested further
    // here — this test only needs to prove the mis-slotted message didn't advance anything).
    const stateMsg = onceMessage<{ value: unknown }>(clientA, 'state');
    clientA.send('REQUEST_STATE', {});
    const state = await stateMsg;
    expect(state.value).toEqual({ awaitingPlay: { playerA: 'waiting', playerB: 'waiting' } });

    await clientA.leave();
    await clientB.leave();
  });

  test('a full round played through both clients broadcasts the updated, correctly-filtered state to both', async () => {
    const room = await colyseus.createRoom('match', {});
    const clientA = await colyseus.connectTo(room, {});
    const clientB = await colyseus.connectTo(room, {});

    type StatePayload = { game: { encounters: unknown[]; players: { A: { hand: unknown[] }; B: { hand: unknown[] } } } };
    const stateAfterRound = waitForMatchingMessage<StatePayload>(clientA, 'state', (msg) => msg.game.encounters.length > 0);

    clientA.send('PLAY_CARD_A', { handIndex: 0 });
    clientB.send('PLAY_CARD_B', { handIndex: 0 });

    const stateA = await stateAfterRound;

    expect(stateA.game.encounters.length).toBeGreaterThan(0);
    expect(stateA.game.players.A.hand.every((c) => c !== null)).toBe(true); // A sees its own hand
    expect(stateA.game.players.B.hand.every((c) => c === null)).toBe(true); // A never sees B's hand

    await clientA.leave();
    await clientB.leave();
  });

  test('the state payload always includes pendingPalaceGuardFaction, so the client contract is stable regardless of what\'s in play', async () => {
    const room = await colyseus.createRoom('match', {});
    const client = await colyseus.connectTo(room, {});

    const stateMsg = onceMessage<{ pendingPalaceGuardFaction: unknown }>(client, 'state');
    client.send('REQUEST_STATE', {});

    const state = await stateMsg;
    expect(state).toHaveProperty('pendingPalaceGuardFaction');
    expect(state.pendingPalaceGuardFaction).toBeNull(); // nothing pending yet

    await client.leave();
  });

  test('the state payload carries a per-client presentation block with names', async () => {
    const room = await colyseus.createRoom('match', {});
    const client = await colyseus.connectTo(room, { displayName: 'Laraib' });

    const stateMsg = onceMessage<{ presentation: { A: { displayName: string }; B: { displayName: string }; mode: string } }>(client, 'state');
    client.send('REQUEST_STATE', {});
    const state = await stateMsg;

    expect(state).toHaveProperty('presentation');
    expect(state.presentation.mode).toBe('networked');
    expect(state.presentation.A).toMatchObject({ displayName: 'Laraib', isAi: false });
    expect(state.presentation.B).toMatchObject({ displayName: 'Waiting…', isAi: false });

    await client.leave();
  });

  test('an over-long client-supplied name is clamped server-side', async () => {
    const room = await colyseus.createRoom('match', {});
    const client = await colyseus.connectTo(room, { displayName: 'X'.repeat(40) });

    const stateMsg = onceMessage<{ presentation: { A: { displayName: string } } }>(client, 'state');
    client.send('REQUEST_STATE', {});
    const state = await stateMsg;

    expect(state.presentation.A.displayName).toHaveLength(18);

    await client.leave();
  });

  test('the streamed state advertises every shared wire key the UI reads', async () => {
    const room = await colyseus.createRoom('match', {});
    const client = await colyseus.connectTo(room, { displayName: 'Laraib' });

    const stateMsg = onceMessage<Record<string, unknown>>(client, 'state');
    client.send('REQUEST_STATE', {});
    const state = await stateMsg;

    // Shared keys must match the client's transport-parity contract (test/transport-parity.test.ts).
    for (const key of ['value', 'game', 'pendingPalaceGuardFaction', 'presentation', 'eventLog']) {
      expect(state, `missing wire key: ${key}`).toHaveProperty(key);
    }

    await client.leave();
  });
});
