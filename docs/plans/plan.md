# Duel for Cardia — Online 2-Player Website: Build Spec

Rules source of truth: [`docs/reference/cards.json`](../reference/cards.json) (all 16 Deck I cards, verified against the real card faces) + [`docs/reference/rules-extract.md`](../reference/rules-extract.md) (phase structure, win conditions, encounter-row mechanics).

## Status
- `packages/engine` — done. 57 tests.
- `packages/server` — done. 19 tests (XState machine in isolation + Colyseus `MatchRoom` wrapping it). Real, runnable (`npm start` boots an actual Colyseus server on port 2567; verified it does).
- `packages/client` — functionally complete for the core loop, including all interactive ability UI. 30 tests (Zustand store, Lobby, GameBoard, EncounterRow, AbilityPrompt). React + Zustand + `@colyseus/sdk`. Verified end-to-end in a real browser against the real running server: create room → join → play a card → see the live XState phase update over the network.
  - `AbilityPrompt` covers all target-picker cards (Void Mage, Ambusher, Swamp Guardian, Magistra, Inventor) and Palace Guard's full two-step flow (faction pick → opponent's real discard-or-decline decision).
  - Real bug found and fixed while building this: Puppeteer's replacement card had been wired to ask the *acting player* to supply a hand index via `CHOOSE_TARGET` — nonsensical, since they can't see the opponent's hidden hand. Fixed server-side: the random draw is now rolled entirely by the server in `resolvePuppeteerIfPresent`, no player input, matching the "server-rolled, not player-influenced" spec from earlier in this doc.
  - Still missing: reveal/ability *animation* beats (currently instant state swaps, functionally correct but not visually sequenced) and general visual polish — both explicitly deferred per the "functional first" decision.
- Session/room management (beyond basic create/join) and Docker deploy — not started.

Known gaps carried from earlier phases, still true: Deck II/location cards out of scope; Judge's `reevaluateWithJudges` not wired into the general reevaluate path; Magistra can only copy the 4 fixed-function instant abilities (Hired Blade, Surgeon, Fortune Teller, Djinn) — copying a card that itself needs a further player choice isn't supported, no nested-choice UI exists for it.

