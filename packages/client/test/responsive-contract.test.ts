import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Static contract for the mobile/responsive layer. We can't resize the jsdom
 * viewport, so we assert the CSS rules that GUARANTEE mobile playability exist
 * (mirroring the approach in the web-card-game-ui skill). Actual pixel behavior
 * is verified in the live browser at 390x844.
 */
const cssPath = resolve(dirname(fileURLToPath(import.meta.url)), '../src/styles.css');
const css = readFileSync(cssPath, 'utf8');

describe('responsive contract', () => {
  it('defines a 720px breakpoint that tightens the board and cards', () => {
    expect(css).toMatch(/@media \(max-width: 720px\)/);
    expect(css).toMatch(/\.board\s*\{[^}]*max-width:\s*100%/);
  });

  it('defines a 480px breakpoint with scrollable hands', () => {
    expect(css).toMatch(/@media \(max-width: 480px\)/);
    expect(css).toMatch(/\.your-hand[^}]*overflow-x:\s*auto/);
    expect(css).toMatch(/\.opponent-hand[^}]*overflow-x:\s*auto/);
  });

  it('keeps primary action buttons full-width on small screens', () => {
    expect(css).toMatch(/\.home-primary\s*\{[^}]*width:\s*100%/);
    expect(css).toMatch(/\.newduel-start\s*\{[^}]*width:\s*100%/);
  });

  it('respects prefers-reduced-motion', () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
  });
});
