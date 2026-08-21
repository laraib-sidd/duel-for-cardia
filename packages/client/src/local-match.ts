import { createActor, type Actor } from 'xstate';
import { AiOpponent, createMatchMachine, newMatchState, PERSONALITIES, SKILLS } from '@cardia/engine';
import { currentLegalChoices } from '@cardia/engine';
import type { PlayerId } from '@cardia/engine';
import { useMatchStore, type RoomStateSnapshot } from './store.js';
import { aiById, type PlayerProfile } from './profile.js';

type MatchActor = Actor<ReturnType<typeof createMatchMachine>>;

/** In local mode the human is always slot A; the AI drives slot B. */
const HUMAN_SLOT: PlayerId = 'A';
const AI_SLOT: PlayerId = 'B';

let actor: MatchActor | null = null;
let ai: AiOpponent | null = null;
let presentation: ReturnType<typeof buildPresentation> | null = null;

function buildPresentation(profile: PlayerProfile) {
  const identity = aiById(profile.aiId);
  return {
    A: { displayName: profile.displayName, isAi: false },
    B: {
      displayName: identity.name,
      isAi: true,
      epithet: identity.epithet,
      difficulty: profile.difficulty,
      accent: identity.accent,
    },
    mode: 'local' as const,
  };
}

/**
 * Same per-slot filtering the server applies in match-room.ts (filteredViewFor):
 * the human sees their own full hand and the AI's hand as card backs.
 */
function filteredViewFor(slot: PlayerId) {
  const game = actor!.getSnapshot().context.game;
  const opponent: PlayerId = slot === 'A' ? 'B' : 'A';
  return {
    ...game,
    players: {
      ...game.players,
      [opponent]: { ...game.players[opponent], hand: game.players[opponent].hand.map(() => null) },
    },
  };
}

function publish() {
  if (!actor) return;
  const snapshot = actor.getSnapshot();
  const value = snapshot.value;
  const roomState: RoomStateSnapshot = {
    value,
    game: filteredViewFor(HUMAN_SLOT),
    pendingPalaceGuardFaction: snapshot.context.pendingPalaceGuardFaction,
    presentation: presentation ?? undefined,
    eventLog: snapshot.context.eventLog,
  };
  // When an ability needs a choice, expose the engine's legal options so the UI
  // renders the real target set instead of hardcoding indices.
  if (value === 'awaitingAbilityChoice') {
    roomState.legalChoices = currentLegalChoices(snapshot.context.game, snapshot.context.game.encounters.length - 1);
  }
  useMatchStore.getState().setRoomState(roomState);
}

/**
 * Let the AI act until it yields back to the human or the game ends, then
 * publish the fresh state. Called from the top level (after a human action),
 * NEVER from inside the xstate subscription: sending from within a subscribe
 * callback gets buffered by XState and reads stale — which would spin forever.
 */
function drive() {
  if (!actor || !ai) return;
  let guard = 0;
  while (ai.step(actor) && guard < 1000) {
    guard++;
  }
  if (guard >= 1000) {
    // Practically unreachable; guards the drive loop against a pathological state.
    console.error('[local-match] drive() hit safety cap');
  }
  publish();
}

/** Start a fresh local match: in-process actor + AI for slot B, zero WebSocket. */
export function startLocalMatch(profile: PlayerProfile): void {
  stopLocalMatch();
  actor = createActor(createMatchMachine(newMatchState()));
  // The AI uses the profile's personality (Morrow/Veyra/Orrin) and difficulty (skill).
  ai = new AiOpponent(AI_SLOT, PERSONALITIES[profile.aiId] ?? PERSONALITIES.morrow, SKILLS[profile.difficulty]);
  presentation = buildPresentation(profile);
  // Subscription only keeps the store in sync — it never drives, to avoid nested sends.
  actor.subscribe(publish);
  actor.start();
  useMatchStore.getState().setMode('local');
  useMatchStore.getState().setSlot(HUMAN_SLOT);
  drive(); // let the AI take its turn if it starts first (it won't for slot B); publish initial view
}

/** The human (slot A) plays a card from their hand. Mirrors connection.ts's playCard. */
export function playCard(slot: PlayerId, handIndex: number): void {
  if (slot !== HUMAN_SLOT || !actor) return;
  actor.send({ type: 'PLAY_CARD_A', handIndex });
  drive(); // after the human plays, let the AI respond in-process
}

/** The human resolves an ability target. Mirrors connection.ts's chooseTarget. */
export function chooseTarget(payload: unknown): void {
  actor?.send({ type: 'CHOOSE_TARGET', payload } as never);
  drive();
}

/** The human responds to a Palace Guard. Mirrors connection.ts's respond. */
export function respond(discardsHandIndex: number | null): void {
  actor?.send({ type: 'RESPOND', payload: { discardsHandIndex } });
  drive();
}

/** Tear down the local match and return the store to its idle state. */
export function stopLocalMatch(): void {
  actor?.stop();
  actor = null;
  ai = null;
  presentation = null;
  useMatchStore.getState().reset();
}
