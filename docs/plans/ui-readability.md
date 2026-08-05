# UI Readability Pass — Implementation Plan

## Audience note (read this first)

This plan is written to be executed by an implementer that is good at following precise instructions
but should NOT be trusted to make judgment calls, invent APIs, or "improve" anything beyond what's
written here. Every file below has either (a) a complete, copy-paste-ready final file to write, or
(b) an exact find-and-replace instruction. Do not deviate from the exact code shown. Do not rename
anything. Do not add styling/CSS. Do not touch any file not listed in this plan.

**This plan has already been implemented once and fully verified** (all 110 tests across
`packages/engine`, `packages/server`, `packages/client` pass; `tsc --noEmit` is clean; `npm run build
--workspace=@cardia/client` succeeds; manually verified in a real browser against the real server and
bot). The code below is the exact verified result. Your job is to apply it exactly, then re-verify with
the commands in the "Verification" section at the bottom.

## Why this work exists

The game engine, multiplayer server, and UI are all functionally complete and tested — a full round can
be played end-to-end in a real browser against a bot opponent, with a correct winner at the end. But the
UI is unreadable for a first-time player:

1. No card ever shows what its ability actually does — you select "Palace Guard (7)" with no idea what
   it does until it fires.
2. The current phase is shown as raw XState JSON, e.g. `{"awaitingPlay":{"playerA":"waiting","playerB":"waiting"}}`.
3. The encounter history log just says "Ambusher (9) vs Hired Blade (1) — A wins" with no explanation of
   *why*, and no visibility into modifiers that changed a card's effective influence.
4. When an ability prompt appears (e.g. "choose a faction"), there's no restatement of what that
   ability actually does before you're asked to make the choice.

This plan fixes all four, using a single new shared source of card ability text
(`packages/client/src/card-text.ts`) so there's exactly one place that text is ever written.

## Non-goals (do not do these)

- Do NOT touch `packages/engine` or `packages/server` — this is a client-only, presentation-layer change.
- Do NOT add any CSS or visual styling. This is plain-element, functional-first work, same as the rest
  of the client.
- Do NOT change any existing test file. All existing tests must continue to pass unmodified. If your
  changes break an existing test, that means you made a mistake — go back and match this plan exactly,
  don't edit the test.
- Do NOT modify `packages/client/src/connection.ts`, `store.ts`, `Lobby.tsx`, `resolveServerUrl.ts`, or
  `main.tsx` (if it exists) — they are unrelated to this work.
- Do NOT rename any existing exported function, type, or prop. Only ADD new optional props/exports.

## Files touched (7 total: 3 new, 4 edited)

New files:
1. `packages/client/src/card-text.ts`
2. `packages/client/src/game-helpers.ts`
3. `packages/client/src/phase-text.ts`

Edited files:
4. `packages/client/src/GameBoard.tsx`
5. `packages/client/src/EncounterRow.tsx`
6. `packages/client/src/AbilityPrompt.tsx`
7. `packages/client/src/App.tsx`

---

## Step 1 — Create `packages/client/src/card-text.ts` (new file)

This is the single source of truth for what each Deck I card's ability text says, in plain English, for
UI display. It is sourced directly from the `ability` field of each entry in
`docs/reference/cards.json` (Deck I only, values 1-16). Write this exact file:

