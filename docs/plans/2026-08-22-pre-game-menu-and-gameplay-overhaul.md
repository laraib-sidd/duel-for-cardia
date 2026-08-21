# Duel for Cardia — Pre-Game Menu, Configuration & Gameplay Overhaul

> **Status: PLAN ONLY — no implementation in this pass.**
>
> This plan exists because the current game is technically playable but not human-playable enough. The next work is an information-architecture overhaul, not a CSS-only pass.

**Goal:** Turn Duel for Cardia from a functional board into a comprehensible game product with a real main menu, pre-game configuration, settings, and an in-game layout that makes card abilities and resolution understandable.

**Architecture:** Keep the rules engine and XState machine authoritative. Add a client-side product shell around it: navigation/view state, persisted local settings/profile, an explicit match configuration object, and a structured gameplay presentation layer. Do not put display/settings data in `GameState`, and do not add a database yet.

**Tech Stack:** React + TypeScript + Zustand + Vite client; XState engine; Colyseus network transport; `localStorage` for device-local profile/settings; no new runtime dependency unless a measured need appears.

---

## Executive diagnosis from the current code

### What is working

- Local AI mode runs entirely in-browser with no WebSocket/server requirement.
- Network mode remains server-authoritative through Colyseus.
- The rules engine has typed legal choices, settlement, AI fairness, deterministic test RNG, and event narration.
- Onboarding already collects `displayName`, `aiId`, and `difficulty`.
- The client already has `Lobby`, `RulesModal`, `GameBoard`, `PlayArea`, `AbilityPrompt`, `AbilityStepper`, `EventLog`, `CoachHintBanner`, and `AppHeader`.
- `253` tests were green at the last verified gate.

### What is making the game feel unplayable

1. **There is no real product menu.** `App.tsx` is effectively `profile gate -> lobby -> game`; there is no explicit Home, New Duel, Settings, Profile, or Learn route/view.
2. **Configuration is asked once and then buried.** `Onboarding.tsx` collects the AI and difficulty, but the player cannot easily change those choices before another match.
3. **The lobby is not a pre-game configuration screen.** `Lobby.tsx` has Create game, Play vs AI, and Join, but no opponent preview, mode summary, ruleset summary, accessibility/audio options, or Start Match confirmation.
4. **Gameplay has too many simultaneous layers.** `GameBoard` includes scoreboard, phase, opponent hand, play area, player hand, tooltip, game-over overlay; `App` then adds coach banner, encounter history, event log, and ability prompt outside it. There is no strong distinction between current action, resolved encounter, and historical information.
5. **Ability presentation still has dangerous fallback paths.** `AbilityPrompt.tsx` correctly uses `AbilityStepper` when legal choices are present, but the fallback `VoidMagePicker` and `InventorPicker` still submit hardcoded `encounterIndex: 0` payloads. Those paths must not remain reachable in a human-facing release.
6. **The current stepper is still too abstract.** It shows legal card references, but the board does not clearly highlight the selected target or explain what will happen after confirmation.
7. **The event log is below the board with no collapse/priority model.** It competes with gameplay instead of acting as a secondary explanation panel.
8. **Settings have no durable schema.** Mute exists in `sound.ts`; profile exists in `profile.ts`; coaching state exists separately. These need one versioned local settings model.
9. **The app has no explicit match lifecycle.** Start, pause/settings, surrender/exit, rematch configuration, and return-to-home need clear transitions.

### The key conclusion

This is **not too much for a website**. A React/Vite browser game can comfortably render this UI and run the local engine. The problem is not technological capacity; it is that the current app exposes internal game flow directly instead of presenting a game flow designed for humans.

---

# Database decision

## No database is needed for this overhaul

Use `localStorage` for:

- player display name;
- selected AI opponent;
- selected difficulty;
- sound/mute;
- reduced motion;
- color/contrast preference if added;
- coaching hints seen/dismissed;
- last-used menu settings.

The current product has no account system, no cross-device requirement, no competitive ranking, and no requirement to recover matches after a browser closes. A database would add authentication, deployment, privacy, schema migration, and failure modes without solving the current UX problem.

## What remains server-side

For networked matches, the Colyseus server remains authoritative for:

- room membership;
- player slot assignment;
- sanitized display names for the current room;
- game state and legal choices;
- event log for the current room;
- disconnect/reconnect behavior.

The browser can retain the local profile/settings, but must not treat them as authority over a networked match.

## When a database becomes justified

Add a database only if one of these becomes an explicit product requirement:

- accounts/login;
- cross-device profile/settings sync;
- cloud save or match resume;
- persistent campaign/progression;
- ranked ladder, ELO, leaderboards;
- analytics/telemetry with consent;
- friends list or durable invitations;
- moderation/reporting history.

Recommended future path if needed: add a small API service and Postgres later. Do not introduce Firebase/Supabase/auth/database preemptively.

---

# Target information architecture

## App-level views

```text
Home
├── New Duel
│   ├── Local AI configuration
│   └── Networked friend match configuration
├── Learn
│   ├── How to play
│   ├── Card reference
│   └── Ability examples
├── Settings
│   ├── Audio
│   ├── Motion
│   ├── Display/accessibility
│   └── Profile
└── Active Match
    ├── Pause / match menu
    ├── Rules
    └── Exit confirmation
```

Do not add a router dependency for this yet. A typed client view state is enough:

```ts
type AppView =
  | 'home'
  | 'new-duel'
  | 'learn'
  | 'settings'
  | 'match';
```

The browser URL can remain `/` for now. Add routing only when deep links, browser back behavior, or multiple public URLs become real requirements.

## Home screen

Primary hierarchy:

```text
DUEL FOR CARDIA

Welcome, Laraib

[ New Duel ]
[ Continue Match ]  // only if a deliberate local resume feature is later added

[ Learn ]  [ Settings ]
```

For the first release of this overhaul, do not show `Continue Match` unless match resume is actually implemented. A dead button is worse than a missing feature.

Secondary identity panel:

```text
Playing as Laraib
Last opponent: Morrow · Recommended
[ Change profile/settings ]
```

## New Duel screen

### Local AI mode

```text
NEW DUEL

Mode
[ Practice vs AI ]  [ Friend Match ]

Opponent
[Morrow — The Archivist        Selected]
[Veyra — The Firebrand]
[Orrin — The Alchemist]

Difficulty
[ Guided ] [ Recommended ] [ Competitive ]

Rules
Standard Duel · First to 5 signets

[ Back ]                         [ Start Duel ]
```

Each opponent card must show:

- name;
- epithet;
- explicit `AI OPPONENT` tag;
- short behavior summary;
- fairness note: same rules and visible information.

Each difficulty must show a short description, not only a label.

### Networked friend match

```text
FRIEND MATCH

[ Create room ]

or

Room code
[             ] [ Join room ]

[ Back ]
```

Networked mode should not display AI opponent/difficulty controls. Mode-specific configuration must be explicit rather than sharing a confusing mixed form.

## Settings screen

Sections:

### Profile

- display name;
- save button or immediate save with confirmation;
- no account language.

### Audio

- master sound toggle;
- test sound button;
- future volume slider only when volume is actually supported.

### Motion

- reduced motion toggle;
- default should respect `prefers-reduced-motion`.

### Display/accessibility

- high-contrast option only if implemented;
- card text density option only if implemented;
- keyboard shortcut reference.

### Data

- reset coaching tips;
- reset local profile/settings;
- clear local data with explicit confirmation.

Do not place destructive reset next to ordinary toggles without confirmation.

## In-game pause/menu

Use a compact modal or drawer:

```text
MATCH MENU

[ How to play ]
[ Card reference ]
[ Settings ]

[ Leave match ]
[ Resume ]
```

Leaving a local match should require confirmation if a round is in progress. Networked leave should clearly say the room/disconnect consequence.

---

# Gameplay redesign

## Layout priorities

The player must always see, in this order:

1. who they are playing;
2. whose turn it is;
3. what action is required;
4. current encounter and pending resolution;
5. their hand and legal actions;
6. why the previous result happened;
7. optional history/settings.

## Desktop layout

```text
┌───────────────────────────────────────────────────────┐
│ Match header: Laraib 2/5 · ROUND 4 · Morrow 1/5      │
├───────────────────────────────────────────────────────┤
│ TURN / ACTION BANNER                                   │
├───────────────────────────────────────────────────────┤
│ OPPONENT HAND                                         │
├───────────────────────────────────────────────────────┤
│                                                       │
│ CURRENT ENCOUNTER / RESOLUTION                        │
│ large cards · modifiers · winner · ability explanation │
│                                                       │
├───────────────────────────────────────────────────────┤
│ YOUR HAND                                             │
│ large, readable cards; selected card visibly staged   │
│ [ Play selected card ]                                │
├───────────────────────────────────────────────────────┤
│ compact collapsible ROUND LOG                         │
└───────────────────────────────────────────────────────┘
```

