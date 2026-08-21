import { Room, type Client } from '@colyseus/core';
import { createActor, type Actor } from 'xstate';
import { createMatchMachine, newMatchState, currentLegalChoices, type GameState, type PlayerId } from '@cardia/engine';

type MatchActor = Actor<ReturnType<typeof createMatchMachine>>;

const MAX_NAME_LENGTH = 18;

interface SidePresentation {
  displayName: string;
  isAi: boolean;
  epithet?: string;
  difficulty?: string;
  accent?: string;
}

interface MatchPresentation {
  A: SidePresentation;
  B: SidePresentation;
  mode: 'networked';
}

/** The server sanitizes names itself — a client can send anything over a WebSocket. */
function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Player';
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME_LENGTH);
  return cleaned.length > 0 ? cleaned : 'Player';
}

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

function sidePresentation(slot: PlayerId, names: Record<string, string>, playerSlots: Record<string, PlayerId>, isSlotJoined: boolean) {
  if (!isSlotJoined) {
    return { displayName: 'Waiting…', isAi: false };
  }
  const session = Object.entries(playerSlots).find(([, s]) => s === slot)?.[0];
  return {
    displayName: session ? names[session] ?? 'Player' : 'Player',
    isAi: false,
  };
}

export function buildStatePayload(
  slot: PlayerId,
  snapshot: ReturnType<MatchActor['getSnapshot']>,
  names: Record<string, string>,
  playerSlots: Record<string, PlayerId>,
) {
  const value = snapshot.value;
  const presentation: MatchPresentation = {
    A: sidePresentation('A', names, playerSlots, Object.values(playerSlots).includes('A')),
    B: sidePresentation('B', names, playerSlots, Object.values(playerSlots).includes('B')),
    mode: 'networked',
  };
  return {
    value,
    game: filteredViewFor(slot, snapshot.context.game),
    pendingPalaceGuardFaction: snapshot.context.pendingPalaceGuardFaction,
    presentation,
    eventLog: snapshot.context.eventLog,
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
  playerNames: Record<string, string> = {};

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

  onJoin(client: Client, options: { displayName?: unknown } = {}) {
    const slot: PlayerId = Object.values(this.playerSlots).includes('A') ? 'B' : 'A';
    this.playerSlots[client.sessionId] = slot;
    this.playerNames[client.sessionId] = sanitizeName(options?.displayName);
  }

  sendStateTo(client: Client) {
    const slot = this.playerSlots[client.sessionId];
    if (!slot) return;
    client.send('assignedSlot', { slot });
    client.send('state', buildStatePayload(slot, this.actor.getSnapshot(), this.playerNames, this.playerSlots));
  }

  broadcastState() {
    const snapshot = this.actor.getSnapshot();
    for (const client of this.clients) {
      const slot = this.playerSlots[client.sessionId];
      if (!slot) continue;
      client.send('state', buildStatePayload(slot, snapshot, this.playerNames, this.playerSlots));
    }
  }
}
