import type { Rect } from './flip.js';

let pendingOrigin: Rect | null = null;

export function setPendingFlipOrigin(rect: Rect): void {
  pendingOrigin = rect;
}

/** Read-and-clear — the consumer (PlayArea) takes ownership exactly once per encounter. */
export function takePendingFlipOrigin(): Rect | null {
  const r = pendingOrigin;
  pendingOrigin = null;
  return r;
}
