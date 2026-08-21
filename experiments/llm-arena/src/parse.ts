import type { AbilityChoice } from '@cardia/engine';

export interface ParsedAction {
  index: number;
  reason: string;
}

const INDEX_RE = /\[(\d+)\]/;

/** Extract the bracketed index and any preceding reason line(s) from an LLM reply. */
export function parseIndex(text: string): ParsedAction | null {
  const m = INDEX_RE.exec(text);
  if (!m) return null;
  const index = parseInt(m[1], 10);
  // Reason = everything before the bracket index, trimmed.
  const reason = text.slice(0, m.index).trim().replace(/\n+/g, ' ');
  return { index, reason };
}

/**
 * Normalize and validate: if an index falls within bounds return it, else null.
 * The caller passes the legal array length so we never trust the LLM blindly.
 */
export function validatePlayIndex(action: ParsedAction | null, handSize: number): number | null {
  if (!action) return null;
  if (Number.isInteger(action.index) && action.index >= 0 && action.index < handSize) return action.index;
  return null;
}

/** Validate an ability choice index against the engine's legal list. Returns the choice or null. */
export function validateChoiceIndex(action: ParsedAction | null, choices: AbilityChoice[]): AbilityChoice | null {
  if (!action) return null;
  if (Number.isInteger(action.index) && action.index >= 0 && action.index < choices.length) return choices[action.index];
  return null;
}