## Scope
- Deck I only (16 cards). Deck II and location cards are out of scope.
- Single round per match (first to 5 signets / instant-win ability / opponent-can't-play). No best-of-3.
- Two known players per match, joining via a private room code delivered as a shareable link (`/join/ABC123`, auto-fills the code). No accounts, no public matchmaking.
- Abilities are hardcoded per-card (no data-driven ability DSL).
- Self-hosted on your own machine — no cloud dependency.
- UI: functional and clean first; illustration/animation is a later pass once the loop works end-to-end.

## Architecture: the encounter row
State is **not** a single mutable "current round" object. Every played pair of cards stays on the table, in sequence, as an **encounter row** — an append-only list of encounter slots. Abilities reference relative positions (*previous encounter*, *following encounter*, *past encounters*), and signets/modifiers/tokens live on individual cards inside specific slots, retroactively changeable at any time. Any slot must be independently re-evaluable.

## Data model (`packages/engine/src/types.ts` — implemented)
```ts
type PlayerId = 'A' | 'B';
type Faction = 'Rebellion' | 'Academy' | 'Guild' | 'Dynasty';

interface Card { value: number; name: string; faction?: Faction }

interface PlayedCard {
  card: Card; owner: PlayerId; modifiers: number[];
  ongoingTokens?: string[]; extraSignets?: number;
}

interface EncounterSlot {
  cardA: PlayedCard; cardB: PlayedCard; signetHolder: PlayerId | null;
  discarded?: boolean; forcedTie?: boolean; reclaimedBy?: PlayerId;
}

interface PlayerState { hand: Card[]; deck: Card[]; discard: Card[]; pendingModifiers?: number[] }

interface GameState {
  players: Record<PlayerId, PlayerState>; encounters: EncounterSlot[];
  winner: PlayerId | 'draw' | null; nextEncounterFaceUpFor?: PlayerId;
}

type AbilityResolver = (state: GameState, context: { encounterIndex: number; loser: PlayedCard }) => GameState;
```

## Engine functions (`packages/engine/src` — implemented, 55 tests)
- `resolveEncounter(cardA, cardB)` → new `EncounterSlot`, signet to higher influence, null on tie.
- `reevaluateEncounter(slot)` → recompute signet holder after modifiers change; never re-fires abilities.
- `activatePhase2(state, resolvers)` → dispatches to the current encounter's loser's resolver only; ties and past encounters never trigger.
- `countSignets(state, player)`, `checkPhase1Win(state)`, `checkEndOfRoundWin(state)` → win conditions.
- `endRound(state)` → draw step (1 card/player, no reshuffle, empty deck ≠ loss).
- One resolver per card in `src/cards/*.ts`, registered in `src/cards/index.ts` (`deckIResolvers`) for the 9 needing no per-activation target; the other 7 (Void Mage, Palace Guard, Ambusher, Puppeteer, Inventor, Swamp Guardian, Magistra) are resolver *factories* built by the caller once a target/choice is known.

## Multiplayer state machine: XState actor inside a Colyseus Room
One Colyseus **Room** per match. Instead of hand-rolling phase-guard logic in the Room class, an **XState v5 actor** owns the state machine; the Room subscribes to it and mirrors its context into `room.state` for Colyseus's own schema sync to broadcast. XState handles *when* a transition is legal; the already-tested Phase 1 engine functions handle *what* happens — the machine's `actions` call straight into `resolveEncounter`, `activatePhase2`, `reevaluateEncounter`, etc., never reimplementing game rules.

```
awaitingPlay      both players send PLAY_CARD (parallel region: player A's submission and
                  player B's submission are independent states-within-a-state; the transition
                  out only fires once both are in)
   → reveal         entry action calls resolveEncounter — no player input, immediate auto-transition
   → awaitingAbilityChoice   guarded: only entered if the losing card's resolver needs a target;
                             skipped straight to resolve otherwise
   → awaitingOpponentResponse   guarded: ONLY entered for Palace Guard — event source flips to
                                 the opponent, not the acting player
   → resolve         entry action applies the resolver, re-evaluates affected encounters
   → roundEnd        entry action calls endRound, then checkEndOfRoundWin
   → awaitingPlay (loop), or gameOver
```

Each `awaiting*` state that takes player input declares an **`after: { 120_000: {...} }`** delayed transition — XState's built-in timeout primitive — that fires the least-powerful default choice if no `RESPOND` event arrives in 2 minutes. This is a first-class feature of the library, not a bolted-on `setTimeout`, which is the concrete reason XState earns its dependency cost here over a hand-rolled machine.

### Per-ability handling rules
- **Palace Guard**: opponent gets a real interactive prompt (discard-or-not) — the only card whose event source is the opponent rather than the current acting player, i.e. the only one needing `awaitingOpponentResponse`.
- **Target pickers** (Void Mage, Inventor, Swamp Guardian, Magistra): a machine **guard function** computes the legal-target set server-side; only legal targets are ever sent to the client, and `CHOOSE_TARGET` events with an illegal target are rejected by the guard rather than trusted.
  - Magistra's legal set: the player's own played cards with influence ≥ Magistra's current influence AND an **instant**-type ability.
- **Fortune Teller**: sets `nextEncounterFaceUpFor` in context; a guard on the next `awaitingPlay` entry makes that one round sequential instead of parallel — the flagged player's opponent submits and reveals first, then the flagged player chooses with full information.
- **Puppeteer**: random hand-index draw is rolled server-side inside the resolve action (true random, not player-influenced).
- **Disconnect during any `awaiting*` state**: the built-in 2-minute `after` transition above fires the least-powerful legal default (e.g. Palace Guard's opponent auto-declines) — deterministic, never random.

## Frontend
- Two views: **Lobby** (create/join room by link) and **Game board**.
- Game board: own hand (playable cards), encounter row (scrollable), signet counts, the reveal beat, and target-picker/prompt UI for the ability states above.
- Reveal and ability-resolution are distinct, clearly-sequenced animation beats — the rulebook's biggest real-world source of confusion is players losing track of which phase they're in.
- Functional-first: plain component styling now, art/animation later.
- **State: Zustand store**, not plain hooks. One slice mirrors the Colyseus room (updated via the room's `onStateChange` callback — read-only from the client's perspective, server is authoritative), a second slice holds UI-only state (selected card index, which target-picker is open). Keeping these as separate slices avoids ever conflating "what the server says is true" with "what the user is fiddling with before submitting."

## Session/room management
- Create room → get link → send to friend → friend joins → both ready-up → game starts.
- Reconnect within a room: Colyseus's built-in handling.
- Rematch: fresh room reusing the same two players' connection (single-round, not best-of-3).

## Deploy
- Docker Compose: one container for the Colyseus server + static-served React build, behind Caddy/nginx for TLS if exposed beyond LAN.
- Port-forwarding + free dynamic DNS is sufficient; no managed cloud service.

## Repo layout
`npm` workspaces, same monorepo as the existing engine:
```
packages/
  engine/   existing, unchanged — pure rules logic, 55 tests
  server/   new — Colyseus Room + XState actor, imports @cardia/engine directly
  client/   new — React + Zustand, Colyseus client SDK, imports @cardia/engine's types directly
```
No publishing/versioning needed for a private 2-person project — server and client just depend on `@cardia/engine` as a workspace package.

## Low-level diagram
```
┌─────────────────────┐        WebSocket (Colyseus)      ┌───────────────────────────────┐
│  React Client (Zustand)│◄─────────────────────────────►│  Colyseus Room (1 per match)   │
│  - Lobby (join/create) │  per-client filtered state      │  - XState actor (owns phase)    │
│  - Hand view            │  (opponent hand = backs only)   │  - room.state mirrors context   │
│  - Encounter row view    │                                │  - Room code / player slots     │
│  - Reveal + target-picker │                              └───────────────┬─────────────────┘
│    / opponent-prompt UI    │                                              ▼
└─────────────────────┘                                ┌───────────────────────────────┐
                                                          │  Rules Engine (pure TS, tested)  │
                                                          │  packages/engine/src              │
                                                          │  called from XState actions        │
                                                          └───────────────┬─────────────────┘
                                                                          ▼
                                                          ┌───────────────────────────────┐
                                                          │  Deck I card data (16 cards)     │
                                                          │  docs/reference/cards.json         │
                                                          └───────────────────────────────┘

Deploy: Docker Compose (Colyseus server + React static build) behind Caddy/nginx, on your machine.
```

## Known gaps (not blockers, tracked for completeness)
- Deck II (8/16 cards unsourced) and location cards: out of scope by design.
- Judge's future-tie reevaluation (`reevaluateWithJudges`) exists but isn't wired into the general `reevaluateEncounter` path yet.
- Magistra's "instant abilities only" restriction isn't enforced by the resolver factory yet (enforce it when building the legal-target picker above).

## Build order
1. `packages/server`: XState machine first, in isolation, TDD'd the same way the engine was (write the failing state-transition test first, no Colyseus involved yet) — the machine's actions call the existing engine functions, never reimplement rules.
2. Wrap the machine in a Colyseus Room: `onCreate` spawns the actor, `onMessage` sends events into it, `actor.subscribe` mirrors context into `room.state`.
3. React lobby + game board, Zustand store, Colyseus client SDK wiring.
4. Session/room management (create/join/reconnect/rematch).
5. Docker Compose deploy.
