# Execution Plan v2 — Human-First UX + A Fun AI (Duel for Cardia)

Author: Laraib · Date: 2026-08-21 · Status: **PLAN ONLY — no code written**
Supersedes: v1 of this file (same path). Three open decisions are now **resolved** — see §2.

---

## 0. What is actually happening (verified on disk, not assumed)

```
branch  fix/rules-complete-playability (in sync with origin)
HEAD    a0bc0fd  fix: surface Fortune Teller reveal-order in the UI phase text
        a20c380  feat: expose engine legal-choice grid over the wire
        db9bacc  feat(engine): rules-complete playability
tests   59 client + 110 engine + 5 server = 174 passing
builds  engine / server / client all clean
PR      #1 open against visual-design
```

**Diagnosis in one line:** the rules engine is correct and finished; the product is still a developer's game board, and the opponent is a coin flip.

| Layer | State | Risk |
|---|---|---|
| Engine rules (settle, encounter-row, typed choices) | Done, 110 tests | Low |
| Transport (server + local both carry `legalChoices`) | Done | Low |
| Client *mechanics* (play, resolve, win) | Works, browser-verified | Low |
| Client *comprehension* (who am I, whose turn, why) | **Missing** | **Work** |
| **AI quality** | **Uniform random** | **Work** |

### The seven questions the UI fails to answer

1. Who am I? → scoreboard says `A: 2`
2. Who am I playing? → scoreboard says `B: 1`
3. Whose turn is it? → a small sentence in a side banner
4. What can I do now? → sometimes literally `Resolving...`
5. Why did that happen? → nothing; the score just changes
6. What did that card change? → nothing; signets move silently
7. What next? → no focus management

### The eighth question, which is why the game isn't *fun*

8. **Is my opponent actually trying?** → No. `AiOpponent.step()` is `randomChoice(legalChoices)`.

---

## 1. Two architectural seams that govern everything

### Seam A — the two transports must stay identical

| Transport | File | Builder |
|---|---|---|
| Networked | `packages/server/src/match-room.ts` | `statePayloadFor()` |
| Local AI | `packages/client/src/local-match.ts` | `publish()` |

> **PITFALL #1 — the single most likely way this plan breaks.**
> Every field added to `RoomStateSnapshot` must be populated in **both** builders. Adding it to one produces a mode that silently lacks the feature. Stage 12 exists solely to test this.

### Seam B — state purity

- `GameState` (engine `types.ts`) stays **rules-only**. No display names, no avatars, no difficulty, no event log.
- Names/avatars → a new `presentation` block on the wire.
- Event log → `MatchContext` (`packages/engine/src/context.ts`), **not** `GameState`.
  `settleAllEncounters()` already returns a `changes` array — that *is* the signet-movement event source. Do not recompute it.

---

## 2. The three decisions — RESOLVED

### DECISION-1 — AI roster: **Morrow / Veyra / Orrin** ✅

Chosen over "Nova" because three named opponents give the difficulty tiers a personality to hang on, and each maps cleanly to an existing faction accent token already in `styles.css`.

| id | Name | Epithet | Personality | Accent |
|---|---|---|---|---|
| `morrow` | Morrow | The Archivist | Patient; plays for signets, avoids gambits | `academy` |
| `veyra` | Veyra | The Firebrand | Aggressive; contests every encounter | `rebellion` |
| `orrin` | Orrin | The Alchemist | Wildcard; hunts ability combos | `dynasty` |

### DECISION-2 — Build a real AI. **Option (c).** ✅

Laraib: *"make ai more fun to play with"*. A difficulty selector over a random-move AI would be a lie to the player, so the policy gets built for real. This is Stages 8–11 and is the largest new body of work in this plan.

### DECISION-3 — Tutorial: **deferred; coaching hints ship instead** ✅

My call. A full scripted tutorial needs a deterministic deck, which needs seeded RNG threaded into `newMatchState()` (today it calls global `Math.random`) — that is a separate refactor with its own blast radius, and it would gate this entire PR behind it.

**Instead:** Stage 14 ships *contextual first-game coaching hints* — dismissible one-liners keyed to the first occurrence of each concept, driven by the event log that Stage 7 already builds. ~80% of the onboarding value, ~10% of the cost, zero RNG refactor. Full tutorial gets its own PR, and Stage 14 leaves the hook in place for it.

---

## 3. What makes this AI *fun* (the design brief before the code)

"Fun" is not "strong". A perfect AI is miserable to play. The target properties, in priority order:

1. **Legible** — you can tell *why* it did that, afterwards. The Stage 7 event log carries the explanation.
2. **Purposeful** — it visibly tries to win. No random flailing.
3. **Beatable** — it makes recoverable mistakes at low difficulty, by design, not by bug.
4. **Varied** — the same board twice does not give the same game.
5. **Characterful** — Veyra should *feel* different from Morrow within three rounds.
6. **Fair** — it never sees a card you can't see. Structurally, not by convention.

### The strategic core the AI must understand

Cardia's depth comes from one inversion: **the losing card triggers its ability.** So losing is sometimes correct. Grounded in `card-text.ts`:

| Value | Card | Ability when it LOSES | Why the AI cares |
|---|---|---|---|
| 16 | Djinn | **"You win the game."** | Losing with Djinn ends the match. Enormous. |
| 9 | Ambusher | Opponent discards **all** cards of a faction | Can gut a hand |
| 10 | Puppeteer | Discard opposing card, replace from their hand | Tempo + information |
| 1 | Hired Blade | Discard both cards | Denies the opponent a signet they'd won |
| 12 | Treasurer | Previous winner worth +1 signet | Can be a second signet |
| 13 | Swamp Guardian | Reclaim your card, discard theirs | Card advantage + denial |
| 11 | Clockmaker | +3 previous, +3 next | Can retro-flip an encounter |
| 8 | Judge | Win **all** ties, ongoing | Compounds |
| 3 | Surgeon | **−5 to your next card** | Self-harm… or setup |

