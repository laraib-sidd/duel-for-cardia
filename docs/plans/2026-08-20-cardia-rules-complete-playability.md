# Duel for Cardia — Rules-Complete Playability Plan

> **Status:** PLAN ONLY — no implementation changes are authorized by this document.
>
> **For Hermes:** Implement task-by-task with TDD. Re-verify every rule against
> `docs/reference/rules-extract.md`, `docs/reference/cards.json`, and the official
> rulebook PDF before coding. Do not trust the stale 2026-08-05 handover.

**Goal:** Make Duel for Cardia genuinely playable by modeling every Deck I ability as a legal,
visible, state-changing action whose influence, signets, ongoing effects, encounter positions,
hand/deck contents, and future choices remain correct after retroactive changes.

**Architecture:** Keep one pure rules engine as the source of truth for both Colyseus multiplayer
and local/offline AI. Replace scattered modifier/signets mutations with a central encounter-row
settlement/reconciliation layer. Make ability choices explicit typed requests with server/engine
legal-target validation; the React UI renders only those legal requests. Local AI uses the same
request/validation path and never submits guessed payloads.

**Tech Stack:** TypeScript 5.6+, XState v5, React 18, Zustand, Colyseus, Vitest, Vite, npm
workspaces.

---

## 1. Verified diagnosis: why the current game is not genuinely playable

The current repository is `visual-design`, HEAD `0ca08f6`, pushed and synchronized with
`origin/visual-design`. The working tree currently has only the untracked handover document
`docs/plans/HANDOVER-2026-08-09.md`. The last verified baseline was 132 passing tests, client
`tsc --noEmit` clean, and client build clean. Those checks prove the software runs; they do not
prove that the card game is rules-complete.

The audit found these gameplay blockers:

1. **Influence mutations do not have one reconciliation path.** `reevaluateEncounter()` exists
   but is not consistently called after Clockmaker, Inventor, Palace Guard, Void Mage, Judge,
   Mediator, Puppeteer, Swamp Guardian, or Treasurer changes state.
2. **Ongoing abilities are not globally active.** `Judge` exposes `reevaluateWithJudges()` but
   it is not wired into general settlement. `Mediator` stores `forcedTie`, but clearing its
   token does not remove the forced tie and restore the natural winner.
3. **Signet display and signet calculation disagree.** The engine counts `extraSignets`, but
   `GameBoard.countSignets()` counts only `signetHolder`, so Treasurer's effect is invisible in
   the UI.
4. **Discarded/reclaimed encounters remain as positional array entries.** The rulebook says
   when both cards leave a past encounter, the gap closes. Keeping tombstones means
   "previous" and future positional references are wrong after Hired Blade or Swamp Guardian.
5. **The current `discarded` marker does not remove a Hired Blade encounter from signet totals.**
   A card can be discarded while its original signet still counts.
6. **Ability payloads are effectively unvalidated.** `CHOOSE_TARGET` accepts `unknown`; the
   engine trusts arbitrary indices/sides/deltas. The local test intentionally sends one generic
   invalid payload for every ability, which proves only that the machine advances, not that the
   ability worked.
7. **Several pickers expose the wrong legal target set.** Void Mage is limited to the current
   encounter, Inventor hard-codes the current encounter and allows arbitrary deltas, Magistra
   offers fixed card values rather than legal played cards, and Swamp Guardian does not fully
   model encounter removal/position changes.
8. **Fortune Teller's reveal order is represented only as a flag.** The networked client does
   not receive a public face-up pending card between submissions, so the actual strategic
   information advantage is absent.
9. **The local AI uses random or invalid choices.** It can choose a Magistra source that was not
   played, send an invalid Inventor payload, select an invalid Swamp Guardian target, or pick a
   Void Mage target without considering the actual legal cards. It must choose from engine-
   generated legal actions.
10. **The UI does not explain live influence/signets/tokens well enough to make retroactive
    effects understandable.** Players need to see why a signet moved, what an ongoing token is
    doing, what a modifier changes, and which card/encounter an ability targets.

The rest of this plan addresses the rules model first, then the UI and AI.

---

## 2. Rules and gameplay contract

### 2.1 Encounter-row invariants

The engine must maintain these invariants after every public event and every ability resolution:

- Every active encounter contains two cards that are still in play.
- An encounter's natural influence is `card.value + sum(card.modifiers)`.
- `signetHolder` is derived from the current active rules:
  - higher influence wins;
  - equal influence is a tie;
  - an active Mediator token forces a tie;
  - an active Judge token awards a natural tie to that Judge owner;
  - two active Judges on a tie cancel each other and award no signet.
- A signet is never counted for an encounter marked discarded/reclaimed; preferably such slots
  are removed from the active row immediately, while an append-only event log preserves what the
  player saw.
- `extraSignets` represent physical additional signets attached to a specific card, including a Treasurer signet. When Treasurer activates, place the additional signet on the card that won the previous encounter at that moment; it may be the opponent's card and remains while Treasurer is active. If an influence change alters that encounter's result, transfer **all** signets on the former winning card to the new winner; if the result becomes a tie, return all signets from that encounter to supply. The Treasurer signet participates in this normal movement/removal.
- Changing modifiers or ongoing tokens may move/clear a signet but never fires a newly-losing
  past card's ability. Only the current encounter's original losing card activates Phase 2.
- If an ability removes both cards from a past encounter, the active encounter row closes the
  gap. All later positional references use the compacted active row.
- All ability target indices refer to the current active row at the moment the request is issued;
  stale requests are rejected rather than applied to a different card.

### 2.2 Match phases

The player-facing flow must be explicit:

1. **Choose/play:** each player selects one hand card. Pending modifiers are shown on the card
   that will receive them. A card cannot be submitted if its hand index is stale.
2. **Reveal:** normally simultaneous. Fortune Teller creates a sequential reveal: the flagged
   player submits and their card becomes public; then the other player sees that card and submits.
3. **Initial settlement:** compare influence and show the provisional signet/winner.
4. **Phase 2 ability:** only the current encounter's original loser activates its ability. The
   UI displays the exact card, effect text, current influence, and legal choices. Auto abilities
   resolve visibly but require no input.
5. **Reconciliation:** apply the ability transaction, recompute all affected encounters and
   dynamic Treasurer/Judge/Mediator effects, move signets, and emit a human-readable event.
6. **Draw/end:** draw one card per player, check the win condition, or return to Choose/play.
7. **Game over:** explain whether the win came from 5+ signets, an instant-win card, or the
   opponent being unable to play. Provide rematch/exit without leaking hidden state.

### 2.3 Signet and score presentation

Every active played card shown in the encounter row must expose:

- base value;
- current modifier list and computed influence;
- main signet, if the card currently wins;
- Treasurer bonus signet(s), if dynamically applicable;
- ongoing tokens and their exact effect;
- discarded/reclaimed status in the event log, not as an active score-bearing card.

