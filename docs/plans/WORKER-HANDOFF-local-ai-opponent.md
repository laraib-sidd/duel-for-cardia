# Worker Handoff — Local/Offline AI-Opponent Mode (Duel for Cardia)

**Status:** READY TO EXECUTE with 1 prior-action approval needed first
**Manager:** Quack Mayor · **Worker persona:** "Cardia Dev"
**Date:** 2026-08-07
**Authored via:** `manager-handoff` skill (plan + done-def + decisions + prompt)

> ⚠️ **Handover doc `HANDOVER-2026-08-05.md` is STALE.** It says "not yet started." On disk the
> file-move is already ~95% done and **uncommitted**. Verify against this repo's true state,
> not the doc. Recon below is verified as of this writing.

## True current state (verified)

- Branch: `visual-design` (HEAD). Working tree has **uncommitted** changes:
- **Already moved (steps 1–4 DONE, not committed):**
  - `machine.ts`, `context.ts`, `apply-choice.ts`, `match-state.ts` + their tests
    (`machine/apply-choice/match-state/fixtures`) are now in `packages/engine/src|test`.
  - `packages/engine/src/index.ts` re-exports all of them **and** `./ai-opponent.js`.
  - `packages/server/src/match-room.ts` already imports from `@cardia/engine`.
  - `packages/engine/src/ai-opponent.ts` **exists** (100 lines, complete AiOpponent logic).
- **Not started (steps 5–6, the real remaining work):**
  - `packages/client/src/local-match.ts` — MISSING
  - `packages/client/src/local-connection.ts` — MISSING
  - Lobby "Play vs AI" button — MISSING
  - `store.ts` mode flag (`networked | local`) — MISSING
- **Known blocker found:** `npm run build --workspace=@cardia/engine` fails with
  `TS5055: Cannot write …dist/*.d.ts because it would overwrite input file`. Cause: STALE
  `packages/engine/dist/` (gitignored build output) colliding with outputs. Fix = clean
  `dist` then rebuild. **⚠ This needs the user's one-time approval (destructive rm -rf).**

## Locked decisions (do NOT revisit)

- **True local mode, zero WebSocket** — runs entirely in the browser tab (engine + machine +
  AI in-process). User explicitly chose this over a server-side-only AI.
- The 4 moved modules are pure (no Colyseus/net imports) — confirmed; they belong in `engine`.
- `AiOpponent` pattern = mirror `packages/server/src/bot.ts`'s proven decision tree, but call
  `actor.send()` in-process instead of over the WebSocket. Read `bot.ts` first.
- Puppeteer(10) stays server-rolled in `resolvePuppeteerIfPresent` — AI never influence-exposes it.
- Keep the existing networked multiplayer path fully working; local mode is an ADD, not a replace.
- Branch isolation pattern: prior branches (`main`/`ui-readability`/`visual-design`) preserved —
  do not delete. If you add a branch, follow the pattern.

## Plan (steps in order, each with a gate)

1. **Obtain approval** to clean `packages/engine/dist` (the `rm -rf`). Ask me / the user — do
   not `rm` without sign-off. (ESCAPE: if not approved, commit moves first, re-derive the
   clean-build path, or note it blocking — do NOT silently work around.)
2. **Commit the in-flight move** (or confirm it's already consistent) — moves + `ai-opponent.ts`
   + `match-room.ts` wiring form one logical commit. Verify `npm test --workspaces` passes
   (should be 110) BEFORE piling client work on top. This is the checkpoint.
3. **`packages/client/src/local-match.ts`** — `createActor(createMatchMachine(newMatchState()))`,
   start it, subscribe an `AiOpponent` instance for slot B. Zero `@colyseus/sdk`, zero WebSocket.
   GATE: typechecks, follows `ai-opponent.ts` + `bot.ts` API.
4. **`packages/client/src/local-connection.ts`** — mirror `connection.ts`'s exact exported
   signatures (`playCard`, `chooseTarget`, `respond`) driving the local actor instead of
   `room.send(...)`. GATE: App can call it interchangeably.
5. **`store.ts` mode flag** — `mode: 'networked' | 'local'`. GATE: minimal branching, no
   component rewrite.
6. **Lobby "Play vs AI" button** next to "Create game"/"Join". GATE: UI present, wires local mode.
7. **Full tune-up:** `npm test --workspaces` (110 passing), `tsc --noEmit -p
   packages/client/tsconfig.json` clean, `npm run build --workspace=@cardia/client` clean.

## Done definition (success looks like)

- [ ] All 110 existing tests still pass, PLUS new tests for local mode if feasible.
- [ ] `packages/client` typechecks (`tsc --noEmit`) and builds clean.
- [ ] Engine + server build clean (after the approved dist clean).
- [ ] A human can open the client, click "Play vs AI", and play a full game with an AI opponent
      **with zero WebSocket/server running** — verified in a real browser, not just asserted.
- [ ] Networked multiplayer still works unchanged.
- [ ] Durable learnings reported back to the manager (inputs to `pers-knowledge.md`) — do NOT
      edit `pers-knowledge.md` yourself.
- [ ] Session logged via `scripts/session_log.sh`.

## Worker prompt (paste this — the whole handoff)

> You are **Cardia Dev**, working in `~/pers/duel-for-cardia` (branch `visual-design`). Read
> `docs/plans/HANDOVER-2026-08-05.md` for project context, BUT be warned: it is stale — the
> engine-file move it describes as "not yet started" is already ~done and uncommitted. Read
> `docs/plans/WORKER-HANDOFF-local-ai-opponent.md` for the TRUE current state and the plan.
>
> Your task: finish the **local/offline AI-opponent mode** (steps 3–7 of that handoff): create
> `client/src/local-match.ts` + `local-connection.ts`, add a `mode` flag to `store.ts`, add a
> "Play vs AI" button to `Lobby.tsx`, so a game runs entirely in the browser with zero WebSocket.
> Locked: true-local, mirror `bot.ts`'s AI logic via in-process `actor.send()`, keep networked
> play working, preserve branch isolation.
>
> Sequence: (1) get approval to clean the stale `packages/engine/dist` (the build is currently
> broken with TS5055 — do NOT `rm` without sign-off); (2) commit the in-flight move + verify
> `npm test --workspaces` passes (110) as your checkpoint; (3–6) implement the client local
> mode; (7) verify: all tests pass, `tsc -p packages/client/tsconfig.json --noEmit` clean,
> client builds, AND prove a full human-vs-AI game works with no server running.
>
> Verify at each gate and show real output — never assert "should work." Two failed fixes on the
> same file → stop and ask. Report durable learnings back (do not edit `pers-knowledge.md`
> yourself, and do not log to `git` unless asked). Author any progress notes as **(Laraib)**.