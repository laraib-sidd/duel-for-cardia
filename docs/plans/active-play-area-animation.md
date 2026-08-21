# Plan: Active Play Area + Reveal Animation (Duel for Cardia)

**Author:** Cardia Dev (agent) · **Date:** 2026-08-08 · **Branch:** `visual-design`
**Requested by:** Laraib — "we should have a placeholder place where cards are played before
they go to history — like actions like face-up cards are not visible, let's add some animation."

## Research grounding

- **Web search was unavailable this session** (Firecrawl not configured in this environment —
  `hermes model` / Nous Portal billing setup, not something fixable from inside this task).
  This plan is grounded instead in:
  1. **`~/pers/shed`** (extracted Balatro Lua source, modded into a card-matching game) —
     concrete, battle-tested decisions:
     - **GD-003 "Target Card in Play Area"**: dedicated `G.play` zone at center-screen shows
       the active card. Reasoning: *"Natural visual placement, reuses existing card rendering,
       player already looks there for game action."* This is the direct precedent for what
       you're asking for.
     - **GD-009 "BURN + MOMENTUM Display"**: they explicitly **replaced** a complex
       multiplication animation with simpler color-coded flash feedback because the complex
       version was confusing for their fast single-card-play loop. **Lesson: don't over-animate
       — legibility beats spectacle**, especially since Cardia already has a "functional-first"
       stated priority (see `HANDOVER-2026-08-05.md`).
     - `engine/animatedsprite.lua`: Balatro's engine drives animation via a per-frame `animate()`
       tick + a `juice_up()` squash/rotate impulse on state changes — i.e. animate *reactively*
       to state transitions, not on a global timer. React + CSS transitions achieve the same
       effect without needing a game loop.
  2. **Established card-game UI conventions I already know** (Hearthstone, MTG Arena,
     Balatro): a shared **"battlefield" zone** between the hands where the *currently resolving*
     encounter is shown large, both cards animate in from their respective hand sides, hold
     for a beat so the player can read what happened, then get archived to a compact history log.

## Current state (verified in code, 2026-08-08)

- `GameBoard.tsx` renders: scoreboard → opponent hand (backs) → your hand → Play button →
  game-over overlay. No play-area/battlefield zone exists.
- `EncounterRow.tsx` renders the **full encounter history** as vertical mini-card pairs
  (already fixed this session: `flex-direction: column`, newest-first). This is a compact log,
  not a place to *watch* a resolution happen — a card is added to history instantly, with the
  DOM node materializing at full size with no transition.
- State flow: local match → `local-match.ts` `publish()` writes a fresh `roomState.game` into
  the Zustand store on every actor transition. `game.encounters` grows by one element each time
  `reveal` state's `entry` action runs in `machine.ts`. There is currently **no signal in the
  UI layer for "an encounter was just added"** — React just re-renders with a longer array.
- **Zero backend/engine change needed.** This is 100% a client rendering/animation feature.

## Design

### New zone: "Play Area" (aka battlefield)
A new section between **Opponent's hand** and **Your hand** (or below both hands, above
history — see Layout Question below) that shows the **most recently resolved encounter**
prominently:

```
┌─────────────────────────────┐
│   OPPONENT'S HAND (backs)    │
├─────────────────────────────┤
│                               │
│      ┌────┐    ┌────┐        │   <- PLAY AREA (new)
│      │ A  │ VS │ B  │        │      shows game.encounters[last]
│      └────┘    └────┘        │      large cards, animated reveal
│      (or "No plays yet")     │
├─────────────────────────────┤
│   YOUR HAND (selectable)     │
│   [Play button]              │
├─────────────────────────────┤
│   ENCOUNTER HISTORY (log)    │   <- existing vertical list, now
│   (compact, scrollable)      │      excludes the play-area's card
└─────────────────────────────┘
```