The scoreboard must call the engine's `countSignets()` or receive a derived score from the same
engine snapshot. The client must never recalculate signets using a simplified `filter(signetHolder)`
expression.

---

## 3. Card-by-card behavior contract

This table is the product/rules contract the implementation and tests must satisfy. “Current
loser” means the card that lost the initial current encounter; passive changes do not trigger
another ability.

| Value / card | Trigger and user action | Influence/signets/effect that must be visible |
|---|---|---|
| **1 Hired Blade** | If it is the current loser, discard both cards in the current encounter. No target. | Remove the current encounter from active play; return its main/bonus signets to the supply; discard both cards; compact positional references. It must not leave a counted signet behind. |
| **2 Void Mage** | Choose any one active played card, then choose either “remove all modifiers” or “remove all ongoing tokens.” | Clear the selected property, then reconcile that encounter and all dynamic effects. Removing Mediator/Judge/Treasurer tokens immediately changes ties/signets where applicable. It must work on past/current cards, own/opponent cards, and show every legal card. |
| **3 Surgeon** | No target. The Surgeon owner gets `-5` on the next card they play. | Store a visible pending `-5` marker; consume it exactly when the next card is submitted; apply it before that encounter's comparison. It stays pending across unrelated resolution but never attaches to a card in hand before play. |
| **4 Mediator** | No target. On an outright loss, place an ongoing Mediator token on the losing Mediator. | Current encounter is forced tie, so its signet is removed/returned. The token remains active even if the card later wins. Removing the token clears forced tie and restores the natural/Judge result without retriggering an ability. |
| **5 Saboteur** | No target. Opponent discards the top two cards of their deck, or as many as available. | Opponent deck count drops immediately; cards move face-up to that player's discard; no direct signet change. The action must be logged so the player understands future draws were removed. |
| **6 Fortune Teller** | No target. The opponent of Fortune Teller's owner must play/reveal first next encounter. | The next encounter becomes sequential exactly once. The first card is publicly visible to the other player before their submission; after both cards resolve, the flag clears. Local mode must show the AI's revealed card before the human chooses. |
| **7 Palace Guard** | Losing Palace Guard owner chooses a faction. The opponent sees only matching cards from their own hand and may discard one or decline. | If opponent discards, Palace Guard receives no +7. If opponent declines or has no matching card, add `+7` to Palace Guard, then reconcile the current encounter and move the signet if the winner changes. Invalid indices/factions are rejected. |
| **8 Judge** | Activates only after an outright loss, never on its own tie. No target. | Place Judge ongoing token. Immediately award all prior currently-tied active encounters to Judge's owner; future ties are awarded while token remains. If both sides have active Judges on a tie, no signet. Removing the token re-resolves affected ties. Current outright loss remains an outright loss unless another effect changes it. |
| **9 Ambusher** | Losing Ambusher chooses a faction. Opponent discards every matching card in hand. | Hand/discard changes immediately; no direct signet change. Choices are legal faction values only; the AI should choose based on visible/public state and its own hand knowledge without exposing hidden cards to the human. |
| **10 Puppeteer** | No user target. Discard opposing card and randomly replace it with a card drawn from opponent's hand; replacement ability does not trigger. | Original opposing card moves to its owner's discard; replacement leaves the hidden hand and enters the same slot; re-resolve influence/signets. If the opponent has no hand card, the Puppeteer owner wins immediately because the opponent counts as unable to play. |
| **11 Clockmaker** | No target. Add `+3` to the owner's card in the previous active encounter and to the next card they play. | Reconcile the previous encounter immediately; store a visible pending `+3` consumed on the next play. If the previous encounter was removed, use the now-immediately-previous active encounter. No ability cascade from a signet flip. |
| **12 Treasurer** | Activates after outright loss; no target. Ongoing effect places one additional physical signet on the card that won the previous encounter at activation, including an opponent's card. | The extra signet remains on that card while Treasurer is active. If the previous encounter later changes result, transfer all signets on the former winner to the new winner; if it becomes a tie, return all signets from that encounter to supply. The Treasurer signet participates in this normal movement/removal. |
| **13 Swamp Guardian** | Choose one of the owner's other active played cards/encounters. | Return that own card to hand; discard its opposing card; remove the whole target encounter from the active row; return all signets/bonuses from it; compact positions; show the reclaimed card back in hand. No target may be current, discarded, already reclaimed, or opponent-only. |
| **14 Magistra** | Choose one of the owner's other active played cards whose current influence is at least Magistra's current influence and whose ability is instant (not ongoing). | Copy and resolve the chosen instant ability at Magistra's current context/position, as required by the verified design. If the copied ability needs a choice, enter a nested typed choice flow rather than silently no-op. A copied Hired Blade/Djinn/etc. must have its real consequence. |
| **15 Inventor** | Choose two distinct active played cards anywhere in the row: one gets exactly `+3`, the other exactly `-3`. | Reconcile both affected encounters and every dynamic signet consequence. Targets may include current/past and either owner if the official rulebook says “any”; they cannot be the same card, hand, deck, discard, or removed slot. No arbitrary numeric inputs. |
| **16 Djinn** | No target. If it is the current loser and its ability activates, its owner wins immediately. | Set winner immediately in Phase 2; do not wait for 5 signets or draw. UI explains “Djinn’s ability — instant win.” |

### Primary-source answers (confirmed)

These were checked against the official Hans im Glück rulebook and the official FAQ linked from the publisher's Cardia page:

1. **Puppeteer with an empty opponent hand:** if the discarded opposing card cannot be replaced because the opponent has no cards in hand, the opponent counts as being unable to play and the Puppeteer owner wins immediately.
2. **Magistra positional semantics:** choose one of your other played cards with influence at least equal to Magistra's current influence, including modifiers. Copy the instant ability as if it were printed on Magistra and activate it at Magistra's position.
3. **Treasurer/signets:** Treasurer places an additional physical signet on the card that won the previous encounter; it may be the opponent's card and remains while the ability is active. If an influence change changes the encounter result, transfer all signets from the former winning card to the new winner; if it becomes a tie, return all signets from that encounter to supply. The Treasurer signet participates in this normal movement/removal.

The official FAQ is German, so the statements above are direct translations of its relevant clarifications. The English rulebook in `docs/reference/Cardia_rules_a4_EN.pdf` independently confirms the Puppeteer and Magistra wording; the local PDF is the same primary rulebook used by the existing rules extract.

### Project decision: Swamp Guardian source conflict

The official rulebook PDF's Deck I clarification describes Swamp Guardian as an extra end-of-round draw, while the physical card interpretation already established for this project describes it as reclaiming one of the owner's other played cards and discarding its opposing card. **Laraib has explicitly chosen to keep the physical card interpretation for this implementation.** Do not replace it with the rulebook PDF's draw wording unless Laraib later reverses this decision. The implementation must therefore use the reclaim/remove-encounter behavior specified in the card table above, and this source conflict should remain documented rather than silently “fixed.”

