import { assign, createMachine } from 'xstate';
import { activatePhase2 } from './ability.js';
import {
  checkEndOfRoundWin,
  checkPhase1Win,
} from './win-conditions.js';
import { deckIResolvers } from './cards/index.js';
import { makePalaceGuardResolver } from './cards/palace-guard.js';
import { makePuppeteerResolver } from './cards/puppeteer.js';
import { endRound } from './end-round.js';
import { loserOf } from './ability.js';
import { resolveEncounter } from './encounter.js';
import type { Faction, GameState, PlayedCard } from './types.js';
import { initialContext, type MatchContext } from './context.js';
import { applyAbilityChoice, type ChooseTargetEvent } from './apply-choice.js';

type RespondEvent = { type: 'RESPOND'; payload: { discardsHandIndex: number | null } };
type MatchEvent =
  | { type: 'PLAY_CARD_A'; handIndex: number }
  | { type: 'PLAY_CARD_B'; handIndex: number }
  | ChooseTargetEvent
  | RespondEvent;

/** Values of the 5 cards handled by apply-choice.ts, plus Palace Guard's two-step flow. */
const NEEDS_ABILITY_CHOICE = new Set([2, 9, 13, 14, 15]);
const PALACE_GUARD_VALUE = 7;
const PUPPETEER_VALUE = 10;

/**
 * Puppeteer's replacement card is "randomly drawn" — a matter of chance, not
 * player choice — so it's rolled server-side and applied automatically,
 * never routed through awaitingAbilityChoice.
 */
function resolvePuppeteerIfPresent(game: GameState): GameState {
  const slot = game.encounters[game.encounters.length - 1];
  if (!slot) return game;
  const loser = loserOf(slot);
  if (!loser || loser.card.value !== PUPPETEER_VALUE) return game;

  const opponent = loser.owner === 'A' ? 'B' : 'A';
  const opponentHandSize = game.players[opponent].hand.length;
  if (opponentHandSize === 0) return activatePhase2(game, { [PUPPETEER_VALUE]: makePuppeteerResolver({ handIndex: 0 }) });

  const handIndex = Math.floor(Math.random() * opponentHandSize);
  return activatePhase2(game, { [PUPPETEER_VALUE]: makePuppeteerResolver({ handIndex }) });
}

function playCards(game: GameState, pendingCardA: number, pendingCardB: number): GameState {
  const cardA: PlayedCard = {
    card: game.players.A.hand[pendingCardA],
    owner: 'A',
    modifiers: [...(game.players.A.pendingModifiers ?? [])],
  };
  const cardB: PlayedCard = {
    card: game.players.B.hand[pendingCardB],
    owner: 'B',
    modifiers: [...(game.players.B.pendingModifiers ?? [])],
  };
  const slot = resolveEncounter(cardA, cardB);

  return {
    ...game,
    encounters: [...game.encounters, slot],
    players: {
      A: { ...game.players.A, hand: game.players.A.hand.filter((_, i) => i !== pendingCardA), pendingModifiers: [] },
      B: { ...game.players.B, hand: game.players.B.hand.filter((_, i) => i !== pendingCardB), pendingModifiers: [] },
    },
    nextEncounterFaceUpFor: undefined, // this round's ordering constraint (if any) has served its purpose
  };
}

function applyPalaceGuardResponse(game: GameState, faction: Faction, discardsHandIndex: number | null): GameState {
  const resolver = makePalaceGuardResolver({ faction, opponentDiscardsHandIndex: discardsHandIndex });
  return activatePhase2(game, { 7: resolver });
}

function currentLoserValue(game: GameState): number | null {
  const slot = game.encounters[game.encounters.length - 1];
  if (!slot) return null;
  const loser = loserOf(slot);
  return loser ? loser.card.value : null;
}

