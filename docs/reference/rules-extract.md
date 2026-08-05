# Duel for Cardia — Rules Extract (source of truth)

Extracted directly from the official rulebook: `Cardia_rules_a4_EN.pdf` (Hans im Glück, 2025), stored alongside this file. This is the reference the engine implementation must match — if code and this doc disagree, re-check the PDF, don't guess.

## Components
- 2× 16-card decks (Deck I) + 2× 16-card decks (Deck II) — 32 unique character cards total, sharing values 1–16 per deck. Players use **one deck each, both the same deck (I or II)** — never asymmetric.
- 12 Signets, 6 Ongoing tokens, 22 Modifiers (values +1 ×8, -3 ×8, +5 ×6)
- 8 Location cards (variant rule, out of scope for MVP)
- 4 Summary/reference cards

## Setup
1. Each player takes the 16 cards of one deck (same deck as opponent), shuffles, places as face-down draw pile ("deck").
2. Draw top 5 cards into hand.
3. Signets/modifiers/ongoing tokens sit in a shared supply.

## Core structure: the Encounter Row
This is the part that matters most for the engine — it is **not** a single round-state object.

- Each round, both players play 1 card face-down from hand, then reveal simultaneously = **one encounter**.
- Encounters are placed **in sequence, side by side**, in "direction of play." They are **never removed** (unless a specific ability discards both cards in one, which then closes the gap).
- Any encounter, past or current, can be referenced/targeted by abilities via defined relative positions:
  - **Previous encounter** — the one immediately before this one (against direction of play).
  - **Following encounter** — the one immediately after this one (direction of play), *already played* — distinct from "next encounter" (not yet played).
  - **Past encounters** — all encounters before this one.
- Signets, modifiers, and ongoing tokens live **on individual cards inside specific encounter slots**, and can be added/moved/removed at any time by ability effects, causing **retroactive re-evaluation** of that encounter's winner.

## Round phases (repeats until game end)
**Phase 1 — Play cards**: both players choose 1 card from hand, place face-down, then reveal simultaneously. Compare influence (value + all modifiers currently on it).
- Higher influence wins → take 1 signet from supply, place on winning card.
- Tie → no signet awarded, skip Phase 2, go to Phase 3.

**Phase 2 — Activate ability**: only the **losing card of the current encounter** activates its ability (immediately, must resolve to the fullest extent possible). Abilities override general rules when they conflict. Two types:
- ⚡ **Instant** — resolves once, immediately.
- ♾ **Ongoing** — place an ongoing token on the card; stays in effect indefinitely (even if that card later wins), until the token is removed. **Removing an ongoing token immediately re-resolves any consequences, including retroactively in past encounters.**
- **Critical rule**: only the current encounter's losing-card ability fires this phase. If that ability causes a *different, already-resolved* card to newly lose its own past encounter, that other card's ability is **not** retroactively triggered — signet placement retroactively updates, but abilities don't cascade-refire.

