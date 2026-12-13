"use client";

import { useEffect, useState } from "react";
import { DEFAULT_CHANNEL } from "@/lib/channels";
import { useRadio } from "@/hooks/useRadio";

// Deliberately unstyled. Phase 4 builds the real radio faceplate.
export default function Home() {
  const radio = useRadio();
  const [callsign, setCallsign] = useState("");
  const { setTalking, joined } = radio;

  // Hold the spacebar to talk (desktop). Ignored while typing in an input.
  useEffect(() => {
    if (!joined) return;
    const isTyping = () => {
      const el = document.activeElement;
      return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
    };
    const down = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat || isTyping()) return;
      e.preventDefault();
      setTalking(true);
    };
    const up = (e: KeyboardEvent) => {
      if (e.code !== "Space" || isTyping()) return;
      e.preventDefault();
      setTalking(false);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [joined, setTalking]);

  if (!joined) {
    return (
      <main style={{ padding: 24, fontFamily: "sans-serif" }}>
        <h1>VHF Simulator</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            radio.join(callsign);
          }}
        >
          <input
            value={callsign}
            onChange={(e) => setCallsign(e.target.value)}
            placeholder="Callsign"
            maxLength={16}
            autoFocus
          />{" "}
          <button type="submit">Join</button>
        </form>
      </main>
    );
  }

  // The one status line the LCD will show in phase 4.
  let statusLine = "RX";
  if (radio.dscOnly) statusLine = "DSC ONLY";
  else if (radio.denied) statusLine = "CHANNEL BUSY";
  else if (radio.transmitting) statusLine = radio.totWarning ? "TX - TIME-OUT SOON" : "TX";
  else if (radio.busyBy) statusLine = `BUSY ${radio.busyBy}`;

  const connected = radio.status === "connected";
  const canTalk = connected && !radio.dscOnly;

  return (
    <main style={{ padding: 24, fontFamily: "sans-serif" }}>
      <h1>Channel {radio.channel}</h1>
      <p>
        <button onClick={() => radio.stepChannel(-1)}>-</button>{" "}
        <button onClick={() => radio.stepChannel(1)}>+</button>{" "}
        <button onClick={() => radio.changeChannel(DEFAULT_CHANNEL)}>16</button>
      </p>
      <p>
        <strong>{radio.status === "connecting" ? "TUNING..." : statusLine}</strong>
        {connected && ` · ${radio.participantCount} on channel`}
      </p>
      {radio.error && <p style={{ color: "crimson" }}>{radio.error}</p>}
      <button
        disabled={!canTalk}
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
          setTalking(true);
        }}
        onPointerUp={() => setTalking(false)}
        onPointerCancel={() => setTalking(false)}
        onPointerLeave={() => setTalking(false)}
        onContextMenu={(e) => e.preventDefault()}
      >
        {radio.dscOnly ? "NO VOICE" : "HOLD TO TALK"}
      </button>
      <p>
        <label>
          Volume{" "}
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={radio.volume}
            onChange={(e) => radio.setVolume(Number(e.target.value))}
          />
        </label>{" "}
        <label>
          Squelch{" "}
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={radio.squelch}
            onChange={(e) => radio.setSquelch(Number(e.target.value))}
          />
        </label>
      </p>
      <p>
        <button onClick={radio.leave}>Leave</button>
      </p>
    </main>
  );
}
