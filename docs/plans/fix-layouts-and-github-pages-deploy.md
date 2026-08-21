# Plan: Fix Starting Page & Layouts + GitHub Pages Deployment

**Author:** Cardia Dev (agent) · **Date:** 2026-08-08 · **Branch:** `visual-design`
**Requested by:** Laraib — "fix the starting page and all the layouts, they seem very out of
place, then deploy to GitHub Pages so I can test remotely — think about visual changes to make
it better and more user-friendly to play — proper research, exhaustive executable plan."

## 0. Research note

Web search is still unavailable this session (Firecrawl not configured in this environment —
same standing blocker, not fixable from inside this task). This plan is grounded in:
1. **Live diagnosis of the actual running app** (http://localhost:5173, both lobby and
   in-game states) via `browser_console` layout measurements — concrete pixel-level findings
   below, not guesses.
2. **Direct genre knowledge** already applied in the prior two plans this session (Hearthstone,
   MTG Arena, Balatro, Slay the Spire menu/HUD conventions).
3. **GitHub CLI verification**: confirmed `gh auth status` is logged in as `laraib-sidd` with
   `repo` scope over SSH; confirmed **no remote exists yet** for this repo
   (`gh repo view laraib-sidd/duel-for-cardia` → 404) and **no `.github/workflows/` exists**.

## 1. Concrete diagnosis — what's actually "out of place" (measured, not assumed)

I loaded the live app and measured real layout rects via `getComputedStyle`/`getBoundingClientRect`.
Findings:

### Lobby (starting page)
- **Bug**: `.lobby button` has no explicit `display` set. The browser default for `<button>` is
  `inline-block`, so "Create game" (146px) and "Play vs AI" (126px) render **side-by-side on
  one line** inside a 356px-wide content area (420px lobby − 64px padding), instead of stacked
  vertically as clearly intended (they're visually two primary, equal-weight actions, not a
  button pair). This reads as broken/cramped, not designed — this is almost certainly the "out
  of place" symptom.
- **No visual separator** between the two primary actions ("Create game" / "Play vs AI") and
  the secondary "join by code" affordance. All three sit in undifferentiated vertical flow with
  no divider, no "or" label — a first-time visitor can't tell these are three *different kinds*
  of action (host, solo-practice, join-existing) at a glance.
- **Branding disappears once in a match**: the lobby has an `<h1>Duel for Cardia</h1>`; the
  in-game top-bar has zero title/branding. Feels like two disconnected apps stitched together.
- **The "?" rules button in the lobby is visually isolated** — sits directly right of the `<h1>`
  with no other chrome, looks like a stray artifact rather than intentional UI (compounded by
  using `!important` overrides in CSS, a sign it was patched in without integrating into the
  layout system).

### In-game board
- **Top-bar controls float unlabeled**: the "?" (rules) and 🔊 (mute) circular buttons sit at
  the far right of the top-bar with no grouping/background container distinguishing them from
  the scoreboard/phase-banner — verified via rect measurement they ARE vertically centered
  correctly, so this is a visual-hierarchy problem, not a broken layout, but still reads as
  "loose icons floating in space" rather than a designed toolbar.
- **No page title/branding in-game at all** — confirmed via DOM inspection, the top-bar has
  no heading element. Combined with the lobby's branding disappearing, the whole app feels
  like it has no consistent header across its two main screens.
- **Section labels ("Opponent's hand" / "Your hand" / "Encounter history") are plain text**
  with no visual weight difference from surrounding content — verified they use the generic
  `.section-label` class with no distinguishing typography beyond size, so the page reads as a
  flat list of things rather than a designed layout with clear zones.
- **Inconsistent spacing conventions**: `.lobby` uses 32px padding, `.board` uses 24px — no
  shared spacing scale between the two "screens" of the app, contributing to the disjointed
  feel.
- **No favicon, no page-level branding in the browser tab** — confirmed `index.html` has just a
  bare `<title>` and no `<link rel="icon">` or meta description; when deployed publicly (GH
  Pages) this makes the app look unfinished in a browser tab/bookmark.

### GitHub Pages readiness (verified, not assumed)
- Repo has **no git remote** — `git remote -v` returns nothing. Must create the GitHub repo
  before any deploy step can run.
