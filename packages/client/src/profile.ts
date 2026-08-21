export type Difficulty = 'guided' | 'recommended' | 'competitive';

export interface AiIdentity {
  id: string;
  name: string;
  epithet: string;
  blurb: string;
  accent: 'rebellion' | 'academy' | 'guild' | 'dynasty';
}

export interface PlayerProfile {
  displayName: string;
  aiId: string;
  difficulty: Difficulty;
}

export const MAX_NAME_LENGTH = 18;
export const DEFAULT_NAME = 'Player';
const STORAGE_KEY = 'cardia.profile.v1';

export const AI_ROSTER: AiIdentity[] = [
  { id: 'morrow', name: 'Morrow', epithet: 'The Archivist', blurb: 'Patient. Plays for signets and rarely gambles.', accent: 'academy' },
  { id: 'veyra', name: 'Veyra', epithet: 'The Firebrand', blurb: 'Aggressive. Contests every encounter she can win.', accent: 'rebellion' },
  { id: 'orrin', name: 'Orrin', epithet: 'The Alchemist', blurb: 'Unpredictable. Hunts strange ability combinations.', accent: 'dynasty' },
];

export function aiById(id: string): AiIdentity {
  return AI_ROSTER.find((a) => a.id === id) ?? AI_ROSTER[0];
}

/** Trim, collapse inner whitespace, clamp to MAX_NAME_LENGTH. Empty -> DEFAULT_NAME. */
export function sanitizeName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME_LENGTH);
  return cleaned.length > 0 ? cleaned : DEFAULT_NAME;
}

export function loadProfile(): PlayerProfile | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    if (typeof parsed.displayName !== 'string') return null;
    return {
      displayName: sanitizeName(parsed.displayName),
      aiId: typeof parsed.aiId === 'string' ? parsed.aiId : AI_ROSTER[0].id,
      difficulty:
        parsed.difficulty === 'guided' || parsed.difficulty === 'competitive'
          ? parsed.difficulty
          : 'recommended',
    };
  } catch {
    return null;
  }
}

export function saveProfile(p: PlayerProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    /* non-fatal: private mode / quota */
  }
}

/** Merge partial updates into the stored profile and return the new value. */
export function updateProfile(p: PlayerProfile): PlayerProfile {
  saveProfile(p);
  return p;
}