---

## 4. Target state and data-model changes

### Task 1: Introduce a central encounter settlement model

**Files:**
- Modify: `packages/engine/src/types.ts`
- Create/modify: `packages/engine/src/settle.ts` (or another clearly named central module)
- Modify: `packages/engine/src/index.ts`
- Test: `packages/engine/test/settle.test.ts`

Define one pure reconciliation function that receives the complete `GameState` and returns a
state with all active encounter winners, forced ties, Judge ties, dynamic Treasurer awards, and
score totals consistent. It must never trigger abilities. It should expose small pure helpers for:

- current influence;
- legal active-card references;
- natural winner;
- ongoing-rule winner;
- compacting/removing an encounter;
- dynamic Treasurer award calculation;
- score calculation from the reconciled state.

Write failing tests first for: modifier flip, forced Mediator tie, Judge past/future tie, two Judges,
Treasurer bonus, signet removal on tie, discarded/reclaimed slot removal, and no ability cascade.

### Task 2: Replace ad hoc mutations with transaction-style ability results

**Files:**
- Modify: `packages/engine/src/ability.ts`
- Modify: `packages/engine/src/apply-choice.ts`
- Modify: `packages/engine/src/cards/*.ts`
- Test: each relevant existing card test plus `packages/engine/test/ability-transactions.test.ts`

Use typed ability requests/results rather than `unknown` payloads. A result should contain the
mutated state plus a typed event/log entry and, where needed, a next `AbilityRequest` for nested
choices. Every resolver must validate its target against the current state before mutating.

The engine must reject stale/out-of-range/illegal target events with no state change. Do not make
invalid requests “advance anyway.”

### Task 3: Model removed encounters correctly

**Files:**
- Modify: `packages/engine/src/cards/hired-blade.ts`
- Modify: `packages/engine/src/cards/swamp-guardian.ts`
- Modify: `packages/engine/src/types.ts`
- Test: `packages/engine/test/cards/hired-blade.test.ts`, `swamp-guardian.test.ts`,
  `machine.test.ts`

Implement a single removal operation that transfers cards/tokens/signets appropriately and
compacts active encounter positions. Preserve a separate event/history record if the UI needs to
show what disappeared, but do not leave removed encounters in the rules row used by “previous” or
“following” references.

### Task 4: Implement legal-choice generation for all interactive abilities

**Files:**
- Create/modify: `packages/engine/src/ability-choices.ts`
- Modify: `packages/engine/src/apply-choice.ts`, `machine.ts`, `ai-opponent.ts`
- Test: `packages/engine/test/ability-choices.test.ts`

Generate choices from the current state:

- Void Mage: active card references × clear mode.
- Palace Guard: all four factions, plus legal matching opponent-hand discard/decline response.
- Ambusher: all four factions.
- Swamp Guardian: eligible own active non-current encounters.
- Magistra: eligible own active instant cards with current influence threshold.
- Inventor: ordered/distinct pairs of active cards, fixed +3/-3.

The same generator must drive server validation, local UI rendering, and AI decisions.

### Task 5: Add Fortune Teller reveal-order state

**Files:**
- Modify: `packages/engine/src/types.ts`, `machine.ts`
- Modify: `packages/server/src/match-room.ts`
- Modify: `packages/client/src/store.ts`, `connection.ts`, `local-match.ts`
- Test: engine machine tests, server match-room tests, client local/network tests

Represent a public pending reveal separately from hidden hands. The flagged player submits first;
the opponent receives only the revealed card and can then submit. The hidden unsubmitted card must
never be broadcast. Local mode must use the same state semantics even though there is no network.

### Task 6: Make all existing card resolvers rules-complete

Implement in this order, one card/test at a time:

1. Hired Blade removal/signets.
2. Mediator token and removal/reconciliation.
3. Judge global tie behavior.
4. Treasurer dynamic extra signet.
5. Clockmaker previous/next modifier effects.
6. Void Mage target clearing/reconciliation.
7. Palace Guard +7/discard branch/reconciliation.
8. Inventor fixed two-target modifiers.
9. Swamp Guardian row removal/reclaim.
10. Magistra legal threshold and nested instant resolution.
11. Fortune Teller public reveal flow.
12. Puppeteer empty-hand rule after primary-source confirmation.
13. Saboteur/Ambusher hand/deck effects and logs.
14. Djinn immediate winner.

Each card task requires a RED test that asserts both state mutation and signet/score consequence,
then GREEN implementation, then the full engine suite.

---

## 5. Client/product plan

### Task 7: Build an explicit ability-request UI

**Files:**
- Modify: `packages/client/src/AbilityPrompt.tsx`
- Create/modify: `packages/client/src/ability-choice-view.tsx`
- Modify: `packages/client/src/App.tsx`, `store.ts`
- Tests: `packages/client/test/AbilityPrompt.test.tsx`, new choice-view tests

The modal must be driven by typed legal choices from the engine, not hard-coded assumptions.
Every prompt must show:

- triggering card and current influence;
- exact ability text;
- what is currently at stake (current signet, affected encounter, possible +7/+3/-3, etc.);
- only legal targets/actions;
- a clear “Decline” only where the rules allow declining;
- disabled/empty-state explanation when no legal target exists;
- confirmation and resulting event text.

Replace the current Void Mage own/opponent selector with a list of all legal active cards. Replace
Inventor numeric inputs with two distinct card selectors and fixed +3/-3. Replace Magistra's fixed
value buttons with legal played-card choices and support nested requests. Swamp Guardian must label
which encounter will disappear and what card returns to hand.

### Task 8: Make encounter history explain score movement

**Files:**
- Modify: `packages/client/src/GameBoard.tsx`, `EncounterRow.tsx`, `PlayArea.tsx`
- Modify: `packages/client/src/game-helpers.ts`, `card-render-helpers.ts`
- Tests: `GameBoard`, `EncounterRow`, and new score/reconciliation UI tests

Display modifiers, influence totals, signets, Treasurer bonus, ongoing tokens, forced tie, and
removed-card events. Use the engine-derived score instead of a client-local simplified count.
Every retroactive change should create a readable event such as:

- “Clockmaker added +3 to the previous encounter: A now wins; signet moved to A.”
- “Void Mage removed Mediator’s token: forced tie cleared; B wins the encounter.”
- “Treasurer made the previous winner worth +1 signet.”
- “Swamp Guardian reclaimed X: encounter removed; its signet returned to supply.”

### Task 9: Make Fortune Teller understandable

**Files:**
- Modify: `packages/client/src/phase-text.ts`, `GameBoard.tsx`, `PlayArea.tsx`
- Tests: client reveal-order tests