- No `.github/workflows/` directory exists — needs a new Pages deploy workflow.
- `vite.config.ts` has no `base` option set — **required** for GH Pages project sites (served
  at `https://<user>.github.io/<repo>/`, not the domain root), or all asset URLs will 404 in
  production while working fine locally. This is the single most common GH Pages failure mode
  and must be handled explicitly, not discovered after a broken deploy.
- No client-side router exists (confirmed: `App.tsx` renders purely from Zustand state, the
  `/join/<roomId>` "link" is just decorative text shown after `createMatch()`, never parsed
  from `window.location` on load) — so there is **no SPA-routing/404 fallback problem** to
  solve for Pages (a common GH Pages gotcha for client-routed apps, correctly out of scope
  here since this app doesn't route).
- **Networked multiplayer (Create game / Join) cannot work on GH Pages** — GH Pages serves
  static files only, there is no Colyseus WebSocket server to connect to. This must be handled
  as an explicit UX decision (see §3), not silently broken.

## 2. Visual/UX improvement plan

### 2.1 Establish one shared "app chrome" header
Add a persistent slim top header, present on **both** the lobby and the in-game board, so the
app feels like one product:
```
[🃏 Duel for Cardia]                                    [? Rules]  [🔊 Sound]
```
- Lobby: header sits above the existing lobby card, replacing the current `<h1>` + isolated "?"
  button.
- In-game: header replaces the current disconnected top-right icon cluster, giving the "?" and
  🔊 buttons a proper home instead of floating.
- This single change fixes the "two disconnected apps" feeling and gives the rules/sound
  controls a consistent, discoverable location regardless of which screen you're on.

### 2.2 Fix the lobby button layout (the literal bug)
- Make `.lobby button` `display: block; width: 100%;` so "Create game" and "Play vs AI" stack
  as full-width primary actions (matches how every reference game presents its top-level menu
  choices — MTG Arena's Play/Direct Challenge, Slay the Spire's Play/Continue, stacked
  full-width buttons, never inline).
- Add a labeled divider (`── or ──`) between the two primary actions and the "join by code"
  input group, so the three distinct action types are visually separated (host / solo-practice
  vs. join-existing).
- Visually de-emphasize "Play vs AI" slightly less than "Create game" is currently — actually
  keep them equal-weight (both are valid entry points) but group them together, visually
  distinct from the join-by-code section below the divider.

### 2.3 Give the in-game board an identity
- Small wordmark/icon in the new shared header (see 2.1) so the in-game screen doesn't feel
  like a bare utility screen.
- Slightly increase the visual weight of `.section-label` (uppercase, letter-spacing, accent
  color) so "Opponent's hand" / "Your hand" / "Encounter history" read as designed section
  dividers, not incidental text — small typographic change, big legibility win, zero layout
  risk.

### 2.4 Networked mode: explicit GH-Pages-aware messaging
Since Create/Join genuinely cannot work without a running Colyseus server, and GH Pages only
serves static files:
- Detect at runtime whether a server is reachable is unnecessary complexity for this pass —
  instead, **disable "Create game" and "Join" with a tooltip/caption "Requires a local server
  — use Play vs AI to try it now"** when the app is running from the GH Pages origin
  specifically (detected via `window.location.hostname.endsWith('github.io')`), so a remote
  tester isn't confused by a feature that will hang forever trying to reach a WebSocket server
  that doesn't exist on GH Pages. **"Play vs AI" is the intended fully-functional experience for
  remote/GH-Pages testing** — this must be communicated clearly on first load, not discovered
  by a stuck spinner.
- This is a small, targeted UX addition, not a redesign of the multiplayer flow — networked
  mode continues to work exactly as-is for anyone running the client + server together locally.

### 2.5 Small polish (low-risk, high perceived-quality)
- Add a real favicon (simple card-suit emoji or a generated 🂠-style glyph via an inline SVG
  data URI — zero new asset dependency) and a `<meta name="description">` so the deployed site
  looks finished when bookmarked/shared.
- Normalize spacing: adopt one shared padding scale (`--space-sm/md/lg` CSS custom properties)
  used by both `.lobby` and `.board` instead of two independently-chosen padding values.

## 3. GitHub Pages deployment — exact plan

### 3.1 Repo creation (one-time, requires your go-ahead before I run it)
```bash
gh repo create laraib-sidd/duel-for-cardia --public --source=. --remote=origin --push
```
This creates the GitHub repo, wires it as `origin`, and pushes the current branch. **I will not
run this without your explicit approval in this session** — it's a new public repo creation,
the kind of action this workspace's rules ask me to surface before doing.

Open decision: **public or private repo?** GH Pages on a free GitHub account requires the repo
to be **public** to serve Pages for free (private-repo Pages requires GitHub Pro/Team/Enterprise).
Flagging this explicitly rather than assuming — confirm public is acceptable (the repo contains
only game code and CC0 sound assets, no secrets, so public should be low-risk, but it's your
call).

### 3.2 Vite base path fix (required, not optional)
`packages/client/vite.config.ts` needs a `base` option matching the GH Pages project-site path:
```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, host: true },
  base: process.env.GITHUB_PAGES ? '/duel-for-cardia/' : '/',
});
```
The `GITHUB_PAGES` env var is set only by the CI workflow (below) — local `npm run dev`/`build`
stay unaffected, avoiding a regression to local development.

### 3.3 GitHub Actions workflow (new file)
`.github/workflows/deploy-pages.yml`:
```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [visual-design]   # deploy from this branch per current project state;
                                  # revisit to `main` once this branch merges
  workflow_dispatch: {}

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - run: npm ci
      - run: npm run build --workspace=@cardia/engine
      - run: npm run build --workspace=@cardia/client
        env:
          GITHUB_PAGES: 'true'
      - uses: actions/upload-pages-artifact@v3
        with:
          path: packages/client/dist

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```
Notes:
- `npm ci` at the repo root triggers the existing root `postinstall` script
  (`npm run build --workspace=@cardia/engine`) automatically — the explicit engine build step
  above is a **defensive double-build**, harmless if postinstall already did it, and protects
  against a future change to `postinstall` silently breaking CI.
- Deploys from `visual-design` (the current branch with all the work) rather than `main`, since
  that's where the actual current game lives — revisit this trigger branch once/if this work
  merges to `main`.
- Uses GitHub's official `actions/deploy-pages` flow (OIDC-based, no deploy keys/secrets to
  manage) — the modern, recommended approach, not the older `gh-pages` npm-package/branch
  approach.

