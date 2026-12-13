"use client";

import { useRef } from "react";

type Props = {
  transmitting: boolean;
  denied: boolean; // pressed while the channel was busy
  disabled: boolean; // channel 70, or not connected
  dscOnly: boolean;
  onPress: () => void;
  onRelease: () => void;
};

// The big talk bar. Pointer events cover mouse, pen and touch; a press that
// is cancelled or slides off counts as a release. Selection, the long-press
// menu and scrolling are all suppressed so a thumb can hold it.
export function PttButton({ transmitting, denied, disabled, dscOnly, onPress, onRelease }: Props) {
  const held = useRef(false);

  const release = () => {
    if (!held.current) return;
    held.current = false;
    onRelease();
  };

  const label = dscOnly
    ? "NO VOICE"
    : transmitting
      ? "ON AIR"
      : denied
        ? "CHANNEL BUSY"
        : "PUSH TO TALK";
  const sub = dscOnly
    ? "CHANNEL 70 IS DIGITAL CALLING ONLY"
    : transmitting
      ? "RELEASE TO LISTEN"
      : "HOLD";

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label="Push to talk. Hold to transmit."
      className="ptt-bar relative flex w-full select-none flex-col items-center justify-center gap-[6px] rounded-[30px] disabled:opacity-45"
      style={{
        touchAction: "none",
        WebkitTouchCallout: "none",
        WebkitUserSelect: "none",
        color: transmitting ? "#fff" : "#f1ede2",
        border: transmitting ? "2px solid #ff7a6e" : "2px solid #1a1916",
        background: transmitting
          ? "linear-gradient(180deg,#d8362d,#a8231c)"
          : "repeating-linear-gradient(90deg,rgba(255,255,255,.06) 0 2px,transparent 2px 11px),linear-gradient(180deg,#4a4945,#2a2925)",
        transform: transmitting ? "translateY(5px)" : "none",
        transition: "transform 60ms, box-shadow 60ms",
        boxShadow: transmitting
          ? "inset 0 4px 12px rgba(0,0,0,.35), 0 1px 0 #5c0f0b, 0 0 0 3px rgba(216,54,45,.3), 0 0 40px rgba(216,54,45,.45)"
          : "inset 0 1px 0 rgba(255,255,255,.14), 0 6px 0 #8f8a7a, 0 14px 20px rgba(40,35,20,.4)",
      }}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        held.current = true;
        onPress();
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerLeave={release}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="text-[36px] font-bold leading-none tracking-[.16em]">{label}</span>
      <span className="text-[15px] font-semibold tracking-[.16em] opacity-80">{sub}</span>
    </button>
  );
}
