import type { Card, EncounterSlot, Faction, GameState, PlayedCard, PlayerId } from '@cardia/engine';

/** Build a Deck I-style card for deterministic fixtures. */
export function card(value: number, name = `Card-${value}`): Card {
  const faction = ([
    'Rebellion', 'Academy', 'Guild', 'Dynasty',
  ] as Faction[])[(value - 1) % 4];
  return { value, name, faction };
}

/** Build a played card. Defaults fill every mutable field so tests are explicit about state. */
export function played(
  c: Card,
  owner: PlayerId,
  modifiers: number[] = [],
  ongoingTokens: string[] = [],
): PlayedCard {
  return { card: c, owner, modifiers, ongoingTokens };
}

/** A played card carrying a Treasurer extra signet. */
export function playedWithExtraSignets(c: Card, owner: PlayerId, extra: number): PlayedCard {
  return { ...played(c, owner), extraSignets: extra };
}

/** A played card carrying an ongoing token (e.g. Mediator / Judge). */
export function playedWithToken(c: Card, owner: PlayerId, token: string): PlayedCard {
  return { ...played(c, owner), ongoingTokens: [token] };
}

export function encounter(cardA: PlayedCard, cardB: PlayedCard, signetHolder: PlayerId | null = null): EncounterSlot {
  return { cardA, cardB, signetHolder };
}

/**
 * Build a GameState. By default both players have empty decks and no encounters,
 * which keeps unit tests focused. Pass encounters to model a pre-built row.
 */
export function makeGame(
  handA: Card[],
  deckA: Card[],
  handB: Card[],
  deckB: Card[],
  encounters: EncounterSlot[] = [],
): GameState {
  return {
    players: {
      A: { hand: handA, deck: deckA, discard: [] },
      B: { hand: handB, deck: deckB, discard: [] },
    },
    encounters,
    winner: null,
  };
}

/** All 16 Deck I values (1–16). Useful for asserting a hand never has duplicates in one play. */
export const DECK_I_VALUES: number[] = Array.from({ length: 16 }, (_, i) => i + 1);