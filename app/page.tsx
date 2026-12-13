"use client";

import { useState } from "react";
import { DEFAULT_CHANNEL } from "@/lib/channels";
import { useRadio } from "@/hooks/useRadio";

// Phase 1: deliberately unstyled. Phase 4 builds the real radio faceplate.
export default function Home() {
  const radio = useRadio();
  const [callsign, setCallsign] = useState("");

  if (radio.status !== "connected") {
    return (
      <main style={{ padding: 24, fontFamily: "sans-serif" }}>
        <h1>VHF Simulator</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            radio.join(callsign, DEFAULT_CHANNEL);
          }}
        >
          <input
            value={callsign}
            onChange={(e) => setCallsign(e.target.value)}
            placeholder="Callsign"
            maxLength={16}
            autoFocus
          />{" "}
          <button type="submit" disabled={radio.status === "connecting"}>
            {radio.status === "connecting" ? "Joining..." : "Join"}
          </button>
        </form>
        {radio.error && <p style={{ color: "crimson" }}>{radio.error}</p>}
      </main>
    );
  }

  return (
    <main style={{ padding: 24, fontFamily: "sans-serif" }}>
      <h1>Channel {DEFAULT_CHANNEL}</h1>
      <p>
        {radio.participantCount} on channel ·{" "}
        {radio.transmitting ? "TX" : "RX"}
      </p>
      <button
        style={{
          width: 200,
          height: 200,
          borderRadius: "50%",
          fontSize: 24,
          touchAction: "none",
          userSelect: "none",
          background: radio.transmitting ? "crimson" : "#ddd",
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          radio.setTalking(true);
        }}
        onPointerUp={() => radio.setTalking(false)}
        onPointerCancel={() => radio.setTalking(false)}
        onContextMenu={(e) => e.preventDefault()}
      >
        HOLD TO TALK
      </button>
      <p>
        <button onClick={radio.disconnect}>Leave</button>
      </p>
    </main>
  );
}