**Phase 3 — End of round**: each player draws 1 card (no reshuffling discards; empty deck = just don't draw, not a loss condition by itself). Then new round begins at Phase 1.

## Modifiers (influence changes)
- Take a modifier token of the stated value from supply, place beneath the target card's influence.
- Multiple modifiers on one card sum together (can go negative).
- Changing influence can flip an encounter's winner at any time → move the signet accordingly (or return to supply if now a tie). The newly-losing card's ability is **not** triggered by this passive flip.
- "Add modifier to next card you play" → placeholder sits next to your current-encounter card until you reveal your next card, then attaches; it counts immediately for that comparison.
- Modifiers cannot be placed on cards in hand, deck, or discard pile.

## Discard
- Discarded cards go face-up to that player's own discard pile; tokens on them return to supply; discarded cards no longer count as "played cards."
- If both cards in a past encounter get discarded, later encounters shift down to close the gap (this changes what "previous/following encounter" resolves to for other cards).

## End of game (checked continuously)
Game ends **immediately** when any of:
- Phase 1: opponent cannot play a card (empty hand) → you win.
- Phase 2: an ability explicitly says you win → you win instantly (e.g. Djinn), even if opponent already has ≥5 signets (signet count is only checked in Phase 3).
- Phase 3: you have ≥5 signets on your own cards → you win.
- Tie at ≥5 signets each → keep playing until someone has strictly more, or wins another way.
- Special case: if **both** players can't play in Phase 1 simultaneously → higher signet count wins; equal signets → draw.

Recommended match format: best-of-3 games (per rulebook), but user has chosen **single round** for the MVP (see plan.md).

## Confirmed Deck I card list (value: name — ability)
All 16 confirmed 2026-08-05 against a photo of the real card faces. Full structured version (with faction, verified/implemented flags) lives in [`cards.json`](cards.json) — treat that as the source of truth going forward, this table is a human-readable mirror.

| # | Name | Faction | Type | Ability |
|---|------|---------|------|---------|
| 1 | Hired Blade | Rebellion | Instant | Discard both this card and the opposing card. |
| 2 | Void Mage | Academy | Instant | Remove all modifiers or all ongoing tokens from any one card. |
| 3 | Surgeon | Guild | Instant | Add -5 influence to the next card you play. |
| 4 | Mediator | Dynasty | Ongoing | This encounter is a tie (while token remains). Token removed → higher-influence card immediately wins. |
| 5 | Saboteur | Rebellion | Instant | Your opponent discards the top 2 cards of their deck. |
| 6 | Fortune Teller | Academy | Instant | In the next encounter, your opponent plays their card face up before you play your card. |
| 7 | Palace Guard | Guild | Instant | Choose a faction. Your opponent may discard 1 card of that faction from their hand. If they do not, add +7 influence to this card. |
| 8 | Judge | Dynasty | Ongoing | You win all tied encounters, including upcoming ones. (Card face: "Ties do not trigger abilities" — confirms Judge only activates on an outright loss, then retroactively claims already-tied past encounters, per the rulebook's worked example p.7.) |
| 9 | Ambusher | Rebellion | Instant | Choose a faction. Your opponent discards all cards of that faction from their hand. |
| 10 | Puppeteer | Academy | Instant | Discard the opposing card. Replace it with a card you randomly draw from your opponent's hand. Its ability is not triggered. |
| 11 | Clockmaker | Guild | Instant | Add +3 influence to your card in the previous encounter as well as to the next card you play. If there is no previous encounter, ignore the first part. |
| 12 | Treasurer | Dynasty | Ongoing | The card that wins the previous encounter is worth 1 additional signet. |
| 13 | Swamp Guardian | Rebellion | Instant | Take one of your other played cards back into your hand and discard its opposing card. |
| 14 | Magistra | Academy | Instant | Copy and activate the instant ability of one of your other played cards with the same or higher influence than this card. |
| 15 | Inventor | Guild | Instant | Add +3 influence to any one card and -3 influence to any other card. |
| 16 | Djinn | Dynasty | Instant | You win the game. |

**Two corrections from the earlier secondary-source pass** (worth remembering if this happens again): Treasurer was wrongly modeled as a player-chosen target — it's actually a fixed reference to whoever wins the *previous* encounter. Swamp Guardian was wrongly modeled as an extra end-of-round draw — it actually reclaims one of your own past cards to hand while discarding its opponent. Both were built from lossy AI-summarized secondary reviews rather than the primary source; the lesson generalizes: **secondary-source ability text for this game is not reliable enough to code against directly** — always confirm against the actual rulebook or card face before implementing.

## Confirmed Deck II card list (partial — clarified cards only)
| # | Name | Ability |
|---|------|---------|
| 1 | Poisoner | (ability triggers once; if influence changes later, it does not re-trigger) |
| 2 | Kinesis Mage | Move **all** modifiers/ongoing tokens from one of your played cards to one other of your played cards (no splitting; may target itself). Moving an ongoing token onto a card whose ongoing ability isn't currently active reactivates it immediately. |
| 3 | Envoy | Place a modifier on itself or the opposing card. |
| 7 | Prodigy | May place a modifier on itself; modifiers always counted as usual. |
| 9 | Blackmailer | Opponent discards 2 cards from hand before Phase 2 resolves (as many as they have if fewer than 2). |
| 10 | Illusionist | Copy & resolve a chosen ability; any positional references in that ability resolve relative to the *copied card's* position, not Illusionist's. |
| 12 | Counselor | Wins the previous encounter, even if it was a tie. |
| 15 | Mechanical Djinn | If the "following encounter" it references gets discarded, the next-closest encounter (in direction of play) becomes its new following encounter. |

Deck I is now fully resolved — 16 of 16, all verified. Deck II remains out of scope (per project decision) with 8 of 16 still unsourced; remaining leftover character names from the illustration credits, now that Palace Guard is confirmed as Deck I's card 7: Engineer, Successor, Elemental, Revolutionary, Librarian, Aristocrat, Witch King, Tax Collector — 8 names for the 8 open Deck II slots (4, 5, 6, 8, 11, 13, 14, 16).

## Open items
1. ~~Card 7 (Deck I)~~ — resolved: Palace Guard, confirmed 2026-08-05.
2. ~~Ambusher (9) and Puppeteer (10) exact wording~~ — resolved: confirmed 2026-08-05, and both corrected the earlier secondary-source guesses (Ambusher discards from hand as suspected; Puppeteer draws from **hand**, not deck, as earlier sources wrongly said).
3. Deck II: 8 of 16 cards still have no sourced ability text (out of scope for now; Deck I only per plan.md).
4. Location cards (variant rule) — explicitly out of MVP scope, documented here for later.
5. Magistra's real text restricts copying to **instant** abilities only — the engine's resolver factory doesn't yet enforce that restriction (harmless today since Magistra isn't wired into any UI, but worth fixing before it is).
