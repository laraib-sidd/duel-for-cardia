import { loadMatchups } from './matchups.js';
import { runMatch } from './driver.js';
import { Recorder } from './recorder.js';
import { LiveMonitor } from './monitor.js';
import type { PlayerId } from '@cardia/engine';
import { appendFileSync } from 'node:fs';

function parseArgs(argv: string[]): { games: number; pilot: boolean } {
  let games = 100;
  let pilot = false;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--games') games = parseInt(argv[i + 1] ?? '100', 10);
    if (argv[i] === '--pilot') pilot = true;
  }
  return { games, pilot };
}

interface Agg {
  winsA: number;
  winsB: number;
  draws: number;
  stalls: number;
  lengths: number[];
  perCardWin: Map<string, { played: number; won: number }>;
  perAbility: Map<string, number>;
  illegalMoves: number;
  totalMoves: number;
}

async function main() {
  const { games, pilot } = parseArgs(process.argv.slice(2));
  const n = pilot ? Math.min(games, 10) : games;
  const matchups = loadMatchups();
  const outDir = process.env.LLM_ARENA_OUT_DIR ?? 'data';
  const agg: Agg = {
    winsA: 0, winsB: 0, draws: 0, stalls: 0, lengths: [],
    perCardWin: new Map(), perAbility: new Map(), illegalMoves: 0, totalMoves: 0,
  };

  for (const mu of matchups) {
    const rec = new Recorder(`${outDir}/${mu.name.replace(/[^a-z0-9]+/gi, '_')}.jsonl`);
    const monitor = new LiveMonitor();
    monitor.start(parseInt(process.env.LLM_ARENA_MONITOR_PORT ?? '3903', 10));
    console.log(`\n▸ Matchup: ${mu.name} — ${n} games`);
    for (let g = 0; g < n; g++) {
      const seed = 1000 + g;
      const res = await runMatch(seed, { slot: 'A', cfg: mu.sideA, name: mu.sideA.name }, { slot: 'B', cfg: mu.sideB, name: mu.sideB.name }, g, rec, (ev) => {
        monitor.record({ type: 'move', ...ev });
      });
      monitor.record({
        type: 'game-over',
        game: g,
        winner: res.winner,
        scoreA: res.scoreA,
        scoreB: res.scoreB,
        length: res.length,
        stalled: res.stalled,
        tallyGames: agg.winsA + agg.winsB + agg.draws + agg.stalls,
        winsA: agg.winsA,
        winsB: agg.winsB,
        draws: agg.draws,
        stalls: agg.stalls,
      });
      if (res.winner === 'A') agg.winsA++;
      else if (res.winner === 'B') agg.winsB++;
      else if (res.winner === 'draw') agg.draws++;
      if (res.stalled) agg.stalls++;
      agg.lengths.push(res.length);

      // Per-card: attribution of a win to a player's played cards (simplified: winner's cards all count as "won plays").
      const winnerCards = res.winner === 'A' ? res.cardsA : res.winner === 'B' ? res.cardsB : [];
      for (const c of winnerCards) {
        const e = agg.perCardWin.get(c) ?? { played: 0, won: 0 };
        e.played++;
        // Simple proxy: count the card as "won" if it's on the winning side this game.
        e.won++;
        agg.perCardWin.set(c, e);
      }
      for (const a of res.abilities) {
        agg.perAbility.set(a, (agg.perAbility.get(a) ?? 0) + 1);
      }

      if (res.stalled || (g % 25 === 0)) {
        console.log(`  [game ${g + 1}/${n}] winner=${res.winner ?? 'stall'}  A:${res.scoreA} B:${res.scoreB}  len=${res.length}`);
      }
    }
    rec.append({ kind: 'summary', matchup: mu.name, games: n, ...summarize(agg) } as never);
  }

  // Aggregate report
  const total = agg.winsA + agg.winsB + agg.draws + agg.stalls;
  const avgLen = agg.lengths.length ? (agg.lengths.reduce((a, b) => a + b, 0) / agg.lengths.length).toFixed(1) : '—';
  const report = [
    '\n═══════════ AGGREGATE REPORT ═══════════',
    `Games:        ${total}`,
    `A wins:       ${agg.winsA} (${agg.winsA ? (100 * agg.winsA / total).toFixed(1) : '0'}%)`,
    `B wins:       ${agg.winsB} (${agg.winsB ? (100 * agg.winsB / total).toFixed(1) : '0'}%)`,
    `Draws:        ${agg.draws}`,
    `Stalls:       ${agg.stalls}`,
    `Avg length:   ${avgLen}`,
    '',
    `Top played/winning cards (A or B side):`,
    ...[...agg.perCardWin.entries()].sort((a, b) => b[1].played - a[1].played).slice(0, 12).map(([c, e]) => `   ${c}: played ${e.played}`),
    '',
    `Abilities triggered:`,
    ...[...agg.perAbility.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([c, n2]) => `   ${c}: ${n2}`),
    '═════════════════════════════════════════',
  ].join('\n');
  console.log(report);
  appendFileSync(`${outDir}/_report.txt`, report + '\n', 'utf8');
  console.log(`\nSaved JSONL + report to ${outDir}/`);
}

function summarize(a: Agg) {
  return {
    winsA: a.winsA,
    winsB: a.winsB,
    draws: a.draws,
    stalls: a.stalls,
    avgLength: a.lengths.length ? a.lengths.reduce((x, y) => x + y, 0) / a.lengths.length : null,
  };
}

main().catch((e) => {
  console.error('Arena failed:', e);
  process.exit(1);
});
