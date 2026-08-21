# Duel for Cardia — LLM Arena

Pit two real LLM **models** against each other playing genuine Duel for Cardia games
(engine-driven, reasoned moves), record every decision, and aggregate game-design
insights. This is a read-only experiment harness — it drives the engine, never modifies it.

## What it does
- Each turn, hands a model a **fair view** (its hand, public board, score, legal actions —
  the opponent's hand is hidden) via `buildAiView`.
- Asks it to *reason* then pick a legal move; validates the reply against the engine's
  legal set; falls back to the first legal option if a model returns garbage (no hard stalls).
- Advances the engine deterministically (seeded) and records each move+reasoning+state to JSONL.
- Aggregates wins, score margins, game lengths, card usage, and ability triggers across N games.

## Setup
```bash
# from repo root (links the engine workspace)
cd ~/pers/duel-for-cardia && npm install
npm install --workspace=@cardia/llm-arena

# configure providers
cd experiments/llm-arena
cp .env.example .env      # then fill in your API keys/models (see comments)
```

## Run
```bash
# all runs load providers A vs B from .env
npm run arena -- --games 100          # the full experiment
npm run arena -- --games 100 --pilot  # pilot caps at 10 games (quick smoke test)
```
Output: JSONL per game in `data/` (gitignored) + `data/_report.txt` aggregate.

While the harness runs it also starts a **live monitor** on port 3903
(`LLM_ARENA_MONITOR_PORT`). Open it in a browser to watch the models play in
real time — the live board, each model's current reasoning, the running
win/loss tally, and recent game results:

```
http://localhost:3903/monitor.html
```

To preview the monitor with mock models (no API key / no real games yet):
```bash
npm run mock-monitor    # plays 5 mock games on :3903, keeps the server up
```

## Matchups
The env defines **exactly two** opponents (A vs B). To run 3 different head-to-heads,
run the command 3× with different env values, or set providers per run:
```bash
LLM_ARENA_PROVIDER_A_MODEL=gemini-3.7-flash       LLM_ARENA_PROVIDER_B_MODEL=gemini-3.5-flash-lite npm run arena -- --games 100
LLM_ARENA_PROVIDER_A_MODEL=gemini-3.5-flash       LLM_ARENA_PROVIDER_B_MODEL=deepseek-r1 npm run arena -- --games 100
LLM_ARENA_PROVIDER_A_MODEL=groq/llama-3.3-70b     LLM_ARENA_PROVIDER_B_MODEL=gemini-3.5-flash-lite npm run arena -- --games 100
```

## Free models (verified)
- **Gemini Flash** (3.7/3.6/3.5/3.5-lite) — genuinely free input+output incl. thinking tokens.
  Default endpoint already points at Google's OpenAI-compat API.
- **DeepSeek / OpenRouter :free / Groq** — set `*_BASE_URL` to their OpenAI-compat endpoint.

## Tests
```bash
npm run test           # parse + driver (mock LLM) — no API key needed
```
The driver test proves a full multi-game run completes with a mocked LLM.

## Config
All via env (see `.env.example`). Keys are never committed (gitignored `.env`).
