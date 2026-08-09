import { describe, expect, test, beforeEach } from 'vitest';
import { playSound, setMuted, isMuted } from '../src/sound.js';

describe('sound', () => {
  beforeEach(() => {
    localStorage.clear();
    setMuted(false);
  });

  test('setMuted persists to localStorage and isMuted reflects it', () => {
    setMuted(true);
    expect(isMuted()).toBe(true);
    expect(localStorage.getItem('cardia-muted')).toBe('true');
  });

  test('playSound is a no-op (does not throw) when muted', () => {
    setMuted(true);
    expect(() => playSound('play')).not.toThrow();
  });

  test('playSound does not throw when unmuted, even though jsdom lacks real audio playback', () => {
    setMuted(false);
    expect(() => playSound('play')).not.toThrow();
  });
});
