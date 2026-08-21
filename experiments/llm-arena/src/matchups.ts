import { loadProvider, type ProviderConfig } from './llm.js';

export interface Matchup {
  id: number;
  name: string;
  sideA: ProviderConfig;
  sideB: ProviderConfig;
}

/**
 * 3 head-to-head matchups. Each side is a provider loaded from env:
 *   LLM_ARENA_PROVIDER_A/B_KEY, LLM_ARENA_PROVIDER_A/B_MODEL, LLM_ARENA_PROVIDER_A/B_BASE_URL (optional).
 * The default BASE_URL is Google's OpenAI-compatible endpoint (free tier works there).
 *
 * To change lineups, set the *_MODEL / *_KEY / *_BASE_URL env vars per matchup run.
 * Example (2 Gemini models):
 *   LLM_ARENA_PROVIDER_A_MODEL=gemini-3.7-flash  LLM_ARENA_PROVIDER_A_KEY=...
 *   LLM_ARENA_PROVIDER_B_MODEL=gemini-3.5-flash-lite  LLM_ARENA_PROVIDER_B_KEY=...
 */
export function loadMatchups(): Matchup[] {
  const A = loadProvider('A');
  const B = loadProvider('B');
  return [
    // Single matchup — the env defines A vs B. Swap env between runs for other lineups.
    { id: 1, name: `${A.name}:${A.model} vs ${B.name}:${B.model}`, sideA: A, sideB: B },
  ];
}