```ts
/** Deck I ability text, keyed by card value. Source of truth: docs/reference/cards.json. */
export const CARD_ABILITY_TEXT: Record<number, string> = {
  1: 'Discard both this card and the opposing card.',
  2: 'Remove all modifiers or all ongoing tokens from any one card.',
  3: 'Add -5 influence to the next card you play.',
  4: 'This encounter is a tie, while the ongoing token remains. If the token is removed, the higher-influence card immediately wins.',
  5: 'Your opponent discards the top 2 cards of their deck.',
  6: 'In the next encounter, your opponent plays their card face up before you play your card.',
  7: 'Choose a faction. Your opponent may discard 1 card of the chosen faction from their hand. If they do not, add +7 influence to this card.',
  8: 'You win all tied encounters, including upcoming ones.',
  9: 'Choose a faction. Your opponent discards all cards of that faction from their hand.',
  10: "Discard the opposing card. Replace it with a card you randomly draw from your opponent's hand. Its ability is not triggered.",
  11: 'Add +3 influence to your card in the previous encounter as well as to the next card you play. If there is no previous encounter, ignore the first part and resolve the second part as usual.',
  12: 'The card that wins the previous encounter is worth 1 additional signet.',
  13: 'Take one of your other played cards back into your hand and discard its opposing card.',
  14: 'Copy and activate the instant ability of one of your other played cards with the same or higher influence than this card.',
  15: 'Add +3 influence to any one card and -3 influence to any other card.',
  16: 'You win the game.',
};
```

Nothing else in this file. No imports needed.

---

## Step 2 — Create `packages/client/src/game-helpers.ts` (new file)

This file centralizes two small pieces of logic (`currentEncounter` and `loserOwner`) that currently
live duplicated as private functions inside `AbilityPrompt.tsx`. Centralizing them here lets the new
`phase-text.ts` (Step 4) reuse the exact same logic instead of re-deriving it and risking a subtle
mismatch.

Write this exact file:

```ts
import type { PlayerId } from '@cardia/engine';
import type { FilteredEncounter } from './GameBoard.js';

export function currentEncounter(game: { encounters: FilteredEncounter[] }): FilteredEncounter | null {
  return game.encounters[game.encounters.length - 1] ?? null;
}

/** Only an outright loss triggers an ability — ties never do (signetHolder is null on any tie, forced or natural). */
export function loserOwner(encounter: FilteredEncounter): PlayerId | null {
  if (!encounter.signetHolder) return null;
  return encounter.signetHolder === 'A' ? 'B' : 'A';
}
```

This is a byte-for-byte extraction of the logic that currently exists as private functions at the top of
`AbilityPrompt.tsx` (see Step 5 for their removal). Do not change the logic.

---

## Step 3 — Edit `packages/client/src/GameBoard.tsx`

### 3a. Replace the top of the file (imports + type definitions)

Find this exact block:

```ts
import type { Card, PlayerId } from '@cardia/engine';

export interface FilteredEncounter {
  cardA: { card: Card; owner: PlayerId };
  cardB: { card: Card; owner: PlayerId };
  signetHolder: PlayerId | null;
  reclaimedBy?: PlayerId;
}
```

Replace it with:

```ts
import type { Card, PlayerId } from '@cardia/engine';
import { CARD_ABILITY_TEXT } from './card-text.js';

export interface FilteredPlayedCard {
  card: Card;
  owner: PlayerId;
  /** Present on the real wire payload even though earlier versions of this type omitted them. */
  modifiers?: number[];
  ongoingTokens?: string[];
  extraSignets?: number;
}

export interface FilteredEncounter {
  cardA: FilteredPlayedCard;
  cardB: FilteredPlayedCard;
  signetHolder: PlayerId | null;
  reclaimedBy?: PlayerId;
  forcedTie?: boolean;
  discarded?: boolean;
}
```

Why: the real data sent over the wire from the server already includes `modifiers`, `ongoingTokens`,
`extraSignets`, `forcedTie`, and `discarded` on each played card / encounter slot (see
`packages/engine/src/types.ts` — `PlayedCard` and `EncounterSlot`), but the client-side TypeScript type
here was under-declaring them. This just widens the type to match reality; it changes no runtime
behavior by itself. All new fields are optional so no other code that constructs a `FilteredEncounter`
(e.g. test files) needs to change.

### 3b. Replace the props interface and the whole component

Find this exact block (everything from `export interface GameBoardProps` to the end of the file):