### 3.4 One-time repo setting (must be done in the GitHub UI or via `gh api`, not a workflow file)
After the repo exists, Pages must be switched from "Deploy from a branch" (the default) to
"GitHub Actions" as the source:
```bash
gh api -X PUT repos/laraib-sidd/duel-for-cardia/pages \
  -f build_type=workflow
```
(If this 404s because Pages was never enabled, use `gh api -X POST .../pages -f build_type=workflow`
instead — `POST` creates, `PUT` updates; the execution agent should try `POST` first since this
is a brand-new repo with Pages never configured.)

### 3.5 Verification (exact, scriptable)
```bash
# after repo creation + first push + workflow run:
gh run list --repo laraib-sidd/duel-for-cardia --limit 1
gh run watch --repo laraib-sidd/duel-for-cardia   # wait for the deploy to finish
gh api repos/laraib-sidd/duel-for-cardia/pages --jq .html_url
curl -s -o /dev/null -w "%{http_code}\n" "$(gh api repos/laraib-sidd/duel-for-cardia/pages --jq .html_url)"
```
Then a live-browser check (same pattern used throughout this session): navigate to the deployed
URL, click "Play vs AI", play a full round, confirm zero console errors and zero 404s in the
Network tab (the base-path misconfiguration failure mode would show up here first).

## 4. Execution Appendix — exact file changes

### 4.A — Lobby fix
**Modified:** `Lobby.tsx`, `styles.css`.

`Lobby.tsx` — restructure around a divider:
```tsx
<div className="lobby">
  <div className="lobby-actions">
    <button className="lobby-primary" onClick={onCreate}>Create game</button>
    <button className="lobby-primary" onClick={onPlayVsAI}>Play vs AI</button>
  </div>
  <div className="lobby-divider"><span>or</span></div>
  <div className="lobby-join">
    <label htmlFor="room-code">Room code</label>
    <div className="lobby-join-row">
      <input id="room-code" value={code} onChange={(e) => setCode(e.target.value)} />
      <button disabled={code.trim().length === 0} onClick={() => onJoin(code.trim())}>Join</button>
    </div>
  </div>
</div>
```
(The `<h1>`/"?" button move into the new shared `AppHeader` component, §4.B — removed from
`Lobby.tsx` entirely.)

