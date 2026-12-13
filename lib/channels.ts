// Marine VHF channel rules live in one place so the server (token route)
// and the client (UI) agree on what a valid channel is.

export const MIN_CHANNEL = 1;
export const MAX_CHANNEL = 88;
export const DEFAULT_CHANNEL = 16; // international distress/calling channel
export const DSC_CHANNEL = 70; // digital selective calling only: no voice

export function isValidChannel(n: number): boolean {
  return Number.isInteger(n) && n >= MIN_CHANNEL && n <= MAX_CHANNEL;
}

// A crew code groups friends into their own private set of channels. It is
// part of the room name, so two crews on "channel 16" never hear each other.
// 3-12 letters/numbers. Returns the uppercased code, or null.
export function normalizeCrewCode(raw: string): string | null {
  const upper = raw.trim().toUpperCase();
  return /^[A-Z0-9]{3,12}$/.test(upper) ? upper : null;
}

export function roomNameForChannel(crewCode: string, channel: number): string {
  return `vhf-${crewCode}-ch-${channel}`;
}

// 2-16 chars, letters/numbers/hyphens. Returns the uppercased callsign, or null.
export function normalizeCallsign(raw: string): string | null {
  const upper = raw.trim().toUpperCase();
  return /^[A-Z0-9-]{2,16}$/.test(upper) ? upper : null;
}
