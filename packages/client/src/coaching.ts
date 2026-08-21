import type { GameEvent, PlayerId } from '@cardia/engine';

/**
 * First-game coaching hints. These fire on the FIRST occurrence of a concept,
 * driven by the Stage-7 event log. Pure function — no timers, no game-state
 * coupling, trivial to test. The full scripted tutorial can reuse `nextHint`
 * verbatim as its hint source later.
 */

export const COACH_STORAGE_KEY = 'cardia.coach.v1';

export interface CoachHint {
  id: string;
  text: string;
}

const HINTS: Record<string, string> = {
  firstCard: 'Higher influence usually wins the encounter.',
  firstSignetWon: 'You won a signet. First to 5 wins the duel.',
  losingAbility: 'Your losing card triggered its ability. In Cardia, losing can be useful.',
  signetChanged: 'A past encounter changed. Signets move with the result.',
  tie: 'Tied encounters award no signet.',
  forturnReveal: 'Your opponent must reveal their card first this round.',
};

const ORDER = ['firstCard', 'firstSignetWon', 'losingAbility', 'signetChanged', 'tie', 'forturnReveal'];

/**
 * Return the next unseen hint given the full event log and already-seen ids.
 * `faceUpFor` is the current round's Fortune Teller reveal flag (a machine-state
 * detail that isn't representable as an event yet).
 */
export function nextHint(log: GameEvent[], seen: Set<string>, slot: PlayerId, faceUpFor?: PlayerId): CoachHint | null {
  const ready = new Set<string>();
  let hasAny = false;
  let iWon = false;
  let noImmediateWin = false;

  for (const event of log) {
    switch (event.type) {
      case 'card-played':
        hasAny = true;
        break;
      case 'encounter-resolved':
        if (event.winner === null || event.forcedTie) ready.add('tie');
        else if (event.winner === slot) iWon = true;
        else noImmediateWin = true;
        break;
      case 'signet-moved':
        if (event.from !== null) ready.add('signetChanged');
        else if (event.to === slot) iWon = true;
        break;
      case 'ability-triggered':
        if (event.owner === slot) ready.add('losingAbility');
        break;
      default:
        break;
    }
  }

  if (hasAny) ready.add('firstCard');
  if (iWon) ready.add('firstSignetWon');
  if (noImmediateWin) ready.add('losingAbility');
  if (faceUpFor && faceUpFor !== slot) ready.add('forturnReveal');

  for (const id of ORDER) {
    if (ready.has(id) && !seen.has(id)) return { id, text: HINTS[id] };
  }
  return null;
}

/** Load the already-seen hint ids from localStorage. Corrupt/private -> empty. */
export function loadSeenHints(): Set<string> {
  try {
    const raw = localStorage.getItem(COACH_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((x): x is string => typeof x === 'string'));
  } catch {
    return new Set();
  }
}

/** Persist the seen-hint set. Non-fatal on failure. */
export function saveSeenHints(seen: Set<string>): void {
  try {
    localStorage.setItem(COACH_STORAGE_KEY, JSON.stringify([...seen]));
  } catch {
    /* private mode / quota — non-fatal */
  }
}