`styles.css` additions:
```css
.lobby-actions { display: flex; flex-direction: column; gap: 10px; }
.lobby-primary { display: block; width: 100%; }
.lobby-divider { display: flex; align-items: center; gap: 10px; margin: 18px 0; color: var(--text-faint); font-size: 12px; }
.lobby-divider::before, .lobby-divider::after { content: ''; flex: 1; height: 1px; background: var(--border); }
.lobby-join-row { display: flex; gap: 8px; justify-content: center; }
```

### 4.B — Shared `AppHeader` component (new)
**New files:** `AppHeader.tsx`, `AppHeader.test.tsx`.
```tsx
export interface AppHeaderProps {
  onOpenRules: () => void;
  onToggleMute?: () => void;   // omitted entirely on the lobby (no active match yet to mute)
  muted?: boolean;
}

export function AppHeader({ onOpenRules, onToggleMute, muted }: AppHeaderProps) {
  return (
    <header className="app-header">
      <span className="app-header-title">🂠 Duel for Cardia</span>
      <div className="app-header-actions">
        {onToggleMute && (
          <button className="app-header-icon" onClick={onToggleMute} aria-label="Toggle sound">
            {muted ? '🔇' : '🔊'}
          </button>
        )}
        <button className="app-header-icon" onClick={onOpenRules} aria-label="How to play">?</button>
      </div>
    </header>
  );
}
```
Rendered once at the top of `App.tsx`'s return in BOTH the lobby branch and the in-game branch
(replacing the lobby's inline `<h1>`/"?" and the GameBoard's `.board-rules`/mute buttons —
those are removed from `Lobby.tsx` and `GameBoard.tsx` respectively, `onOpenRules`/`onExit`-style
props on `GameBoardProps` for rules/mute become unnecessary and should be deleted, not left
dead).

**Note on mute state ownership**: currently `GameBoard.tsx` reads `isMuted()` directly from the
module-level `sound.ts` state and force-rerenders via a local `useReducer` hack. Moving the
mute button to `AppHeader` (rendered by `App.tsx`) means **App.tsx** now needs that same
force-rerender pattern — lift it there, delete it from `GameBoard.tsx`.

`styles.css` additions:
```css
.app-header { display: flex; align-items: center; justify-content: space-between; padding: 0 0 16px; max-width: 1100px; margin: 0 auto; }
.app-header-title { font-family: 'Georgia', serif; color: var(--accent); font-size: 20px; font-weight: bold; }
.app-header-actions { display: flex; gap: 8px; }
.app-header-icon { background: var(--bg-panel-raised); color: var(--text); border: 1px solid var(--border); border-radius: 50%; width: 30px; height: 30px; padding: 0; font-size: 14px; cursor: pointer; }
.app-header-icon:hover { border-color: var(--accent); }
```
The lobby's page also needs top padding adjustment since `.lobby { margin: 80px auto }`
currently assumes no header above it — change to `margin: 24px auto` once the header takes up
the vertical space that large top margin was faking.

### 4.C — Section label typography
**Modified:** `styles.css` only.
```css
.section-label {
  font-size: 11px;
  font-weight: bold;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--accent);
  margin-bottom: 6px;
}
```
(Verify the current `.section-label` rule and replace it in place rather than duplicating —
read the exact current rule before patching, since this plan was written without re-reading
that specific block character-for-character.)

### 4.D — GH-Pages-aware networked-mode messaging
**Modified:** `Lobby.tsx`, `styles.css`.
```tsx
const isStaticHost = typeof window !== 'undefined' && window.location.hostname.endsWith('github.io');
// ...
<button className="lobby-primary" onClick={onCreate} disabled={isStaticHost} title={isStaticHost ? 'Requires a local server — try Play vs AI instead' : undefined}>
  Create game
</button>
```
Same `disabled`/`title` treatment on the Join button and its input. Add a small caption under
the join section when `isStaticHost` is true:
```tsx
{isStaticHost && <p className="lobby-static-notice">Multiplayer needs a locally-running server. Click "Play vs AI" to try the game right now.</p>}
```
```css
.lobby-static-notice { font-size: 11px; color: var(--text-faint); margin-top: 10px; }
```