When the opponent's card is public before the human chooses, show a prominent “Opponent revealed
X — choose your card” state. Do not show hidden card data before the correct reveal event.

### Task 10: Fix the basic play interaction and accessibility contract

**Files:**
- Modify: `packages/client/src/GameBoard.tsx`, `styles.css`
- Tests: `GameBoard.test.tsx`

A card click must visibly select it; the primary action must become enabled and name the selected
card; keyboard Enter/Space must work; no click should be swallowed by animation/tooltip layers.
Keep the play action disabled only when selection is absent or the engine says the player cannot
submit yet. Add a visible pending-modifier badge to cards affected by Surgeon/Clockmaker.

---

## 6. AI plan: legal first, strategic second

### Task 11: Make `AiOpponent` use legal choices only

**Files:**
- Modify: `packages/engine/src/ai-opponent.ts`
- Modify: `packages/client/test/local-match.test.ts`
- Create: `packages/engine/test/ai-opponent.test.ts`

Remove all hard-coded invalid payloads and random fixed-value Magistra choices. The AI must ask the
same `ability-choices.ts` generator for legal actions, select one, and send a typed event. Add
assertions that every AI event is accepted and no safety-cap/invalid-request path occurs while
playing a complete match.

### Task 12: Add a deterministic, explainable heuristic policy

The first implementation may be deterministic or seeded for tests. Score candidate plays by:

1. immediate instant-win opportunity (Djinn);
2. immediate signet/win-condition impact;
3. ability value in the current state (e.g. remove a Judge/Mediator token, disrupt a large hand,
   reclaim a high-value card, or protect/flip a signet);
4. preserving future hand/deck viability;
5. influence as a fallback.

For ability choices, prefer actions that change the score or win a contested encounter; never
choose a target solely because it is index 0. Keep hidden AI hand information private from the
human while allowing the AI to inspect its own hand.

Add scenario tests for: AI using Djinn, AI removing Mediator/Judge, AI choosing an actual Magistra
source, AI choosing valid Inventor pairs, AI reclaiming a valid Swamp Guardian target, and AI
handling Palace Guard response.

---

## 7. Verification gates and done definition

### Gate A — baseline and rule answers

Run:

```bash
cd ~/pers/duel-for-cardia
git status --short --branch
npm test --workspaces
```

Expected current baseline before code changes: 132 tests passing. Resolve the three primary-source
questions above before implementing affected cards.

### Gate B — engine correctness

Run targeted tests for every card and settlement/reconciliation test, then:

```bash
npm test --workspace=@cardia/engine
npm run build --workspace=@cardia/engine
```

Expected: all engine tests pass; no `dist` TS5055 contamination. If `packages/engine/dist` must
be cleared, obtain explicit approval before `rm -rf`.

### Gate C — server/network compatibility

Run:

```bash
npm test --workspace=@cardia/server
npm run build --workspace=@cardia/server
```

Exercise a networked match with two clients and specifically verify Fortune Teller public reveal,
Palace Guard opponent response, hidden hands, and no stale-index crash.

### Gate D — client and local AI

Run:

```bash
npm test --workspace=@cardia/client
npx tsc -p packages/client/tsconfig.json --noEmit
npm run build --workspace=@cardia/client
```

Then run local mode with only Vite:

```bash
npm run dev --workspace=@cardia/client
```

Confirm port 2567 is not listening. In a real browser, play a complete match and exercise at least
one card from every interaction family: automatic, modifier, ongoing token, faction choice,
card-target choice, two-target choice, Palace Guard response, Fortune reveal, Puppeteer random
replacement, and instant win.

### Gate E — invariants/property checks

Add a deterministic scenario suite that repeatedly applies legal choices and asserts:

- no active encounter has an invalid signet holder;
- score equals engine-derived live signets, including Treasurer;
- removed cards are not targetable or counted;
- no invalid ability request mutates state;
- only the current original loser triggers Phase 2;
- past signet flips never cascade-trigger another ability;
- no game reaches an infinite local-AI drive loop;
- both local and networked transports produce equivalent engine snapshots for the same event trace.

### Done definition

The work is complete only when:

- all 16 Deck I abilities have a written behavior test and a playable UI/AI path;
- every influence/signets/tokens/hand/deck mutation is reconciled centrally;
- current/past/following encounter references remain correct after removals;
- the score shown in the UI matches the engine, including dynamic Treasurer bonuses;
- Fortune Teller creates a real information advantage;
- Magistra, Inventor, Void Mage, and Swamp Guardian offer legal meaningful choices;
- local AI never sends invalid or arbitrary payloads and can win/lose using actual abilities;
- networked multiplayer remains functional with hidden hands and no stale-index crashes;
- all tests, typecheck, builds, and a real no-server browser match pass;
- progress notes are authored `(Laraib)` and durable learnings are reported to the manager without
  directly editing `docs/knowledge/pers-knowledge.md`.

---

## 8. Recommended implementation order

Do not start with CSS or animation. Execute in this order:

1. Resolve the three primary-source rule questions.
2. Add central settlement/reconciliation and invariant tests.
3. Fix encounter removal/compaction and dynamic signet accounting.
4. Fix each resolver with state + score tests, one card at a time.
5. Add typed legal-choice generation and machine validation.
6. Make local AI legal and deterministic.
7. Add Fortune Teller's real reveal state to both transports.
8. Rebuild AbilityPrompt around legal choices.
9. Update encounter/score UI and explanations.
10. Run full networked and local browser verification.
11. Only then tune the AI heuristic and visual polish.

This order is intentional: a beautiful UI around incorrect signets and positional references will
still feel unplayable, and generic “full game reaches a winner” tests will continue to pass while
individual abilities silently do the wrong thing.

---

## 9. Exhaustive execution packet

This section converts the design into an execution contract. The implementation worker must not
skip ahead to UI work because the local game already opens. Every task below has a dependency,
expected files, a red/green test gate, and a stopping condition.

### Execution rules

- Work on `visual-design`; do not delete `main`, `ui-readability`, or `visual-design`.
- Before coding, run `git status --short --branch`, `git log --oneline -5`, and the baseline tests.
- Do not trust any handover claim without checking disk and tests.
- Use the official primary rulebook plus the explicit Laraib decision for Swamp Guardian:
  reclaim/remove encounter, not extra draw.
- Do not add Deck II, locations, best-of-three, accounts, matchmaking, or deployment changes in
  this pass.
- Do not make the server and local client implement separate rules. Both call the same engine.
- Do not accept `unknown` ability payloads at the rules boundary.
- Do not use “full game reaches a winner” as the only proof. Every card needs a consequence test.
- After two failed fixes to the same file, stop and report the evidence instead of guessing.
- Keep every progress note authored `(Laraib)`.

### Task 0: Capture the baseline before changing anything

**Objective:** Record the exact repository state and prove the current baseline is green.

