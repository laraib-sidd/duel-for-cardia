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
    const faceUp = (game as { nextEncounterFaceUpFor?: PlayerId }).nextEncounterFaceUpFor;
    if (ownStatus === 'waiting') {
      // Fortune Teller: the flagged opponent must reveal (play) their card first.
      if (faceUp && faceUp !== slot && opponentStatus !== 'submitted') {
        return "Fortune Teller: your opponent reveals their card face-up before you play.";
      }
      return 'Choose a card to play.';
    }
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