**The combo the AI should find:** Surgeon (3) leaves **−5 on your next card**. Djinn is 16. Play Surgeon, lose it, then play Djinn at **16−5 = 11** — now Djinn can actually lose, and *losing Djinn wins the game*.

That line exists in the real card set. An AI that finds it feels alive, and a human who watches it happen learns the game's central inversion in one round. Orrin (the wildcard) weights this line highest.

> **PITFALL #11:** The Djinn line is strong but not free — the opponent must play above 11 that round. The AI must evaluate it probabilistically, not treat it as a guaranteed win, or it will throw games chasing it.

---

## 4. Stage-by-stage execution

Each stage: files, contract, tests, gate. Run the gate before the next stage. Commit at each ✅.

Stages 1–7 are UX foundation. Stages 8–11 are the AI. Stages 12–15 are hardening and proof.

---

### Stage 1 — Player + AI identity model (no UI)

**New:** `packages/client/src/profile.ts`

```ts
export type Difficulty = 'guided' | 'recommended' | 'competitive';

export interface AiIdentity {
  id: string;
  name: string;
  epithet: string;
  blurb: string;
  accent: 'rebellion' | 'academy' | 'guild' | 'dynasty';
}

export interface PlayerProfile {
  displayName: string;
  aiId: string;
  difficulty: Difficulty;
}

export const MAX_NAME_LENGTH = 18;
export const DEFAULT_NAME = 'Player';
const STORAGE_KEY = 'cardia.profile.v1';

export const AI_ROSTER: AiIdentity[] = [
  { id: 'morrow', name: 'Morrow', epithet: 'The Archivist', blurb: 'Patient. Plays for signets and rarely gambles.',        accent: 'academy'   },
  { id: 'veyra',  name: 'Veyra',  epithet: 'The Firebrand', blurb: 'Aggressive. Contests every encounter she can win.',     accent: 'rebellion' },
  { id: 'orrin',  name: 'Orrin',  epithet: 'The Alchemist', blurb: 'Unpredictable. Hunts strange ability combinations.',    accent: 'dynasty'   },
];

export function aiById(id: string): AiIdentity {
  return AI_ROSTER.find((a) => a.id === id) ?? AI_ROSTER[0];
}

/** Trim, collapse inner whitespace, clamp. Empty -> DEFAULT_NAME. */
export function sanitizeName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME_LENGTH);
  return cleaned.length > 0 ? cleaned : DEFAULT_NAME;
}

export function loadProfile(): PlayerProfile | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    if (typeof parsed.displayName !== 'string') return null;
    return {
      displayName: sanitizeName(parsed.displayName),
      aiId: typeof parsed.aiId === 'string' ? parsed.aiId : AI_ROSTER[0].id,
      difficulty:
        parsed.difficulty === 'guided' || parsed.difficulty === 'competitive'
          ? parsed.difficulty
          : 'recommended',
    };
  } catch {
    return null; // private mode / corrupt JSON: behave as first run
  }
}

export function saveProfile(p: PlayerProfile): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(p)); } catch { /* non-fatal */ }
}
```

**New test:** `packages/client/test/profile.test.ts` — 8 cases:

```ts
sanitizeName: trims + collapses whitespace  ('  Laraib   Siddiqui ' -> 'Laraib Siddiqui')
sanitizeName: '   ' and '' -> DEFAULT_NAME
sanitizeName: 40 chars -> length 18
loadProfile: null on first run
saveProfile/loadProfile: round-trips exactly
loadProfile: '{not json' -> null, does not throw
aiById('nope') -> AI_ROSTER[0]
loadProfile: unknown difficulty string -> 'recommended'
```

> **PITFALL #2:** `localStorage` throws in Safari private mode. Every access stays inside `try/catch`.
> **PITFALL #3:** jsdom shares `localStorage` between tests in a file — `beforeEach(() => localStorage.clear())` is mandatory.

**Gate 1:** `npm test --workspace=@cardia/client -- test/profile.test.ts` → 8 pass; `tsc --noEmit` → 0.
✅ `feat(client): player profile + AI roster model`

---

### Stage 2 — Onboarding screen

**New:** `packages/client/src/Onboarding.tsx` — `{ onComplete: (p: PlayerProfile) => void }`

Two steps in one panel, no router.

Step A:
```
What should we call you?
[ input#player-name ]         <- real <label for>, never placeholder-only
Your name stays on this device. No account required.
[ Continue ]  [ Use Player ]
```

Step B:
```
Choose your opponent
( ) Morrow — The Archivist   [AI OPPONENT]
    Patient. Plays for signets and rarely gambles.
( ) Veyra  — The Firebrand   [AI OPPONENT]
( ) Orrin  — The Alchemist   [AI OPPONENT]

Difficulty:  ( ) Guided  (•) Recommended  ( ) Competitive
Morrow plays by the same rules and sees only what you see.

[ Begin duel ]
```

Requirements, all testable:
- `<label htmlFor="player-name">` present and visible (WCAG 2.2 *Labels or Instructions*).
- Enter in the name field advances to step B.
- "Use Player" skips naming with `DEFAULT_NAME`.
- Opponent list is `role="radiogroup"` + `aria-label="Choose your opponent"`.
- Every option renders the literal string `AI OPPONENT`.
- Difficulty defaults to `recommended` and is visible, not hidden.
- `onComplete` fires once with a sanitized profile.

**New test:** `packages/client/test/Onboarding.test.tsx` — 7 cases (label present; Continue advances; Use Player defaults; every option tagged AI; difficulty defaults to recommended; Begin duel emits exact profile; Enter advances).

**Modified:** `App.tsx` — gate the lobby:
```tsx
const [profile, setProfile] = useState<PlayerProfile | null>(() => loadProfile());
if (!profile) return <Onboarding onComplete={(p) => { saveProfile(p); setProfile(p); }} />;
```

