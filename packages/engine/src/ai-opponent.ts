import { createActor, type Actor } from 'xstate';
import { loserOf } from './ability.js';
import {
  legalChoices,
  type AbilityChoice,
  type AbilityChoiceContext,
} from './ability-choices.js';
import type { EncounterSlot, GameState, PlayerId } from './types.js';
import { createMatchMachine } from './machine.js';
import { newMatchState } from './match-state.js';

type MatchActor = Actor<ReturnType<typeof createMatchMachine>>;

/** A playable match event the AI can emit. */
type MatchEvent =
  | { type: 'PLAY_CARD_A'; handIndex: number }
  | { type: 'PLAY_CARD_B'; handIndex: number }
  | { type: 'CHOOSE_TARGET'; payload: AbilityChoice }
  | { type: 'RESPOND'; payload: { discardsHandIndex: number | null } };

function randomChoice<T>(items: T[], random: () => number): T {
  return items[Math.floor(random() * items.length)];
}

function currentLoser(game: GameState): { slot: EncounterSlot; owner: PlayerId } | null {
  const slot = game.encounters[game.encounters.length - 1];
  if (!slot) return null;
  const loser = loserOf(slot);
  if (!loser) return null;
  return { slot, owner: loser.owner };
}

function choiceContext(game: GameState): AbilityChoiceContext | null {
  const slot = game.encounters[game.encounters.length - 1];
  if (!slot) return null;
  const loser = loserOf(slot);
  if (!loser) return null;
  return { game, currentEncounterIndex: game.encounters.length - 1, loser, chooser: loser.owner };
}

/**
 * In-process AI opponent for a local/browser match. Runs against the same actor
 * the game uses, inspecting its snapshot and calling `actor.send()` directly —
 * no WebSocket, no Colyseus. Decisions always come from `legalChoices()` so the
 * AI never submits an illegal/stale payload; it only ever picks among legal ones.
 */
export class AiOpponent {
  constructor(
    private readonly slot: PlayerId = 'B',
    private readonly random: () => number = Math.random,
  ) {}

  /** Perform one decision step. Returns true if it acted (driver loops until false). */
  step(actor: MatchActor): boolean {
    const snapshot = actor.getSnapshot();
    const value = snapshot.value;
    const game = snapshot.context.game;

    if (value === 'gameOver') return false;

    if (value === 'awaitingAbilityChoice') {
      const loser = currentLoser(game);
      if (!loser) return false;
      if (loser.owner !== this.slot) return false; // human's card lost — let the UI choose
      const ctx = choiceContext(game);
      if (!ctx) return false;
      const choices = legalChoices(ctx);
      const pick = randomChoice(choices, this.random);
      actor.send({ type: 'CHOOSE_TARGET', payload: pick });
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
    // Child states are named playerA/playerB (see machine.ts), not A/B.
    if (typeof value === 'object' && value !== null && 'awaitingPlay' in value) {
      const sub = (value as { awaitingPlay: Record<'playerA' | 'playerB', string> }).awaitingPlay;
      const mine = this.slot === 'A' ? sub.playerA : sub.playerB;
      if (mine !== 'waiting') return false;
      const hand = game.players[this.slot].hand;
      if (hand.length === 0) return false;
      const handIndex = Math.floor(this.random() * hand.length);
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