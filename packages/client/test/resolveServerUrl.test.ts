import { describe, expect, test } from 'vitest';
import { resolveServerUrl } from '../src/resolveServerUrl.js';

describe('resolveServerUrl', () => {
  test('defaults to the page\'s own hostname, not a hardcoded localhost', () => {
    // Otherwise a friend loading the client from your machine's IP would have their
    // browser try to connect to THEIR OWN localhost, which never works.
    expect(resolveServerUrl('192.168.1.42', undefined)).toBe('ws://192.168.1.42:2567');
  });

  test('still works for the common local-dev case', () => {
    expect(resolveServerUrl('localhost', undefined)).toBe('ws://localhost:2567');
  });

  test('an explicit VITE_SERVER_URL override always wins', () => {
    expect(resolveServerUrl('192.168.1.42', 'wss://cardia.example.com')).toBe('wss://cardia.example.com');
  });
});
