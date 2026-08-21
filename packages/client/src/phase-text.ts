import type { PlayerId } from '@cardia/engine';
import type { FilteredGame } from './GameBoard.js';
import type { MatchPresentation } from './store.js';
import { currentEncounter, loserOwner } from './game-helpers.js';

export interface PhaseCopy {
  /** Short all-caps banner label: 'YOUR TURN', "MORROW'S TURN", 'RESOLVING'. */
  headline: string;
  /** One-sentence instruction. */
  detail: string;
  /** Drives the accent/pulse styling. */
  tone: 'you' | 'opponent' | 'resolving' | 'over';
}

/**
 * Converts the raw XState snapshot value into structured, player-facing copy
 * (headline + detail + tone). Exhaustive: no reachable state falls through to a
 * bare 'Resolving...' while the player can act.
 */
export function describePhase(
  rawPhase: unknown,
  game: FilteredGame,
  slot: PlayerId,
  presentation?: MatchPresentation,
): PhaseCopy {
  const own = presentation?.[slot]?.displayName ?? (slot === 'A' ? 'Player A' : 'Player B');
  const opponentId: PlayerId = slot === 'A' ? 'B' : 'A';
  const opponent = presentation?.[opponentId]?.displayName ?? (opponentId === 'A' ? 'Player A' : 'Player B');

  if (rawPhase && typeof rawPhase === 'object' && 'awaitingPlay' in rawPhase) {
    const sub = (rawPhase as { awaitingPlay: { playerA: string; playerB: string } }).awaitingPlay;
    const ownStatus = slot === 'A' ? sub.playerA : sub.playerB;
    const opponentStatus = slot === 'A' ? sub.playerB : sub.playerA;
    const faceUp = (game as { nextEncounterFaceUpFor?: PlayerId }).nextEncounterFaceUpFor;

    if (ownStatus === 'waiting') {
      if (faceUp && faceUp !== slot && opponentStatus !== 'submitted') {
        return {
          headline: 'FORTUNE TELLER',
          detail: `${opponent} reveals their card before you choose yours.`,
          tone: 'opponent',
        };
      }
      return { headline: 'YOUR TURN', detail: 'Choose a card to play.', tone: 'you' };
    }
    if (opponentStatus === 'waiting') {
      return { headline: `${opponent.toUpperCase()}'S TURN`, detail: `${opponent} is choosing a card…`, tone: 'opponent' };
    }
    return { headline: 'RESOLVING', detail: 'Comparing influence…', tone: 'resolving' };
  }

  if (rawPhase === 'awaitingAbilityChoice') {
    const encounter = currentEncounter(game);
    const loser = encounter ? loserOwner(encounter) : null;
    if (loser === slot) {
      return { headline: 'YOUR ABILITY', detail: 'Your card lost. Choose a target.', tone: 'you' };
    }
    return { headline: 'WAITING', detail: `${opponent} is choosing an ability target.`, tone: 'opponent' };
  }

  if (rawPhase === 'awaitingOpponentResponse') {
    const encounter = currentEncounter(game);
    const loser = encounter ? loserOwner(encounter) : null;
    const opponentOfLoser: PlayerId | null = loser === 'A' ? 'B' : loser === 'B' ? 'A' : null;
    if (opponentOfLoser === slot) {
      return { headline: 'PALACE GUARD', detail: 'Discard a matching card, or decline.', tone: 'you' };
    }
    return { headline: 'WAITING', detail: `${opponent} is deciding how to respond.`, tone: 'opponent' };
  }

  if (rawPhase === 'gameOver') {
    return { headline: 'GAME OVER', detail: `${own} and ${opponent} have finished the duel.`, tone: 'over' };
  }

  return { headline: 'RESOLVING', detail: 'Preparing the next round…', tone: 'resolving' };
}
