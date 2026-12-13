// Floor control: who is allowed to transmit. Pure functions only (no LiveKit,
// no browser APIs, no clock reads) so every rule can be unit tested.
//
// How it works: a transmitting radio sets two LiveKit participant attributes,
// tx="1" and txStart=<ms timestamp>. Everyone in the room sees them. These
// functions turn those attributes into decisions.

export const TOT_LIMIT_MS = 60_000; // time-out timer: auto-release
export const TOT_WARNING_MS = 50_000; // warn on the display

export type Talker = {
  identity: string; // unique per connection
  name: string; // callsign, for display
  txStart: number; // ms timestamp when they keyed up
};

type ParticipantLike = {
  identity: string;
  name?: string;
  attributes?: Record<string, string>;
};

// Returns a Talker if this participant is currently transmitting, else null.
export function parseTalker(p: ParticipantLike): Talker | null {
  if (p.attributes?.tx !== "1") return null;
  const txStart = Number(p.attributes.txStart);
  if (!Number.isFinite(txStart)) return null; // malformed: ignore, don't lock the channel
  return { identity: p.identity, name: p.name || p.identity, txStart };
}

// Earlier txStart wins. On a tie the lower identity string wins.
export function compareTalkers(a: Talker, b: Talker): number {
  if (a.txStart !== b.txStart) return a.txStart - b.txStart;
  if (a.identity === b.identity) return 0;
  return a.identity < b.identity ? -1 : 1;
}

// Who currently holds the floor (null if nobody is transmitting).
export function floorHolder(talkers: Talker[]): Talker | null {
  if (talkers.length === 0) return null;
  return talkers.reduce((best, t) => (compareTalkers(t, best) < 0 ? t : best));
}

// Can I start transmitting? Not if anyone else already is.
export function isChannelBusy(others: Talker[]): boolean {
  return others.length > 0;
}

// I'm transmitting and other talkers exist: do I have to back off?
// Every radio runs this on the same data, so they all agree on one winner.
export function shouldYield(me: Talker, others: Talker[]): boolean {
  const holder = floorHolder([me, ...others]);
  return holder !== null && holder.identity !== me.identity;
}

export type TotState = "ok" | "warning" | "expired";

export function totState(startMs: number, nowMs: number): TotState {
  const elapsed = nowMs - startMs;
  if (elapsed >= TOT_LIMIT_MS) return "expired";
  if (elapsed >= TOT_WARNING_MS) return "warning";
  return "ok";
}
