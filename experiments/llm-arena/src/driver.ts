import { createActor, type Actor } from 'xstate';
import { createMatchMachine, newMatchState, buildAiView, legalChoices, choiceContextFor, loserOf, type PlayerId } from '@cardia/engine';
import type { ProviderConfig } from './llm.js';
import { complete } from './llm.js';
import { buildPrompt } from './prompt.js';
import { parseIndex, validatePlayIndex, validateChoiceIndex } from './parse.js';
import { Recorder, type MoveRecord } from './recorder.js';
import type { AbilityChoice } from '@cardia/engine';

type MatchActor = Actor<ReturnType<typeof createMatchMachine>>;

export interface DriverSide {
  slot: PlayerId;
  cfg: ProviderConfig;
  name: string;
}

export interface PlayResult {
  winner: PlayerId | 'draw' | null;
  scoreA: number;
  scoreB: number;
  length: number;
  stalled: boolean;
  cardsA: string[];
  cardsB: string[];
  abilities: string[];
}

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function aiViewOf(actor: MatchActor, slot: PlayerId) {
  return buildAiView(actor.getSnapshot().context.game, slot);
}

/**
 * Ask a driver (LLM) for a legal play-card index. Retries up to `retries` times on
 * an illegal/unparseable reply. Returns the validated index or null.
 */
async function askPlayIndex(
  side: DriverSide,
  actor: MatchActor,
  gameId: number,
  turn: number,
  recorder: Recorder | null,
): Promise<{ index: number; reason: string } | null> {
  const view = aiViewOf(actor, side.slot);
  const handSize = view.game.players[side.slot].hand.length;
  const { system, user } = buildPrompt({
    view,
    phase: 'play-card',
    handSize,
    myName: side.name,
    oppName: side.slot === 'A' ? 'B' : 'A',
  });
  const reply = await complete(side.cfg, [{ role: 'system', content: system }, { role: 'user', content: user }]);
  const parsed = parseIndex(reply.content);
  const idx = validatePlayIndex(parsed, handSize);
  // Fall back to card 0 if the LLM gave an illegal/no index (never hard-stall a match).
  const chosen = idx ?? (handSize > 0 ? 0 : null);
  recorder?.append(toMove(gameId, turn, side, 'play-card', { system, user }, reply.content, parsed?.reason ?? '', idx, idx !== null, { handIndex: chosen }, actor));
  if (chosen === null) return null;
  return { index: chosen, reason: parsed?.reason ?? '' };
}

interface AbilityOutcome {
  choice: AbilityChoice | null;
  reason: string;
  reply: string;
}

async function askAbilityChoice(
  side: DriverSide,
  actor: MatchActor,
  gameId: number,
  turn: number,
  recorder: Recorder | null,
): Promise<AbilityOutcome> {
  const view = aiViewOf(actor, side.slot);
  const game = view.game;
  const current = game.encounters.length - 1;
  const ctx = choiceContextFor(game, current);
  if (!ctx) return { choice: null, reason: '', reply: '' };
  const choices = legalChoices(ctx);
  const { system, user } = buildPrompt({
    view,
    phase: 'ability-choice',
    handSize: game.players[side.slot].hand.length,
    choices,
    myName: side.name,
    oppName: side.slot === 'A' ? 'B' : 'A',
  });
  const reply = await complete(side.cfg, [{ role: 'system', content: system }, { role: 'user', content: user }]);
  const parsed = parseIndex(reply.content);
  const choice = validateChoiceIndex(parsed, choices);
  // If the LLM gave an illegal/no answer, fall back to the FIRST legal choice so the
  // game never hard-stalls (mirrors the engine's 120s legal-default timeout). This is
  // also the correct behaviour for imperfect models — an invalid pick must never freeze
  // the match.
  const chosen = choice ?? (choices.length ? choices[0] : null);
  recorder?.append(toMove(gameId, turn, side, 'ability-choice', { system, user }, reply.content, parsed?.reason ?? '', parsed?.index ?? null, choice !== null, chosen, actor));
  return { choice: chosen, reason: parsed?.reason ?? '', reply: reply.content };
}

