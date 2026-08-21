import type { GameState, PlayerId } from './types.js';

/**
 * Total signets held by a player: 1 per encounter won, plus any Treasurer
 * extraSignets on their cards. A Swamp Guardian-reclaimed encounter (one side
 * pulled back to hand, the other discarded) is excluded entirely — neither
 * card is still "in play" once that happens.
 */
export function countSignets(state: GameState, player: PlayerId): number {
  return state.encounters.reduce((total, slot) => {
    if (slot.reclaimedBy || slot.discarded) return total;
    const wonThisEncounter = slot.signetHolder === player ? 1 : 0;
    const extraA = slot.cardA.owner === player ? slot.cardA.extraSignets ?? 0 : 0;
    const extraB = slot.cardB.owner === player ? slot.cardB.extraSignets ?? 0 : 0;
    return total + wonThisEncounter + extraA + extraB;
  }, 0);
}

/**
 * Phase 3 check: 5+ signets wins, but a tie at 5+ each keeps the game going
 * until one player pulls strictly ahead (per the rulebook).
 */
export function checkEndOfRoundWin(state: GameState): GameState {
  const signetsA = countSignets(state, 'A');
  const signetsB = countSignets(state, 'B');

  if (signetsA >= 5 && signetsA > signetsB) return { ...state, winner: 'A' };
  if (signetsB >= 5 && signetsB > signetsA) return { ...state, winner: 'B' };
  return state;
}

/**
 * Phase 1 check: run before cards are chosen. An empty hand means that player
 * can't play, so their opponent wins immediately — except if BOTH hands are
 * empty, in which case whoever has more signets wins, or it's a draw if tied.
 */
export function checkPhase1Win(state: GameState): GameState {
  const aCanPlay = state.players.A.hand.length > 0;
  const bCanPlay = state.players.B.hand.length > 0;

  if (aCanPlay && bCanPlay) return state;

  if (!aCanPlay && !bCanPlay) {
    const signetsA = countSignets(state, 'A');
    const signetsB = countSignets(state, 'B');
    if (signetsA === signetsB) return { ...state, winner: 'draw' };
    return { ...state, winner: signetsA > signetsB ? 'A' : 'B' };
  }

  return { ...state, winner: aCanPlay ? 'A' : 'B' };
}