**Layout decision:** Play Area goes **between the two hands** (mirrors Hearthstone's
board-in-the-middle convention and `shed`'s "center of screen, natural visual placement").
History stays below, now showing everything **except** the single encounter currently
occupying the Play Area (avoids showing the same pair twice).

### Animation sequence (per new encounter)
Triggered when `game.encounters.length` increases (detected via a `usePrevious`-style ref
diff in `App.tsx` or `GameBoard.tsx` — no new global state needed, this is view-local).

1. **Fly-in (300ms, ease-out)**: the two played cards animate from their hand's edge
   (`translateX` from the your-hand / opponent-hand side) into the play-area slot, using CSS
   `@keyframes` + a `.card-entering` class toggled via `requestAnimationFrame` double-rAF
   pattern (standard "add class on next paint" trick to guarantee the transition fires).
2. **Face-up reveal (150ms, midpoint of fly-in)**: opponent's card is rendered as a back
   (`🂠`) until the reveal state kicks in, then does a **3D flip** (`transform: rotateY`)
   to face-up — this is the literal ask ("face-up cards are not visible... let's add some
   animation"). In local mode both cards are known immediately in state, so this is a
   *deliberate, timed reveal* purely for feel — not an information hide/reveal (no cheating
   risk since it's singleplayer-vs-AI; the actual hand-hiding logic elsewhere is untouched).
3. **Resolution flash (400ms)**: winner's card gets a brief golden pulse + the `👑` crown
   fades in; loser's card desaturates slightly. Mirrors existing `.mini-card.winner` styling,
   scaled up.
4. **Hold (900ms)**: nothing moves — critical per the GD-009 lesson above; give the player time
   to *read* what happened (ability text, who won) before it moves on.
5. **Archive (350ms, ease-in)**: the resolved pair shrinks/moves down into the history list's
   top slot (matches the vertical list's existing "newest on top" order — this animation
   visually explains *why* new entries appear at the top, reinforcing the mental model instead
   of just popping in).

Total: ~2.1s per encounter, all CSS-driven (no JS animation library, no added dependency).
If a new encounter arrives before the previous animation finishes (fast clicking through
AI-vs-human turns), the in-flight animation is cancelled and the new one starts immediately —
handled by keying the transition off `encounters.length` and using CSS `transition` (which
naturally interrupts-and-restarts) rather than fixed-duration `@keyframes` for the
interruptible steps.

### Accessibility / reduced motion
Wrap all animation durations in `@media (prefers-reduced-motion: reduce)` → durations drop to
0ms (instant cut), matching current no-animation behavior. This is a two-line CSS media query,
non-negotiable given it's a one-person indie project with no dedicated a11y budget elsewhere —
cheap to add, real user-respecting default.

## Implementation stages (each independently testable)

### Stage 1 — `PlayArea.tsx` component (static, no animation yet)
- New file `packages/client/src/PlayArea.tsx`.
- Props: `{ encounter: FilteredEncounter | null }` (the most recent encounter, or null before
  any card is played).
- Renders: "No plays yet" placeholder state, or two large `PlayAreaCard` sub-components
  side-by-side with a "VS" divider — visually similar to `MiniCard` in `EncounterRow.tsx` but
  ~2x larger, reusing `factionClass`/ability-text helpers (extract shared helpers to
  `card-render-helpers.ts` to avoid duplicating `effectiveInfluence`/`valueLabel`/`factionClass`
  across `EncounterRow.tsx` and `PlayArea.tsx` — minor refactor, in scope).
- Wire into `App.tsx`: pass `game.encounters[game.encounters.length - 1] ?? null`.
- Update `EncounterRow.tsx` to accept `excludeLast?: boolean` (or simpler: pass
  `encounters.slice(0, -1)` from `App.tsx`) so the Play Area's card isn't duplicated in history.
- **Gate:** component renders correctly with 0, 1, and 5+ encounters; existing 39 client tests
  still pass; new `PlayArea.test.tsx` covers the placeholder state + rendering the latest
  encounter's two cards + winner crown.

### Stage 2 — CSS animation keyframes (reveal + flash + archive)
- Add `.play-area`, `.play-area-card`, `.play-area-card.flipping`, `.play-area-card.winner`,
  `.play-area-vs` rules to `styles.css`.
- `@keyframes cardFlyIn`, `@keyframes cardFlip`, `@keyframes winnerPulse`, `@keyframes
  archiveShrink`.
- `@media (prefers-reduced-motion: reduce)` override block.
- **Gate:** visually verified in-browser (manual + a computer_use/browser_console check that the
  right CSS classes/computed styles apply); no test framework for pure CSS, so this stage's
  proof is a live capture, not a unit test.

### Stage 3 — Trigger animation on new-encounter transition
- In `PlayArea.tsx`, track the previous encounter count with `useRef` + `useEffect` (compare
  `encounters.length` across renders) to toggle a `justResolved` class for the timed sequence.
- Use the standard "force reflow" double-`requestAnimationFrame` pattern so the `fly-in` class
  addition reliably triggers its CSS transition (React can batch the class straight to the
  final state otherwise, skipping the visual transition — this is the #1 pitfall with
  CSS-transition-driven React animations and must be handled explicitly).
- Debounce/cancel: if `encounters.length` changes again before the ~2.1s sequence completes
  (e.g., user clicks through several AI turns fast), reset the animation state immediately to
  the new encounter rather than queuing — per the interruption behavior described above.
- **Gate:** `local-match.test.ts`-style test or a targeted `PlayArea` test asserting the
  component doesn't throw / renders the latest encounter correctly across rapid successive
  `encounters` prop updates (simulates fast-forward AI turns). Full test suite (currently 116)
  stays green.

### Stage 4 — Visual polish pass
- Faction-colored glow behind each play-area card (reuse `--rebellion`/`--academy`/`--guild`/
  `--dynasty` CSS vars already defined in `styles.css`).
- Ability-text callout under the losing card when its ability triggered (currently only shown
  in the history caption — move/duplicate into the Play Area so the player reads *why* before
  it's archived, matching the "hold" step's purpose).
- **Gate:** manual visual review with you before merging — this is the "spend time on feel"
  stage, appropriate to eyeball rather than assert in a unit test.

### Stage 5 — Full verification
- `npm test --workspaces` → must stay at ≥116 passing (Stage 1/3 add new tests, net increase).
- `tsc -p packages/client/tsconfig.json --noEmit` → clean.
- `npm run build --workspace=@cardia/client` → clean.
- Live browser proof: play a full local human-vs-AI game start to finish, capture that the
  Play Area shows each new encounter with the reveal/flash/archive sequence, and that
  `prefers-reduced-motion` correctly disables it (test via `browser_console` forcing the
  media query or via OS-level toggle).

## Open decisions to confirm with you before implementation

1. **Layout placement**: Play Area *between* opponent-hand and your-hand (Hearthstone-style,
   my recommendation) vs. *below* your hand and *above* history (keeps hands adjacent,
   maybe less disruptive to current layout muscle memory since you're already used to it)?
2. **Animation budget**: is ~2.1s per encounter too slow for you once you're playing many
   rounds back to back? I can make the "hold" step skippable (click-to-skip / instant-resolve
   toggle) if so — flagging now rather than guessing.
3. **Scope for this pass**: Stages 1–3 are the core ask (play area + animation). Stage 4
   (polish: glows, ability callout relocation) is a nice-to-have I'd bundle only if you want it
   in the same sitting — otherwise ship 1–3 first and revisit 4 as a follow-up.

## Non-goals (explicitly out of scope, don't revisit)

- No new dependency (no framer-motion, no react-spring) — CSS transitions/keyframes only,
  consistent with the project's zero-dependency-creep pattern so far.
- No change to `local-match.ts`, `machine.ts`, or any engine/server code — purely a client
  rendering feature layered on existing `game.encounters` data.
- No networked-mode-specific animation differences — same Play Area component serves both
  `mode: 'networked'` and `mode: 'local'` (it just reads `game.encounters`, which both backends
  populate identically).
- Puppeteer(10)'s server-rolled randomness is unaffected — this plan touches display only.
