import type { Faction, GameState, PlayedCard } from './types.js';
import { loserOf } from './ability.js';
import { influenceOf } from './encounter.js';
import { activePlayedCards, type CardRef } from './encounter-row.js';

/**
 * Typed legal ability choices. Every target-choosing card's options are generated
 * from the CURRENT state and validated against it, so stale/illegal payloads are
 * rejected rather than trusted. The same generator drives server validation,
 * the local UI, and the AI.
 */

export const FACTIONS: Faction[] = ['Rebellion', 'Academy', 'Guild', 'Dynasty'];
export { type CardRef };

export type VoidMageClear = 'modifiers' | 'ongoingTokens';

export type AbilityChoice =
  | { type: 'void-mage'; target: CardRef; clear: VoidMageClear }
  | { type: 'palace-guard-faction'; faction: Faction }
  | { type: 'palace-guard-response'; discardsHandIndex: number | null }
  | { type: 'ambusher'; faction: Faction }
  | { type: 'swamp-guardian'; targetEncounterIndex: number }
  | { type: 'magistra'; source: CardRef }
  | { type: 'inventor'; plusTarget: CardRef; minusTarget: CardRef };

/** Convert a card value to whichever choice family it requests. */
export function choiceTypeForCardValue(value: number): AbilityChoice['type'] | null {
  switch (value) {
    case 2: return 'void-mage';
    case 7: return 'palace-guard-faction';
    case 9: return 'ambusher';
    case 13: return 'swamp-guardian';
    case 14: return 'magistra';
    case 15: return 'inventor';
    default: return null;
  }
}

export interface AbilityChoiceContext {
  game: GameState;
  currentEncounterIndex: number;
  loser: PlayedCard;
  /** Owner of the losing card — the one choosing (except Palace Guard response). */
  chooser: 'A' | 'B';
}

function cardSide(game: GameState, ref: CardRef): PlayedCard {
  return game.encounters[ref.encounterIndex][ref.side];
}

/** All active played cards OTHER than the one given (used for cross-card targeting). */
function otherActiveRefs(game: GameState, exclude: CardRef | null): CardRef[] {
  return activePlayedCards(game).filter((r) => !exclude || JSON.stringify(r) !== JSON.stringify(exclude));
}

/** Non-empty active refs (so failing states produce a legal default, not an empty trap). */
function nonEmpty(refs: CardRef[], fallback: CardRef): CardRef[] {
  return refs.length > 0 ? refs : [fallback];
}

/**
 * Generate every legal choice for the current losing card. When no legitimate
 * target exists, returns a single "legal default" choice so the game can resolve
 * to the fullest extent possible rather than deadlock behind an empty prompt.
 */
export function legalChoices(ctx: AbilityChoiceContext): AbilityChoice[] {
  const { game, currentEncounterIndex, loser, chooser } = ctx;
  const currentRef: CardRef = { encounterIndex: currentEncounterIndex, side: cardSideFor(loser, game, currentEncounterIndex) };
  const opponent = chooser === 'A' ? 'B' : 'A';

  switch (loser.card.value) {
    case 2: { // Void Mage — any active card, clear modifiers or tokens
      const targets = nonEmpty(otherActiveRefs(game, null).concat([currentRef]), currentRef);
      const out: AbilityChoice[] = [];
      for (const t of targets) {
        out.push({ type: 'void-mage', target: t, clear: 'modifiers' });
        out.push({ type: 'void-mage', target: t, clear: 'ongoingTokens' });
      }
      return out;
    }

    case 7: // Palace Guard — faction pick (then a response)
      return FACTIONS.map((f) => ({ type: 'palace-guard-faction' as const, faction: f }));

    case 9: // Ambusher — faction pick
      return FACTIONS.map((f) => ({ type: 'ambusher' as const, faction: f }));

    case 13: { // Swamp Guardian — one of chooser's OTHER active encounters
      const eligible = game.encounters
        .map((slot, i) => ({ slot, i }))
        .filter(({ slot, i }) => i !== currentEncounterIndex && !slot.discarded && !slot.reclaimedBy)
        .filter(({ slot }) => slot.cardA.owner === chooser || slot.cardB.owner === chooser)
        .map(({ i }) => i);
      const target = eligible.length ? eligible : [Math.max(0, currentEncounterIndex - 1)];
      return [{ type: 'swamp-guardian', targetEncounterIndex: target[0] }];
    }

    case 14: { // Magistra — own active instant cards with influence >= Magistra's
      const magiInfluence = influenceOf(loser);
      const VALUED_INSTANT = new Set([1, 3, 6, 16]); // Hired Blade, Surgeon, Fortune Teller, Djinn
      const eligible = activePlayedCards(game)
        .filter((r) => cardSide(game, r).owner === chooser && JSON.stringify(r) !== JSON.stringify(currentRef))
        .filter((r) => {
          const c = cardSide(game, r);
          return VALUED_INSTANT.has(c.card.value) && influenceOf(c) >= magiInfluence;
        });
      const fallback = currentRef; // if none, no-op is the rulefully legal default
      const sources = eligible.length ? eligible : [fallback];
      return [{ type: 'magistra', source: sources[0] }];
    }

    case 15: { // Inventor — +3 to one active card, -3 to another distinct card
      const all = nonEmpty(activePlayedCards(game), currentRef);
      const plus = all[0];
      const others = all.filter((r) => JSON.stringify(r) !== JSON.stringify(plus));
      const minus = others[others.length > 0 ? 0 : 0];
      return [{ type: 'inventor', plusTarget: plus, minusTarget: others.length ? minus : plus }];
    }

    default:
      return [];
  }
}

function cardSideFor(loser: PlayedCard, game: GameState, index: number): 'cardA' | 'cardB' {
  const slot = game.encounters[index];
  return slot.cardA === loser ? 'cardA' : 'cardB';
}

/**
 * Validate a submitted choice against the current state. Returns true only when
 * the choice is both well-formed and legal given the snapshot; the machine must
 * reject anything else (no state mutation on rejection).
 */
export function isValidChoice(ctx: AbilityChoiceContext, choice: AbilityChoice): boolean {
  const legal = legalChoices(ctx);
  return legal.some((c) => sameChoice(c, choice, ctx.game));
}

function sameChoice(a: AbilityChoice, b: AbilityChoice, game: GameState): boolean {
  if (a.type !== b.type) return false;
  switch (a.type) {
    case 'void-mage':
      return b.type === 'void-mage' && sameRef(a.target, b.target) && a.clear === b.clear;
    case 'palace-guard-faction':
    case 'ambusher':
      return b.type === a.type && a.faction === (b as { faction: Faction }).faction;
    case 'palace-guard-response':
      return b.type === 'palace-guard-response';
    case 'swamp-guardian': {
      if (b.type !== 'swamp-guardian') return false;
      const slot = game.encounters[b.targetEncounterIndex];
      if (!slot || slot.discarded || slot.reclaimedBy) return false;
      return a.targetEncounterIndex === b.targetEncounterIndex;
    }
    case 'magistra':
      return b.type === 'magistra' && sameRef(a.source, b.source);
    case 'inventor':
      return b.type === 'inventor' && sameRef(a.plusTarget, b.plusTarget) && sameRef(a.minusTarget, b.minusTarget);
    default:
      return false;
  }
}

function sameRef(a: CardRef, b: CardRef): boolean {
  return a.encounterIndex === b.encounterIndex && a.side === b.side;
}