**Files:** none.

**Commands:**

```bash
cd ~/pers/duel-for-cardia
git status --short --branch
git log --oneline -5
npm test --workspaces
npx tsc -p packages/client/tsconfig.json --noEmit
npm run build --workspace=@cardia/client
```

**Expected baseline:** the last verified baseline was 132 tests passing (55 client, 72 engine,
5 server), client typecheck clean, and client build clean. If the baseline differs, stop and
record the new numbers before continuing. Do not “fix” unrelated pre-existing failures inside
this feature.

**Gate:** Save the output in the session log and confirm the worktree contains no unexpected
source modifications.

### Task 1: Freeze the rules fixtures and card identities

**Objective:** Make deterministic fixtures express real Deck I cards and avoid tests relying on
anonymous `{ value: 20, name: 'x' }` cards for rule claims.

**Files:**
- Modify: `packages/engine/test/fixtures.ts`
- Create: `packages/engine/test/card-fixtures.ts`
- Test: `packages/engine/test/match-state.test.ts`

Add helpers with explicit signatures:

```ts
export function card(value: number): Card;
export function played(card: Card, owner: PlayerId, modifiers?: number[], signets?: number): PlayedCard;
export function makeGame(
  handA: Card[], deckA: Card[], handB: Card[], deckB: Card[], encounters?: EncounterSlot[],
): GameState;
```

The fixture must initialize every mutable field explicitly: `modifiers: []`, `ongoingTokens: []`,
`signets: 0` or the chosen migrated representation, `pendingModifiers: []`, and `winner: null`.

**RED:** Add a fixture test that two players can hold the same card values independently but a
single player's hand never contains duplicate Deck I values.

**GREEN:** Refactor existing tests to use named Deck I fixtures where the ability behavior matters.

**Gate:** `npm test --workspace=@cardia/engine -- test/match-state.test.ts` passes.

### Task 2: Introduce physical signet ownership on cards

**Objective:** Represent multiple physical signets, including Treasurer's extra signet, without
making the UI derive a different score from the engine.

**Files:**
- Modify: `packages/engine/src/types.ts`
- Modify: `packages/client/src/GameBoard.tsx`
- Modify: `packages/client/src/EncounterRow.tsx`
- Modify: `packages/client/src/server-state-types.ts` if the current branch has such a file;
  otherwise update the existing filtered-game type in `GameBoard.tsx`.
- Test: `packages/engine/test/win-conditions.test.ts`
- Test: `packages/client/test/GameBoard.test.tsx`

Use one authoritative per-card field. Preferred migration:

```ts
interface PlayedCard {
  card: Card;
  owner: PlayerId;
  modifiers: number[];
  ongoingTokens: string[];
  signets: number;
}
```

If preserving `extraSignets` is less invasive, define a single `totalSignetsOnCard()` helper and
forbid direct reads of `extraSignets` outside that helper. Do not leave two independent score
models.

Keep `EncounterSlot.signetHolder` as a derived/compatibility field only if needed for existing
wire/UI code; its value must always agree with the card signet distribution after settlement.

**RED tests:**

- one winning card has one signet;
- Treasurer adds a second signet to the previous winner;
- score includes both signets;
- UI displays the same total as engine score;
- a result flip transfers all signets from former winner to new winner;
- a tie returns encounter signets to supply and awards none.

**GREEN:** centralize score reads through `countSignets()` and expose a filtered snapshot that
contains signet counts without exposing hidden cards.

**Gate:** engine score tests and client score tests pass; no `GameBoard` local `filter(signetHolder)`
score calculation remains.

### Task 3: Add the central encounter settlement/reconciliation module

**Objective:** Make every influence/token/signets mutation pass through one pure, non-triggering
reconciliation function.

**Files:**
- Create: `packages/engine/src/settle.ts`
- Modify: `packages/engine/src/encounter.ts`
- Modify: `packages/engine/src/reevaluate.ts`
- Modify: `packages/engine/src/win-conditions.ts`
- Modify: `packages/engine/src/index.ts`
- Test: `packages/engine/test/settle.test.ts`
- Test: `packages/engine/test/reevaluate.test.ts`

Required exported API:

```ts
export interface SettlementChange {
  encounterIndex: number;
  before: EncounterSlot;
  after: EncounterSlot;
  reason: string;
}

export interface SettlementResult {
  game: GameState;
  changes: SettlementChange[];
}

export function influenceOf(played: PlayedCard): number;
export function settleEncounter(game: GameState, encounterIndex: number, reason: string): SettlementResult;
export function settleAllEncounters(game: GameState, reason: string): SettlementResult;
export function countSignets(game: GameState, player: PlayerId): number;
```

`settleEncounter` must:

1. Ignore removed/discarded slots.
2. Calculate current influence from base value plus all modifiers.
3. Detect active Mediator token and force tie.
4. Detect active Judge tokens and award ties correctly.
5. Transfer all attached signets when winner changes.
6. Return all attached signets to supply when the result becomes a tie.
7. Never call an ability resolver.
8. Produce a `SettlementChange` for the UI event log.

For two active Judges on the same tie, no side wins that tie. For a Judge becoming inactive,
remove signets that were awarded because of that Judge and then settle the encounter naturally.
The implementation must distinguish “signets physically attached to a card” from “why the card
won” if the explanation log needs that reason.

**RED tests:** create one state per invariant before implementing. Include modifier flips,
Mediator activation/removal, Judge activation/removal, two Judges, Treasurer signets, and tie
conversion.

**GREEN:** route all existing `reevaluateEncounter()` callers through `settleEncounter()`.

**Gate:** `npm test --workspace=@cardia/engine -- test/settle.test.ts test/reevaluate.test.ts` passes.

### Task 4: Implement active-row removal and positional references

**Objective:** Make Hired Blade and Swamp Guardian remove encounters correctly without leaving
stale positional gaps.

**Files:**
- Create: `packages/engine/src/encounter-row.ts`
- Modify: `packages/engine/src/types.ts`
- Modify: `packages/engine/src/cards/hired-blade.ts`
- Modify: `packages/engine/src/cards/swamp-guardian.ts`
- Modify: `packages/engine/src/cards/clockmaker.ts`
- Modify: `packages/engine/src/cards/treasurer.ts`
- Modify: `packages/engine/src/apply-choice.ts`
- Test: `packages/engine/test/encounter-row.test.ts`
- Test: `packages/engine/test/cards/hired-blade.test.ts`
- Test: `packages/engine/test/cards/swamp-guardian.test.ts`

Required row API:

```ts
export interface RemovedEncounterEvent {
  removed: EncounterSlot;
  reason: 'hired-blade' | 'swamp-guardian' | 'other';
}

export function removeEncounter(
  game: GameState,
  encounterIndex: number,
  reason: RemovedEncounterEvent['reason'],
): { game: GameState; event: RemovedEncounterEvent };

export function previousEncounterIndex(game: GameState, currentIndex: number): number | null;
export function activePlayedCards(game: GameState): CardRef[];
```

