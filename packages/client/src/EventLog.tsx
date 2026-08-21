import { useState } from 'react';
import type { GameEvent } from '@cardia/engine';
import type { MatchPresentation } from './store.js';

export interface EventLogProps {
  events: GameEvent[];
  presentation?: MatchPresentation;
  /** Cap how many recent rounds render (the array is kept whole in memory). */
  maxRounds?: number;
}

function ownerName(owner: 'A' | 'B', presentation?: MatchPresentation): string {
  return presentation?.[owner]?.displayName ?? (owner === 'A' ? 'Player A' : 'Player B');
}

function roundLabel(round: number): string {
  return `ROUND ${round}`;
}

function eventSentence(event: GameEvent, presentation?: MatchPresentation): string {
  switch (event.type) {
    case 'card-played':
      return `${ownerName(event.owner, presentation)} played ${event.card.name}.`;
    case 'ability-triggered':
      return event.summary;
    case 'encounter-resolved': {
      if (event.forcedTie) return 'The encounter ended in a forced tie — no signet.';
      if (event.winner) return `${ownerName(event.winner, presentation)} won the encounter.`;
      return 'The encounter was a tie — no signet.';
    }
    case 'signet-moved': {
      if (event.to === null) return 'The encounter is now tied — a signet returned to the supply.';
      const from = event.from ? `${ownerName(event.from, presentation)}` : 'the supply';
      return `1 signet moved from ${from} to ${ownerName(event.to, presentation)}.`;
    }
    case 'card-removed':
      return event.kind === 'reclaimed'
        ? `${ownerName(event.owner, presentation)} reclaimed their card; the opposing card was discarded.`
        : `${ownerName(event.owner, presentation)}'s card was discarded with its opposing card.`;
    case 'game-over':
      return event.winner === 'draw' ? 'The game is a draw.' : `${ownerName(event.winner, presentation)} wins the duel.`;
    default:
      return '';
  }
}

function InfluenceBreakdown({ event }: { event: Extract<GameEvent, { type: 'encounter-resolved' }> }) {
  const { A, B } = event.influence;
  const line = (label: string, v: { base: number; modifiers: number[]; total: number }) => {
    const mods = v.modifiers.length ? ` + ${v.modifiers.join(' + ')}` : '';
    return (
      <div className="event-why-line">
        <span className="event-why-label">{label}</span>
        <span>
          {v.base}
          {mods} = <strong>{v.total}</strong>
        </span>
      </div>
    );
  };
  return (
    <div className="event-why">
      {line('A', A)}
      {line('B', B)}
    </div>
  );
}

export function EventLog({ events, presentation, maxRounds = 20 }: EventLogProps) {
  const [expanded, setExpanded] = useState<number | null>(null);
  const [seenRounds] = useState(() => new Set<number>());

  // Group events by round, newest first, capped.
  const byRound = new Map<number, GameEvent[]>();
  for (const ev of events) {
    const round = 'round' in ev ? ev.round : 0;
    const arr = byRound.get(round) ?? [];
    arr.push(ev);
    byRound.set(round, arr);
  }
  const roundKeys = [...byRound.keys()].sort((a, b) => b - a).slice(0, maxRounds);

  if (roundKeys.length === 0) {
    return <div className="event-log-empty">No rounds played yet.</div>;
  }

  return (
    <div className="event-log" aria-label="Round history">
      {roundKeys.map((round) => {
        const roundEvents = byRound.get(round)!;
        const isNew = !seenRounds.has(round);
        seenRounds.add(round);
        return (
          <div key={round} className={`event-round ${isNew ? 'event-round-new' : ''}`}>
            <div className="event-round-head">
              <span className="event-round-label">{roundLabel(round)}</span>
              <button
                className="event-why-btn"
                onClick={() => setExpanded(expanded === round ? null : round)}
                aria-expanded={expanded === round}
              >
                {expanded === round ? 'Hide' : 'Why?'}
              </button>
            </div>
            <ul className="event-round-list">
              {roundEvents.map((ev, i) => (
                <li key={i} className="event-line">
                  {eventSentence(ev, presentation)}
                </li>
              ))}
            </ul>
            {expanded === round && (() => {
              const resolved = roundEvents.find((e): e is Extract<GameEvent, { type: 'encounter-resolved' }> => e.type === 'encounter-resolved');
              return resolved ? <InfluenceBreakdown event={resolved} /> : null;
            })()}
          </div>
        );
      })}
    </div>
  );
}