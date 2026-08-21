import { describe, expect, test } from 'vitest';
import { computeFlipTransform } from '../src/animation/flip.js';

describe('computeFlipTransform', () => {
  test('computes translate offset when positions differ', () => {
    const first = { top: 400, left: 100, width: 50, height: 70 };
    const last = { top: 200, left: 300, width: 50, height: 70 };
    const t = computeFlipTransform(first, last);
    expect(t.dx).toBe(-200); // first.left - last.left
    expect(t.dy).toBe(200); // first.top - last.top
    expect(t.sx).toBe(1);
    expect(t.sy).toBe(1);
  });

  test('computes scale ratio when sizes differ', () => {
    const first = { top: 0, left: 0, width: 100, height: 140 };
    const last = { top: 0, left: 0, width: 180, height: 220 };
    const t = computeFlipTransform(first, last);
    expect(t.sx).toBeCloseTo(100 / 180);
    expect(t.sy).toBeCloseTo(140 / 220);
  });
});
