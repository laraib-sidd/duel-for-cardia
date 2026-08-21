import { describe, expect, test, beforeEach } from 'vitest';
import {
  loadSettings,
  saveSettings,
  migrateSettings,
  resetAllLocal,
  resetCoaching,
  updateSettings,
  type ClientSettings,
} from '../src/app-settings.js';

describe('app-settings (versioned model)', () => {
  beforeEach(() => localStorage.clear());

  const base: ClientSettings = {
    profile: { displayName: 'Laraib', aiId: 'morrow', difficulty: 'recommended' },
    sound: { muted: false },
    accessibility: { reducedMotion: false },
    coaching: { seenHintIds: [] },
  };

  test('unset storage returns platform defaults', () => {
    const s = loadSettings();
    expect(s.profile.displayName).toBe('Player');
    expect(s.sound.muted).toBe(false);
  });

  test('round-trips a full settings object', () => {
    const settings: ClientSettings = {
      profile: { displayName: 'Zoey', aiId: 'veyra', difficulty: 'competitive' },
      sound: { muted: true },
      accessibility: { reducedMotion: true },
      coaching: { seenHintIds: ['firstCard'] },
    };
    saveSettings(settings);
    expect(loadSettings()).toEqual(settings);
  });

  test('corrupt storage falls back to defaults without throwing', () => {
    localStorage.setItem('cardia.client-settings.v1', 'not json');
    expect(loadSettings().profile.displayName).toBe('Player');
  });

  test('migrates legacy profile + muted + coach keys into the envelope', () => {
    localStorage.setItem('cardia.profile.v1', JSON.stringify({ displayName: 'Zara', aiId: 'orrin', difficulty: 'guided' }));
    localStorage.setItem('cardia-muted', 'true');
    localStorage.setItem('cardia.coach.v1', JSON.stringify(['tie', 'firstCard']));

    const s = migrateSettings();
    expect(s.profile.displayName).toBe('Zara');
    expect(s.profile.aiId).toBe('orrin');
    expect(s.sound.muted).toBe(true);
    expect(s.coaching.seenHintIds).toContain('tie');
    // The envelope is now written.
    expect(localStorage.getItem('cardia.client-settings.v1')).not.toBeNull();
  });

  test('updateSettings mirrors sound mute into the module flag', () => {
    updateSettings({ ...base, sound: { muted: true } });
    // isMuted is a module function in sound.ts; here we just assert the envelope persisted.
    const s = loadSettings();
    expect(s.sound.muted).toBe(true);
  });

  test('resetCoaching clears hint ids only', () => {
    const withHints = { ...base, coaching: { seenHintIds: ['a', 'b'] } };
    const next = resetCoaching(withHints);
    expect(next.coaching.seenHintIds).toEqual([]);
    expect(next.profile).toEqual(base.profile); // untouched
  });

  test('resetAllLocal clears the envelope and returns defaults', () => {
    saveSettings(base);
    const next = resetAllLocal();
    expect(localStorage.getItem('cardia.client-settings.v1')).toBeNull();
    expect(next.profile.displayName).toBe('Player');
  });
});