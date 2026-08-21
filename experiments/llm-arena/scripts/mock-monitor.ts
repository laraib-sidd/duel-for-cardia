// Dev smoke: run a few mock games with the monitor so you can open
// http://localhost:3903/monitor.html and watch it live — no API key needed.
// Run: node --experimental-strip-types scripts/mock-monitor.ts
import { LiveMonitor } from '../src/monitor.js';
import { runMatch } from '../src/driver.js';
import type { ProviderConfig } from '../src/llm.js';

const cfg = (n: string): ProviderConfig => ({ name: n, apiKey: 'mock', model: 'mock', baseUrl: 'http://mock' });

// Stub fetch so complete() returns a legal index.
(globalThis as { fetch: typeof fetch }).fetch = async () => {
  return { ok: true, json: async () => ({ choices: [{ message: { content: '[0]' } }] }) } as never;
};

const monitor = new LiveMonitor();
monitor.start(3903);

(async () => {
  for (let g = 0; g < 5; g++) {
    const res = await runMatch(
      1000 + g,
      { slot: 'A', cfg: cfg('MOCK-A'), name: 'MOCK-A' },
      { slot: 'B', cfg: cfg('MOCK-B'), name: 'MOCK-B' },
      g,
      null,
      (ev) => monitor.record({ type: 'move', ...ev }),
    );
    monitor.record({ type: 'game-over', game: g, winner: res.winner, scoreA: res.scoreA, scoreB: res.scoreB, length: res.length, stalled: res.stalled });
    console.log(`mock game ${g + 1}: winner=${res.winner} A:${res.scoreA} B:${res.scoreB}`);
  }
  console.log('Done 5 mock games. Server stays up on port 3903 — open the monitor.');
})().catch((e) => console.error(e));

setInterval(() => {}, 1000);