**New CSS** (append to `styles.css`, reuse existing tokens):
```css
/* ---------- Onboarding ---------- */
.onboarding { max-width: 460px; margin: var(--space-lg) auto; padding: var(--space-lg);
  background: var(--bg-panel); border: 1px solid var(--border); border-radius: 14px;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
.onboarding-title { font-family: 'Georgia', serif; font-size: 22px; color: var(--accent); margin-bottom: 6px; }
.onboarding-sub { font-size: 13px; color: var(--text-dim); margin-bottom: 18px; }
.onboarding label { display: block; font-size: 13px; color: var(--text); margin-bottom: 6px; }
.onboarding input { width: 100%; background: var(--bg-panel-raised); border: 1px solid var(--border);
  color: var(--text); padding: 10px 12px; border-radius: 8px; font-size: 15px; }
.onboarding input:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.onboarding-hint { font-size: 11px; color: var(--text-faint); margin-top: 6px; }
.onboarding-actions { display: flex; gap: 10px; margin-top: 18px; }

.opponent-option { display: block; width: 100%; text-align: left; background: var(--bg-panel-raised);
  border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px; margin-bottom: 10px;
  color: var(--text); cursor: pointer; min-height: 44px; }
.opponent-option[aria-checked='true'] { border-color: var(--accent); background: var(--accent-soft); }
.opponent-option:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.opponent-name { font-family: 'Georgia', serif; font-size: 16px; }
.opponent-epithet { color: var(--text-dim); font-size: 13px; }
.opponent-aitag { font-size: 10px; letter-spacing: 0.12em; text-transform: uppercase;
  color: var(--text-faint); border: 1px solid var(--border); border-radius: 999px;
  padding: 2px 8px; margin-left: 8px; }
.opponent-blurb { font-size: 12px; color: var(--text-dim); margin-top: 4px; }
.difficulty-row { display: flex; gap: 8px; margin: 14px 0 0; }
.difficulty-option { flex: 1; min-height: 44px; border-radius: 8px; cursor: pointer;
  background: var(--bg-panel-raised); border: 1px solid var(--border); color: var(--text); font-size: 13px; }
.difficulty-option[aria-checked='true'] { border-color: var(--accent); background: var(--accent-soft); }
.fairness-note { font-size: 11px; color: var(--text-faint); margin: 12px 0 0; line-height: 1.5; }
```

**Gate 2:** full suite ≥ 189; tsc 0. ✅ `feat(client): first-run onboarding — name, opponent, difficulty`

---

### Stage 3 — Presentation on the wire (BOTH transports)

**Modified:** `store.ts`
```ts
export interface SidePresentation {
  displayName: string;
  isAi: boolean;
  epithet?: string;
  difficulty?: Difficulty;
  accent?: 'rebellion' | 'academy' | 'guild' | 'dynasty';
}
export interface MatchPresentation { A: SidePresentation; B: SidePresentation; mode: 'local' | 'networked'; }

export interface RoomStateSnapshot {
  value: unknown;
  game: unknown;
  pendingPalaceGuardFaction?: Faction | null;
  legalChoices?: AbilityChoice[];
  presentation?: MatchPresentation;   // NEW
  eventLog?: GameEvent[];             // NEW (Stage 7)
  aiThinking?: boolean;               // NEW (Stage 11)
}
```

**Modified:** `local-match.ts` — `startLocalMatch(profile)` builds `presentation` once from `profile` + `aiById()`; `publish()` attaches it.
**Modified:** `local-connection.ts` — `startLocal(profile)` / `rematch(profile)` forward it.
**Modified:** `match-room.ts` — `onJoin(client, options)` reads `options.displayName`, **sanitizes server-side** (same 18-char clamp), stores per-session; `statePayloadFor()` emits `presentation`, `'Waiting…'` for an unjoined slot.
**Modified:** `connection.ts` — `createMatch(displayName)` / `joinMatch(roomId, displayName)` pass room options.

**New test:** `packages/client/test/presentation-parity.test.ts`
```ts
test('local publishes presentation with both sides named', ...)   // A: Laraib/isAi:false, B: Morrow/isAi:true
test('presentation never leaks into the rules GameState', ...)     // game has no displayName/presentation keys
```
**New test:** `packages/server/test/match-room-presentation.test.ts`
```ts
test('statePayloadFor includes presentation for both slots', ...)
test('an over-long client-supplied name is clamped server-side', ...)  // 40 in -> 18 out
```

> **PITFALL #4:** the server must sanitize names itself. A client can send anything over a WebSocket.

**Gate 3:** full suite; server build; tsc. ✅ `feat: carry match presentation on both transports`

---

### Stage 4 — Named scoreboard with signet track

**Modified:** `GameBoard.tsx` — replace the `A: n` / `B: n` block.

```tsx
function SignetTrack({ count, target = 5 }: { count: number; target?: number }) {
  return (
    <div className="signet-track" aria-label={`${count} of ${target} signets`}>
      {Array.from({ length: target }, (_, i) => (
        <span key={i} className={`signet-pip ${i < count ? 'filled' : ''}`} aria-hidden="true" />
      ))}
    </div>
  );
}
```
Each side: display name → `SignetTrack` → `n / 5` → role tag (`YOU` or `AI · RECOMMENDED`).

**New CSS:**
```css
.signet-track { display: flex; gap: 5px; margin: 6px 0 4px; }
.signet-pip { width: 11px; height: 11px; border-radius: 50%; border: 1px solid var(--border); background: transparent; }
.signet-pip.filled { background: var(--accent); border-color: var(--accent); }
.score-name { font-family: 'Georgia', serif; font-size: 16px; }
.score-role { font-size: 10px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--text-faint); }
@keyframes signetGain { 0% { transform: scale(1);} 45% { transform: scale(1.5);} 100% { transform: scale(1);} }
.signet-pip.just-gained { animation: signetGain 420ms ease-out; }
@media (prefers-reduced-motion: reduce) { .signet-pip.just-gained { animation: none; } }
```