```ts
export interface GameBoardProps {
  slot: PlayerId;
  phase: string;
  game: FilteredGame;
  selectedCardIndex: number | null;
  onSelectCard: (index: number) => void;
  onPlayCard: (index: number) => void;
}

function countSignets(game: FilteredGame, player: PlayerId): number {
  return game.encounters.filter((e) => e.signetHolder === player).length;
}

export function GameBoard({ slot, phase, game, selectedCardIndex, onSelectCard, onPlayCard }: GameBoardProps) {
  const opponent: PlayerId = slot === 'A' ? 'B' : 'A';
  const ownHand = game.players[slot].hand;
  const opponentHand = game.players[opponent].hand;

  return (
    <div>
      <div>
        Signets — A: {countSignets(game, 'A')} B: {countSignets(game, 'B')}
      </div>

      <div aria-label="opponent's hand">
        {opponentHand.map((_, i) => (
          <div key={i} aria-label="opponent's card">
            🂠
          </div>
        ))}
      </div>

      <div aria-label="your hand">
        {ownHand.map((card, i) =>
          card ? (
            <button key={i} onClick={() => onSelectCard(i)} aria-pressed={selectedCardIndex === i}>
              {card.name} ({card.value})
            </button>
          ) : null,
        )}
      </div>

      <button disabled={selectedCardIndex === null} onClick={() => onPlayCard(selectedCardIndex!)}>
        Play
      </button>

      <div>Phase: {phase}</div>

      {game.winner && (
        <div role="status">{game.winner === 'draw' ? 'The game is a draw.' : game.winner === slot ? 'You win!' : 'You lose.'}</div>
      )}
    </div>
  );
}
```

Replace it with:

```ts
export interface GameBoardProps {
  slot: PlayerId;
  phase: string;
  /** Plain-English description of the current phase, computed by describePhase() in App.tsx. Falls back to `phase` if omitted. */
  phaseDescription?: string;
  game: FilteredGame;
  selectedCardIndex: number | null;
  onSelectCard: (index: number) => void;
  onPlayCard: (index: number) => void;
}

function countSignets(game: FilteredGame, player: PlayerId): number {
  return game.encounters.filter((e) => e.signetHolder === player).length;
}

export function GameBoard({ slot, phase, phaseDescription, game, selectedCardIndex, onSelectCard, onPlayCard }: GameBoardProps) {
  const opponent: PlayerId = slot === 'A' ? 'B' : 'A';
  const ownHand = game.players[slot].hand;
  const opponentHand = game.players[opponent].hand;

  return (
    <div>
      <div>
        Signets — A: {countSignets(game, 'A')} B: {countSignets(game, 'B')}
      </div>

      <div aria-label="opponent's hand">
        {opponentHand.map((_, i) => (
          <div key={i} aria-label="opponent's card">
            🂠
          </div>
        ))}
      </div>

      <div aria-label="your hand">
        {ownHand.map((card, i) =>
          card ? (
            <div key={i}>
              <button onClick={() => onSelectCard(i)} aria-pressed={selectedCardIndex === i}>
                {card.name} ({card.value})
              </button>
              <div>
                <small>{CARD_ABILITY_TEXT[card.value] ?? ''}</small>
              </div>
            </div>
          ) : null,
        )}
      </div>

      <button disabled={selectedCardIndex === null} onClick={() => onPlayCard(selectedCardIndex!)}>
        Play
      </button>

      <div>Phase: {phaseDescription ?? phase}</div>

      {game.winner && (
        <div role="status">{game.winner === 'draw' ? 'The game is a draw.' : game.winner === slot ? 'You win!' : 'You lose.'}</div>
      )}
    </div>
  );
}
```

Important details, spelled out explicitly:
- The card name/value text (`{card.name} ({card.value})`) MUST remain inside the `<button>` element,
  exactly as before — do not move it out. Existing tests click this text directly
  (`screen.getByText(/Surgeon/)` then asserts `onSelectCard` was called), and that only works if the
  clickable button contains that exact text.
