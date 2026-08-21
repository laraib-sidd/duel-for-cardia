import { createActor, type Actor } from 'xstate';
import { loserOf } from './ability.js';
import {
  legalChoices,
  type AbilityChoice,
  type AbilityChoiceContext,
} from './ability-choices.js';
import { buildAiView } from './ai-view.js';
import type { AiSkill, AiWeights } from './ai-opponent-policy.js';
import { chooseAbility, chooseHandIndex } from './ai-opponent-policy.js';
import type { EncounterSlot, GameState, PlayerId } from './types.js';
import { createMatchMachine } from './machine.js';
import { newMatchState } from './match-state.js';

type MatchActor = Actor<ReturnType<typeof createMatchMachine>>;

const DEFAULT_WEIGHTS: AiWeights = { abilityAppetite: 0.5, volatility: 0.15, denial: 0.5, comboAppetite: 0.3 };
const DEFAULT_SKILL: AiSkill = { simulateAbilities: true, modelOpponent: true, topN: 1, volatilityBonus: 0 };

function currentLoser(game: GameState): { slot: EncounterSlot; owner: PlayerId } | null {
  const slot = game.encounters[game.encounters.length - 1];
  if (!slot) return null;
  const loser = loserOf(slot);
  if (!loser) return null;
  return { slot, owner: loser.owner };
}

function choiceContext(view: ReturnType<typeof buildAiView>): AbilityChoiceContext | null {
  const slot = view.game.encounters[view.game.encounters.length - 1];
  if (!slot) return null;
  const loser = loserOf(slot);
  if (!loser) return null;
  return { game: view.game, currentEncounterIndex: view.game.encounters.length - 1, loser, chooser: loser.owner };
}

/**
 * In-process AI opponent for a local/browser match. Runs against the same actor
 * the game uses, inspecting its snapshot and calling `actor.send()` directly —
 * no WebSocket, no Colyseus. Decisions come only from `buildAiView(...)` (the
 * opponent's hand is nulled) then through `chooseAbility` / `chooseHandIndex`.
 */
export class AiOpponent {
  constructor(
    private readonly slot: PlayerId = 'B',
    private readonly weights: AiWeights = DEFAULT_WEIGHTS,
    private readonly skill: AiSkill = DEFAULT_SKILL,
    private readonly random: () => number = Math.random,
  ) {}

  /** Perform one decision step. Returns true if it acted (driver loops until false). */
  step(actor: MatchActor): boolean {
    const snapshot = actor.getSnapshot();
    const value = snapshot.value;
    const game = snapshot.context.game;
    const view = buildAiView(game, this.slot);

    if (value === 'gameOver') return false;

    if (value === 'awaitingAbilityChoice') {
      const loser = currentLoser(view.game);
      if (!loser) return false;
      if (loser.owner !== this.slot) return false; // human's card lost — let the UI choose
      const ctx = choiceContext(view);
      if (!ctx) return false;
      const choices = legalChoices(ctx);
      const pick = chooseAbility(view, choices, ctx.currentEncounterIndex, this.weights, this.skill, this.random);
      actor.send({ type: 'CHOOSE_TARGET', payload: pick });
      return true;
    }

    if (value === 'awaitingOpponentResponse') {
      const loser = currentLoser(view.game);
      // Palace Guard's owner is the one being responded to; the OTHER player responds.
      if (!loser || loser.owner === this.slot) return false;
      // Decline gives the opponent +7 — but if we have a matching-faction card, discard it to blunt them.
      const opponent: PlayerId = this.slot === 'A' ? 'B' : 'A';
      const ourHand = view.game.players[this.slot].hand;
      const matchIndex = ourHand.findIndex((c) => c?.faction === view.game.encounters[view.game.encounters.length - 1]?.cardA.card.faction);
      const discardsHandIndex = matchIndex >= 0 ? matchIndex : null;
      actor.send({ type: 'RESPOND', payload: { discardsHandIndex } });
      return true;
    }

    // awaitingPlay (a parallel region): this AI plays whenever its own region is waiting.
    if (typeof value === 'object' && value !== null && 'awaitingPlay' in value) {
      const sub = (value as { awaitingPlay: Record<'playerA' | 'playerB', string> }).awaitingPlay;
      const mine = this.slot === 'A' ? sub.playerA : sub.playerB;
      if (mine !== 'waiting') return false;
      const hand = view.game.players[this.slot].hand;
      if (hand.length === 0) return false;
      const handIndex = chooseHandIndex(view, this.weights, this.skill, this.random);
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