**Modified test:** `GameBoard.test.tsx` — existing `A: 0` assertions **will break**; rewrite. Add:
```ts
test('scoreboard shows display names, not engine slots')   // queryByText(/^A: \d/) === null
test('signet track exposes progress to assistive tech')    // getByLabelText('2 of 5 signets')
test('the AI side is explicitly tagged')
```

> **PITFALL #5:** `GameBoard` must not crash when `presentation` is absent (older payload / mid-deploy). Default to `{ displayName: slot === 'A' ? 'Player A' : 'Player B', isAi: false }`.

**Gate 4:** full suite; tsc. ✅ `feat(client): named scoreboard with signet track`

---

### Stage 5 — Structured turn/action banner

**Modified:** `phase-text.ts` — return structure, not a string:
```ts
export interface PhaseCopy {
  headline: string;                                  // 'YOUR TURN', "MORROW'S TURN"
  detail: string;                                    // one sentence
  tone: 'you' | 'opponent' | 'resolving' | 'over';
}
export function describePhase(
  rawPhase: unknown, game: FilteredGame, slot: PlayerId,
  names?: { own: string; opponent: string },
): PhaseCopy;
```

Exhaustive mapping — **no state may fall through to a bare `Resolving...` while the player can act**:

| State | headline | detail | tone |
|---|---|---|---|
| awaitingPlay, own waiting | `YOUR TURN` | `Choose a card to play.` | you |
| …+ Fortune flag on opponent | `FORTUNE TELLER` | `{opp} reveals their card before you choose yours.` | opponent |
| awaitingPlay, opponent waiting | `{OPP}'S TURN` | `{opp} is choosing a card…` | opponent |
| both submitted | `RESOLVING` | `Comparing influence…` | resolving |
| abilityChoice, you lost | `YOUR ABILITY` | `Your {card} lost. Choose a target.` | you |
| abilityChoice, they lost | `WAITING` | `{opp} is choosing an ability target.` | opponent |
| oppResponse, you respond | `PALACE GUARD` | `Discard a matching card, or decline.` | you |
| oppResponse, they respond | `WAITING` | `{opp} is deciding how to respond.` | opponent |
| gameOver | `GAME OVER` | `{winner} wins the duel.` | over |

**BC note:** `phase-text.fortune.test.ts` asserts the old string return and **will break** — update its 3 assertions to `.detail`.

**New CSS:**
```css
.phase-headline { font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--text-faint); margin-bottom: 2px; }
.phase-banner.tone-you { border-color: var(--accent); background: var(--accent-soft); }
.phase-banner.tone-you .phase-headline { color: var(--accent); }
.phase-banner.tone-resolving { opacity: 0.85; }
```

**New test:** `phase-text.test.ts` — all 9 rows, asserting headline/detail/tone and name interpolation.

**Gate 5:** full suite; tsc. ✅ `feat(client): structured turn/action banner`

---

### Stage 6 — Guided multi-step ability prompts

**Modified:** `LegalChoiceGrid.tsx` → step-aware; `AbilityPrompt.tsx` → uses it.

The engine already returns the full legal set. The UI **partitions** it into steps — it never re-derives legality.

| Card | Steps |
|---|---|
| Void Mage (2) | 1: clear `modifiers` \| `ongoing tokens` → 2: pick a card among choices matching that clear |
| Inventor (15) | 1: pick the `+3` card → 2: pick the `−3` card, offered **only** from choices sharing the step-1 `plusTarget` |
| Magistra (14) | 1: pick the card to copy → 2 (only if the copied ability needs one): nested, header `MAGISTRA → PALACE GUARD` |
| Ambusher (9), Palace Guard (7) | single step (faction) |
| Swamp Guardian (13) | single step (which encounter to reclaim) |

```tsx
export interface AbilityStepperProps {
  game: FilteredGame;
  choices: AbilityChoice[];      // engine truth, never recomputed
  cardValue: number;
  onSubmit: (choice: AbilityChoice) => void;
  onCancel: () => void;
}
```
- Confirm disabled until the partial selection identifies **exactly one** `AbilityChoice`.
- Back returns a step; Escape and Cancel both call `onCancel`.
- Labels use real names + encounter number (`Inventor (15) · Encounter 2`), never raw refs.
- Focus enters the modal on open, returns to the trigger on close.

> **PITFALL #6:** Cancel must **not** send anything to the engine. The machine stays in `awaitingAbilityChoice`; the existing 120 s timeout is the safety net. Do not invent a "pass" event.
> **PITFALL #7:** Inventor's distinct-target rule is enforced by *filtering step 2 from the legal set*, never by a hand-rolled "different card" check.

**New test:** `AbilityPrompt.stepper.test.tsx` — 6 cases (Void Mage 2-step submit; Inventor step-2 excludes the step-1 pick; Confirm disabled until complete; Back clears step 2; Escape cancels without submitting; Magistra nested faction step).

**Gate 6:** full suite; tsc; client build. ✅ `feat(client): guided multi-step ability prompts`

---

### Stage 7 — Causal event log (engine-emitted)

**New:** `packages/engine/src/events.ts`
```ts
export type GameEvent =
  | { type: 'card-played'; round: number; owner: PlayerId; card: Card }
  | { type: 'encounter-resolved'; round: number; winner: PlayerId | null;
      influence: { A: { base: number; modifiers: number[]; total: number };
                   B: { base: number; modifiers: number[]; total: number } };
      forcedTie: boolean }
  | { type: 'ability-triggered'; round: number; owner: PlayerId; card: Card; summary: string }
  | { type: 'signet-moved'; round: number; encounterIndex: number;
      from: PlayerId | null; to: PlayerId | null; reason: string }
  | { type: 'card-removed'; round: number; encounterIndex: number;
      kind: 'discarded' | 'reclaimed'; owner: PlayerId }
  | { type: 'game-over'; winner: PlayerId | 'draw' };
```

