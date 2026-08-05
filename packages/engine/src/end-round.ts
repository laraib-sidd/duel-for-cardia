import type { GameState, PlayerId, PlayerState } from './types.js';

function drawOne(player: PlayerState): PlayerState {
  const drawn = player.deck.slice(0, 1);
  return { ...player, hand: [...player.hand, ...drawn], deck: player.deck.slice(1) };
}

/**
 * Phase 3: each player draws exactly 1 card from their own deck (no reshuffling
 * the discard pile; an empty deck just means no draw, never a loss).
 */
export function endRound(state: GameState): GameState {
  const players = {} as Record<PlayerId, PlayerState>;

  for (const id of ['A', 'B'] as const) {
    players[id] = drawOne(state.players[id]);
  }

  return { ...state, players };
}
