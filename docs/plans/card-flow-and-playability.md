# Plan: Card Flow Animation + Making Duel for Cardia Actually Playable

**Author:** Cardia Dev (agent) · **Date:** 2026-08-08 · **Branch:** `visual-design`
**Requested by:** Laraib — "the card should flow in with animation — think, let's work on
making this game playable. Think about it, look around the world, and just write a plan."
**Status:** PLAN ONLY. No code changes in this pass — this supersedes/extends
`docs/plans/active-play-area-animation.md` (already partially implemented: Stages 1–3 of that
plan shipped a static Play Area + fly-in/pulse animation, uncommitted on this branch).

---

## 0. Research note (read this first)

**Web search was unavailable again this session** — Firecrawl isn't configured in this
environment (`hermes model` / Nous Portal setup, outside this task's control). This plan is
built from:
- **`~/pers/shed`** (extracted Balatro Lua source, already mined for `GD-003`/`GD-009` last
  pass — reused below where relevant, not re-derived).
- **Direct knowledge of the genre**, "looking around the world" at the actual UI/UX doctrines
  of the games that define this space today: **Hearthstone**, **Magic: The Gathering Arena**,
  **Balatro**, **Slay the Spire**, **Legends of Runeterra**, **Marvel Snap**, **Gwent**, and
  classic physical trick-taking/shedding games (Uno, the real Duel for Cardia rulebook itself).
- **The actual current codebase**, read fresh for this plan (`Lobby.tsx`, `styles.css`,
  `GameBoard.tsx`, `PlayArea.tsx`) — confirmed: **zero responsive `@media` breakpoints exist**
  anywhere in the stylesheet (only `prefers-reduced-motion`). The whole game is a fixed
  desktop-width layout. This is treated as a first-class finding below, not a footnote.

---

## 1. What "playable" means — reframing the ask

You didn't just ask for one more animation. You asked to step back and think about what makes
a card game *actually good to play*, the way the genre's best examples do it. Distilling what
every one of those games gets right, regardless of art style or genre depth:

| Principle | Hearthstone | MTG Arena | Balatro | Slay the Spire | Marvel Snap | Cardia today |
|---|---|---|---|---|---|---|
| **Every card physically travels** from where it was to where it's going — nothing teleports/pops | ✓ (hand→board arc) | ✓ (hand→stack→battlefield) | ✓ (hand→play area juice) | ✓ (hand→discard/exhaust) | ✓ (hand→location, fast) | ✗ **cards currently just appear** in new DOM positions |
| **A "board" is always visible**, telling you the game state at a glance without scrolling | ✓ | ✓ | ✓ (single play area) | ✓ | ✓ (3 locations) | ~ (Play Area added last session, single-encounter only) |
| **Resource/turn state is always legible** (mana, energy, whose turn) | ✓ mana crystals | ✓ mana pool | ✓ chips/mult/hands-left | ✓ energy orbs | ✓ energy + turn counter | ~ phase text + round counter, functional but plain |
| **Ability text is available on demand, not cluttering the base view** (hover/tap tooltip) | ✓ | ✓ | ✓ | ✓ (keyword tooltips) | ✓ | ✗ **ability text always rendered inline on every card**, small and hard to read at a glance |
| **First-time player is taught the rules inside the game**, not via external doc | ✓ tutorial | ✓ tutorial | ✓ (in-run tooltips + escalating complexity) | ✓ | ✓ (very short, teaches via play) | ✗ **no in-app rules reference at all** — new players must already know the rulebook |
| **Playable on the device you actually pick up** (most people's "let's play a card game" impulse today is on a phone/tablet) | ✓ mobile-first | ✓ mobile | ✓ (Steam Deck + mobile ports) | ✓ mobile | ✓ **mobile-only, designed for thumb play** | ✗ **zero responsive layout — unplayable on a phone** |
| **Sound reinforces every state change** (play, win, lose, draw) | ✓ | ✓ | ✓✓ (iconic) | ✓ | ✓ | ✗ **completely silent** |
| **Losing/winning feels earned via pacing**, not abrupt | ✓ | ✓ | ✓ | ✓ | ✓ (dramatic reveal) | ~ (game-over overlay exists, Rematch/Exit added last session) |

**The honest conclusion:** the single-card-flow animation you're asking for is real and worth
doing, but it's one square on a much bigger board. If the actual goal is "make this feel like a
real, playable card game" — the things most in your way today, in order of how much they hurt
first-time playability, are: **(1) no card travel animation, (2) ability text clutter over
tooltips, (3) zero mobile/responsive support, (4) no in-app rules access, (5) silence.**

This plan addresses all five, phased so you can stop after any phase and still have shipped
something coherent.

---

## 2. Current state (verified fresh, 2026-08-08)

- `PlayArea.tsx` (added last session, uncommitted) shows the most recent encounter with a
  `cardFlyIn` CSS animation on mount (keyed by `encounters.length`). **This only animates the
  card materializing already-in-the-play-area** — it does not travel *from* the hand card's
  actual screen position. That's the literal gap in "the card should flow in."
- Hand cards (`GameBoard.tsx` `.hand-card`) are plain flex-wrapped divs with `key={i}` (array
  index) — React can't reliably animate "this exact card left the hand" because the key isn't
  stable across a hand-size change (index reuse). This needs `key={card.value}` or a per-card
  UID at minimum before any FLIP-style hand→play-area animation is possible.
- `styles.css`: fixed layout, `.board { max-width: 1100px }`, no `@media` sizing breakpoints.
- No audio anywhere in the client (`packages/client/src` — confirmed no `.mp3`/`.wav`/`Audio(`
  usage).
- No onboarding/rules component; a first-time visitor sees the Lobby with "Create game" /
  "Play vs AI" / "Join" and nothing else — no link to what the cards do or how a round works.
- `docs/reference/cards.json` and `docs/reference/rules-extract.md` already exist as the
  in-repo rules source of truth — perfect raw material for an in-app rules panel, zero new
  content authoring needed.

---

## 3. Phased plan

### Phase A — True card-travel animation (the literal ask)

**Goal:** when you click Play, your card visibly flies from its position in your hand to the
Play Area (not "your hand card disappears, a new card appears in the Play Area"). Same for the
AI's card arriving from the opponent's hand side. This is the single highest-leverage visual
fix because it's the first thing anyone notices in the first 10 seconds of play.

**Technique — FLIP (First, Last, Invert, Play), no animation library:**
1. Before the state update: record the **First** position (bounding rect) of the card element
   in the hand.
2. After the state update (card is now gone from hand, present in Play Area): record the
   **Last** position of its new location.
3. **Invert**: apply a CSS transform to the Play Area card that offsets it back to where the
   hand card used to be (so visually nothing has moved yet).
4. **Play**: on the next frame, remove the transform with a `transition`, so the browser
   animates it smoothly from the inverted position to its real one.
This is the standard technique used by every modern web-based card game/Trello-style board
(Google's own "FLIP" article by Paul Lewis is the canonical reference; Framer Motion's
`layoutId` prop is FLIP wrapped in a library — we are deliberately not adding a dependency, so
we hand-roll the ~30 lines of FLIP logic, which is well-understood and small).

**Preconditions this phase must fix first:**
- Give each card a **stable identity** across renders. `hand.map((card, i) => ... key={i})`
  breaks FLIP (and is generally a React anti-pattern for reorderable lists). Cardia's `Card`
  type has `value` (1–16, unique per deck) — use `key={`${card.value}-${i}`}` is still fragile
  if duplicate values ever enter a hand from two decks; the actually-correct fix is giving each
  dealt card an ephemeral client-side UID when the hand array is first rendered per round. Scope
  this as a small, explicit sub-task — it's a real behavior change to `GameBoard.tsx`'s render
  loop, not just CSS.
- The opponent's hand is currently rendered as **anonymous card backs with no per-card
  identity at all** (`opponentHand.map((_, i) => <div key={i} className="card-back">`) — a
  FLIP animation for the AI's *revealed* card needs to visually originate from *a* card-back
  position (doesn't need to be the "correct" one since real position is hidden anyway; picking
  a random one of the remaining backs is fine and mirrors how MTG Arena/Hearthstone do it for
  face-down opponent plays).

**Deliverable:** `usePlayCardFlip` hook (or equivalent small utility) in a new
`packages/client/src/animation/` folder, used by both the human's play (`GameBoard.tsx`) and
the AI's play visualization (`PlayArea.tsx` reading the opponent-hand DOM node as the FLIP
origin).

**Gate:** manual browser verification (record before/after rect deltas via
`browser_console`/`getBoundingClientRect` proof, as done for the previous animation), plus a
unit test asserting the FLIP utility computes the correct inverse transform given two mock
rects (pure function, easy to test in isolation without a real DOM animation).

---

### Phase B — Tooltip-based ability text (declutter + genre-standard)

**Problem:** every hand card currently shows its full ability text inline, always, making
cards visually heavy and hard to scan — every genre example (Slay the Spire's keyword
tooltips, Hearthstone's hover-to-enlarge, MTG Arena's reminder text on hover) keeps the *base*
card view clean (name + value + faction) and reveals ability text only on hover/tap-and-hold.

**Design:**
- Hand card default view: name, value, faction badge only (already exists, just remove the
  always-visible `.card-ability` block).
- On `:hover` (desktop) or long-press (touch, ties into Phase D), show a floating tooltip
  panel with the full ability text — reuse the existing `.modal-panel` visual language for
  consistency, positioned via a small `position: absolute` + JS-measured placement (flip
  above/below if near viewport edge — same edge-avoidance logic tooltip libraries use, hand-
  rollable in ~20 lines).
- Play Area cards **keep** the always-visible ability text (that's the "read what just
  happened" moment — the plan's Phase A doesn't touch that) — the "declutter" is specifically
  for the hand, where you're scanning many cards during "Choose a card to play."

**Gate:** existing `GameBoard.test.tsx` card-click/select tests still pass (tooltip content
doesn't interfere with the click target — the whole card `role="button"` stays clickable);
new test asserting hover shows the ability text and mouse-leave hides it.

---

### Phase C — In-app rules access (fixes "unplayable without already knowing the rules")

**Problem:** a first-time player — including someone you hand this link to cold — has *no way*
to learn what a card does or how a round resolves without reading source code or asking you.
Every genre example either teaches via an interactive tutorial (Marvel Snap, Slay the Spire) or
at minimum ships an in-client rules/glossary panel (MTG Arena's "?" button, Hearthstone's
Collection Manager card previews). Cardia already has the content — `docs/reference/cards.json`
and `docs/reference/rules-extract.md` — it's just not surfaced in the client at all.

**Design (scoped minimally, no new content-authoring):**
- A **"?" / "Rules" button** in the Lobby and in the game's top-bar (small, unobtrusive,
  standard placement top-right).
- Opens a modal (reuse `.modal-overlay`/`.modal-panel`) with two tabs: **"How to play"**
  (condensed phase-flow summary — encounter resolution, signets, first-to-5 — pulled from
  `plan.md`'s already-written architecture description, rephrased for a player, not a
  developer) and **"Card reference"** (a scrollable list of all 16 cards + ability text,
  sourced directly from `cards.json` so it's never out of sync with the actual game).
- **Non-goal for this phase:** a full guided interactive tutorial (Marvel Snap-style) — that's
  a much bigger lift (forced first-game state, scripted opponent plays) and should be its own
  future plan if you want it; this phase is the "at least let someone look it up" floor.

**Gate:** new `RulesModal.test.tsx` verifying the modal opens/closes and renders all 16 card
names from the real `cards.json` import (not hand-duplicated data — single source of truth
enforced by the test).

---

### Phase D — Responsive / mobile-playable layout

**Problem:** confirmed zero `@media` breakpoints exist. On a phone, the current fixed-width
layout will either horizontally scroll or clip content — this is the single biggest gap versus
"look around the world": **the majority of casual card games today are played on a phone**,
and Cardia currently cannot be.

**Design (CSS-only, no logic changes):**
- Breakpoint at `~720px` (standard tablet/phone-landscape cutoff): hand cards shrink from
  148px to a narrower card width and reflow to fit 5 in a scrollable strip instead of wrapping
  awkwardly; the Play Area's two cards + VS divider stack vertically instead of side-by-side
  below `~480px` (phone portrait) so cards stay legible instead of shrinking to unreadable
  size.
- Touch targets: `.hand-card` and `.play-button` already meet iOS/Android's ~44px minimum
  touch target guideline at current sizing — verify this holds at the new mobile card width,
  don't shrink below the accessibility floor even if it means the card wraps to 2 rows instead
  of 1.
- Tooltip-on-hover from Phase B needs a touch equivalent (long-press or tap-to-toggle) —
  called out here because it's a cross-cutting requirement between B and D, not two separate
  efforts.

**Gate:** manual verification via `computer_use`/browser viewport resize to common breakpoints
(375px iPhone SE, 390px iPhone 14, 768px iPad) with screenshots showing no horizontal overflow
and all interactive elements reachable/tappable.

---

### Phase E — Sound (stretch, do last, easiest to cut if time-constrained)

**Problem:** total silence. Every reference game uses sound as a primary feedback channel — a
card-flip "snap," a win chime, a card-play "thwip." This is the **lowest-risk, highest-
"juice"-per-effort** addition once the visual choreography (Phase A) exists to sync sound cues
to, but it's also the most skippable if you'd rather stop at visuals.

**Design:**
- 3–4 short royalty-free SFX (card play, encounter resolve/win, encounter lose/tie, game over)
  — sourced from a free SFX library (freesound.org, Kenney.nl's UI audio packs — both CC0,
  zero licensing risk) or generated procedurally via the Web Audio API if you'd rather not pull
  in binary assets at all.
- A **mute toggle** in the top-bar (persisted to `localStorage`) — non-negotiable the moment
  sound exists, per basic web-app etiquette (never force audio on a user without an easy off
  switch).
- Sound hooks fire from the same points Phase A's FLIP animation completes (play, resolve,
  game-over) — natural pairing, no separate event system needed.

**Non-goal:** music/ambient loop — adds licensing complexity and isn't what's making the game
"unplayable" right now; pure SFX only.

---

## 4. Suggested execution order & why

1. **Phase A** (card-travel animation) — the literal, explicit ask. Do this first regardless
   of anything else.
2. **Phase D** (responsive layout) — second, because "playable" most likely means *you and
   whoever you share it with can actually open it on a phone and play*, and right now that's
   provably broken. This is a correctness gap, not a nice-to-have.
3. **Phase B** (tooltips) — third; meaningfully improves first-play legibility and is required
   groundwork for D's touch-equivalent interaction anyway.
4. **Phase C** (in-app rules) — fourth; matters most for onboarding someone who isn't you, but
   doesn't block you personally from playing today.
5. **Phase E** (sound) — last; purely additive polish, cut without regret if time runs out.

**You can stop after any phase** and have shipped something coherent and demonstrably better —
this is not an all-or-nothing plan.

---

## 5. Explicit non-goals (don't revisit without a new conversation)

- No animation library dependency (Framer Motion, GSAP, react-spring) — FLIP is hand-rollable
  in this codebase's size and keeps the zero-dependency-creep pattern established so far.
- No networked-mode-specific behavior differences for any of these phases — all apply equally
  to `mode: 'local'` and `mode: 'networked'`.
- No change to game rules, card balance, or the engine/server packages — 100% client-side
  presentation and onboarding work.
- No full interactive tutorial (scripted first-game walkthrough) — flagged in Phase C as a
  possible *future* plan, explicitly out of scope here.
- No music/ambient audio — SFX only, per Phase E.
- Puppeteer(10)'s server-rolled randomness remains untouched by all of the above — nothing here
  touches game logic.

## 6. Open questions for you before any phase starts

1. Confirm the phase order above, or reorder (e.g., you may care more about sound than mobile
   — tell me and I'll resequence).
2. ~~For Phase A's stable-card-identity fix: OK to add a UID?~~ **RESOLVED, no longer a
   question** — see Execution Appendix §7.A. No UID needed: `card.value` is already a stable,
   unique React key within any single hand (verified against `match-state.ts` + the 16-card
   deck), so this reduces to a one-line key change, not a new data field.
3. ~~For Phase C: is "How to play" summary text something you want to review/write together, or
   should I draft it from `plan.md`/`rules-extract.md` and you edit after?~~ **RESOLVED —
   agreed: I draft, you edit after seeing it live.** Full draft copy is written out verbatim in
   §7.C, verified against `rules-extract.md`, ready to paste in.
4. ~~For Phase E: free SFX library pull now, or hold off entirely until A–D are done and
   re-ask?~~ **RESOLVED — pulled now.** Kenney "Interface Sounds" (CC0) verified live and
   downloaded; exact zip URL + 4-file mapping locked into §7.E. No re-sourcing needed at
   execution time.

Only **question #1** (phase order) remains genuinely open — everything else in this section is
now resolved and reflected in the Execution Appendix (§7).

This document is the plan only — say the word on which phase(s) to start and I'll move to
implementation with the same stage-gated, test-verified approach as the last session.

---

## 7. Execution Appendix — exact specs, no guessing required

Everything below is precise enough that an execution agent should not need to make a single
undocumented decision. Where a real open question remains (content authorship, asset sourcing
timing), it is called out explicitly as **BLOCKED ON: <question #>** rather than left implicit.

### 7.A — Phase A: FLIP card-travel animation

**New files:**
- `packages/client/src/animation/flip.ts` — pure geometry utilities, no React, fully unit-testable.
- `packages/client/src/animation/flip-origin.ts` — module-level mutable slot for the "First" rect,
  following this codebase's existing convention of module-level state (see `local-match.ts`'s
  `let actor: MatchActor | null = null` pattern) rather than React Context.
- `packages/client/test/flip.test.ts`

**`flip.ts` — exact contents:**
```ts
export interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface FlipTransform {
  dx: number;
  dy: number;
  sx: number;
  sy: number;
}

export function measureRect(el: Element): Rect {
  const r = el.getBoundingClientRect();
  return { top: r.top, left: r.left, width: r.width, height: r.height };
}

/** Classic FLIP inverse: how far/how scaled `last` must start to visually sit at `first`. */
export function computeFlipTransform(first: Rect, last: Rect): FlipTransform {
  return {
    dx: first.left - last.left,
    dy: first.top - last.top,
    sx: first.width / last.width,
    sy: first.height / last.height,
  };
}

/** Apply the inverted transform with no transition — must run before the browser paints. */
export function invert(el: HTMLElement, t: FlipTransform): void {
  el.style.transition = 'none';
  el.style.transform = `translate(${t.dx}px, ${t.dy}px) scale(${t.sx}, ${t.sy})`;
}

/** Release the transform on the next paint so the browser animates it back to identity. */
export function play(el: HTMLElement, durationMs = 320): void {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      el.style.transition = `transform ${durationMs}ms cubic-bezier(0.2, 0.8, 0.2, 1)`;
      el.style.transform = 'translate(0, 0) scale(1, 1)';
    });
  });
}
```
(320ms matches the existing `cardFlyIn` keyframe duration already shipped last session — keep
timing consistent across both animation systems.)

**`flip-origin.ts` — exact contents:**
```ts
import type { Rect } from './flip.js';

let pendingOrigin: Rect | null = null;

export function setPendingFlipOrigin(rect: Rect): void {
  pendingOrigin = rect;
}

/** Read-and-clear — the consumer (PlayArea) takes ownership exactly once per encounter. */
export function takePendingFlipOrigin(): Rect | null {
  const r = pendingOrigin;
  pendingOrigin = null;
  return r;
}
```

**Stable card identity — RESOLVED, no engine/wire change:**
`card.value` is unique within a single player's hand at all times. Verified from
`match-state.ts` (`newMatchState()`: each player draws their own full copy of `DECK_I`, which
contains 16 cards with distinct `value`s 1–16 — no duplicates within one deck) and from the
reclaim mechanics (Swamp Guardian returns a card to its own origin hand only, never
cross-player) — so no two cards with the same `value` can ever coexist in the same hand.
**Action:** in `GameBoard.tsx`, change the `.your-hand` map's `key={i}` to `key={card.value}`.
No new data field, no engine type change, no wire protocol change.

**Capturing the "First" rect — exact wiring:**
1. In `GameBoard.tsx`, add `const handCardRefs = useRef(new Map<number, HTMLDivElement>());`
   (keyed by `card.value`, same key as the render map). Populate via a ref callback on each
   `.hand-card` div: `ref={(el) => { if (el) handCardRefs.current.set(card.value, el); else handCardRefs.current.delete(card.value); }}`.
2. In the Play button's `onClick` (currently `onClick={() => onPlayCard(selectedCardIndex!)}`),
   BEFORE calling `onPlayCard`, look up the selected card's DOM node from `handCardRefs`, call
   `measureRect()` on it, and call `setPendingFlipOrigin(rect)`. This capture happens
   synchronously in the click handler, before any state update — so it is transport-agnostic
   (works identically whether the resulting play resolves synchronously in local mode or after
   a WebSocket round-trip in networked mode; the origin rect is frozen at click-time either way).
3. In `PlayArea.tsx`, add `useLayoutEffect` keyed on `animationKey` that: (a) only runs for the
   card belonging to `slot` (the human/local viewer — see below), (b) measures that card's
   just-mounted rect via a ref, (c) calls `takePendingFlipOrigin()`, (d) if a pending origin
   exists, calls `computeFlipTransform(origin, newRect)` then `invert()` then `play()` on the
   card's DOM node.

**Opponent/AI card — explicit simplification (do not build a fake precise origin):**
`PlayArea` needs a new `slot: PlayerId` prop (the viewer's own slot, already available in
`App.tsx` and passed down through `GameBoard`) so it knows which of `cardA`/`cardB` is "mine."
Only the human's own card gets true FLIP (per the wiring above). **The opponent's card keeps
the existing `cardFlyIn` CSS keyframe animation (already shipped, no FLIP)** — because the
opponent's actual hand-card position is deliberately hidden information, and animating a false
precise origin for it would be misleading rather than clarifying. This is a deliberate design
choice, not a shortcut to revisit.

**Double-play guard — no change needed:** the Play button is already `disabled={selectedCardIndex === null}`
and `handlePlayCard` already calls `clearSelection()` after playing, so a second click cannot
fire before a new card is re-selected. Confirmed sufficient, do not add new guard logic.

**New test — `flip.test.ts` exact assertions:**
```ts
import { describe, expect, test } from 'vitest';
import { computeFlipTransform } from '../src/animation/flip.js';

describe('computeFlipTransform', () => {
  test('computes translate offset when positions differ', () => {
    const first = { top: 400, left: 100, width: 50, height: 70 };
    const last = { top: 200, left: 300, width: 50, height: 70 };
    const t = computeFlipTransform(first, last);
    expect(t.dx).toBe(-200); // first.left - last.left
    expect(t.dy).toBe(200);  // first.top - last.top
    expect(t.sx).toBe(1);
    expect(t.sy).toBe(1);
  });

  test('computes scale ratio when sizes differ', () => {
    const first = { top: 0, left: 0, width: 100, height: 140 };
    const last = { top: 0, left: 0, width: 180, height: 220 };
    const t = computeFlipTransform(first, last);
    expect(t.sx).toBeCloseTo(100 / 180);
    expect(t.sy).toBeCloseTo(140 / 220);
  });
});
```
`invert`/`play` touch real DOM style + `requestAnimationFrame` — not asserted by jsdom unit
tests (jsdom doesn't run a real paint loop); gated by live-browser verification instead (below),
consistent with how the Stage 2 CSS keyframes were verified last session.

**Verification commands (Phase A):**
```bash
npm test --workspaces                                          # expect 122+ passing (121 baseline + 2 flip.test.ts)
npx tsc -p packages/client/tsconfig.json --noEmit               # clean
npm run build --workspace=@cardia/client                        # clean
```
Live-browser proof (same pattern as the previous session's `cardFlyIn` verification): via
`browser_console`, before clicking Play, call `measureRect()`-equivalent on the selected hand
card; after clicking, poll the play-area card's `getComputedStyle(...).transform` across two
animation frames and assert it starts as a non-identity `matrix(...)` and settles to
`matrix(1, 0, 0, 1, 0, 0)` (identity) within ~350ms.

---

### 7.B — Phase B: Tooltip-based ability text

**New files:**
- `packages/client/src/CardTooltip.tsx`
- `packages/client/test/CardTooltip.test.tsx`

**Modified:** `GameBoard.tsx` (remove always-visible `.card-ability` div from `.hand-card`,
add hover/focus state + render `<CardTooltip>` conditionally), `GameBoard.test.tsx` (add
hover-reveals-ability-text case), `styles.css` (new `.card-tooltip` rule + z-index).

**`CardTooltip.tsx` — props and behavior:**
```ts
export interface CardTooltipProps {
  anchorRef: React.RefObject<HTMLElement>;
  visible: boolean;
  abilityText: string;
}
```
- Renders `null` when `!visible` or `!abilityText`.
- When visible: `useLayoutEffect` measures `anchorRef.current.getBoundingClientRect()` AND its
  own rendered size (via an internal ref) to compute position:
  1. Default: horizontally centered over the anchor, `top = anchor.top - tooltip.height - 8`.
  2. If `top < 8` (would clip off the top of the viewport): flip below — `top = anchor.bottom + 8`.
  3. `left = anchor.left + anchor.width / 2 - tooltip.width / 2`, then clamp to
     `[8, window.innerWidth - tooltip.width - 8]`.
  4. Render with `position: fixed`, computed `left`/`top`, `className="card-tooltip"`.

**`styles.css` additions:**
```css
.card-tooltip {
  position: fixed;
  z-index: 45; /* below .modal-overlay's 50 — tooltips never outrank an open ability modal */
  max-width: 260px;
  padding: 10px 12px;
  border-radius: 8px;
  background: var(--bg-panel-raised);
  border: 1px solid var(--accent);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
  font-size: 12px;
  color: var(--text-dim);
  line-height: 1.4;
  pointer-events: none;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
}
```

**`GameBoard.tsx` changes, exact:**
1. Add `const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);`
2. On each `.hand-card` div, add `onMouseEnter={() => setHoveredIndex(i)}`,
   `onMouseLeave={() => setHoveredIndex(null)}`, `onFocus={() => setHoveredIndex(i)}`,
   `onBlur={() => setHoveredIndex(null)}` (the `onFocus`/`onBlur` pair is what fixes the
   keyboard-access gap — cards already have `tabIndex={0}` from the prior session's click-fix).
3. Remove the existing always-rendered block:
   ```tsx
   <div className="card-ability">
     <small>{CARD_ABILITY_TEXT[card.value] ?? ''}</small>
   </div>
   ```
   from inside the `.hand-card` map.
4. After the `.your-hand` div closes, render one `<CardTooltip>` per potentially-hovered card
   (simplest correct approach: render it inline per-card, gated by `hoveredIndex === i`, using
   a per-card ref captured the same way as the FLIP `handCardRefs` map in 7.A — reuse that same
   ref map rather than creating a second one).

**Note:** Play Area cards (`PlayArea.tsx`) are explicitly UNCHANGED by this phase — they keep
their always-visible `.play-area-card-ability` text, because that's the "read what just
happened" moment, not hand-scanning clutter.

**New test — `CardTooltip.test.tsx`:**
```ts
import { describe, expect, test } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { CardTooltip } from '../src/CardTooltip.js';

describe('CardTooltip', () => {
  test('renders nothing when not visible', () => {
    const ref = createRef<HTMLDivElement>();
    const { container } = render(<div ref={ref}><CardTooltip anchorRef={ref} visible={false} abilityText="X" /></div>);
    expect(container.querySelector('.card-tooltip')).toBeNull();
  });

  test('renders the ability text when visible', () => {
    const ref = createRef<HTMLDivElement>();
    render(<div ref={ref}><CardTooltip anchorRef={ref} visible={true} abilityText="Discard both cards." /></div>);
    expect(screen.getByText('Discard both cards.')).toBeInTheDocument();
  });
});
```
**`GameBoard.test.tsx` addition** (append to existing describe block; exact ability-text string
verified against `card-text.ts` line 17 — Inventor is `CARD_ABILITY_TEXT[15]`, and this exact
phrase is unique among all 16 cards, unlike a bare `/Add \+3 influence/i` substring which also
matches Clockmaker's ability text):
```ts
test('hovering a hand card reveals its ability text; leaving hides it', async () => {
  render(<GameBoard slot="A" phase="awaitingPlay" game={makeGame()} selectedCardIndex={null} onSelectCard={vi.fn()} onPlayCard={vi.fn()} />);
  const card = screen.getByText(/Inventor/).closest('.hand-card')!;
  expect(screen.queryByText('Add +3 influence to any one card and -3 influence to any other card.')).toBeNull();
  await userEvent.hover(card);
  expect(screen.getByText('Add +3 influence to any one card and -3 influence to any other card.')).toBeInTheDocument();
  await userEvent.unhover(card);
  expect(screen.queryByText('Add +3 influence to any one card and -3 influence to any other card.')).toBeNull();
});
```
(String verified live against the repo at plan-authoring time — `card-text.ts:17`. If
`card-text.ts` changes before this phase executes, re-verify the exact string with
`search_files` before pasting; do not guess.)

**Verification commands (Phase B):** same three commands as 7.A, expect test count +4 over
whatever 7.A left it at.

---

### 7.C — Phase C: In-app rules modal

**New files:**
- `packages/client/src/RulesModal.tsx`
- `packages/client/test/RulesModal.test.tsx`

**Content source — RESOLVED, corrects the original plan text:** do NOT duplicate
`docs/reference/cards.json` into the client. The client already has runtime access to the real
card list via `DECK_I` from `@cardia/engine` (already exported, contains all 16 cards with
`name`/`value`/`faction`) plus the client's own existing `CARD_ABILITY_TEXT` map in
`card-text.ts`. Use both as the single source of truth — zero new data files, zero drift risk.

**Modified:** `App.tsx` (local `showRules` state — same pattern as existing `roomLink` local
state, NOT the Zustand store, since this is pure UI chrome unrelated to match state),
`Lobby.tsx` (add a "?" button), `GameBoard.tsx` (add a "?" button to `.top-bar`).

**`RulesModal.tsx` — props and structure:**
```ts
export interface RulesModalProps {
  onClose: () => void;
}
```
- Local state: `const [tab, setTab] = useState<'howto' | 'cards'>('howto');`
- Reuses `.modal-overlay`/`.modal-panel` classes (already exist) for visual consistency, but
  wider (`max-width: 520px` — override via a `.rules-modal-panel` class extending `.modal-panel`).
- Two tab buttons at the top of the panel toggling `tab`.
- `'howto'` tab: static JSX content — **RESOLVED (Q3): I draft it, you edit after.** Draft
  source: `docs/plans/plan.md`'s architecture section + `docs/reference/rules-extract.md`,
  rephrased from developer-facing to player-facing language. Exact draft copy is written out
  below so the execution agent doesn't improvise it either:

  > **How a round works:** Each round, you and your opponent each play one card from your hand,
  > face-down, then reveal together. Whoever played the higher **influence** (the card's number,
  > plus any active modifiers) wins the **encounter** and earns a **signet**. First to 5 signets
  > wins the match.
  >
  > **Ties:** if both cards have equal influence, no one gets a signet — unless a card's ability
  > says otherwise.
  >
  > **Abilities:** the *losing* card's printed ability activates automatically after the
  > encounter resolves (a few winning cards have "ongoing" abilities that stay active too — check
  > the card text). Some abilities need you to make a choice when they trigger (a target, a
  > faction, etc.) — you'll get a prompt when that happens.
  >
  > **Hands and decks:** you draw exactly 1 new card at the end of every round — hands aren't
  > refilled to full each time. If your deck runs out, you simply stop drawing; if you ever can't
  > play a card at all, your opponent wins immediately.
  >
  > That's the whole game — the rest is knowing what each of the 16 cards does. Check the
  > **Card Reference** tab for the full list.

  (Verified against `docs/reference/rules-extract.md` Phase 3 — "each player draws 1 card," not
  a full-hand refill — and the empty-hand loss condition in that doc's "End of game" section.
  This draft is intentionally short — matches the "functional-first" priority already
  established for this project. If you want it longer/more detailed after reviewing, that's a
  fast follow-up edit, not a re-plan.)
- `'cards'` tab: `DECK_I.map(card => ...)` rendering `card.name`, `card.value`, `card.faction`,
  `CARD_ABILITY_TEXT[card.value]` — a scrollable list reusing `.mini-card`-style rows.

**`App.tsx` wiring:**
```ts
const [showRules, setShowRules] = useState(false);
// ...
{showRules && <RulesModal onClose={() => setShowRules(false)} />}
```
Pass `onOpenRules={() => setShowRules(true)}` down to both `<Lobby>` (new prop) and `<GameBoard>`
(new prop, rendered as a small "?" button in `.top-bar` next to the phase banner).

**New test — `RulesModal.test.tsx`:**
```ts
import { describe, expect, test } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DECK_I } from '@cardia/engine';
import { RulesModal } from '../src/RulesModal.js';

describe('RulesModal', () => {
  test('cards tab lists every real card by name — sourced from DECK_I, never hand-duplicated', async () => {
    render(<RulesModal onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /cards/i }));
    for (const card of DECK_I) {
      expect(screen.getByText(card.name)).toBeInTheDocument();
    }
    expect(DECK_I.length).toBe(16); // sanity guard against a future deck-size change silently going unnoticed
  });

  test('calls onClose when the close control is activated', async () => {
    const onClose = vi.fn();
    render(<RulesModal onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: /close/i }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
```

**Verification commands (Phase C):** same three commands; content is no longer blocked (Q3
resolved — draft copy above is ready to paste in as-is, or edit first if you want changes after
seeing it live).

---

### 7.D — Phase D: Responsive / mobile layout

**Modified only:** `styles.css` (pure CSS, zero `.tsx`/`.ts` changes). No new files.

**Exact rules to add, in this order (mobile-first cascade — base styles unchanged, these
override at smaller widths):**
```css
@media (max-width: 720px) {
  .board {
    max-width: 100%;
    padding: 12px;
  }
  .hand-card {
    width: 112px;
  }
  .play-area-card {
    width: 130px;
  }
}

@media (max-width: 480px) {
  .your-hand,
  .opponent-hand {
    flex-wrap: nowrap;
    overflow-x: auto;
    padding-bottom: 8px; /* room for a visible scrollbar / thumb-scroll affordance */
  }
  .play-area-cards {
    flex-direction: column;
  }
  .play-area-vs {
    order: 2; /* sits between the two stacked cards, not above both */
  }
  .lobby {
    padding: 16px;
  }
  .lobby button {
    width: 100%;
  }
}
```
**Explicit floor, do not go below it:** `.hand-card` width stops shrinking at 112px (both
breakpoints) — this comfortably clears the ~44px iOS/Android minimum touch-target guideline
for the whole card (112px width, existing ~150px+ height), so cards must scroll horizontally
rather than shrink further. This is intentional, not a placeholder to revisit downward.

**Verification (Phase D) — exact scriptable checks, not "manual screenshot":**
Use `computer_use` or the browser tool to set viewport widths 375, 390, 768 and run this via
`browser_console` at each:
```js
({
  overflowsHorizontally: document.documentElement.scrollWidth > window.innerWidth,
  handCardWidth: getComputedStyle(document.querySelector('.hand-card')).width,
  playButtonRect: document.querySelector('.play-button')?.getBoundingClientRect(),
})
```
Assert `overflowsHorizontally === false` at all three widths, and `playButtonRect.height >= 44`
(and width, if not full-bleed) at 375/390.

---

### 7.E — Phase E: Sound

**New files:**
- `packages/client/src/sound.ts`
- `packages/client/public/sounds/card-play.ogg`
- `packages/client/public/sounds/encounter-win.ogg`
- `packages/client/public/sounds/encounter-lose.ogg`
- `packages/client/public/sounds/game-over.ogg`
- `packages/client/public/sounds/KENNEY-LICENSE.txt`
- `packages/client/test/sound.test.ts`

**Asset sourcing — RESOLVED (verified live, 2026-08-08). Do not re-search; use these exact
sources:**

Source pack: **Kenney "Interface Sounds" (v1.0)**, CC0 license, 100 files, `.ogg` format.
Direct download URL (verified live, returns a real 100+ file zip):
```
https://kenney.nl/media/pages/assets/interface-sounds/fa43c1dd4d-1677589452/kenney_interface-sounds.zip
```
License (from the pack's own `License.txt`, verified): *"This content is free to use in
personal, educational and commercial projects. Support us by crediting Kenney or www.kenney.nl
(this is not mandatory)."* — CC0, zero attribution risk, safe to redistribute inside this repo.

Exact file mapping (verified these exist in the zip's `Audio/` folder, sizes confirmed
5–12KB each, so bundle-size impact is negligible):

| Client filename | Source file in the zip | Verified size |
|---|---|---|
| `card-play.ogg` | `Audio/click_001.ogg` | 4.9 KB |
| `encounter-win.ogg` | `Audio/confirmation_001.ogg` | 9.0 KB |
| `encounter-lose.ogg` | `Audio/error_001.ogg` | 7.4 KB |
| `game-over.ogg` | `Audio/confirmation_004.ogg` | 12.1 KB |

(`.ogg` not `.mp3` — the pack ships `.ogg` natively; do not re-encode, all evergreen browsers
Vite targets play `.ogg` via `<audio>`/`Audio()` natively, so `sound.ts` below uses `.ogg`
extensions, not `.mp3` as an earlier draft of this plan assumed.) `confirmation_004.ogg` was
chosen over `confirmation_001.ogg` for game-over specifically so the win-a-round cue and the
win-the-match cue are audibly distinct, not the same sound reused.

**Exact download + place steps for the execution agent:**
```bash
mkdir -p /tmp/kenney-sfx && cd /tmp/kenney-sfx
curl -sL -o interface-sounds.zip "https://kenney.nl/media/pages/assets/interface-sounds/fa43c1dd4d-1677589452/kenney_interface-sounds.zip"
unzip -o -q interface-sounds.zip -d extracted
mkdir -p packages/client/public/sounds   # run from the repo root
cp /tmp/kenney-sfx/extracted/Audio/click_001.ogg        packages/client/public/sounds/card-play.ogg
cp /tmp/kenney-sfx/extracted/Audio/confirmation_001.ogg packages/client/public/sounds/encounter-win.ogg
cp /tmp/kenney-sfx/extracted/Audio/error_001.ogg        packages/client/public/sounds/encounter-lose.ogg
cp /tmp/kenney-sfx/extracted/Audio/confirmation_004.ogg packages/client/public/sounds/game-over.ogg
```
Also copy `extracted/License.txt` to `packages/client/public/sounds/KENNEY-LICENSE.txt` so the
CC0 attribution/license text ships alongside the assets in the repo (not legally required per
the license, but good practice and zero cost).

Pack CC0 license text to preserve in that copied file (already inside `License.txt`, no action
needed beyond copying it) — do not delete or exclude it in `.gitignore`.

**`sound.ts` — exact contents:**
```ts
const SOUNDS = {
  play: '/sounds/card-play.ogg',
  win: '/sounds/encounter-win.ogg',
  lose: '/sounds/encounter-lose.ogg',
  gameOver: '/sounds/game-over.ogg',
} as const;

type SoundName = keyof typeof SOUNDS;

const cache = new Map<SoundName, HTMLAudioElement>();
let muted = typeof localStorage !== 'undefined' && localStorage.getItem('cardia-muted') === 'true';

export function playSound(name: SoundName): void {
  if (muted) return;
  let audio = cache.get(name);
  if (!audio) {
    audio = new Audio(SOUNDS[name]);
    cache.set(name, audio);
  }
  audio.currentTime = 0;
  // jsdom's HTMLMediaElement.play() throws "not implemented" — swallow is REQUIRED so
  // real browsers' autoplay-policy rejections and jsdom's unimplemented-method throw both
  // fail silently instead of crashing the caller or unhandled-rejecting in tests.
  void audio.play().catch(() => {});
}

export function setMuted(value: boolean): void {
  muted = value;
  localStorage.setItem('cardia-muted', String(value));
}

export function isMuted(): boolean {
  return muted;
}
```
Assets live in `packages/client/public/sounds/` — Vite serves `public/` at the site root
verbatim, so `/sounds/card-play.mp3` resolves with zero import/bundling config.

**Hook points, exact:**
- `App.tsx`'s `handlePlayCard`: call `playSound('play')` immediately after the
  `localPlayCard`/`playCard` call.
- `GameBoard.tsx`: add a `useEffect` watching `game.encounters.length`:
  ```ts
  const prevCount = useRef(game.encounters.length);
  useEffect(() => {
    if (game.encounters.length > prevCount.current) {
      const last = game.encounters[game.encounters.length - 1];
      if (last.signetHolder === slot) playSound('win');
      else if (last.signetHolder !== null) playSound('lose');
      // signetHolder === null (tie): no sound, by design.
    }
    prevCount.current = game.encounters.length;
  }, [game.encounters.length, slot]);
  ```
- `GameBoard.tsx`: a second `useEffect` watching `game.winner` transition from `null` to
  non-null, calling `playSound('gameOver')` exactly once (guard with a `useRef<boolean>` "already
  fired" flag to avoid re-firing on unrelated re-renders while `winner` stays set).

**Mute toggle UI:** a button in `.top-bar` (`GameBoard.tsx`), icon `isMuted() ? '🔇' : '🔊'`,
`onClick={() => { setMuted(!isMuted()); forceRerender(); }}` — needs a local
`const [, forceRerender] = useReducer((c) => c + 1, 0);` or equivalent since `isMuted()`/`setMuted`
are plain module functions, not React state, and the icon needs to re-render on toggle.

**New test — `sound.test.ts`:**
```ts
import { describe, expect, test, beforeEach, vi } from 'vitest';
import { playSound, setMuted, isMuted } from '../src/sound.js';

describe('sound', () => {
  beforeEach(() => {
    localStorage.clear();
    setMuted(false);
  });

  test('setMuted persists to localStorage and isMuted reflects it', () => {
    setMuted(true);
    expect(isMuted()).toBe(true);
    expect(localStorage.getItem('cardia-muted')).toBe('true');
  });

  test('playSound is a no-op (does not throw) when muted', () => {
    setMuted(true);
    expect(() => playSound('play')).not.toThrow();
  });

  test('playSound does not throw when unmuted, even though jsdom lacks real audio playback', () => {
    setMuted(false);
    expect(() => playSound('play')).not.toThrow();
  });
});
```

**Verification commands (Phase E):** same three commands; additionally, live-browser check
that clicking the mute button toggles the icon and that `localStorage.getItem('cardia-muted')`
reflects the new state (via `browser_console`). Asset sourcing (Q4) is resolved — no need to
re-search or re-approve a source; the exact zip URL and file mapping above are already verified.

---

### 7.F — Cross-cutting: what "done" means for any phase

For every phase above, do not report a phase complete until all of the following pass with
real command output shown (never asserted from memory):
```bash
npm test --workspaces
npx tsc -p packages/client/tsconfig.json --noEmit
npm run build --workspace=@cardia/client
```
plus that phase's specific browser-console/live-verification snippet given above. This mirrors
exactly how Stages 1–3 of the prior Play Area work were verified — no phase in this plan should
be held to a lower bar than that one was.