**Modified:** `context.ts` — add `eventLog: GameEvent[]` (`[]` in `initialContext`).
**Modified:** `machine.ts` — append at boundaries that already have before/after state:
- `PLAY_CARD_A|B` → `card-played`
- `resolve` entry after `activatePhase2` → `ability-triggered` (loser known via `loserOf`)
- `resolve` entry from `settleAllEncounters(...).changes` → `signet-moved` (**already computed — reuse**)
- `reclaimedBy` / `discarded` → `card-removed`
- entering `gameOver` → `game-over`

**Modified (BOTH):** `statePayloadFor()` and `publish()` → `eventLog: snapshot.context.eventLog`.

**New:** `packages/client/src/EventLog.tsx` — newest-first, grouped by round:
```
ROUND 4
Morrow played Treasurer. You played Djinn.
Djinn won the encounter. +1 signet to Laraib.
Treasurer: an extra signet was placed on Laraib's previous winning card.
[ Why? ] -> Djinn 16 +3 = 19 · Treasurer 12 = 12
```

**New tests:** `engine/test/events.test.ts` (scripted 2-round match emits the exact sequence; a Treasurer round emits `signet-moved` with a non-empty `reason`); `client/test/EventLog.test.tsx` (grouped, newest-first; "Why?" expands the influence maths).

> **PITFALL #8:** `eventLog` lives in `MatchContext`, **not** `GameState`. In `GameState` it would touch every resolver signature and ~110 engine tests.
> **PITFALL #9:** Render at most the last 20 rounds; keep the array whole in memory.

**Gate 7:** full suite; all three builds. ✅ `feat: engine-emitted causal event log`

---

### Stage 8 — AI fairness harness (do this BEFORE making the AI smart)

**The problem:** `AiOpponent.step()` reads `actor.getSnapshot().context.game` — the full, unfiltered `GameState`, **including `game.players.A.hand`**. Today's random policy ignores it. A scoring policy would be one line away from cheating, and nothing would catch it.

**Fix:** the policy never receives the raw state. Introduce an explicit view.

**New:** `packages/engine/src/ai-view.ts`
```ts
/** Exactly what a human in this slot would see — the same filtering both transports apply. */
export interface AiView {
  slot: PlayerId;
  game: GameState;             // opponent hand entries are null
  opponentHandCount: number;   // count is public; contents are not
  /** Deck I values neither seen in play nor in my hand — the opponent's possible cards. */
  unseenValues: number[];
}

export function buildAiView(game: GameState, slot: PlayerId): AiView;
```
`buildAiView` nulls the opponent's hand (identical rule to `filteredViewFor` in both transports) and derives `unseenValues` from `DECK_I` minus my hand minus everything played/discarded that is publicly visible.

**Modified:** `ai-opponent.ts` — `step()` builds the view and passes **only the view** to the policy. The raw snapshot is used solely to read the machine's state value and to `send()`.

**New test:** `packages/engine/test/ai-fairness.test.ts` — the load-bearing test of this stage:
```ts
test('the AI view nulls every opponent hand card', () => {
  const view = buildAiView(game, 'B');
  expect(view.game.players.A.hand.every((c) => c === null)).toBe(true);
});

test('opponentHandCount is exposed but contents are not', () => {
  expect(view.opponentHandCount).toBe(5);
  expect(view.game.players.A.hand).toHaveLength(5);
});

test('unseenValues never contains a card in my own hand', () => {
  for (const c of view.game.players.B.hand) expect(view.unseenValues).not.toContain(c.value);
});

test('AiOpponent never dereferences the opponent hand contents', () => {
  // Poison the real state: replace A's hand with a throwing Proxy, then run a full game.
  // Any read of a card object explodes the test. This is the anti-cheat tripwire.
});
```

> **PITFALL #12:** the Proxy tripwire is the only thing that will catch a future contributor "optimising" by peeking. Keep it.

**Gate 8:** engine suite; engine build. ✅ `feat(engine): fair AI view — the policy cannot see hidden cards`

---

### Stage 9 — AI policy core: scoring + real ability lookahead

**New:** `packages/engine/src/ai-policy.ts`

```ts
export interface AiWeights {
  /** 0..1 — appetite for triggering its own ability rather than winning the encounter. */
  abilityAppetite: number;
  /** 0..1 — score noise. Higher = more varied, less optimal. */
  volatility: number;
  /** 0..1 — weight on denying the opponent a signet. */
  denial: number;
  /** 0..1 — willingness to chase multi-round combos (e.g. Surgeon -> Djinn). */
  comboAppetite: number;
}

export interface AiSkill {
  /** Score ability choices by simulating them through the real engine. */
  simulateAbilities: boolean;
  /** Weight card plays by the distribution of unseen opponent cards. */
  modelOpponent: boolean;
  /** Choose uniformly among the top-N scored moves (1 = always best). */
  topN: number;
}

export function chooseAbility(
  view: AiView, choices: AbilityChoice[], currentIndex: number,
  w: AiWeights, s: AiSkill, rng: () => number,
): AbilityChoice;

export function chooseHandIndex(
  view: AiView, w: AiWeights, s: AiSkill, rng: () => number,
): number;
```

#### 9a. Ability choice — simulate, don't guess

The cleanest and most correct approach: **run each legal choice through the real engine and keep the best outcome.** No heuristic table, no drift from the rules.

```
for each choice in choices:
    result = applyAbilityChoice(view.game, currentIndex, { type:'CHOOSE_TARGET', payload: choice })
    if result.status !== 'resolved': skip            // defensive; legalChoices shouldn't produce these
    if result.game.winner === me: score = +Infinity  // e.g. Magistra copying Djinn
    else if result.game.winner === opponent: score = -Infinity
    else score = countSignets(result.game, me) - countSignets(result.game, opponent)
    score += rng-noise * volatility
pick argmax (or uniformly among top-N when skill.topN > 1)
```

This is genuine one-ply lookahead using the authoritative rules. It is also cheap: `legalChoices()` is small (single digits to low tens).

