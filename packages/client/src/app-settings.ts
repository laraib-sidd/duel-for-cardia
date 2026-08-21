import { loadProfile, saveProfile, type Difficulty, type PlayerProfile } from './profile.js';
import { setMuted } from './sound.js';

/**
 * Versioned client settings — the single source of truth for device-local
 * persistence. Migrates the older scatters keys (cardia.profile.*, cardia-muted,
 * cardia.coach.*) into one envelope on first load.
 *
 * Stored under `cardia.client-settings.v1`. Reads are non-fatal: corrupt or
 * missing data falls back to the platform defaults derived from the platform
 * (`prefers-reduced-motion`) and safe profile defaults.
 */

export interface ClientSettings {
  profile: PlayerProfile;
  sound: { muted: boolean };
  accessibility: { reducedMotion: boolean };
  coaching: { seenHintIds: string[] };
}

const STORAGE_KEY = 'cardia.client-settings.v1';

/** Legacy keys we migrate from, in case a device has an old install. */
const LEGACY = {
  profile: 'cardia.profile.v1',
  muted: 'cardia-muted',
  coach: 'cardia.coach.v1',
};

function platformPrefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function defaultSettings(): ClientSettings {
  return {
    profile: { displayName: 'Player', aiId: 'morrow', difficulty: 'recommended' },
    sound: { muted: false },
    accessibility: { reducedMotion: platformPrefersReducedMotion() },
    coaching: { seenHintIds: [] },
  };
}

export function loadSettings(): ClientSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const stored = raw ? (JSON.parse(raw) as Partial<ClientSettings>) : null;
    const base = defaultSettings();
    if (!stored) return base;
    const profile = stored.profile && typeof (stored.profile as PlayerProfile).displayName === 'string'
      ? (stored.profile as PlayerProfile)
      : base.profile;
    return {
      profile,
      sound: { muted: stored.sound?.muted ?? base.sound.muted },
      accessibility: { reducedMotion: stored.accessibility?.reducedMotion ?? base.accessibility.reducedMotion },
      coaching: { seenHintIds: Array.isArray(stored.coaching?.seenHintIds) ? stored.coaching!.seenHintIds : [] },
    };
  } catch {
    return defaultSettings();
  }
}

export function saveSettings(s: ClientSettings): void {
  const toPersist: ClientSettings = {
    profile: s.profile,
    sound: { muted: s.sound.muted },
    accessibility: { reducedMotion: s.accessibility.reducedMotion },
    coaching: { seenHintIds: [...s.coaching.seenHintIds] },
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(toPersist));
  } catch {
    /* private mode / quota — non-fatal */
  }
}

/**
 * First-run migration: if the new envelope is absent but legacy keys exist,
 * fold them in, persist the envelope, and hand back the merged settings.
 * Returns the (possibly migrated) settings.
 */
export function migrateSettings(): ClientSettings {
  if (localStorage.getItem(STORAGE_KEY)) return loadSettings();
  const legacyProfile = loadProfile();
  const seen: string[] = (() => {
    try {
      const raw = localStorage.getItem(LEGACY.coach);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as unknown;
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  })();
  const settings: ClientSettings = {
    profile: legacyProfile ?? { displayName: 'Player', aiId: 'morrow', difficulty: 'recommended' },
    sound: { muted: localStorage.getItem(LEGACY.muted) === 'true' },
    accessibility: { reducedMotion: platformPrefersReducedMotion() },
    coaching: { seenHintIds: seen },
  };
  saveSettings(settings);
  saveProfile(settings.profile);
  setMuted(settings.sound.muted);
  return settings;
}

/** Update the stored profile inside the envelope and mirror to the legacy key. */
export function setProfileInSettings(s: ClientSettings, profile: PlayerProfile): ClientSettings {
  const next: ClientSettings = { ...s, profile };
  saveSettings(next);
  saveProfile(profile);
  return next;
}

/** Run any first-run migration and return the resulting settings. */
export function migrateAndLoad(): ClientSettings {
  return migrateSettings();
}

/** Load settings from memory (no migration — used by the App initial state). */
export function settingsFromMemory(): ClientSettings {
  return loadSettings();
}

/** Persist an updated settings object (writes the envelope + mirrors sound/profile). */
export function updateSettings(s: ClientSettings): ClientSettings {
  saveSettings(s);
  setMuted(s.sound.muted);
  saveProfile(s.profile);
  return s;
}

/** Clear the seen-coaching-hint ids only. */
export function resetCoaching(s: ClientSettings): ClientSettings {
  const next: ClientSettings = { ...s, coaching: { seenHintIds: [] } };
  saveSettings(next);
  return next;
}

/** Clear all local data (envelope + legacy keys) and return platform defaults. */
export function resetAllLocal(): ClientSettings {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LEGACY.profile);
    localStorage.removeItem(LEGACY.muted);
    localStorage.removeItem(LEGACY.coach);
  } catch {
    /* non-fatal */
  }
  return defaultSettings();
}