- The new ability-text `<small>` element is a SIBLING of the button (inside a wrapping `<div>`), not a
  child of the button. This keeps the button's accessible text unchanged.
- `phaseDescription` is optional. If the caller (App.tsx, see Step 6) doesn't pass it, the display falls
  back to the raw `phase` string exactly as before — this is what keeps all of GameBoard.test.tsx's
  existing test cases (which never pass `phaseDescription`) passing without any test file changes.

---

## Step 4 — Create `packages/client/src/phase-text.ts` (new file)

This function turns the raw XState snapshot value into a plain-English sentence, tailored to which slot
(`A` or `B`) is viewing it. Write this exact file:

```ts
import type { PlayerId } from '@cardia/engine';
import type { FilteredGame } from './GameBoard.js';
import { currentEncounter, loserOwner } from './game-helpers.js';

/**
 * Converts the raw XState snapshot value (a string for leaf states, or an object
 * like {"awaitingPlay":{"playerA":"waiting","playerB":"submitted"}} for the parallel
 * awaitingPlay state) into plain English for the given viewer's slot.
 */
export function describePhase(rawPhase: unknown, game: FilteredGame, slot: PlayerId): string {
  if (rawPhase && typeof rawPhase === 'object' && 'awaitingPlay' in rawPhase) {
    const sub = (rawPhase as { awaitingPlay: { playerA: string; playerB: string } }).awaitingPlay;
    const ownStatus = slot === 'A' ? sub.playerA : sub.playerB;
    const opponentStatus = slot === 'A' ? sub.playerB : sub.playerA;
    if (ownStatus === 'waiting') return 'Choose a card to play.';
    if (opponentStatus === 'waiting') return 'Waiting for your opponent to play a card.';
    return 'Both cards submitted — resolving...';
  }

  if (rawPhase === 'awaitingAbilityChoice') {
    const encounter = currentEncounter(game);
    const loser = encounter ? loserOwner(encounter) : null;
    if (loser === slot) return 'Your card lost this encounter — choose a target for its ability.';
    return "Waiting for your opponent to choose their ability's target.";
  }

  if (rawPhase === 'awaitingOpponentResponse') {
    const encounter = currentEncounter(game);
    const loser = encounter ? loserOwner(encounter) : null;
    const opponentOfLoser: PlayerId | null = loser === 'A' ? 'B' : loser === 'B' ? 'A' : null;
    if (opponentOfLoser === slot) return 'Palace Guard: decide whether to discard a matching card, or decline.';
    return "Waiting for your opponent's Palace Guard response.";
  }

  if (rawPhase === 'gameOver') return 'Game over.';

  // reveal / resolve / roundEnd: transient states between rounds.
  return 'Resolving...';
}
```

Why `rawPhase: unknown` and not the already-stringified `phase` prop used elsewhere: the XState snapshot
value for the `awaitingPlay` state is an OBJECT (`{"awaitingPlay":{"playerA":"waiting","playerB":"waiting"}}`)
because it's a parallel state with two regions. `App.tsx` currently JSON-stringifies non-string values
into the `phase` prop for display and for `AbilityPrompt`'s plain string comparisons (which only ever
compare against leaf states like `'awaitingAbilityChoice'`, so stringification doesn't affect them). But
`describePhase` needs the ORIGINAL, non-stringified object shape to tell whether it's specifically this
viewer's turn to play. That's why `App.tsx` (Step 6) passes `roomState.value` (the raw value) into
`describePhase`, not the already-computed `phase` string.

---

## Step 5 — Edit `packages/client/src/AbilityPrompt.tsx`

### 5a. Add two imports

Find:

```ts
import { useState } from 'react';
import type { Card, Faction, PlayerId } from '@cardia/engine';
import type { FilteredGame } from './GameBoard.js';

const FACTIONS: Faction[] = ['Rebellion', 'Academy', 'Guild', 'Dynasty'];
```