> **PITFALL #13:** `applyAbilityChoice` must stay pure — it already returns a new state. If a future resolver mutates in place, the AI will corrupt the live game while "simulating". Stage 9's test asserts the live state is byte-identical after scoring.

#### 9b. Card play — expected value over the unseen deck

For each `handIndex`, estimate:

```
P(win)  = fraction of view.unseenValues strictly below my effective influence
P(tie)  = fraction equal
P(lose) = fraction strictly above
effective influence = card.value + sum(pendingModifiers)     // Surgeon/Clockmaker already queued

EV = P(win)  * SIGNET_VALUE
   + P(tie)  * 0
   + P(lose) * abilityValue(card) * abilityAppetite
   + comboBonus(card, view) * comboAppetite
   + noise * volatility
```

`SIGNET_VALUE = 1.0` (the unit everything else is denominated in).

**`ABILITY_VALUE` table** — value of *triggering* this card's ability by losing, in signet-equivalents. Grounded in `card-text.ts`:

| Value | Card | Score | Reasoning |
|---|---|---|---|
| 16 | Djinn | `50.0` | "You win the game." Dominant, but only reachable with a negative modifier. |
| 9 | Ambusher | `1.6` | Opponent discards **all** of a faction — can be multiple cards. |
| 10 | Puppeteer | `1.4` | Removes their card and steals a replacement. |
| 13 | Swamp Guardian | `1.3` | Reclaim mine + discard theirs: card advantage and denial. |
| 12 | Treasurer | `1.2` | Effectively a second signet when the previous encounter is mine. |
| 1 | Hired Blade | `1.1` | Erases the encounter — denies the signet they just won. |
| 8 | Judge | `1.0` | Ongoing tie ownership; compounds over a long game. |
| 11 | Clockmaker | `0.9` | +3 back and +3 forward; can retro-flip an encounter. |
| 15 | Inventor | `0.8` | ±3 across two cards. |
| 14 | Magistra | `0.8` | Situational; can be enormous if it copies Djinn (the simulator finds that). |
| 7 | Palace Guard | `0.7` | Discard-or-+7; the opponent picks the cheaper branch. |
| 5 | Saboteur | `0.5` | Mills 2 — slow value. |
| 2 | Void Mage | `0.5` | Strong only when modifiers/tokens exist. |
| 6 | Fortune Teller | `0.4` | Information advantage next round. |
| 4 | Mediator | `0.3` | Forces a tie. |
| 3 | Surgeon | `0.1` | −5 to my own next card — near-worthless alone, the setup half of a combo. |

> These are **starting weights**, not sacred. Stage 10's tuning harness exists to move them with evidence.

**`comboBonus`** — the one piece of multi-round reasoning, kept deliberately narrow:
```
if card is Surgeon (3) and Djinn (16) is in my hand:
    comboBonus = 6.0     // sets up 16-5 = 11, where losing Djinn wins the match
if card is Djinn (16) and my pendingModifiers sum <= -4:
    comboBonus = 12.0    // the payoff half: Djinn can now realistically lose
```
> **PITFALL #11 (restated):** Djinn losing needs the *opponent* to play above the reduced value. The `P(lose)` term already prices that in — do not add a separate "guaranteed win" shortcut.
> **PITFALL #14:** `unseenValues` is the opponent's *possible* cards, not their actual hand. Never narrow it using anything from `game.players[opponent].hand` — Stage 8's tripwire will fire.

**New test:** `packages/engine/test/ai-policy.test.ts`
```ts
test('ability scoring picks an immediate win when one is available')       // Magistra->Djinn line => that choice
test('ability scoring prefers the choice with the best signet differential')
test('scoring does not mutate the live game state')                        // deep-equal before/after
test('with topN=1 the choice is deterministic for a fixed rng')
test('a high card is preferred when the unseen pool is mostly low')
test('Surgeon is preferred when Djinn is in hand (combo setup)')
test('Djinn is preferred once pendingModifiers make it losable')
test('chooseHandIndex always returns an in-range index')                   // property: 200 random states
```

**Gate 9:** engine suite; engine build. ✅ `feat(engine): AI policy — scoring + engine-backed ability lookahead`

---

### Stage 10 — Personalities and difficulty tiers

**New:** `packages/engine/src/ai-personality.ts`

```ts
export const PERSONALITIES: Record<string, AiWeights> = {
  //          abilityAppetite  volatility  denial  comboAppetite
  morrow: { abilityAppetite: 0.55, volatility: 0.10, denial: 0.50, comboAppetite: 0.30 },
  veyra:  { abilityAppetite: 0.30, volatility: 0.18, denial: 0.85, comboAppetite: 0.25 },
  orrin:  { abilityAppetite: 0.90, volatility: 0.35, denial: 0.40, comboAppetite: 0.95 },
};

export const SKILLS: Record<Difficulty, AiSkill> = {
  guided:      { simulateAbilities: false, modelOpponent: false, topN: 3 },
  recommended: { simulateAbilities: true,  modelOpponent: true,  topN: 2 },
  competitive: { simulateAbilities: true,  modelOpponent: true,  topN: 1 },
};
```

Read the tiers as *experiences*, not judgements — the copy in Onboarding says so:

| Tier | Player-facing copy | Behaviour |
|---|---|---|
| Guided | "Makes simpler plays and leaves you room to learn." | No lookahead; picks among the top 3; ignores the unseen-pool model |
| Recommended | "A fair match while you learn the game." | Full lookahead; picks among the top 2 |
| Competitive | "Plans further ahead and punishes obvious mistakes." | Full lookahead; always the best move |

Personality is *independent* of difficulty — Orrin on Guided is still the combo-hunter, just sloppier. That is what makes the three opponents feel distinct rather than being three skins on one brain.

**Modified:** `ai-opponent.ts` — constructor takes `(slot, weights, skill, rng)`; `step()` delegates to `chooseHandIndex` / `chooseAbility`.
**Modified:** `local-match.ts` — construct the AI from the profile: `new AiOpponent(AI_SLOT, PERSONALITIES[profile.aiId], SKILLS[profile.difficulty])`.

