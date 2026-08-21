import { describe, expect, test, beforeEach } from 'vitest';
import {
  sanitizeName,
  loadProfile,
  saveProfile,
  aiById,
  AI_ROSTER,
  DEFAULT_NAME,
  MAX_NAME_LENGTH,
} from '../src/profile.js';

describe('sanitizeName', () => {
  test('trims and collapses whitespace', () => {
    expect(sanitizeName('  Laraib   Siddiqui ')).toBe('Laraib Siddiqui');
  });
  test('empty or whitespace-only falls back to the default', () => {
    expect(sanitizeName('   ')).toBe(DEFAULT_NAME);
    expect(sanitizeName('')).toBe(DEFAULT_NAME);
  });
  test('clamps to MAX_NAME_LENGTH characters', () => {
    expect(sanitizeName('X'.repeat(40))).toHaveLength(MAX_NAME_LENGTH);
  });
});

describe('profile persistence', () => {
  beforeEach(() => localStorage.clear());

  test('loadProfile returns null on first run', () => {
    expect(loadProfile()).toBeNull();
  });

  test('a saved profile round-trips exactly', () => {
    saveProfile({ displayName: 'Laraib', aiId: 'veyra', difficulty: 'competitive' });
    expect(loadProfile()).toEqual({ displayName: 'Laraib', aiId: 'veyra', difficulty: 'competitive' });
  });

  test('corrupt storage is treated as first run, not a crash', () => {
    localStorage.setItem('cardia.profile.v1', '{not json');
    expect(loadProfile()).toBeNull();
  });

  test('an unknown aiId falls back to the first roster entry', () => {
    expect(aiById('does-not-exist')).toBe(AI_ROSTER[0]);
  });

  test('an unknown difficulty string defaults to recommended', () => {
    localStorage.setItem('cardia.profile.v1', JSON.stringify({ displayName: 'X', aiId: 'morrow', difficulty: 'ludicrous' }));
    expect(loadProfile()?.difficulty).toBe('recommended');
  });

  test('the roster is complete with three distinct identities', () => {
    expect(AI_ROSTER).toHaveLength(3);
    for (const ai of AI_ROSTER) {
      expect(ai.name).toBeTruthy();
      expect(ai.epithet).toBeTruthy();
      expect(ai.blurb).toBeTruthy();
    }
  });
});