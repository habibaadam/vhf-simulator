// Marine VHF channel rules live in one place so the server (token route)
// and the client (UI) agree on what a valid channel is.

export const MIN_CHANNEL = 1;
export const MAX_CHANNEL = 88;
export const DEFAULT_CHANNEL = 16; // international distress/calling channel
export const DSC_CHANNEL = 70; // digital selective calling only: no voice

export function isValidChannel(n: number): boolean {
  return Number.isInteger(n) && n >= MIN_CHANNEL && n <= MAX_CHANNEL;
}

export function roomNameForChannel(channel: number): string {
  return `vhf-ch-${channel}`;
}

// 2-16 chars, letters/numbers/hyphens. Returns the uppercased callsign, or null.
export function normalizeCallsign(raw: string): string | null {
  const upper = raw.trim().toUpperCase();
  return /^[A-Z0-9-]{2,16}$/.test(upper) ? upper : null;
}