#### The tuning harness (this is how "fun" gets evidence)

**New:** `packages/engine/test/ai-tuning.test.ts` — AI-vs-AI round-robin, 200 seeded games per pairing:

```ts
test('Competitive beats Guided decisively', () => {
  expect(winRate('competitive', 'guided')).toBeGreaterThan(0.62);
});

test('Recommended beats Guided but is not oppressive', () => {
  const wr = winRate('recommended', 'guided');
  expect(wr).toBeGreaterThan(0.54);
  expect(wr).toBeLessThan(0.80);          // beatable by a learning human
});

test('every personality is competitive at equal skill (no dead character)', () => {
  for (const [a, b] of PAIRS) {
    const wr = winRate(a, b, 'recommended');
    expect(wr).toBeGreaterThan(0.35);
    expect(wr).toBeLessThan(0.65);
  }
});

test('games are varied — 20 seeds do not converge on one script', () => {
  expect(new Set(seeds.map(firstFiveMoves)).size).toBeGreaterThan(12);
});

test('no game exceeds a sane length (no stalling)', () => {
  expect(maxRounds).toBeLessThan(60);
});
```

> **PITFALL #15:** these are statistical bounds, and `newMatchState()` still shuffles with global `Math.random`. Seed the *policy* rng and accept deck variance — that is why the thresholds are bands (0.54–0.80), not point values. If a run is flaky at the boundary, raise the sample count before you widen the band.
> **PITFALL #16:** 200 games × several pairings must stay under the vitest default timeout. Keep the harness in one file, reuse actors, and if it exceeds ~10 s, cut to 100 games rather than adding a long timeout.

**Gate 10:** engine suite (tuning bands green); engine build. ✅ `feat(engine): AI personalities and difficulty tiers`

---

### Stage 11 — AI presence and pacing

`drive()` runs the AI synchronously, so the human never *sees* a turn happen — the board just changes.

**Modified:** `local-match.ts`
```ts
let AI_THINK_MS = 550;
export function setAiThinkDelayForTests(ms: number) { AI_THINK_MS = ms; }
```
Sequence: publish `{ aiThinking: true }` → `setTimeout(AI_THINK_MS)` → run the drive loop → publish `{ aiThinking: false }`.

- The delay is **cosmetic only**. Banner reads `Morrow is choosing a card…`. No fabricated reasoning text.
- `stopLocalMatch()` **must** `clearTimeout` the handle, and the callback must null-guard `actor`.
- `local-match.test.ts` calls `setAiThinkDelayForTests(0)`.

> **PITFALL #10:** an un-cleared timer firing after teardown will publish into a dead match and throw on `actor!`.

**Modified:** `GameBoard.tsx` — while `aiThinking`, show the AI-side pulse and the `{opp} is choosing a card…` detail.

**Gate 11:** full suite (must not slow measurably); tsc. ✅ `feat(client): visible AI turn state`

---

### Stage 12 — Transport parity test (anti-drift gate)

Extract the server builder to an exported pure `buildStatePayload(slot, snapshot, presentation)` in `match-room.ts`; the room calls it. Local mode re-implements the same shape — this test is what keeps them honest.

**New:** `packages/client/test/transport-parity.test.ts`
```ts
test('local and networked payloads expose the same top-level keys')       // sorted key arrays equal
test('every field the UI reads is present in both')                        // value, game, presentation, eventLog, legalChoices, pendingPalaceGuardFaction, aiThinking
test('neither payload leaks the opponent hand')                            // players.B.hand every === null
```
> Direct antidote to PITFALL #1. Do not skip.

**Gate 12:** full suite. ✅ `test: transport parity between local and networked payloads`

---

### Stage 13 — Accessibility and mobile

**Focus/keyboard:** modal open → focus first interactive element, store `document.activeElement`, restore on close. `Escape` closes any prompt. Cards keep `role="button" tabIndex={0}` + Enter/Space. `:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }` on every interactive class.

**Live region** in `GameBoard.tsx`:
```tsx
<div aria-live="polite" className="sr-only">{latestEventSentence}</div>
```
announcing encounter result, signet change, ability trigger, game over.
```css
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
  overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
```

**Colour independence:** faction already renders as a text badge — verify nothing is colour-only. Signet progress carries `aria-label` (Stage 4).

**Mobile** — extend the existing 720/480 blocks:
```css
@media (max-width: 480px) {
  .modal-panel { width: calc(100vw - 24px); max-height: 80vh; overflow-y: auto; }
  .play-button-row { position: sticky; bottom: 0; padding: 10px 0;
    background: linear-gradient(transparent, var(--bg) 40%); }
  .opponent-option, .difficulty-option { min-height: 48px; }
  .encounter-history { max-height: 160px; overflow-y: auto; }
}
```
Nothing interactive below 44×44 px.

**New test:** `client/test/a11y.test.tsx` — 4 cases (focus enters modal; focus restored on close; live region announces the result; faction conveyed as text).

**Gate 13:** full suite; tsc; client build. ✅ `feat(client): keyboard, screen-reader, and mobile pass`

---

### Stage 14 — First-game coaching hints (the deferred-tutorial substitute)

**New:** `packages/client/src/coaching.ts` + `CoachHint.tsx`

Hints fire on the **first occurrence** of a concept, driven by the Stage 7 event log. Each is dismissible and shown at most once per profile (persisted in `localStorage` under `cardia.coach.v1`).

| Trigger (first time only) | Hint |
|---|---|
| first `card-played` | "Higher influence usually wins the encounter." |
| first encounter you win | "You won a signet. First to 5 wins the duel." |
| first `ability-triggered` on **your** losing card | "Your losing card triggered its ability. In Cardia, losing can be useful." |
| first `signet-moved` with `from !== null` | "A past encounter changed. Signets move with the result." |
| first tie | "Tied encounters award no signet." |
| first Fortune Teller flag | "Your opponent must reveal first this round." |

