"use client";

import { useRef } from "react";
import { DEFAULT_CHANNEL, MAX_CHANNEL, MIN_CHANNEL } from "@/lib/channels";

type Props = {
  channel: number;
  onChange: (channel: number) => void; // absolute; the hook debounces the connection
};

const PIXELS_PER_CHANNEL = 10;

const keyClass =
  "flex min-h-[46px] items-center justify-center rounded-[10px] border border-[#a8a291] bg-[#f3efe4] text-[#2b2a27] active:translate-y-[2px]";
const keyShadow = { boxShadow: "0 2px 0 #a8a291" };

// Channel dial (drag up/down or arrow keys) with previous / 16 / next keys.
export function ChannelControl({ channel, onChange }: Props) {
  const drag = useRef<{ y: number; start: number } | null>(null);
  const clamp = (n: number) => Math.min(MAX_CHANNEL, Math.max(MIN_CHANNEL, n));

  return (
    <div className="flex flex-col items-center gap-[10px]">
      <div
        role="slider"
        tabIndex={0}
        aria-label="Channel"
        aria-valuemin={MIN_CHANNEL}
        aria-valuemax={MAX_CHANNEL}
        aria-valuenow={channel}
        aria-valuetext={`Channel ${channel}`}
        className="dial relative select-none rounded-full"
        style={{
          touchAction: "none",
          background: "repeating-conic-gradient(from 0deg,#55534d 0 3deg,#2f2e2a 3deg 6deg)",
          boxShadow: "0 4px 0 #8f8a7a, 0 10px 16px rgba(40,35,20,.4)",
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { y: e.clientY, start: channel };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          onChange(clamp(d.start + Math.round((d.y - e.clientY) / PIXELS_PER_CHANNEL)));
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp" || e.key === "ArrowRight") onChange(clamp(channel + 1));
          else if (e.key === "ArrowDown" || e.key === "ArrowLeft") onChange(clamp(channel - 1));
          else return;
          e.preventDefault();
        }}
      >
        <span
          className="absolute inset-[16px] rounded-full"
          style={{
            background: "linear-gradient(145deg,#4d4c47,#25241f)",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,.15)",
          }}
        />
        <span
          className="absolute inset-0"
          style={{ transform: `rotate(${(channel - 1) * 12}deg)` }}
        >
          <span className="absolute left-1/2 top-[18px] -ml-[2.5px] h-[22px] w-[5px] rounded-sm bg-[#f1ede2]" />
        </span>
        <span className="absolute inset-0 flex items-center justify-center text-[17px] font-bold tracking-[.2em] text-[#cfcabb]">
          CH
        </span>
      </div>

      <div className="grid w-full grid-cols-3 gap-2">
        <button
          type="button"
          aria-label="Channel down"
          className={keyClass}
          style={keyShadow}
          onClick={() => onChange(clamp(channel - 1))}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 6l-6 6 6 6" />
          </svg>
        </button>
        <button
          type="button"
          aria-label="Jump to channel 16"
          className={`${keyClass} font-mono text-[20px] font-extrabold text-[#1f6b43]`}
          style={keyShadow}
          onClick={() => onChange(DEFAULT_CHANNEL)}
        >
          16
        </button>
        <button
          type="button"
          aria-label="Channel up"
          className={keyClass}
          style={keyShadow}
          onClick={() => onChange(clamp(channel + 1))}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 6l6 6-6 6" />
          </svg>
        </button>
      </div>
    </div>
  );
}
