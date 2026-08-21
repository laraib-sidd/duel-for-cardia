import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export interface MoveRecord {
  kind: 'move';
  game: number;
  turn: number;
  slot: 'A' | 'B';
  model: string;
  provider: string;
  phase: 'play-card' | 'ability-choice';
  prompt: string;
  reply: string;
  reason: string;
  chosenIndex: number | null;
  legal: boolean;
  action?: unknown;
  round: number;
}

export interface GameRecord {
  kind: 'game';
  game: number;
  matchup: string;
  seed: number;
  modelA: string;
  modelB: string;
  winner: 'A' | 'B' | 'draw' | null;
  scoreA: number;
  scoreB: number;
  length: number;
  stalled: boolean;
  cardsPlayedA: string[];
  cardsPlayedB: string[];
  abilitiesTriggered: string[];
}

/**
 * JSONL recorder — appends one JSON object per line. Safe to reopen across
 * games; each write is a single append so a crash loses at most one line.
 */
export class Recorder {
  private readonly path: string;

  constructor(path: string) {
    this.path = path;
    mkdirSync(dirname(path), { recursive: true });
  }

  append(record: MoveRecord | GameRecord): void {
    appendFileSync(this.path, JSON.stringify(record) + '\n', 'utf8');
  }
}