Contract:
```ts
export function nextHint(log: GameEvent[], seen: Set<string>, slot: PlayerId): CoachHint | null;
```
Pure function over the event log — no timers, no game-state coupling, trivially testable.

- A `Skip hints` control in the header disables all of them permanently.
- Hints never block input and never steal focus.

**New test:** `client/test/coaching.test.ts` — 6 cases (each trigger fires once; a seen hint never re-fires; skip disables all; no hint on an empty log).

> This is the deliberate 80/20 replacement for the scripted tutorial. The full tutorial PR can later reuse `nextHint` verbatim as its hint source.

**Gate 14:** full suite; tsc. ✅ `feat(client): first-game coaching hints`

---

### Stage 15 — Final verification and handoff

**Automated:**
```bash
npm test --workspaces
npm run build --workspace=@cardia/engine
npm run build --workspace=@cardia/server
npx tsc -p packages/client/tsconfig.json --noEmit
npm run build --workspace=@cardia/client
```

**Live browser matrix** — real output required, "should work" is not acceptable:

| # | Check | Pass condition |
|---|---|---|
| 1 | First run | Onboarding appears; name + opponent + difficulty accepted |
| 2 | Reload | Onboarding does **not** reappear |
| 3 | Local game | Scoreboard shows `Laraib` / `Morrow`, never `A:`/`B:` |
| 4 | Turn banner | Alternates YOUR TURN ↔ MORROW'S TURN; never stuck on `Resolving…` |
| 5 | AI beat | `Morrow is choosing a card…` visible between turns |
| 6 | Ability | Void Mage shows a 2-step prompt; Cancel leaves state untouched |
| 7 | Event log | Every round has a causal line; "Why?" shows the influence maths |
| 8 | Coaching | First-game hints appear once, then never again after reload |
| 9 | **AI quality** | Play 3 games on Recommended: the AI contests encounters, uses abilities purposefully, and does **not** feel random |
| 10 | **AI variety** | Two games vs the same opponent play differently |
| 11 | **AI character** | Veyra and Orrin feel distinguishable within ~3 rounds |
| 12 | Full game | Reaches game over with the winner named |
| 13 | Networked | Two browser contexts; both see each other's names; abilities resolve |
| 14 | No leak | Opponent hand is card backs in both modes (**DOM-inspected**, not eyeballed) |
| 15 | Keyboard | Full game playable with Tab/Enter/Escape only |
| 16 | Mobile | 390×844: hand scrolls, modal fits, action button reachable |

Server for #13: `npm run dev --workspace=@cardia/server` on :2567. Checks 1–12 must pass with **nothing** on :2567.

**Handoff:** update `docs/plans/HANDOVER-2026-08-21.md`; push; update PR #1 (or open PR #2 if #1 merged).

---

## 5. Test-count ledger (drift detector)

| Stage | New | Total (from 174) |
|---|---|---|
| 1 Profile | 8 | 182 |
| 2 Onboarding | 7 | 189 |
| 3 Presentation | 4 | 193 |
| 4 Scoreboard | 3 (+edits) | 196 |
| 5 Phase banner | 9 (+edits) | 205 |
| 6 Ability stepper | 6 | 211 |
| 7 Event log | 5 | 216 |
| 8 **AI fairness** | 4 | 220 |
| 9 **AI policy** | 8 | 228 |
| 10 **Personalities** | 5 | 233 |
| 11 AI presence | 1 | 234 |
| 12 Transport parity | 3 | 237 |
| 13 A11y + mobile | 4 | 241 |
| 14 Coaching | 6 | 247 |

**Target: 247 passing.** A gate reporting fewer means a test was silently dropped — stop and find it.

---

## 6. Tests that will break (update, never delete)

| File | Why | Action |
|---|---|---|
| `client/test/GameBoard.test.tsx` | asserts `A: 0` scoreboard strings | rewrite for names + signet track (Stage 4) |
| `client/test/phase-text.fortune.test.ts` | asserts a string from `describePhase` | assert `.detail` (Stage 5) |
| `client/test/Lobby.test.tsx` | `onPlayVsAI` gains the profile arg | update props (Stage 3) |
| `client/test/local-match.test.ts` | `startLocalMatch()` now takes a profile; AI delay | pass a fixture profile + `setAiThinkDelayForTests(0)` (Stages 3, 11) |
| `client/test/AbilityPrompt.test.tsx` | single-step pickers replaced | migrate to stepper assertions (Stage 6) |
| `engine/test/ai-opponent.test.ts` | constructor signature changes | pass weights + skill (Stage 10) |

> A test passing for the wrong reason is worse than a red one. Fix assertions to the **new intended behaviour**; never weaken one to get green.

---

## 7. Commit / PR strategy

- Continue on `fix/rules-complete-playability`, or cut `feat/human-first-ux` off it if PR #1 merges first.
- One commit per stage: `<type>(scope): <stage summary>`, author noted as Laraib.
- Keep `docs/plans/*.md` in their own commits, never mixed with code.
- Never force-push a shared branch; open a follow-up commit instead of reverting.
- **Suggested split if the PR gets too large to review:** Stages 1–7 + 12–14 as "UX overhaul", Stages 8–11 as "AI opponent". They are independently shippable; the AI stages depend only on the engine, not on the UX stages.

---

## 8. Definition of done

A first-time player can, without reading anything outside the app:

1. enter a name and pick an opponent;
2. always know whose turn it is and what to do;
3. see their opponent by name, clearly labelled AI;
4. make every ability choice through a guided, cancellable prompt;
5. read *why* the score changed after every round;
6. **face an opponent that visibly tries to win, feels distinct, and is beatable**;
7. play the whole game with a keyboard;
8. play the whole game on a phone;
9. finish a full local game with no server running — and a full networked game with one.

**Guiding principles:**

> Every game-state change must produce a visible, understandable explanation.

> The AI must never see a card the player cannot see — enforced structurally, not by convention.
