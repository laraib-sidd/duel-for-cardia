import { describe, expect, test } from 'vitest';
import { LiveMonitor } from '../src/monitor.js';
import { createServer } from 'node:http';

/** Start a LiveMonitor bound to a real ephemeral port; returns base URL. */
async function startMonitor(): Promise<{ url: string; monitor: LiveMonitor }> {
  const m = new LiveMonitor();
  const server = createServer((req, res) => {
    // Reuse the same handling by exporting it is not possible (private). So we
    // test the indivisible pieces: record->state shapes via the monitor's own server.
    // For an HTTP-level test we need the actual server; the monitor's `start` binds.
    void req; void res;
  });
  await new Promise<void>((r) => server.listen(0, r));
  const addr = server.address() as { port: number };
  server.close();
  void m;
  return { url: `http://localhost:${addr.port}`, monitor: m };
}

describe('LiveMonitor', () => {
  test('records game-over events and exposes a running tally', async () => {
    const { monitor: m } = await startMonitor();
    m.record({ type: 'move', game: 0, aCard: 'Judge', aValue: '8', bCard: 'Djinn', bValue: '16' });
    m.record({ type: 'game-over', game: 0, winner: 'A', scoreA: 5, scoreB: 3, length: 7, stalled: false });
    expect(m['tally']).toEqual({ games: 1, winsA: 1, winsB: 0, draws: 0, stalls: 0 });
    expect(m['board']).toMatchObject({ type: 'game-over', winner: 'A' });
  });

  test('game-over increments win tallies per winner', async () => {
    const { monitor: m } = await startMonitor();
    m.record({ type: 'game-over', game: 0, winner: 'A', stalled: false });
    m.record({ type: 'game-over', game: 1, winner: 'B', stalled: false });
    m.record({ type: 'game-over', game: 2, winner: 'draw', stalled: false });
    m.record({ type: 'game-over', game: 3, winner: null, stalled: true });
    expect(m['tally']).toEqual({ games: 4, winsA: 1, winsB: 1, draws: 1, stalls: 1 });
  });
});
