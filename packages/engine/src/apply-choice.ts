import { activatePhase2 } from './ability.js';
import { deckIResolvers } from './cards/index.js';
import { loserOf } from './ability.js';
import { makeAmbusherResolver } from './cards/ambusher.js';
import { makeInventorResolver } from './cards/inventor.js';
import { makeMagistraResolver } from './cards/magistra.js';
import { makeSwampGuardianResolver } from './cards/swamp-guardian.js';
import { makeVoidMageResolver } from './cards/void-mage.js';
import type { Faction, GameState } from './types.js';

export interface ChooseTargetEvent {
  type: 'CHOOSE_TARGET';
  payload:
    | { side: 'cardA' | 'cardB'; clear: 'modifiers' | 'ongoingTokens' } // Void Mage (2)
    | { faction: Faction } // Ambusher (9)
    | { targetEncounterIndex: number } // Swamp Guardian (13)
    | { copiedCardValue: number } // Magistra (14) — scoped to fixed-function instant cards only, see below
    | { selfDelta: number; otherEncounterIndex: number; otherSide: 'cardA' | 'cardB'; otherDelta: number }; // Inventor (15)
}

/**
 * Dispatches a CHOOSE_TARGET event to the right resolver factory, based on
 * the current encounter's losing card's value. Palace Guard (7) is NOT
 * handled here — its faction pick only starts a two-step flow that needs the
 * opponent's response too, which the machine's awaitingOpponentResponse
 * state owns directly (see machine.ts). Puppeteer (10) is NOT handled here
 * either — its "random" replacement is rolled server-side automatically,
 * never routed through a player choice (see machine.ts, resolvePuppeteerIfPresent).
 */
export function applyAbilityChoice(
  game: GameState,
  currentIndex: number,
  event: ChooseTargetEvent,
): { game: GameState } {
  const slot = game.encounters[currentIndex];
  const loser = loserOf(slot);
  if (!loser) return { game };

  const loserSide: 'cardA' | 'cardB' = slot.cardA === loser ? 'cardA' : 'cardB';

  switch (loser.card.value) {
    case 2: {
      const payload = event.payload as { side: 'cardA' | 'cardB'; clear: 'modifiers' | 'ongoingTokens' };
      const resolver = makeVoidMageResolver({ target: { encounterIndex: currentIndex, side: payload.side }, clear: payload.clear });
      return { game: activatePhase2(game, { 2: resolver }) };
    }
    case 9: {
      const payload = event.payload as { faction: Faction };
      return { game: activatePhase2(game, { 9: makeAmbusherResolver({ faction: payload.faction }) }) };
    }
    case 13: {
      const payload = event.payload as { targetEncounterIndex: number };
      return { game: activatePhase2(game, { 13: makeSwampGuardianResolver({ targetEncounterIndex: payload.targetEncounterIndex }) }) };
    }
    case 14: {
      // Scoped: Magistra can only copy a FIXED-FUNCTION instant ability already registered
      // in deckIResolvers (Hired Blade, Surgeon, Fortune Teller, Djinn) — copying a card that
      // itself needs a further player choice (e.g. Inventor) isn't supported yet; no UI exists
      // to collect that nested choice. See docs/plans/plan.md "Known gaps".
      const payload = event.payload as { copiedCardValue: number };
      const copiedResolver = deckIResolvers[payload.copiedCardValue];
      if (!copiedResolver) return { game };
      return { game: activatePhase2(game, { 14: makeMagistraResolver(copiedResolver) }) };
    }
    case 15: {
      const payload = event.payload as { selfDelta: number; otherEncounterIndex: number; otherSide: 'cardA' | 'cardB'; otherDelta: number };
      const resolver = makeInventorResolver({
        selfTarget: { encounterIndex: currentIndex, side: loserSide },
        selfDelta: payload.selfDelta,
        otherTarget: { encounterIndex: payload.otherEncounterIndex, side: payload.otherSide },
        otherDelta: payload.otherDelta,
      });
      return { game: activatePhase2(game, { 15: resolver }) };
    }
    default:
      return { game };
  }
}
