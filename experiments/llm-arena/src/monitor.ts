import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';

/**
 * Live monitor: a tiny zero-dependency SSE server the harness pushes per-move
 * updates to. A browser page (monitor.html) subscribes and renders the live
 * board, the current model's reasoning, the running score, and progress.
 *
 * This is NOT a database — it's a live view. Full history is still JSONL.
 */

export type LiveEvent = {
  type: 'move' | 'game-over' | 'progress';
  ts?: number;
  winner?: unknown;
  stalled?: boolean;
  [k: string]: unknown;
};

const __dirname = dirname(fileURLToPath(import.meta.url));
// The HTML lives beside the source (src/) and beside the compiled output (dist/src/).
function resolveHtml(): string {
  for (const dir of [__dirname, resolve(__dirname, '../../src')]) {
    const candidate = resolve(dir, 'monitor.html');
    try {
      if (readFileSync(candidate, 'utf8')) return candidate;
    } catch {
      /* try next */
    }
  }
  throw new Error('monitor.html not found');
}
const HTML = readFileSync(resolveHtml(), 'utf8');

export class LiveMonitor {
  private clients = new Set<import('node:http').ServerResponse>();
  private latest: LiveEvent | null = null;
  private readonly ring: LiveEvent[] = [];
  private readonly cap = 500;
  private tally = { games: 0, winsA: 0, winsB: 0, draws: 0, stalls: 0 };
  /** Most recent full game summary for the board. */
  private board: Record<string, unknown> = {};
  private lastError = '';

  /** Harness calls this on every move/game so connected browsers see it live. */
  record(ev: LiveEvent): void {
    ev.ts = Date.now();
    this.latest = ev;
    this.ring.push(ev);
    if (this.ring.length > this.cap) this.ring.shift();
    if (ev.type === 'game-over') {
      this.tally.games++;
      const w = ev.winner as string;
      if (w === 'A') this.tally.winsA++;
      else if (w === 'B') this.tally.winsB++;
      else if (w === 'draw') this.tally.draws++;
      if (ev.stalled) this.tally.stalls++;
      this.board = ev;
    }
    if (ev.type === 'move') this.board = ev;
    this.broadcast(ev);
  }

  setBoard(b: Record<string, unknown>): void {
    this.board = { ...this.board, ...b };
  }

  private broadcast(ev: LiveEvent): void {
    for (const res of this.clients) {
      try {
        res.write(`data: ${JSON.stringify(ev)}\n\n`);
      } catch {
        /* client gone */
      }
    }
  }

  /** HTTP handler: serves the HTML page, the SSE stream, or a JSON snapshot. */
  private handle = (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => {
    const url = (req.url ?? '/').split('?')[0];
    if (url === '/' || url === '/monitor.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(HTML);
      return;
    }
    if (url === '/events') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      });
      res.write(': connected\n\n');
      if (this.latest) res.write(`data: ${JSON.stringify(this.latest)}\n\n`);
      this.clients.add(res);
      req.on('close', () => this.clients.delete(res));
      return;
    }
    if (url === '/state') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ tally: this.tally, latest: this.latest, board: this.board, error: this.lastError }));
      return;
    }
    res.writeHead(404).end();
  };

  start(port: number): void {
    createServer(this.handle).listen(port, () => {
      // eslint-disable-next-line no-console
      console.log(`\tMonitor: http://localhost:${port}/monitor.html`);
    });
  }
}