When removing an encounter:

- return all signets attached to either card to supply;
- return any ongoing tokens to the supply/removed-token pool;
- move cards to the correct discard/hand destination;
- remove the row entry so later positions compact;
- ensure no future target can reference the removed index;
- append a non-rules event for the client event log if desired.

Hired Blade removes both current cards. Swamp Guardian returns the selected own card to hand,
discards the opposing card, and removes the entire selected encounter.

**RED tests:** remove the first, middle, and last encounter; then assert previous/following
references and legal target lists. Assert signet totals before/after removal.

**GREEN:** update Clockmaker/Treasurer to use `previousEncounterIndex()` rather than `index - 1`
where required.

**Gate:** targeted row/card tests pass and no engine code uses `reclaimedBy` as a substitute for
active-row removal. If a tombstone is retained for UI history, it must be separate from
`GameState.encounters` used by rules.

### Task 5: Make ability events typed and reject invalid requests

**Objective:** Remove `unknown` ability payloads from the engine boundary and ensure illegal or
stale choices do not mutate state.

**Files:**
- Create: `packages/engine/src/ability-choices.ts`
- Modify: `packages/engine/src/apply-choice.ts`
- Modify: `packages/engine/src/machine.ts`
- Modify: `packages/server/src/match-room.ts`
- Modify: `packages/client/src/local-connection.ts`
- Test: `packages/engine/test/ability-choices.test.ts`
- Test: `packages/engine/test/apply-choice.test.ts`
- Test: `packages/server/test/match-room.test.ts`

Define:

```ts
export type CardRef = { encounterIndex: number; side: 'cardA' | 'cardB' };

export type AbilityChoice =
  | { type: 'void-mage'; target: CardRef; clear: 'modifiers' | 'ongoingTokens' }
  | { type: 'palace-guard-faction'; faction: Faction }
  | { type: 'palace-guard-response'; discardsHandIndex: number | null }
  | { type: 'ambusher'; faction: Faction }
  | { type: 'swamp-guardian'; targetEncounterIndex: number }
  | { type: 'magistra'; source: CardRef }
  | { type: 'inventor'; plusTarget: CardRef; minusTarget: CardRef };

export interface AbilityRequest {
  requestId: string;
  source: CardRef;
  cardValue: number;
  choices: AbilityChoice[];
}

export function legalChoices(game: GameState, request: AbilityRequest): AbilityChoice[];
export function applyChoice(game: GameState, choice: AbilityChoice): AbilityResult;
```

The exact discriminant names may differ, but the boundary must be equivalent: typed, exhaustive,
serializable, and validated against the current snapshot. The server must not trust a client’s
`handIndex`, encounter index, faction, or target side. Local mode must use the same validator.

**RED tests:** one invalid request per card; stale encounter index; same Inventor target twice;
Magistra choosing ongoing card; Magistra choosing too-low influence; Swamp targeting current or
removed encounter; Palace Guard discarding a non-matching card; Void Mage targeting removed card.

**GREEN:** return a rejected result with a stable reason and no state mutation. Only valid choices
transition the machine.

**Gate:** no `as never` or `unknown` cast remains at the ability transport boundary except inside
one documented Colyseus decoding adapter, if unavoidable.

### Task 6: Fix automatic card resolvers one at a time

**Objective:** Correct cards that do not require a target and prove their consequences.

**Files/tests:**

- `packages/engine/src/cards/hired-blade.ts` + `test/cards/hired-blade.test.ts`
- `packages/engine/src/cards/surgeon.ts` + `test/cards/surgeon.test.ts`
- `packages/engine/src/cards/mediator.ts` + `test/cards/mediator.test.ts`
- `packages/engine/src/cards/saboteur.ts` + `test/cards/saboteur.test.ts`
- `packages/engine/src/cards/fortune-teller.ts` + `test/cards/fortune-teller.test.ts`
- `packages/engine/src/cards/judge.ts` + `test/cards/judge.test.ts`
- `packages/engine/src/cards/clockmaker.ts` + `test/cards/clockmaker.test.ts`
- `packages/engine/src/cards/treasurer.ts` + `test/cards/treasurer.test.ts`
- `packages/engine/src/cards/djinn.ts` + `test/cards/djinn.test.ts`

For each card, follow exactly:

1. Add a failing test asserting the initial state, ability result, signets, and event.
2. Run only that test and capture the failure.
3. Implement the smallest resolver change.
4. Run the card test.
5. Run settlement tests.
6. Run the full engine suite.
7. Only then move to the next card.

Specific required scenarios:

- Surgeon modifier is consumed on the next played card, including after a tie.
- Clockmaker's pending modifier waits if the current played card is removed before the next play.
- Mediator forced tie removes/moves signets immediately.
- Judge claims prior ties, owns future ties, and loses those tie signets when its token is removed.
- Treasurer can place the bonus on the opponent's card and its signet moves with normal result changes.
- Saboteur with 0, 1, and 2+ deck cards.
- Fortune Teller reveals exactly one encounter in sequential order.
- Djinn wins during Phase 2 before Phase 3 signet checking.
- Hired Blade removes both cards and closes the row.

### Task 7: Fix targeted cards and nested resolution

**Objective:** Make every choice-based ability meaningful and composable.

**Files:**
- `packages/engine/src/cards/void-mage.ts`
- `packages/engine/src/cards/palace-guard.ts`
- `packages/engine/src/cards/ambusher.ts`
- `packages/engine/src/cards/puppeteer.ts`
- `packages/engine/src/cards/swamp-guardian.ts`
- `packages/engine/src/cards/magistra.ts`
- `packages/engine/src/cards/inventor.ts`
- `packages/engine/src/ability-choices.ts`
- corresponding files under `packages/engine/test/cards/`

Required behavior:

- **Void Mage:** any active card, any side, modifiers or all tokens; settlement after clear.
- **Palace Guard:** only matching opponent cards offered; decline branch adds +7; no-match branch
  auto-resolves as decline; settlement after +7.
- **Ambusher:** opponent hand cards of selected faction all move to discard.
- **Puppeteer:** random replacement drawn from opponent hand; replacement remains on the side where
  it is played; replacement ability does not trigger; empty hand gives immediate Puppeteer-owner win.
- **Swamp Guardian:** use the explicit Laraib physical-card decision; reclaim selected own card,
  discard opposing card, remove target encounter, return signets, compact row.
- **Magistra:** legal source must be own, active, other than Magistra, instant, and influence >=
  Magistra's current influence. Copied ability resolves as Magistra at Magistra's position.
- **Inventor:** exactly +3 and -3, distinct active card targets, no arbitrary numeric inputs.

