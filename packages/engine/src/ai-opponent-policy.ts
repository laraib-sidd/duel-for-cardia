import { DECK_I } from './deck.js';
import { applyValidatedChoice } from './apply-choice.js';
import { countSignets } from './win-conditions.js';
import type { AbilityChoice } from './ability-choices.js';
import type { AiView } from './ai-view.js';
import type { Card, GameState, PlayerId } from './types.js';

/**
 * AI policy — decides Cardia's two choices (ability target, hand card) using
 * the FAIR view only. Never receives the raw GameState, so it cannot see the
 * opponent's hidden hand.
 */

export interface AiWeights {
  /** 0..1 — appetite for triggering its own ability (losing) vs winning the encounter. */
  abilityAppetite: number;
  /** 0..1 — score noise; higher = more varied, less optimal. */
  volatility: number;
  /** 0..1 — weight on denying the opponent a signet. */
  denial: number;
  /** 0..1 — willingness to chase multi-round combos (e.g. Surgeon -> Djinn). */
  comboAppetite: number;
}

export interface AiSkill {
  /** Score ability choices by simulating them through the real engine (one-ply lookahead). */
  simulateAbilities: boolean;
  /** Weight card plays by the distribution of unseen opponent cards. */
  modelOpponent: boolean;
  /** Choose uniformly among the top-N scored moves (1 = always the best). */
  topN: number;
  /** Added to the personality's volatility — higher tiers plan more steadily, lower tiers flail more. */
  volatilityBonus: number;
}

/** Value of *triggering* this card's ability (by losing), in signet-equivalents. Grounded in card-text.ts. */
const ABILITY_VALUE: Record<number, number> = {
  16: 50.0, 9: 1.6, 10: 1.4, 13: 1.3, 12: 1.2, 1: 1.1, 8: 1.0,
  11: 0.9, 15: 0.8, 14: 0.8, 7: 0.7, 5: 0.5, 2: 0.5, 6: 0.4, 4: 0.3, 3: 0.1,
};

const defaultWeights: AiWeights = { abilityAppetite: 0.5, volatility: 0.15, denial: 0.5, comboAppetite: 0.3 };
const defaultSkill: AiSkill = { simulateAbilities: true, modelOpponent: true, topN: 1, volatilityBonus: 0 };

function pickTopN<T>(scored: Array<{ item: T; score: number }>, topN: number, rng: () => number): T {
  if (scored.length === 0) throw new Error('pickTopN on empty scored list');
  const sorted = [...scored].sort((a, b) => b.score - a.score);
  const n = Math.max(1, Math.min(topN, sorted.length));
  const pool = sorted.slice(0, n);
  return pool[Math.floor(rng() * pool.length)]!.item;
}

/** Net signet lead for the AI's slot after a candidate state. */
function signetDiff(view: AiView, candidate: Parameters<typeof countSignets>[0]): number {
  const mine = countSignets(candidate, view.slot);
  const opponent: 'A' | 'B' = view.slot === 'A' ? 'B' : 'A';
  const theirs = countSignets(candidate, opponent);
  return mine - theirs;
}

/**
 * Build a synthetic GameState for SIMULATION ONLY. The view's opponent hand is
 * nulled (resolvers like Ambusher read `c.faction` and would crash). We fill it
 * with a plausible stand-in drawn from the unseen pool — the evaluator still
 * never sees the opponent's REAL hand, only a randomized hypothesis.
 */
function simHand(game: GameState, view: AiView, rng: () => number): GameState {
  const opponent: PlayerId = view.slot === 'A' ? 'B' : 'A';
  const nulled = game.players[opponent].hand;
  const size = nulled.length;
  const pool = view.unseenValues.length ? view.unseenValues : DECK_I.map((c) => c.value);
  const fake = Array.from({ length: size }, () => {
    const value = pool.length ? pool[Math.floor(rng() * pool.length)]! : 1;
    return DECK_I.find((c) => c.value === value)!;
  }) as Card[];
  return {
    ...game,
    players: {
      ...game.players,
      [opponent]: { ...game.players[opponent], hand: fake },
    },
  };
}

/** Surgeon -> Djinn win-line, and Djinn-once-losable. Returns 0 when not applicable. */
function comboBonus(cardValue: number, view: AiView, weights: AiWeights): number {
  const mine = view.game.players[view.slot].hand;
  const pendingSum = (view.game.players[view.slot].pendingModifiers ?? []).reduce((a, b) => a + b, 0);
  if (cardValue === 3 && mine.some((c) => c?.value === 16)) return 6.0 * weights.comboAppetite;
  if (cardValue === 16 && pendingSum <= -4) return 12.0 * weights.comboAppetite;
  return 0;
}

/** Score ability choices by simulating each through the real engine. Pure — never mutates the live state. */
export function chooseAbility(
  view: AiView,
  choices: AbilityChoice[],
  currentIndex: number,
  weights: AiWeights = defaultWeights,
  skill: AiSkill = defaultSkill,
  rng: () => number = Math.random,
): AbilityChoice {
  if (choices.length === 0) throw new Error('chooseAbility called with no legal choices');
  if (!skill.simulateAbilities) {
    return pickTopN(choices.map((item) => ({ item, score: rng() })), Math.max(1, skill.topN), rng);
  }
  const scored = choices.map((choice) => {
    // Simulate on a synthetic (non-nulled) hand so resolvers work — but never on
    // the opponent's real cards. applyValidatedChoice is pure; the live game is untouched.
    const candidate = applyValidatedChoice(simHand(view.game, view, rng), choice);
    let score = signetDiff(view, candidate); // true lookahead signet differential
    score += (rng() - 0.5) * 2 * (weights.volatility + skill.volatilityBonus) * 4;
    return { item: choice, score };
  });
  return pickTopN(scored, skill.topN, rng);
}

const IMPOSSIBLE = 1e9;

/** Choose a hand index by expected value over the unseen opponent pool. */
export function chooseHandIndex(
  view: AiView,
  weights: AiWeights = defaultWeights,
  skill: AiSkill = defaultSkill,
  rng: () => number = Math.random,
): number {
  const hand = view.game.players[view.slot].hand;
  if (hand.length === 0) throw new Error('chooseHandIndex called with an empty hand');
  const pendingSum = (view.game.players[view.slot].pendingModifiers ?? []).reduce((a, b) => a + b, 0);

  const scored = hand.map((c, i) => {
    if (!c) return { item: i, score: -IMPOSSIBLE };
    const base = c.value + pendingSum;
    let winP = 0, tieP = 0, loseP = 0;
    if (skill.modelOpponent && view.unseenValues.length) {
      const below = view.unseenValues.filter((v) => v < base).length;
      const equal = view.unseenValues.filter((v) => v === base).length;
      winP = below / view.unseenValues.length;
      tieP = equal / view.unseenValues.length;
      loseP = 1 - winP - tieP;
    } else {
      const rival = Math.max(0, Math.min(1, (17 - base) / 16));
      winP = rival;
      loseP = 1 - rival;
    }

    const ability = ABILITY_VALUE[c.value] ?? 0.4;
    const ev = winP * 1.0 + loseP * ability * weights.abilityAppetite + comboBonus(c.value, view, weights);
    const noise = (rng() - 0.5) * 2 * (weights.volatility + skill.volatilityBonus) * 3;
    return { item: i, score: ev + noise };
  });

  return pickTopN(scored, skill.topN, rng);
}