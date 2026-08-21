import type { AiSkill, AiWeights } from './ai-opponent-policy.js';

/**
 * AI personalities and difficulty tiers.
 *
 * Personality is INDEPENDENT of difficulty — Orrin on Guided is still the
 * combo-hunter, just sloppier. That is what makes the three opponents feel
 * distinct rather than three skins on one brain.
 */

export const PERSONALITIES: Record<string, AiWeights> = {
  //                 abilityAppetite  volatility  denial  comboAppetite
  morrow: { abilityAppetite: 0.55, volatility: 0.10, denial: 0.50, comboAppetite: 0.30 },
  veyra:  { abilityAppetite: 0.30, volatility: 0.18, denial: 0.85, comboAppetite: 0.25 },
  orrin:  { abilityAppetite: 0.90, volatility: 0.35, denial: 0.40, comboAppetite: 0.95 },
};

export const SKILLS: Record<'guided' | 'recommended' | 'competitive', AiSkill> = {
  guided:      { simulateAbilities: false, modelOpponent: false, topN: 4, volatilityBonus: 0.4 },
  recommended: { simulateAbilities: true,  modelOpponent: true,  topN: 2, volatilityBonus: 0.1 },
  competitive: { simulateAbilities: true,  modelOpponent: true,  topN: 1, volatilityBonus: 0 },
};

/** The player-facing description shown in onboarding, keyed by tier. */
export const DIFFICULTY_COPY: Record<'guided' | 'recommended' | 'competitive', string> = {
  guided: 'Makes simpler plays and leaves you room to learn.',
  recommended: 'A fair match while you learn the game.',
  competitive: 'Plans further ahead and punishes obvious mistakes.',
};
