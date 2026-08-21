import { activatePhase2 } from './ability.js';
import { deckIResolvers } from './cards/index.js';
import { loserOf } from './ability.js';
import { makeAmbusherResolver } from './cards/ambusher.js';
import { makeInventorResolver } from './cards/inventor.js';
import { makeMagistraResolver } from './cards/magistra.js';
import { makeSwampGuardianResolver } from './cards/swamp-guardian.js';
import { makeVoidMageResolver } from './cards/void-mage.js';
import { legalChoices, isValidChoice, type AbilityChoice, type AbilityChoiceContext } from './ability-choices.js';
import type { Faction, GameState } from './types.js';

export interface ChooseTargetEvent {
  type: 'CHOOSE_TARGET';
  payload: AbilityChoice;
}

export type AbilityResult =
  | { status: 'resolved'; game: GameState }
  | { status: 'rejected'; game: GameState; reason: string };

/**
 * Build the choice context for the current encounter's losing card.
 * Returns null when there is no losing card (tie) — abilities never fire on a tie.
 */
export function choiceContextFor(game: GameState, currentIndex: number): AbilityChoiceContext | null {
  const slot = game.encounters[currentIndex];
  if (!slot) return null;
  const loser = loserOf(slot);
  if (!loser) return null;
  return { game, currentEncounterIndex: currentIndex, loser, chooser: loser.owner };
}

/**
 * Dispatch an already-validated typed ability choice to the correct resolver.
 * The machine MUST call isValidChoice(...) before invoking this; an invalid
 * payload reaching here throws, which signals a validation bug rather than a
 * silent rule violation.
 */
export function applyValidatedChoice(game: GameState, choice: AbilityChoice): GameState {
  const ctx = choiceContextFor(game, game.encounters.length - 1);
  if (!ctx) return game;

  const currentIndex = ctx.currentEncounterIndex;
  const loserSide: 'cardA' | 'cardB' = ctx.loser === game.encounters[currentIndex].cardA ? 'cardA' : 'cardB';

  switch (choice.type) {
    case 'void-mage':
      return activatePhase2(game, {
        2: makeVoidMageResolver({ target: { encounterIndex: choice.target.encounterIndex, side: choice.target.side }, clear: choice.clear }),
      });
    case 'ambusher':
      return activatePhase2(game, { 9: makeAmbusherResolver({ faction: choice.faction }) });
    case 'swamp-guardian':
      return activatePhase2(game, { 13: makeSwampGuardianResolver({ targetEncounterIndex: choice.targetEncounterIndex }) });
    case 'magistra': {
      const sourceCard = game.encounters[choice.source.encounterIndex][choice.source.side];
      const copiedResolver = deckIResolvers[sourceCard.card.value];
      if (!copiedResolver) return game; // copied a card with no fixed resolver -> resolve to fullest (none)
      return activatePhase2(game, { 14: makeMagistraResolver(copiedResolver) });
    }
    case 'inventor':
      return activatePhase2(game, {
        15: makeInventorResolver({
          selfTarget: { encounterIndex: choice.plusTarget.encounterIndex, side: choice.plusTarget.side },
          selfDelta: 3,
          otherTarget: { encounterIndex: choice.minusTarget.encounterIndex, side: choice.minusTarget.side },
          otherDelta: -3,
        }),
      });
    default:
      return game;
  }
}

/**
 * Public entry: validate the incoming payload against the current state, then
 * apply it. Any illegal/stale request is REJECTED with the state untouched.
 */
export function applyAbilityChoice(game: GameState, currentIndex: number, event: ChooseTargetEvent): AbilityResult {
  const ctx = choiceContextFor(game, currentIndex);
  if (!ctx) return { status: 'rejected', game, reason: 'no-loser' };
  if (!isValidChoice(ctx, event.payload)) {
    return { status: 'rejected', game, reason: 'invalid-choice' };
  }
  const applied = applyValidatedChoice(game, event.payload);
  return { status: 'resolved', game: applied };
}

/**
 * Returns the legal choices for the current encounter's losing card. Used by
 * the machine to expose exactly what the client/AI may pick, and by the server
 * to avoid echoing private targets.
 */
export function currentLegalChoices(game: GameState, currentIndex: number): AbilityChoice[] {
  const ctx = choiceContextFor(game, currentIndex);
  if (!ctx) return [];
  return legalChoices(ctx);
}

/** True when the submitted choice is legal for the current encounter's losing card. */
export function isLegalAbilityChoice(game: GameState, currentIndex: number, choice: AbilityChoice): boolean {
  const ctx = choiceContextFor(game, currentIndex);
  if (!ctx) return false;
  return isValidChoice(ctx, choice);
}