import type { AiView, AbilityChoice } from '@cardia/engine';

/**
 * Serialize the current decision point into a self-contained prompt.
 * The LLM sees ONLY what buildAiView exposes (opponent hand is nulled),
 * plus the legal options it may pick from. It must choose a legal action.
 */

export interface PromptInput {
  view: AiView;
  phase: 'play-card' | 'ability-choice';
  /** For 'play-card': the hand indices it may play (always 0..n-1). */
  handSize: number;
  /** For 'ability-choice': the engine's legal AbilityChoice objects. */
  choices?: AbilityChoice[];
  myName: string;
  oppName: string;
}

const RULES = `You are playing the card game "Duel for Cardia". Two players each lay one card
per round; the higher influence wins the signet (first to 5 wins). Card value 1-16, four factions.
LOST cards trigger their printed ability. Abilities can retroactively change past encounters
(e.g. Judge claims ties, Treasurer adds a signet, Clockmaker/Inventor change influence).
Your goal: maximize your signets and win. Choose the legal action that best advances the game
for YOU.`;

function influence(pc: { card: { value: number }; modifiers?: number[] }): number {
  return pc.card.value + (pc.modifiers ?? []).reduce((x, y) => x + y, 0);
}

export function buildPrompt(input: PromptInput): { system: string; user: string } {
  const { view, phase } = input;
  const slot = view.slot;
  const mine = view.game.players[slot];

  const board = view.game.encounters
    .map((e, i) => {
      const a = `${e.cardA.card.name}(${influence(e.cardA)})`;
      const b = `${e.cardB.card.name}(${influence(e.cardB)})`;
      const who = e.signetHolder === null ? 'TIE' : e.signetHolder === 'A' ? 'A' : 'B';
      return `  #${i + 1}: A[${a}] vs B[${b}] → ${who}${e.discarded ? ' (discarded)' : ''}${
        e.reclaimedBy ? ` (reclaimed by ${e.reclaimedBy})` : ''
      }${e.cardA.extraSignets ? ` [+${e.cardA.extraSignets} sig]` : ''}${e.cardB.extraSignets ? ` [+${e.cardB.extraSignets} sig]` : ''}`;
    })
    .join('\n');

  const mineHand = mine.hand
    .map((c, i) => `  [${i}] ${c.name} (value ${c.value})${c.faction ? ` · ${c.faction}` : ''}`)
    .join('\n');

  const head =
    phase === 'play-card'
      ? `DECISION: which card do I play? Reply with a single index like: [2]`
      : `DECISION: resolve the ability. Reply with a single option index from the list below.`;

  const choicesText =
    phase === 'ability-choice' && input.choices
      ? `\nLEGAL ability choices:\n` +
        input.choices.map((c, i) => `  [${i}] ${JSON.stringify(c)}`).join('\n')
      : '';

  const user = [
    '',
    `Round ${view.game.encounters.length + 1}. I am ${input.myName} (slot ${slot}). Opponent: ${input.oppName}.`,
    '',
    'BOARD (public, oldest→newest):',
    board || '  (no encounters yet)',
    '',
    'MY HAND:',
    mineHand,
    `Opponent hand: ${view.opponentHandCount} cards (hidden).`,
    choicesText,
    '',
    head,
    '',
    'Reply with ONLY the bracket index, optionally a one-line reason before it.',
  ].join('\n');

  return { system: RULES, user };
}

export function fmtChoices(choices: AbilityChoice[]): string {
  return choices.map((c, i) => `  [${i}] ${JSON.stringify(c)}`).join('\n');
}
