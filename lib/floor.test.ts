import { describe, expect, it } from "vitest";
import {
  TOT_LIMIT_MS,
  TOT_WARNING_MS,
  floorHolder,
  isChannelBusy,
  parseTalker,
  shouldYield,
  totState,
  type Talker,
} from "./floor";

const talker = (identity: string, txStart: number): Talker => ({
  identity,
  name: identity,
  txStart,
});

describe("parseTalker", () => {
  it("reads a transmitting participant", () => {
    const t = parseTalker({
      identity: "A-1",
      name: "A",
      attributes: { tx: "1", txStart: "1000" },
    });
    expect(t).toEqual({ identity: "A-1", name: "A", txStart: 1000 });
  });

  it("ignores participants who are not transmitting or have bad data", () => {
    expect(parseTalker({ identity: "A", attributes: {} })).toBeNull();
    expect(parseTalker({ identity: "A" })).toBeNull();
    expect(parseTalker({ identity: "A", attributes: { tx: "1" } })).toBeNull();
    expect(
      parseTalker({ identity: "A", attributes: { tx: "1", txStart: "soon" } }),
    ).toBeNull();
  });
});

describe("busy detection", () => {
  it("is free when nobody else transmits and busy when someone does", () => {
    expect(isChannelBusy([])).toBe(false);
    expect(isChannelBusy([talker("B", 1)])).toBe(true);
  });
});

describe("collision handling", () => {
  it("the earlier txStart wins", () => {
    const me = talker("A", 2000);
    const other = talker("B", 1000);
    expect(shouldYield(me, [other])).toBe(true);
    expect(shouldYield(other, [me])).toBe(false);
  });

  it("on a tie the lower identity wins", () => {
    const a = talker("ALPHA-1", 1000);
    const b = talker("BRAVO-1", 1000);
    expect(shouldYield(a, [b])).toBe(false);
    expect(shouldYield(b, [a])).toBe(true);
  });

  it("resolves to exactly one transmitter among many", () => {
    const all = [talker("C", 5), talker("A", 5), talker("B", 7)];
    const winners = all.filter((me) =>
      !shouldYield(me, all.filter((t) => t !== me)),
    );
    expect(winners).toHaveLength(1);
    expect(floorHolder(all)?.identity).toBe("A");
  });

  it("does not yield when alone", () => {
    expect(shouldYield(talker("A", 1), [])).toBe(false);
  });
});

describe("time-out timer", () => {
  it("is ok, then warns at 50s, then expires at 60s", () => {
    expect(totState(0, TOT_WARNING_MS - 1)).toBe("ok");
    expect(totState(0, TOT_WARNING_MS)).toBe("warning");
    expect(totState(0, TOT_LIMIT_MS - 1)).toBe("warning");
    expect(totState(0, TOT_LIMIT_MS)).toBe("expired");
  });
});
