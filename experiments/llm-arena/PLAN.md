# LLM-vs-LLM Experiment Harness — Duel for Cardia

Author: Laraib · Status: PLAN → implementing · Scope: NEW read-only subsystem; does NOT touch game runtime.

## What this is
A side project that pits TWO different LLM models against each other playing real Duel for Cardia games (engine-driven, reasoned moves), records everything to JSONL, and aggregates game-design insights (which cards/abilities win, which are underused, tie rates, model "behaviour").

## Why it's a good idea (evidence)
Self-play is how the best game AIs are built (AlphaZero, RLCard's NFSP on Dou Dizhu). Our engine already has typed legal moves + fair hidden-info views — exactly what a self-play driver needs. LLM-vs-LLM with reasoning gives game-design data for free (no GPU), vs. true RL weight-training which needs heavy compute.

## Architecture
```
experiments/llm-arena/
  src/
    prompt.ts        # serialize buildAiView + legalChoices -> LLM prompt
    parse.ts         # parse LLM reply -> typed legal move; illegal -> retry/fallback
    llm.ts           # OpenAI-compatible chat client (works for Gemini free, OpenRouter, Groq, DeepSeek)
    recorder.ts      # append JSONL per move + per game
    runGames.ts      # play N games for a matchup, aggregate
    matchups.ts      # the 3 lineups
    main.ts          # CLI: run 3 matchups x 100 games
  data/              # gitignored JSONL output
  README.md
```

Each move, the driver:
1. Reads `buildAiView(game, slot)` (fair — opponent hand nulled).
2. If it's the slot's turn to play a card: prompt = hand + board + score + legal hand indices -> ask model to reason then pick an index.
3. If an ability choice is required: prompt = the legal `AbilityChoice[]` -> ask to pick one; validate against `isValidChoice`; reject/retry if illegal.
4. Sends the event to the engine; engine advances deterministically (seeded).
5. Recorder appends `{game, turn, model, promptHash?, reasoning, chosen, legality, stateSnapshot}`.

## Matchups (for free models)
1. Gemini 3.7 Flash (A) vs Gemini 3.5 Flash-Lite (B)   — one Google key, both free+thinking
2. Gemini 3.5 Flash (A) vs DeepSeek-free via OpenRouter (B)
3. Groq Llama-fast (A) vs Gemini 3.5 Flash-Lite (B)

Models are provider-agnostic via OpenAI-compatible endpoints + env keys.

## CLI
```
npm run arena -- --games 100                    # all 3 matchups x 100
npm run arena -- --matchup 1 --games 100        # one matchup
npm run arena -- --pilot --games 10             # small validation run
```

## Recording (per game, JSONL)
- game id, seed, matchup, models, winner, final score, game length
- per-move: model, phase, reasoning, chosen action, legality, board snapshot
- per-game summary: cards played, abilities triggered, signets

## Aggregated report
- win/loss + margin
- avg game length, tie rate, stall rate
- per-card play rate + win rate (→ which cards are weak/strong)
- per-ability trigger rate (→ which abilities matter)
- model behaviour: aggression (plays high vs low), combo-seeking, legality violation rate

## Config (gitignored .env)
- LLM_ARENA_PROVIDERS / API keys from env (never committed)

## Gates
- Each module unit-tested (prompt shape, parser legality, recorder format).
- A --pilot 10-game run validates end-to-end before scaling to 100.
