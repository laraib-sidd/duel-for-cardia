/**
 * Defaults to whatever hostname served the page, not a hardcoded "localhost" —
 * a friend loading the client from your machine's IP/hostname needs their
 * WebSocket connection to point back at YOUR machine, not their own.
 */
export function resolveServerUrl(pageHostname: string, envOverride: string | undefined): string {
  return envOverride ?? `ws://${pageHostname}:2567`;
}