### 4.E — Favicon + meta
**Modified:** `index.html`.
```html
<link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>🂠</text></svg>" />
<meta name="description" content="Duel for Cardia — a 2-player card duel game, playable online or solo against an AI opponent." />
```

### 4.F — Spacing scale normalization
**Modified:** `styles.css` `:root` block — add:
```css
--space-sm: 12px;
--space-md: 20px;
--space-lg: 32px;
```
Then replace `.lobby`'s `padding: 32px` → `padding: var(--space-lg)` and `.board`'s
`padding: 24px` → `padding: var(--space-md)`. Low-risk, purely a naming/consistency change —
values are close enough (24→20) that it also slightly tightens the in-game view, which is fine
given the new header adds vertical elements above it.

## 5. New tests

`AppHeader.test.tsx`:
```tsx
import { describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppHeader } from '../src/AppHeader.js';

describe('AppHeader', () => {
  test('clicking the rules icon calls onOpenRules', async () => {
    const onOpenRules = vi.fn();
    render(<AppHeader onOpenRules={onOpenRules} />);
    await userEvent.click(screen.getByRole('button', { name: /how to play/i }));
    expect(onOpenRules).toHaveBeenCalledOnce();
  });

  test('mute button is absent when onToggleMute is not provided (lobby context)', () => {
    render(<AppHeader onOpenRules={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /toggle sound/i })).toBeNull();
  });

  test('mute button reflects the muted prop and calls onToggleMute', async () => {
    const onToggleMute = vi.fn();
    render(<AppHeader onOpenRules={vi.fn()} onToggleMute={onToggleMute} muted={false} />);
    const btn = screen.getByRole('button', { name: /toggle sound/i });
    expect(btn.textContent).toBe('🔊');
    await userEvent.click(btn);
    expect(onToggleMute).toHaveBeenCalledOnce();
  });
});
```
Existing `Lobby.test.tsx` needs updating: remove assumptions about the "?" button living inside
`Lobby` (now in `AppHeader`), remove the `onOpenRules` prop from `LobbyProps` entirely (moved up
to `App.tsx`/`AppHeader`), and add a case for the `isStaticHost` disabled-button behavior (mock
`window.location.hostname` via `vi.stubGlobal` or a URL override, following whatever pattern
`resolveServerUrl.test.ts` already uses for hostname-dependent tests — reuse that pattern, don't
invent a new one).

## 6. Verification commands (every change, same bar as prior phases this session)
```bash
npm test --workspaces
npx tsc -p packages/client/tsconfig.json --noEmit
npm run build --workspace=@cardia/client
npm run build --workspace=@cardia/client -- --mode production   # sanity-check with GITHUB_PAGES=true set, confirm asset paths use /duel-for-cardia/ prefix
```
Plus the GH Pages–specific verification in §3.5 (workflow run status, HTTP 200 on the deployed
URL, live browser check for zero console errors/404s).

## 7. Explicit non-goals

- No client-side router added — not needed, confirmed the app doesn't route today and this
  plan doesn't introduce routing.
- No attempt to make networked multiplayer work on GH Pages (impossible without a public
  Colyseus server — out of scope; messaging only, per §2.4/§4.D).
- No redesign of the in-match board layout itself (hand rows, play area, encounter history) —
  those were the subject of the prior plan this session and are considered settled; this plan
  only touches the *chrome around* them (header, lobby, spacing).
- No new CSS framework/component library — same hand-rolled CSS custom-property approach
  already established in this codebase.

## 8. Open questions for you before execution

1. **Public repo confirmed OK?** (Required for free GH Pages — see §3.1.)
2. **Deploy from `visual-design` or wait until it's merged to `main`?** Plan defaults to
   deploying from `visual-design` directly so you can test remotely right now, per your request
   — confirm that's acceptable, or say if you'd rather merge first.
3. Repo name: default to `duel-for-cardia` (matches the local folder) unless you want a
   different GitHub repo name — this also determines the Pages URL and the Vite `base` path
   above.

This document is the plan only — no code has been changed yet. Confirm the open questions and
I'll execute in the order: repo creation → Vite base fix → header/lobby/spacing changes →
workflow file → push → verify deployment live.
