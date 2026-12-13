import { randomBytes } from "node:crypto";
import { AccessToken } from "livekit-server-sdk";
import {
  isValidChannel,
  normalizeCallsign,
  normalizeCrewCode,
  roomNameForChannel,
} from "@/lib/channels";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const callsign = normalizeCallsign(searchParams.get("callsign") ?? "");
  if (!callsign) {
    return Response.json(
      { error: "Callsign must be 2-16 letters, numbers or hyphens." },
      { status: 400 },
    );
  }

  const crewCode = normalizeCrewCode(searchParams.get("code") ?? "");
  if (!crewCode) {
    return Response.json(
      { error: "Crew code must be 3-12 letters or numbers." },
      { status: 400 },
    );
  }

  const channel = Number(searchParams.get("channel"));
  if (!isValidChannel(channel)) {
    return Response.json(
      { error: "Channel must be a whole number from 1 to 88." },
      { status: 400 },
    );
  }

  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  const url = process.env.NEXT_PUBLIC_LIVEKIT_URL;
  if (!apiKey || !apiSecret || !url) {
    return Response.json(
      { error: "Server is missing LiveKit environment variables." },
      { status: 500 },
    );
  }

  // Identity must be unique per connection, otherwise LiveKit kicks the
  // older session when the same identity joins again.
  const identity = `${callsign}-${randomBytes(3).toString("hex")}`;

  const at = new AccessToken(apiKey, apiSecret, {
    identity,
    name: callsign,
    ttl: "2h",
  });
  at.addGrant({
    room: roomNameForChannel(crewCode, channel),
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
    canUpdateOwnMetadata: true, // needed later for the TX attribute
  });

  return Response.json({ token: await at.toJwt(), url });
}