The current `EventLog` and `EncounterRow` should be secondary/collapsible on desktop, not equally prominent with the current encounter.

## Mobile layout

At <= 720px:

```text
score header
turn/action banner
current encounter
ability prompt / legal action
horizontal opponent hand
horizontal player hand
play button
collapsed history drawer
```

At <= 480px:

- player hand horizontally scrolls;
- opponent backs horizontally scroll;
- current cards stack or use a compact two-column layout;
- menu/settings actions remain at least 44px tall;
- no card is shrunk below a readable size merely to fit all 5 cards.

The existing stylesheet has no complete mobile information architecture. Add explicit media rules and verify in a real 390x844 browser viewport.

---

# Card and ability redesign

## Card in hand

Each card should show only:

- value prominently;
- faction badge/icon;
- short name;
- selection state.

Ability text should be available through a hover/focus/tap tooltip, not as dense permanent text inside every card.

The current `CardTooltip` pattern is correct because it renders outside the transformed card ancestor. Preserve that.

## Selected card

Selection must be unmistakable:

- elevated card;
- accent border;
- `aria-pressed=true`;
- action panel says `Selected: Surgeon (3)`;
- play button says `Play Surgeon`.

## Current encounter

For each played card, render:

```text
Surgeon · 3 · Guild
Base influence: 3
Modifier: −5
Total: −2
```

Do not hide modifiers/tokens behind unexplained icons. Use a compact `Details`/`Why?` expansion if space is limited.

## Ability resolution

Every ability prompt must use a visible sequence:

```text
PALACE GUARD · STEP 1 OF 2
Choose a faction
[ Rebellion ] [ Academy ] [ Guild ] [ Dynasty ]

[ Cancel ]
```

Then:

```text
PALACE GUARD · STEP 2 OF 2
Morrow must respond
[ Discard matching card ] [ Decline ]
```

For Void Mage and Inventor, legal choices must always come from `legalChoices` and the target card should highlight on the board.

### Required correctness fix

`AbilityPrompt.tsx` currently contains hardcoded fallback paths:

- `VoidMagePicker` submits target encounter `0` / `cardA`;
- `InventorPicker` submits encounter `0` / `cardA` and `cardB`.

These must be removed or replaced with a safe state:

```text
This ability is waiting for legal choices from the match.
```

Never submit a guessed payload. If `legalChoices` is absent, disable the action and make the timeout/waiting state explicit.

### Nested Magistra abilities

The current Magistra stepper selects an ability source, but copied abilities with nested choices need a second sub-resolution. Model this as:

```ts
type AbilityPromptStep =
  | { kind: 'choose-legal-choice'; choices: AbilityChoice[] }
  | { kind: 'waiting-for-engine' }
  | { kind: 'opponent-response' };
```

Do not implement nested Magistra by copying UI-specific rules. The engine must expose the next legal choice set, and the UI renders it.

---

# Persistence model — no database

Create one versioned client settings model instead of scattering storage keys:

```ts
interface ClientSettingsV1 {
  profile: PlayerProfile;
  sound: {
    muted: boolean;
  };
  accessibility: {
    reducedMotion: boolean;
  };
  coaching: {
    seenHintIds: string[];
  };
  lastMatchConfig: {
    mode: 'local' | 'networked';
    aiId: string;
    difficulty: Difficulty;
  };
}
```

Storage behavior:

- key: `cardia.client-settings.v1`;
- load safely if absent/corrupt;
- migrate existing `cardia.profile.v1`, `cardia.coach.v1`, and sound storage into the new shape;
- never store active `GameState` in this feature;
- private mode/quota failures are non-fatal.

The network payload remains separate:

```ts
interface MatchPresentation {
  A: SidePresentation;
  B: SidePresentation;
  mode: 'local' | 'networked';
}
```

---

# Implementation stages

Each stage is a separate small commit and must leave all existing tests green.

## Stage A — menu/view state

**Files:**

- Create: `packages/client/src/app-view.ts`
- Modify: `packages/client/src/App.tsx`
- Create: `packages/client/src/Home.tsx`
- Create: `packages/client/src/NewDuel.tsx`
- Create: `packages/client/test/app-navigation.test.tsx`

**Behavior:**

- typed `AppView` state;
- Home, New Duel, Learn/Rules, Settings, Match views;
- no browser router yet;
- Home is the default when a profile exists;
- onboarding remains only for no-profile first run.

**Gate:** navigation tests; client tsc; client tests.