Replace with:

```ts
import { useState } from 'react';
import type { Card, Faction, PlayerId } from '@cardia/engine';
import type { FilteredGame } from './GameBoard.js';
import { CARD_ABILITY_TEXT } from './card-text.js';
import { currentEncounter, loserOwner } from './game-helpers.js';

const FACTIONS: Faction[] = ['Rebellion', 'Academy', 'Guild', 'Dynasty'];
```

### 5b. Remove the now-duplicated local helper functions

Find this exact block (it appears right after the `FACTIONS` constant, before `function FactionPicker`):

```ts
function currentEncounter(game: FilteredGame) {
  return game.encounters[game.encounters.length - 1] ?? null;
}

function loserOwner(encounter: NonNullable<ReturnType<typeof currentEncounter>>): PlayerId | null {
  if (!encounter.signetHolder) return null;
  return encounter.signetHolder === 'A' ? 'B' : 'A';
}

function FactionPicker
```

Replace with just:

```ts
function FactionPicker
```

(i.e. delete the two local function definitions — they're now imported from `game-helpers.ts` instead,
with identical logic.)

### 5c. Add ability-text descriptions before each picker

Find this exact block inside the `AbilityPrompt` component (the `switch (loserCard.value) { ... }`
statement that handles the `awaitingAbilityChoice` phase):

```ts
    switch (loserCard.value) {
      case 2: {
        const otherSide: 'cardA' | 'cardB' = loserSide === 'cardA' ? 'cardB' : 'cardA';
        return (
          <VoidMagePicker
            onSubmit={(payload) => onChooseTarget({ side: payload.target === 'own' ? loserSide : otherSide, clear: payload.clear })}
          />
        );
      }
      case 9:
      case 7:
        return <FactionPicker onSubmit={(faction) => onChooseTarget({ faction })} />;
      case 13: {
        const currentIndex = game.encounters.length - 1;
        return <SwampGuardianPicker game={game} loser={loser} currentIndex={currentIndex} onSubmit={(targetEncounterIndex) => onChooseTarget({ targetEncounterIndex })} />;
      }
      case 14:
        return <MagistraPicker game={game} loser={loser} onSubmit={(copiedCardValue) => onChooseTarget({ copiedCardValue })} />;
      case 15: {
        const currentIndex = game.encounters.length - 1;
        const otherSide: 'cardA' | 'cardB' = loserSide === 'cardA' ? 'cardB' : 'cardA';
        return <InventorPicker currentIndex={currentIndex} otherSide={otherSide} onSubmit={onChooseTarget} />;
      }
      default:
        return null;
    }
  }
```

Replace it with:

```ts
    const abilityText = CARD_ABILITY_TEXT[loserCard.value];
    const description = abilityText ? (
      <p>
        {loserCard.name}: {abilityText}
      </p>
    ) : null;

    switch (loserCard.value) {
      case 2: {
        const otherSide: 'cardA' | 'cardB' = loserSide === 'cardA' ? 'cardB' : 'cardA';
        return (
          <div>
            {description}
            <VoidMagePicker
              onSubmit={(payload) => onChooseTarget({ side: payload.target === 'own' ? loserSide : otherSide, clear: payload.clear })}
            />
          </div>
        );
      }
      case 9:
      case 7:
        return (
          <div>
            {description}
            <FactionPicker onSubmit={(faction) => onChooseTarget({ faction })} />
          </div>
        );
      case 13: {
        const currentIndex = game.encounters.length - 1;
        return (
          <div>
            {description}
            <SwampGuardianPicker game={game} loser={loser} currentIndex={currentIndex} onSubmit={(targetEncounterIndex) => onChooseTarget({ targetEncounterIndex })} />
          </div>
        );
      }
      case 14:
        return (
          <div>
            {description}
            <MagistraPicker game={game} loser={loser} onSubmit={(copiedCardValue) => onChooseTarget({ copiedCardValue })} />
          </div>
        );
      case 15: {
        const currentIndex = game.encounters.length - 1;
        const otherSide: 'cardA' | 'cardB' = loserSide === 'cardA' ? 'cardB' : 'cardA';
        return (
          <div>
            {description}
            <InventorPicker currentIndex={currentIndex} otherSide={otherSide} onSubmit={onChooseTarget} />
          </div>
        );
      }
      default:
        return null;
    }
  }
```