export function createMatchMachine(initialGame: GameState) {
  return createMachine({
    types: {} as { context: MatchContext; events: MatchEvent },
    context: initialContext(initialGame),
    id: 'match',
    initial: 'awaitingPlay',
    states: {
      awaitingPlay: {
        type: 'parallel',
        entry: assign(({ context }) => ({ game: checkPhase1Win(context.game) })),
        always: { target: 'gameOver', guard: ({ context }) => context.game.winner !== null },
        states: {
          playerA: {
            initial: 'waiting',
            states: {
              waiting: {
                on: {
                  PLAY_CARD_A: {
                    target: 'submitted',
                    guard: ({ context, event }) => {
                      const { handIndex } = event as { handIndex: number };
                      // Blocked if B is flagged (by Fortune Teller) to reveal first and hasn't yet,
                      // or if handIndex is stale/out-of-range (e.g. a resent message after the hand
                      // has already shrunk) — an unguarded index here crashes resolveEncounter.
                      const notBlockedByFortuneTeller = !(context.game.nextEncounterFaceUpFor === 'B' && context.pendingCardB === null);
                      const inRange = Number.isInteger(handIndex) && handIndex >= 0 && handIndex < context.game.players.A.hand.length;
                      return notBlockedByFortuneTeller && inRange;
                    },
                    actions: assign({ pendingCardA: ({ event }) => (event as { handIndex: number }).handIndex }),
                  },
                },
              },
              submitted: { type: 'final' },
            },
          },
          playerB: {
            initial: 'waiting',
            states: {
              waiting: {
                on: {
                  PLAY_CARD_B: {
                    target: 'submitted',
                    guard: ({ context, event }) => {
                      const { handIndex } = event as { handIndex: number };
                      // Blocked if A is flagged (by Fortune Teller) to reveal first and hasn't yet,
                      // or if handIndex is stale/out-of-range (e.g. a resent message after the hand
                      // has already shrunk) — an unguarded index here crashes resolveEncounter.
                      const notBlockedByFortuneTeller = !(context.game.nextEncounterFaceUpFor === 'A' && context.pendingCardA === null);
                      const inRange = Number.isInteger(handIndex) && handIndex >= 0 && handIndex < context.game.players.B.hand.length;
                      return notBlockedByFortuneTeller && inRange;
                    },
                    actions: assign({ pendingCardB: ({ event }) => (event as { handIndex: number }).handIndex }),
                  },
                },
              },
              submitted: { type: 'final' },
            },
          },
        },
        onDone: 'reveal',
      },
      reveal: {
        entry: assign(({ context }) => ({
          game: playCards(context.game, context.pendingCardA!, context.pendingCardB!),
        })),
        always: [
          {
            target: 'awaitingAbilityChoice',
            guard: ({ context }) => {
              const value = currentLoserValue(context.game);
              return NEEDS_ABILITY_CHOICE.has(value ?? -1) || value === PALACE_GUARD_VALUE;
            },
          },
          { target: 'resolve' },
        ],
      },
      awaitingAbilityChoice: {
        on: {
          CHOOSE_TARGET: [
            {
              target: 'awaitingOpponentResponse',
              guard: ({ context }) => currentLoserValue(context.game) === PALACE_GUARD_VALUE,
              actions: assign({
                pendingPalaceGuardFaction: ({ event }) => (event as { payload: { faction: Faction } }).payload.faction,
              }),
            },
            {
              target: 'resolve',
              actions: assign(({ context, event }) => ({
                game: applyAbilityChoice(context.game, context.game.encounters.length - 1, event as ChooseTargetEvent).game,
              })),
            },
          ],
        },
        // Least-powerful default: no choice ever gets applied. The game state is untouched.
        after: { 120_000: 'resolve' },
      },
      awaitingOpponentResponse: {
        on: {
          RESPOND: {
            target: 'resolve',
            actions: assign(({ context, event }) => ({
              game: applyPalaceGuardResponse(context.game, context.pendingPalaceGuardFaction!, (event as RespondEvent).payload.discardsHandIndex),
            })),
          },
        },
        // Least-powerful default: the opponent declines, so Palace Guard gets +7 instead of losing a card.
        after: {
          120_000: {
            target: 'resolve',
            actions: assign(({ context }) => ({
              game: applyPalaceGuardResponse(context.game, context.pendingPalaceGuardFaction!, null),
            })),
          },
        },
      },
      resolve: {
        entry: assign(({ context }) => ({
          game: activatePhase2(resolvePuppeteerIfPresent(context.game), deckIResolvers),
        })),
        always: [
          { target: 'gameOver', guard: ({ context }) => context.game.winner !== null },
          { target: 'roundEnd' },
        ],
      },
      roundEnd: {
        entry: assign(({ context }) => ({ game: checkEndOfRoundWin(endRound(context.game)) })),
        always: [
          { target: 'gameOver', guard: ({ context }) => context.game.winner !== null },
          {
            target: 'awaitingPlay',
            reenter: true,
            actions: assign({ pendingCardA: null, pendingCardB: null }),
          },
        ],
      },
      gameOver: { type: 'final' },
    },
  });
}