## Stage B — settings/profile storage consolidation

**Files:**

- Create: `packages/client/src/settings.ts`
- Modify: `packages/client/src/profile.ts`
- Modify: `packages/client/src/coaching.ts`
- Modify: `packages/client/src/sound.ts`
- Create: `packages/client/test/settings.test.ts`

**Behavior:**

- versioned settings envelope;
- migration from existing storage keys;
- safe reset;
- settings screen reads/writes one source of truth.

**Gate:** migration tests, corrupt-storage tests, private-mode-safe tests.

## Stage C — pre-game configuration

**Files:**

- Create/modify: `packages/client/src/NewDuel.tsx`
- Modify: `packages/client/src/local-connection.ts`
- Modify: `packages/client/src/local-match.ts`
- Modify: `packages/client/src/Lobby.tsx`
- Create: `packages/client/test/NewDuel.test.tsx`

**Behavior:**

- explicit local AI vs friend-match mode;
- opponent and difficulty cards;
- summary before Start Duel;
- saved last-used configuration;
- local mode starts with the selected config;
- network mode does not show irrelevant AI controls.

**Gate:** selected config reaches local AI construction; network controls remain separate.

## Stage D — gameplay shell and pause menu

**Files:**

- Create: `packages/client/src/MatchMenu.tsx`
- Modify: `packages/client/src/App.tsx`
- Modify: `packages/client/src/AppHeader.tsx`
- Create: `packages/client/test/MatchMenu.test.tsx`

**Behavior:**

- pause/menu action available in match;
- Rules, Settings, Resume, Leave;
- leave confirmation;
- modal focus and Escape behavior.

## Stage E — ability fallback removal and target clarity

**Files:**

- Modify: `packages/client/src/AbilityPrompt.tsx`
- Modify: `packages/client/src/AbilityStepper.tsx`
- Modify: `packages/client/src/PlayArea.tsx`
- Modify: `packages/client/src/styles.css`
- Add/update: ability prompt tests.

**Behavior:**

- no hardcoded target payloads;
- missing legal choices produces a safe waiting state;
- selected target is highlighted in PlayArea;
- current ability step and consequences are visible;
- nested engine legal-choice responses supported.

## Stage F — current encounter / card readability

**Files:**

- Modify: `packages/client/src/GameBoard.tsx`
- Modify: `packages/client/src/PlayArea.tsx`
- Modify: `packages/client/src/CardTooltip.tsx`
- Modify: `packages/client/src/styles.css`
- Add/update: GameBoard/PlayArea tests.

**Behavior:**

- large current cards;
- visible base/modifier/total influence;
- ability trigger explanation adjacent to the losing card;
- history is secondary and excludes current encounter.

## Stage G — mobile/responsive layout

**Files:**

- Modify: `packages/client/src/styles.css`
- Create: `packages/client/test/responsive-contract.test.ts`
- Browser verification: 390x844 and desktop viewport.

**Behavior:**

- horizontal scroll hands;
- stacked/compact current encounter;
- full-width primary buttons;
- 44px minimum controls;
- no clipped prompt/action button.

## Stage H — final live verification

**Commands:**

```bash
npm test --workspaces
npx tsc -p packages/client/tsconfig.json --noEmit
npm run build --workspaces --if-present
```

**Live matrix:**

1. fresh profile onboarding;
2. Home after profile load;
3. Settings mutation + reload persistence;
4. New Duel opponent/difficulty selection;
5. local Start Duel;
6. network Create/Join controls shown separately;
7. current encounter card readability;
8. Void Mage legal target flow;
9. Inventor legal distinct-target flow;
10. Magistra nested choice or safe waiting state;
11. pause/settings/leave flow;
12. mobile 390x844;
13. keyboard-only navigation;
14. reduced-motion setting;
15. full game to game-over;
16. opponent-hand DOM no-leak check.

Update `docs/plans/HANDOVER-2026-08-22.md` only after the live matrix is actually run.

---

# Explicit non-goals for this iteration

- no database;
- no login/account system;
- no cloud persistence;
- no leaderboard;
- no analytics;
- no new multiplayer protocol;
- no complete scripted tutorial yet;
- no rewrite of the rules engine;
- no animation-first redesign.

# Recommendation

Proceed with this overhaul in the order **menu/state -> settings persistence -> New Duel config -> gameplay shell -> ability correctness/readability -> mobile**. The browser is fully capable. A database would be premature and would distract from the actual problem: the player currently lacks a clear path from intention to action to understandable resolution.
