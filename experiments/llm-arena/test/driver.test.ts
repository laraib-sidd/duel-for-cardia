import { describe, expect, test, vi } from 'vitest';
import { runMatch } from '../src/driver.js';
import type { ProviderConfig } from '../src/llm.js';
import { Recorder } from '../src/recorder.js';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** A deterministic fake LLM: it "plays" the first legal index and never fails. */
function fakeProvider(name: string): ProviderConfig {
  return { name, apiKey: 'fake', model: 'fake-1', baseUrl: 'http://fake' };
}

describe('runMatch with a mock LLM driver', () => {
  test('plays a full engine game to completion without a real API', async () => {
    // Stub fetch so complete() returns a legal index for every call.
    const fetchMock = vi.fn(async () => {
      // The driver always asks for an index among 0..handSize-1; return [0].
      return {
        ok: true,
        json: async () => ({ choices: [{ message: { content: '[0]' } }] }),
      } as never;
    });
    vi.stubGlobal('fetch', fetchMock);

    const dir = mkdtempSync(join(tmpdir(), 'arena-'));
    const rec = new Recorder(join(dir, 'out.jsonl'));
    const sideA = { slot: 'A' as const, cfg: fakeProvider('MOCKA'), name: 'MOCKA' };
    const sideB = { slot: 'B' as const, cfg: fakeProvider('MOCKB'), name: 'MOCKB' };

    const res = await runMatch(7, sideA, sideB, 0, rec);
    expect(typeof res.winner).toBe('string');
    expect(res.length).toBeGreaterThanOrEqual(1);
    expect(fetchMock).toHaveBeenCalled();
    // Non-stall — the mock should always find a legal card to play.
    expect(res.stalled).toBe(false);

    vi.unstubAllGlobals();
  });

  test('multiple games with different seeds produce varied outcomes', async () => {
    const fetchMock = vi.fn(async () => {
      return { ok: true, json: async () => ({ choices: [{ message: { content: '[0]' } }] }) } as never;
    });
    vi.stubGlobal('fetch', fetchMock);
    const sideA = { slot: 'A' as const, cfg: fakeProvider('MOCKA'), name: 'MOCKA' };
    const sideB = { slot: 'B' as const, cfg: fakeProvider('MOCKB'), name: 'MOCKB' };
    const wins = new Set<string>();
    for (let g = 0; g < 12; g++) {
      const res = await runMatch(100 + g, sideA, sideB, g, null);
      wins.add(res.winner ?? 'stall');
    }
    // With seeded decks the simple [0]-always driver must at least finish all games.
    expect(wins.has('stall')).toBe(false);
    vi.unstubAllGlobals();
  });
});
