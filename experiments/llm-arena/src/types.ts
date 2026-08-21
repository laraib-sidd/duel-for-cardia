import type { AiView } from '@cardia/engine';
import type { AbilityChoice } from '@cardia/engine';

export type { AiView, AbilityChoice };

/** A driver decision: play a hand index, or resolve an ability choice. */
export type ArenaDecision =
  | { kind: 'play-card'; handIndex: number }
  | { kind: 'ability-choice'; choice: AbilityChoice };

/** A provider + prompt template pair, identified for the recorder. */
export interface OpponentSpec {
  slot: 'A' | 'B';
  providerName: string;
  model: string;
  systemPrompt: string;
}
