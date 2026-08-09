import { createActor, type Actor } from 'xstate';
import { loserOf } from './ability.js';
import type { ChooseTargetEvent } from './apply-choice.js';
import type { EncounterSlot, Faction, GameState, PlayerId } from './types.js';
import { createMatchMachine } from './machine.js';
import { newMatchState } from './match-state.js';

type MatchActor = Actor<ReturnType<typeof createMatchMachine>>;

const FACTIONS: Faction[] = ['Rebellion', 'Academy', 'Guild', 'Dynasty'];
const MAGISTRA_COPYABLE_VALUES = [1, 3, 6, 16]; // fixed-function instant abilities only

function randomChoice<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function currentLoser(game: GameState): { slot: EncounterSlot; owner: PlayerId } | null {
  const slot = game.encounters[game.encounters.length - 1];
  if (!slot) return null;
  const loser = loserOf(slot);
  if (!loser) return null;
  return { slot, owner: loser.owner };
}

function buildChoicePayload(loserValue: number, lastIndex: number): ChooseTargetEvent['payload'] {
  switch (loserValue) {
    case 2: // Void Mage
      return { side: randomChoice(['cardA', 'cardB']), clear: randomChoice(['modifiers', 'ongoingTokens']) };
    case 7: // Palace Guard — faction pick; the opponent's discard-or-decline is handled in awaitingOpponentResponse
      return { faction: randomChoice(FACTIONS) };
    case 9: // Ambusher
      return { faction: randomChoice(FACTIONS) };
    case 13: // Swamp Guardian
      return { targetEncounterIndex: Math.max(0, lastIndex - 1) };
    case 14: // Magistra
      return { copiedCardValue: randomChoice(MAGISTRA_COPYABLE_VALUES) };
    case 15: // Inventor
      return { selfDelta: 0, otherEncounterIndex: lastIndex, otherSide: 'cardA', otherDelta: 0 };
    default:
      return {} as ChooseTargetEvent['payload'];
  }
}

/**
 * In-process AI opponent for a local/browser match. Runs against the same actor
 * the game uses, inspecting its snapshot and calling `actor.send()` directly —
 * no WebSocket, no Colyseus. The decision tree mirrors the decision tree proven
 * in the network bot (packages/server/src/bot.ts), adapted to drive the actor
 * in-proc: for each state it decides whether it's slot's turn to act.
 */
export class AiOpponent {
  constructor(private readonly slot: PlayerId = 'B') {}

  /**
   * Perform one decision step for this AI based on the current snapshot.
   * Returns true if it acted this step (so a driver can keep stepping until
   * it returns false, meaning it's the human's turn or the game is over).
   */
  step(actor: MatchActor): boolean {
    const snapshot = actor.getSnapshot();
    const value = snapshot.value;
    const game = snapshot.context.game;

    if (value === 'gameOver') return false;

    if (value === 'awaitingAbilityChoice') {
      const loser = currentLoser(game);
      if (!loser || loser.owner !== this.slot) return false; // human's card lost — let the UI choose
      const payload = buildChoicePayload(loserOf(loser.slot)!.card.value, game.encounters.length - 1);
      actor.send({ type: 'CHOOSE_TARGET', payload });
      return true;
    }

    if (value === 'awaitingOpponentResponse') {
      const loser = currentLoser(game);
      // Palace Guard's owner is the one being responded to; the OTHER player responds.
      if (!loser || loser.owner === this.slot) return false;
      actor.send({ type: 'RESPOND', payload: { discardsHandIndex: null } });
      return true;
    }

    // awaitingPlay (a parallel region): this AI plays whenever its own region is waiting.
    // The parallel child states are named playerA/playerB (see machine.ts), not A/B.
    if (typeof value === 'object' && value !== null && 'awaitingPlay' in value) {
      const sub = (value as { awaitingPlay: Record<'playerA' | 'playerB', string> }).awaitingPlay;
      const mine = this.slot === 'A' ? sub.playerA : sub.playerB;
      if (mine !== 'waiting') return false;
      const hand = game.players[this.slot].hand;
      if (hand.length === 0) return false;
      const handIndex = Math.floor(Math.random() * hand.length);
      actor.send({ type: this.slot === 'A' ? 'PLAY_CARD_A' : 'PLAY_CARD_B', handIndex });
      return true;
    }

    return false;
  }

  /** Convenience: create a fresh random match actor (both slots), for tests / local solo run. */
  static createMatchActor(): MatchActor {
    const actor = createActor(createMatchMachine(newMatchState()));
    actor.start();
    return actor;
  }
}
