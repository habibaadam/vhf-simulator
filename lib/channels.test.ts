import { describe, expect, it } from "vitest";
import {
  isValidChannel,
  normalizeCallsign,
  normalizeCrewCode,
  roomNameForChannel,
} from "./channels";

// Crew codes are the only privacy boundary: crews must never share a room.
describe("crew rooms", () => {
  it("puts the crew code in the room name, so crews are separate", () => {
    expect(roomNameForChannel("SEAGLASS", 16)).toBe("vhf-SEAGLASS-ch-16");
    expect(roomNameForChannel("SEAGLASS", 16)).not.toBe(roomNameForChannel("HARBOR", 16));
    expect(roomNameForChannel("SEAGLASS", 16)).not.toBe(roomNameForChannel("SEAGLASS", 17));
  });

  it("accepts 3-12 letters/numbers and uppercases them", () => {
    expect(normalizeCrewCode(" seaglass ")).toBe("SEAGLASS");
    expect(normalizeCrewCode("ab")).toBeNull();
    expect(normalizeCrewCode("a-b-c")).toBeNull();
    expect(normalizeCrewCode("")).toBeNull();
    expect(normalizeCrewCode("ABCDEFGHIJKLM")).toBeNull();
  });
});

describe("input rules", () => {
  it("validates callsigns and channels", () => {
    expect(normalizeCallsign("blue-bird")).toBe("BLUE-BIRD");
    expect(normalizeCallsign("x")).toBeNull();
    expect(isValidChannel(88)).toBe(true);
    expect(isValidChannel(89)).toBe(false);
    expect(isValidChannel(1.5)).toBe(false);
  });
});