For Magistra nested choices, the machine needs a request/continuation mechanism. A copied Palace
Guard must produce a Palace Guard faction request followed by an opponent response. A copied
Inventor/Void Mage/Swamp Guardian must produce the corresponding typed request. The copied ability
must not be silently converted into a no-op merely because it needs a choice.

**Gate:** each targeted card has at least one test for every legal branch and one rejection test
for every important illegal branch.

### Task 8: Rework the XState machine around typed requests

**Objective:** Make machine states reflect the actual legal ability request and reveal phases.

**Files:**
- Modify: `packages/engine/src/machine.ts`
- Modify: `packages/engine/src/context.ts`
- Modify: `packages/engine/src/types.ts`
- Modify: `packages/server/src/match-room.ts`
- Test: `packages/engine/test/machine.test.ts`
- Test: `packages/server/test/match-room.test.ts`

Context must include enough data for a client to render the current request without guessing:

```ts
interface MatchContext {
  game: GameState;
  pendingCardA: number | null;
  pendingCardB: number | null;
  pendingAbility: AbilityRequest | null;
  pendingPalaceGuardFaction: Faction | null;
  publicReveal: PublicReveal | null;
  events: GameEvent[];
}
```

Add/verify states:

- `awaitingPlay` parallel normal mode;
- `awaitingFirstReveal`/equivalent for Fortune Teller sequential mode;
- `reveal`;
- `awaitingAbilityChoice` with typed request;
- `awaitingOpponentResponse` with typed request;
- `resolve`;
- `roundEnd`;
- `gameOver`.

Every input state keeps the existing 120-second timeout, but the timeout must apply the weakest
legal default and clear the request. If no legal target exists, resolve the ability to the fullest
possible extent according to the source rules rather than trapping the match behind an empty UI.

**Gate:** machine tests assert every state transition and every timeout; network room tests assert
that filtered snapshots do not leak hidden hands or unrevealed cards.

### Task 9: Implement Fortune Teller’s public reveal correctly

**Objective:** Make Fortune Teller produce a real information advantage in networked and local
modes.

**Files:**
- Modify: `packages/engine/src/types.ts`, `machine.ts`
- Modify: `packages/server/src/match-room.ts`
- Modify: `packages/server/src/bot.ts`
- Modify: `packages/client/src/connection.ts`, `local-match.ts`, `store.ts`
- Test: engine/server/client reveal tests

Define a public reveal payload containing only:

```ts
interface PublicReveal {
  player: PlayerId;
  card: Card;
  encounterNumber: number;
}
```

The unrevealed opponent hand remains hidden. Once the first card is submitted, only its card is
public. The second player then chooses. After the encounter resolves, clear the reveal. Verify:

- normal rounds remain simultaneous;
- exactly one Fortune-created round is sequential;
- the flag does not survive another round;
- local mode displays the AI’s revealed card before the human chooses;
- network clients receive the same public information but not hidden hand contents.

### Task 10: Make the local AI legal before making it clever

**Objective:** Eliminate random invalid payloads and make AI actions come from legal choices.

**Files:**
- Modify: `packages/engine/src/ai-opponent.ts`
- Create: `packages/engine/src/ai-policy.ts`
- Test: `packages/engine/test/ai-opponent.test.ts`
- Test: `packages/client/test/local-match.test.ts`

Required policy API:

```ts
export interface CandidateAction {
  event: MatchEvent;
  explanation: string;
  score: number;
}

export function legalAiActions(game: GameState, slot: PlayerId): CandidateAction[];
export function chooseAiAction(actions: CandidateAction[], random: () => number): CandidateAction;
```

First make every action legal and deterministic under a seeded random function. Then score actions:

1. Djinn immediate win;
2. direct game-over/signets;
3. ability effect that changes a contested encounter;
4. removal of dangerous ongoing token;
5. disruption of opponent hand/deck;
6. preservation of future options;
7. influence as fallback.

The AI may inspect its own hidden hand and full local engine state, but the filtered human snapshot
must remain hidden. Add tests proving AI decisions are accepted by the machine and never hit the
safety cap.

### Task 11: Rebuild client ability prompts from legal requests

**Objective:** Make every user choice visible, understandable, and impossible to submit illegally.

**Files:**
- Modify: `packages/client/src/AbilityPrompt.tsx`
- Create: `packages/client/src/AbilityChoiceView.tsx`
- Modify: `packages/client/src/store.ts`, `App.tsx`, `phase-text.ts`
- Test: `packages/client/test/AbilityPrompt.test.tsx`
- Create: `packages/client/test/AbilityChoiceView.test.tsx`

Each prompt must render:

- source card and current influence;
- full ability text;
- legal target cards only;
- current signet/score impact preview where calculable;
- pending modifier/token state;
- Confirm and allowed Decline actions;
- clear no-legal-target message;
- nested request transitions without stale modal state.

Specific UI replacements:

- Void Mage: card grid + “clear modifiers”/“clear ongoing tokens”.
- Palace Guard: faction picker, then opponent-only matching-card discard/decline picker.
- Ambusher: faction picker with opponent-hand-count information only if rules permit revealing it;
  otherwise no hidden-count leak.
- Swamp Guardian: own-card/encounter list explaining that the target encounter will disappear.
- Magistra: legal source-card list showing influence threshold and instant-only filter.
- Inventor: two card selectors with fixed +3 and -3 labels; prevent same-card selection.

### Task 12: Rebuild score and encounter explanations

**Objective:** Make retroactive effects understandable to a human player.

**Files:**
- Modify: `packages/client/src/GameBoard.tsx`
- Modify: `packages/client/src/EncounterRow.tsx`
- Modify: `packages/client/src/PlayArea.tsx`
- Modify: `packages/client/src/card-render-helpers.ts`
- Modify: `packages/client/src/game-helpers.ts`
- Test: `GameBoard.test.tsx`, `EncounterRow.test.tsx`, new `score-display.test.tsx`

Display for each active card:

- base influence;
- modifiers as individual chips and total;
- signet count on the card;
- ongoing token labels;
- current winner/tie reason;
- Treasurer extra signet marker;
- forced tie/Judge tie marker.

Display event messages for:

- signet transfer after modifier change;
- signet removal on tie;
- Judge claims past tie;
- Mediator forces tie;
- Treasurer adds a physical signet;
- Swamp Guardian removes an encounter and returns a card;
- Puppeteer replacement and immediate empty-hand win;
- Fortune Teller reveal.

Do not calculate score independently in React. Receive the engine-derived score or call a shared
pure engine score helper with a fully typed filtered state.

### Task 13: Add complete scenario tests instead of only card-unit tests

**Objective:** Prove interactions across multiple rounds and retroactive effects.

