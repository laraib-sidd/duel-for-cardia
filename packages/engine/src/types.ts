export type PlayerId = 'A' | 'B';

export type Faction = 'Rebellion' | 'Academy' | 'Guild' | 'Dynasty';

export interface Card {
  value: number;
  name: string;
  faction?: Faction;
}

export interface PlayedCard {
  card: Card;
  owner: PlayerId;
  modifiers: number[];
  ongoingTokens?: string[];
  /** Treasurer's extra signets stacked onto a card, tracked separately from the main signetHolder. */
  extraSignets?: number;
}

export interface EncounterSlot {
  cardA: PlayedCard;
  cardB: PlayedCard;
  signetHolder: PlayerId | null;
  discarded?: boolean;
  /** True while a Mediator ongoing token forces this encounter to be a tie. */
  forcedTie?: boolean;
  /** Set by Swamp Guardian: this owner's card was taken back to hand (no longer in play), the other side was discarded. */
  reclaimedBy?: PlayerId;
}

export interface PlayerState {
  hand: Card[];
  deck: Card[];
  discard: Card[];
  /** Modifiers queued by abilities like Clockmaker/Surgeon for "the next card you play". */
  pendingModifiers?: number[];
}

export interface GameState {
  players: Record<PlayerId, PlayerState>;
  encounters: EncounterSlot[];
  winner: PlayerId | 'draw' | null;
  /** Set by Fortune Teller: this player must reveal face up before their opponent plays, next encounter only. */
  nextEncounterFaceUpFor?: PlayerId;
}

export type AbilityResolver = (
  state: GameState,
  context: { encounterIndex: number; loser: PlayedCard }
) => GameState;