/** Minimal adapter to the recorder's MoveRecord shape. */
function toMove(gameId: number, turn: number, side: DriverSide, phase: 'play-card' | 'ability-choice', prompt: { system: string; user: string }, reply: string, reason: string, chosenIndex: number | null, legal: boolean, action: unknown, actor: MatchActor): MoveRecord {
  return {
    kind: 'move',
    game: gameId,
    turn,
    slot: side.slot,
    model: side.cfg.model,
    provider: side.cfg.name,
    phase,
    prompt: prompt.user,
    reply,
    reason,
    chosenIndex,
    legal,
    action,
    round: actor.getSnapshot().context.game.encounters.length,
  };
}

/** A live event emitted during a match (for the monitor). */
export type LiveCallback = (ev: {
  game: number;
  turn: number;
  slot: PlayerId | null;
  model: string;
  phase: string;
  round: number;
  aCard: string;
  aValue: string;
  bCard: string;
  bValue: string;
  scoreA: number;
  scoreB: number;
  reason: string;
  reply: string;
}) => void;

/**
 * Play one full match. `onLive` (optional) receives a snapshot after each decision
 * so a live monitor can render the board + the current model's reasoning.
 */
export async function runMatch(
  seed: number,
  sideA: DriverSide,
  sideB: DriverSide,
  gameId: number,
  recorder: Recorder | null,
  onLive?: LiveCallback,
): Promise<PlayResult> {
  const actor = createActor(createMatchMachine(newMatchState(seed), seeded(seed)));
  actor.start();

  const driver = (slot: PlayerId) => (slot === 'A' ? sideA : sideB);

  const cardsA: string[] = [];
  const cardsB: string[] = [];
  const abilities: string[] = [];

  const emit = (slot: PlayerId | null, phase: string, model: string, reason: string, reply: string) => {
    const cur = actor.getSnapshot();
    const last = cur.context.game.encounters[cur.context.game.encounters.length - 1];
    const inf = (pc: { card: { value: number }; modifiers?: number[] }) =>
      pc.card.value + (pc.modifiers ?? []).reduce((x, y) => x + y, 0);
    onLive?.({
      game: gameId,
      turn,
      slot,
      model,
      phase,
      round: cur.context.game.encounters.length,
      aCard: last ? `${last.cardA.card.name}` : '—',
      aValue: last ? `${inf(last.cardA)}` : '—',
      bCard: last ? `${last.cardB.card.name}` : '—',
      bValue: last ? `${inf(last.cardB)}` : '—',
      scoreA: countSignets(cur.context.game.encounters, 'A'),
      scoreB: countSignets(cur.context.game.encounters, 'B'),
      reason,
      reply,
    });
  };

  // Track transitions by observing encounter count & phase.
  let turn = 0;
  let prevEnc = 0;
  let prevWinner: string | null = null;
  let stall = 0;

  for (let i = 0; i < 2000 && stall < 40; i++) {
    const snap = actor.getSnapshot();
    const value = snap.value;
    if (value === 'gameOver') break;

    const enc = snap.context.game.encounters;
    // A new encounter resolved: record who won its cards.
    if (enc.length > prevEnc) {
      prevEnc = enc.length;
      const s = enc[enc.length - 1];
      cardsA.push(s.cardA.card.name);
      cardsB.push(s.cardB.card.name);
      const loser = loserOf(s);
      if (loser) abilities.push(loser.card.name);
      prevWinner = s.signetHolder;
    }

    // ---- decide whose turn it is to ACT (via LLM) ----
    let acted = false;

    if (value === 'awaitingAbilityChoice') {
      // Loser is the one who chooses (for standard abilities).
      const ctx = choiceContextFor(snap.context.game, snap.context.game.encounters.length - 1);
      const chooser = ctx?.chooser;
      if (chooser) {
        const res = await askAbilityChoice(driver(chooser), actor, gameId, turn, recorder);
        if (res?.choice) {
          actor.send({ type: 'CHOOSE_TARGET', payload: res.choice });
          emit(chooser, 'ability-choice', driver(chooser).cfg.model, res.reason, res.reply);
          acted = true;
        } else {
          emit(chooser, 'ability-choice', driver(chooser).cfg.model, res?.reason ?? '', res?.reply ?? '');
        }
      }
    } else if (typeof value === 'object' && value !== null && 'awaitingPlay' in value) {
      const sub = (value as { awaitingPlay: Record<'playerA' | 'playerB', string> }).awaitingPlay;
      // Send for any waiting seat; re-read the snapshot after each send so a fresh
      // reveal doesn't get skipped (A then B within one turn, both from current state).
      for (const slot of ['A', 'B'] as PlayerId[]) {
        const fresh = actor.getSnapshot();
        if (fresh.value === 'gameOver') break;
        if (typeof fresh.value === 'object' && fresh.value !== null && 'awaitingPlay' in fresh.value) {
          const freshSub = (fresh.value as { awaitingPlay: Record<'playerA' | 'playerB', string> }).awaitingPlay;
          const mine = slot === 'A' ? freshSub.playerA : freshSub.playerB;
          if (mine === 'waiting') {
            const res = await askPlayIndex(driver(slot), actor, gameId, turn, recorder);
            if (res) {
              actor.send({ type: slot === 'A' ? 'PLAY_CARD_A' : 'PLAY_CARD_B', handIndex: res.index });
              emit(slot, 'play-card', driver(slot).cfg.model, res.reason, '');
              acted = true;
            }
          }
        } else if (fresh.value === 'awaitingAbilityChoice' || fresh.value === 'awaitingOpponentResponse') {
          break; // a reveal happened mid-seat — let the outer loop handle it next
        }
      }
    } else if (value === 'awaitingOpponentResponse') {
      // Palace Guard: the OPPONENT of the loser responds (decline = null).
      // We auto-decline (like the heuristic AI) to keep the harness moving — LLM
      // handling of palace-guard responses can be added later.
      const loser = loserOf(snap.context.game.encounters[snap.context.game.encounters.length - 1]);
      if (loser) {
        const responder: PlayerId = loser.owner === 'A' ? 'B' : 'A';
        actor.send({ type: 'RESPOND', payload: { discardsHandIndex: null } });
        acted = true;
        turn++;
      }
    }

    if (!acted) {
      stall++;
    } else {
      stall = 0;
      turn++;
    }
  }

  const final = actor.getSnapshot();
  const winner = final.value === 'gameOver' ? (final.context.game.winner ?? null) : null;
  const exhausted = final.value !== 'gameOver';
  return {
    winner,
    scoreA: countSignets(final.context.game.encounters, 'A'),
    scoreB: countSignets(final.context.game.encounters, 'B'),
    length: final.context.game.encounters.length,
    stalled: exhausted,
    cardsA,
    cardsB,
    abilities,
  };
}

function countSignets(encounters: { signetHolder: PlayerId | null; discarded?: boolean; reclaimedBy?: PlayerId; cardA: { owner: PlayerId; extraSignets?: number }; cardB: { owner: PlayerId; extraSignets?: number } }[], p: PlayerId): number {
  return encounters.reduce((t, s) => {
    if (s.reclaimedBy || s.discarded) return t;
    const won = s.signetHolder === p ? 1 : 0;
    const extra = (s.cardA.owner === p ? s.cardA.extraSignets ?? 0 : 0) + (s.cardB.owner === p ? s.cardB.extraSignets ?? 0 : 0);
    return t + won + extra;
  }, 0);
}