**Files:**
- Create: `packages/engine/test/scenarios/signets-and-modifiers.test.ts`
- Create: `packages/engine/test/scenarios/ongoing-tokens.test.ts`
- Create: `packages/engine/test/scenarios/removal-and-positions.test.ts`
- Create: `packages/engine/test/scenarios/nested-magistra.test.ts`
- Create: `packages/engine/test/scenarios/fortune-reveal.test.ts`
- Create: `packages/client/test/local-rules-scenarios.test.ts`

Required scenarios:

1. A wins encounter 1; Treasurer later adds an extra signet; Inventor flips encounter 1; all
   signets transfer together.
2. Judge activates after losing; it claims two prior ties; Void Mage removes Judge token; those
   signets are removed and natural ties return.
3. Mediator forces a tie; Void Mage removes token; higher influence wins; no ability cascades.
4. Hired Blade removes current encounter; Clockmaker’s previous reference skips it.
5. Swamp Guardian removes a middle encounter; later Clockmaker/Treasurer references the compacted
   row correctly; reclaimed card returns to the correct hand.
6. Magistra copies Surgeon, Palace Guard, Inventor, Swamp Guardian, and Djinn through real nested
   requests.
7. Puppeteer replaces with a low card; replacement loses but its ability does not trigger.
8. Puppeteer has no opponent hand; owner wins immediately.
9. Fortune Teller reveals one card first and then clears its flag.
10. A full local game uses actual legal ability decisions and reaches a winner without a safety cap.

### Task 14: Verify networked and local transport equivalence

**Objective:** Prove that transport changes do not change game rules.

**Files:**
- Create: `packages/engine/test/event-trace.test.ts`
- Test: `packages/server/test/match-room.test.ts`
- Test: `packages/client/test/local-match.test.ts`

Define a deterministic event trace format:

```ts
interface TraceEvent {
  type: string;
  payload: unknown;
}
```

Replay the same legal trace through a raw engine actor, local transport, and server-room adapter.
Compare public filtered state after each event. Differences are failures, not acceptable transport
specific behavior.

### Task 15: Browser verification matrix

**Objective:** Verify the user experience in a real browser, not just Vitest.

**Files:**
- Create: `docs/plans/browser-verification-2026-08-20.md` only if a persistent evidence log is
  useful; otherwise record in the session log.

Run with only Vite for local mode:

```bash
cd ~/pers/duel-for-cardia
npm run dev --workspace=@cardia/client
lsof -i tcp:2567
```

Expected: no process listening on 2567.

Manual matrix:

| Scenario | Expected browser evidence |
|---|---|
| Select/play normal card | selected card visibly changes; Play button names card and enables |
| Surgeon | pending `-5` marker appears; next card influence includes it |
| Clockmaker | previous encounter and next-card marker visibly update |
| Mediator | current signet disappears; forced tie marker appears |
| Judge | past ties gain Judge signets; future tie explanation appears |
| Void Mage | any active card can be selected; modifiers/tokens disappear and score reconciles |
| Palace Guard | faction prompt then opponent matching-card discard/decline prompt |
| Ambusher | faction choice changes opponent hand/discard count without leaking card identity |
| Fortune Teller | first card is public before the second card is selected |
| Puppeteer | replacement appears on correct side; no replacement ability modal; empty-hand win works |
| Treasurer | second signet is visible on the correct physical card and moves with result changes |
| Swamp Guardian | selected card returns to hand; target encounter disappears and row closes |
| Magistra | eligible source list, threshold, instant-only filter, nested ability prompt |
| Inventor | fixed +3/-3 selectors, two distinct targets, signet movement visible |
| Djinn | immediate game-over overlay before further draw/round processing |
| Full local game | no server on 2567; AI responds using legal actions; game reaches winner |

Repeat the same basic networked matrix with two browser sessions and a running Colyseus server.
Verify hidden hands, public Fortune reveal, opponent Palace Guard response, and server stale-index
rejection.

### Task 16: Final quality gates

Run exactly:

```bash
cd ~/pers/duel-for-cardia
npm test --workspaces
npx tsc -p packages/client/tsconfig.json --noEmit
npm run build --workspace=@cardia/engine
npm run build --workspace=@cardia/server
npm run build --workspace=@cardia/client
```

Then inspect:

```bash
git diff --stat
git status --short --branch
git diff --check
```

Expected final conditions:

- all tests pass;
- no TypeScript errors;
- all three builds pass;
- no `unknown` ability boundary or invalid payload escape hatch remains;
- no duplicate signet computation in the client;
- no stale removed encounter remains in the active rules row;
- no local AI safety-cap message appears;
- networked and local snapshots agree for the same trace;
- browser matrix is complete;
- only intended files are changed.

### Task 17: Documentation and handoff

**Files:**
- Modify: `docs/reference/rules-extract.md` only if the project decision needs a visible conflict
  note; do not rewrite the official rulebook interpretation silently.
- Modify: `docs/reference/cards.json` only if implementation metadata is stale; preserve the explicit
  Swamp Guardian physical-card decision.
- Modify: `docs/plans/2026-08-20-cardia-rules-complete-playability.md` with any discovered rule
  correction.
- Create: `docs/plans/HANDOVER-YYYY-MM-DD.md` for the next session.
- Do not modify directly: `docs/knowledge/pers-knowledge.md`; report durable learnings to the
  manager instead.

The final handoff must state:

- exact branch and commit;
- tests/build/typecheck outputs;
- which browser scenarios were actually exercised;
- any remaining rule ambiguity;
- whether local and networked modes were both verified;
- any source conflict, especially the deliberate Swamp Guardian choice;
- files changed and files intentionally untouched.

### Execution stop conditions

Stop and ask Laraib before continuing if:

1. the official source conflicts with the explicit Swamp Guardian project decision in a way that
   affects another card;
2. two attempts to fix the same file fail;
3. a central settlement change alters unrelated card behavior without a new test explaining why;
4. Magistra nested requests require an architecture change not covered by this plan;
5. networked and local state diverge for the same trace;
6. a test passes only because it sends an invalid payload or skips the ability result;
7. a destructive command is needed, including deleting `packages/engine/dist`; obtain approval;
8. a browser claim cannot be reproduced with fresh state and captured evidence.

### Suggested commit boundaries

Do not commit automatically, but if Laraib authorizes commits, keep them focused:

1. `test(engine): add settlement and physical signet invariants`
2. `feat(engine): reconcile encounter winners and signets centrally`
3. `feat(engine): remove encounters and compact positional row`
4. `feat(engine): validate typed ability choices`
5. `feat(engine): make Deck I abilities rules-complete`
6. `feat(engine): add Fortune Teller reveal state`
7. `feat(ai): choose legal deterministic local actions`
8. `feat(client): render legal ability choices and score explanations`
9. `test(e2e): verify local and networked rules traces`
10. `docs: record rules-complete playability handoff`

Each commit must pass the narrow gate for its task and the full suite before the next commit.
