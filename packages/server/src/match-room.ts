import { Room, type Client } from '@colyseus/core';
import { createActor, type Actor } from 'xstate';
import { createMatchMachine, newMatchState, currentLegalChoices, type GameState, type PlayerId } from '@cardia/engine';

type MatchActor = Actor<ReturnType<typeof createMatchMachine>>;

/** What a given player is allowed to see: their own hand in full, the opponent's as backs only (nulled out). */
function filteredViewFor(slot: PlayerId, game: GameState) {
  const opponent: PlayerId = slot === 'A' ? 'B' : 'A';
  return {
    ...game,
    players: {
      ...game.players,
      [opponent]: { ...game.players[opponent], hand: game.players[opponent].hand.map(() => null) },
    },
  };
}

function statePayloadFor(slot: PlayerId, snapshot: ReturnType<MatchActor['getSnapshot']>) {
  const value = snapshot.value;
  return {
    value,
    game: filteredViewFor(slot, snapshot.context.game),
    pendingPalaceGuardFaction: snapshot.context.pendingPalaceGuardFaction,
    legalChoices:
      value === 'awaitingAbilityChoice'
        ? currentLegalChoices(snapshot.context.game, snapshot.context.game.encounters.length - 1)
        : undefined,
  };
}

export class MatchRoom extends Room {
  maxClients = 2;
  actor!: MatchActor;
  playerSlots: Record<string, PlayerId> = {};

  onCreate() {
    this.actor = createActor(createMatchMachine(newMatchState()));
    this.actor.subscribe(() => this.broadcastState());
    this.actor.start();

    this.onMessage('REQUEST_STATE', (client) => this.sendStateTo(client));

    this.onMessage('PLAY_CARD_A', (client, message: { handIndex: number }) => {
      if (this.playerSlots[client.sessionId] !== 'A') return;
      this.actor.send({ type: 'PLAY_CARD_A', handIndex: message.handIndex });
    });
    this.onMessage('PLAY_CARD_B', (client, message: { handIndex: number }) => {
      if (this.playerSlots[client.sessionId] !== 'B') return;
      this.actor.send({ type: 'PLAY_CARD_B', handIndex: message.handIndex });
    });
    this.onMessage('CHOOSE_TARGET', (_client, message: { payload: unknown }) => {
      this.actor.send({ type: 'CHOOSE_TARGET', payload: message.payload } as never);
    });
    this.onMessage('RESPOND', (_client, message: { payload: { discardsHandIndex: number | null } }) => {
      this.actor.send({ type: 'RESPOND', payload: message.payload });
    });
  }

  onJoin(client: Client) {
    const slot: PlayerId = Object.values(this.playerSlots).includes('A') ? 'B' : 'A';
    this.playerSlots[client.sessionId] = slot;
  }

  sendStateTo(client: Client) {
    const slot = this.playerSlots[client.sessionId];
    if (!slot) return;
    client.send('assignedSlot', { slot });
    client.send('state', statePayloadFor(slot, this.actor.getSnapshot()));
  }

  broadcastState() {
    const snapshot = this.actor.getSnapshot();
    for (const client of this.clients) {
      const slot = this.playerSlots[client.sessionId];
      if (!slot) continue;
      client.send('state', statePayloadFor(slot, snapshot));
    }
  }
}
