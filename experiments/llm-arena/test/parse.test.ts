import { describe, expect, test } from 'vitest';
import { parseIndex, validatePlayIndex, validateChoiceIndex } from '../src/parse.js';

describe('parseIndex', () => {
  test('extracts a bracketed index', () => {
    expect(parseIndex('I will play [2].')).toEqual({ index: 2, reason: 'I will play' });
  });
  test('extracts a bare index with no reason', () => {
    expect(parseIndex('[0]')).toEqual({ index: 0, reason: '' });
  });
  test('keeps a reason line before the index', () => {
    expect(parseIndex('Surgeon is my best\n\n[3]')).toEqual({ index: 3, reason: 'Surgeon is my best' });
  });
  test('returns null when no bracket index present', () => {
    expect(parseIndex('I choose the Surgeon')).toBeNull();
  });
});

describe('validatePlayIndex', () => {
  test('accepts in-range index', () => {
    expect(validatePlayIndex({ index: 1, reason: '' }, 5)).toBe(1);
  });
  test('rejects out-of-range index', () => {
    expect(validatePlayIndex({ index: 9, reason: '' }, 5)).toBeNull();
    expect(validatePlayIndex({ index: -1, reason: '' }, 5)).toBeNull();
  });
  test('rejects null action', () => {
    expect(validatePlayIndex(null, 5)).toBeNull();
  });
});

describe('validateChoiceIndex', () => {
  const choices = [
    { type: 'ambusher' as const, faction: 'Rebellion' as const },
    { type: 'ambusher' as const, faction: 'Academy' as const },
  ];
  test('returns the legal choice at a valid index', () => {
    expect(validateChoiceIndex({ index: 1, reason: '' }, choices)).toEqual({ type: 'ambusher', faction: 'Academy' });
  });
  test('returns null on out-of-range index', () => {
    expect(validateChoiceIndex({ index: 5, reason: '' }, choices)).toBeNull();
  });
});