Do NOT touch the `awaitingOpponentResponse` branch below this (the `PalaceGuardResponse` block) — leave
it exactly as it is. It already explains itself ("Palace Guard chose faction: X. Discard a matching
card, or decline?").

Important: do not add the ability description text anywhere that would duplicate a card's own name in a
way that breaks `getByText` queries in tests looking for a single match. This specific placement is safe
because it was already tested — see Verification section.

---

## Step 6 — Edit `packages/client/src/EncounterRow.tsx`

This file's entire contents change. This is a small file — replace the ENTIRE file with the following:

```ts
import type { FilteredEncounter, FilteredPlayedCard } from './GameBoard.js';
import { CARD_ABILITY_TEXT } from './card-text.js';
import { loserOwner } from './game-helpers.js';

export interface EncounterRowProps {
  encounters: FilteredEncounter[];
}

function effectiveInfluence(pc: FilteredPlayedCard): number {
  const modifierSum = (pc.modifiers ?? []).reduce((total, m) => total + m, 0);
  return pc.card.value + modifierSum;
}

function cardLabel(pc: FilteredPlayedCard): string {
  const effective = effectiveInfluence(pc);
  const base = `${pc.card.name} (${pc.card.value})`;
  return effective !== pc.card.value ? `${base} → effective ${effective}` : base;
}

export function EncounterRow({ encounters }: EncounterRowProps) {
  if (encounters.length === 0) return null;

  return (
    <div aria-label="encounter row">
      {encounters.map((e, i) => {
        const loser = loserOwner(e);
        const loserCard = loser === null ? null : e.cardA.owner === loser ? e.cardA.card : e.cardB.card;
        const abilityText = loserCard ? CARD_ABILITY_TEXT[loserCard.value] : null;

        return (
          <div key={i}>
            <div>
              {cardLabel(e.cardA)} vs {cardLabel(e.cardB)} — {e.signetHolder ? `${e.signetHolder} wins` : 'Tie'}
              {e.reclaimedBy && ' (reclaimed)'}
              {e.discarded && ' (discarded)'}
            </div>
            {abilityText && (
              <div>
                <small>Losing card's ability triggered: {abilityText}</small>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
```

CRITICAL detail that was discovered and fixed during verification, explained so you don't reintroduce
it: an earlier draft of this file wrote `{loserCard.name}'s ability triggered: {abilityText}` — i.e., it
repeated the losing card's name in the ability-text line. This broke the existing test
`EncounterRow.test.tsx`, whose test `'renders each encounter with both card names/values and who won the
signet'` does `screen.getByText(/Hired Blade/)` expecting to find exactly ONE element containing "Hired
Blade" — but with the name repeated, there were TWO matching elements (the main encounter line, and the
ability-triggered line), which throws `TestingLibraryElementError: Found multiple elements`. The fix,
already applied in the code above, is to say "Losing card's ability triggered: ..." instead of repeating
the card's name. Do not change this back.

`cardLabel()` shows "→ effective N" only when a card's modifiers actually change its influence away from
its printed value (e.g. after Surgeon's -5 or Inventor's +3/-3) — for the common case of no modifiers,
it just shows the plain `Name (value)` exactly as before, which is why the existing tests (which never
set `modifiers` on their fixture cards) still pass unchanged.

---

## Step 7 — Edit `packages/client/src/App.tsx`

### 7a. Add one import

Find:

```ts
import { AbilityPrompt } from './AbilityPrompt.js';
import { createMatch, joinMatch, playCard, chooseTarget, respond } from './connection.js';
```

Replace with:

```ts
import { AbilityPrompt } from './AbilityPrompt.js';
import { describePhase } from './phase-text.js';
import { createMatch, joinMatch, playCard, chooseTarget, respond } from './connection.js';
```

### 7b. Compute and pass `phaseDescription`

Find this exact block:

```ts
  const game = roomState.game as FilteredGame;
  const phase = typeof roomState.value === 'string' ? roomState.value : JSON.stringify(roomState.value);
  const ownHand = game.players[slot].hand.filter((c): c is NonNullable<typeof c> => c !== null);

  return (
    <div>
      {roomLinkBanner}
      <GameBoard
        slot={slot}
        phase={phase}
        game={game}
```

Replace with:

```ts
  const game = roomState.game as FilteredGame;
  const phase = typeof roomState.value === 'string' ? roomState.value : JSON.stringify(roomState.value);
  const phaseDescription = describePhase(roomState.value, game, slot);
  const ownHand = game.players[slot].hand.filter((c): c is NonNullable<typeof c> => c !== null);

  return (
    <div>
      {roomLinkBanner}
      <GameBoard
        slot={slot}
        phase={phase}
        phaseDescription={phaseDescription}
        game={game}
```

Note: `describePhase` is called with `roomState.value` (the RAW, possibly-object snapshot value), NOT
the already-stringified `phase` variable. This is deliberate — see the explanation at the end of Step 4.

Everything else in `App.tsx` (the `AbilityPrompt` block below, the Lobby branch, `handleCreate`,
`handleJoin`, `handlePlayCard`) stays exactly as it is. Do not touch it.

---

## Verification

Run these commands in order from the repo root (`~/pers/duel-for-cardia`) after applying every step
above:

```bash
# 1. Full monorepo test suite — all three packages must show 0 failures.
#    Expected: engine 57 passed, server 20 passed, client 33 passed (110 total, all unmodified test files).
npm test --workspaces

# 2. TypeScript typecheck on the client — must produce NO output (no errors).
npx tsc --noEmit -p packages/client/tsconfig.json

# 3. Production build — must succeed and print a "built in ...ms" line with no errors.
npm run build --workspace=@cardia/client
```

If any of these fail, do not "fix" a test file to make it pass — that means a code file above was typed
incorrectly. Compare it character-for-character against the blocks in this plan and correct the code
file instead.

### Manual verification (do this after the automated checks pass)

1. From repo root: `node packages/server/dist/index.js` (rebuild first with
   `npm run build --workspace=@cardia/server` if `dist/` is stale).
2. In another terminal: `npm run dev --workspace=@cardia/client`, then open `http://localhost:5173`.
3. Click "Create game". Confirm the shareable link stays visible on screen (this was fixed in an earlier,
   separate change — if it's not visible, stop and report that, don't attempt to fix it as part of this
   plan).
4. Copy the room ID from the link (the last path segment after `/join/`).
5. In a third terminal, from `packages/server`: `npm run bot -- <roomId>` (rebuild first with
   `npm run build --workspace=@cardia/server` if needed). This joins an automated opponent as player B.
6. In the browser, confirm:
   - Each card in your hand shows its ability text underneath it in a `<small>` element.
   - The "Phase:" line reads a plain sentence like "Choose a card to play." or "Waiting for your
     opponent to play a card." — never raw JSON.
   - After playing a few cards, the encounter history below the hand shows lines like "Ambusher (9) vs
     Hired Blade (1) — A wins" followed by a "Losing card's ability triggered: ..." line explaining what
     happened.
   - If a card you play triggers an ability choice (e.g. Void Mage, Ambusher, Palace Guard), the prompt
     shows a one-line restatement of what that card's ability does before asking you to choose.
7. Play until the game ends and confirm the winner banner and phase text ("Game over.") both display
   correctly.
