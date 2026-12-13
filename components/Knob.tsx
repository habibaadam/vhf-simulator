"use client";

import { useRef } from "react";

type Props = {
  label: string; // printed under the knob, also its accessible name
  value: number; // 0..10
  onChange: (value: number) => void;
};

const MAX = 10;
const PIXELS_PER_STEP = 12;

// Volume / squelch knob. Drag up or down to turn, tap to step up (wrapping
// back to 0), or use the arrow keys. Exposed as a slider for screen readers.
export function Knob({ label, value, onChange }: Props) {
  const drag = useRef<{ y: number; start: number; moved: boolean } | null>(null);
  const clamp = (v: number) => Math.min(MAX, Math.max(0, v));

  return (
    <div className="flex flex-col items-center gap-1">
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={MAX}
        aria-valuenow={value}
        className="relative h-[72px] w-[72px] rounded-full select-none"
        style={{
          touchAction: "none",
          background: "linear-gradient(145deg,#4a4945,#26251f)",
          boxShadow: "0 3px 0 #9b9686, 0 7px 12px rgba(40,35,20,.35)",
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { y: e.clientY, start: value, moved: false };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const dy = d.y - e.clientY;
          if (Math.abs(dy) > 4) d.moved = true;
          onChange(clamp(d.start + Math.round(dy / PIXELS_PER_STEP)));
        }}
        onPointerUp={() => {
          const d = drag.current;
          drag.current = null;
          if (d && !d.moved) onChange(value >= MAX ? 0 : value + 1);
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp" || e.key === "ArrowRight") onChange(clamp(value + 1));
          else if (e.key === "ArrowDown" || e.key === "ArrowLeft") onChange(clamp(value - 1));
          else return;
          e.preventDefault();
        }}
      >
        <span
          className="absolute inset-0"
          style={{ transform: `rotate(${-135 + value * 27}deg)` }}
        >
          <span className="absolute left-1/2 top-[6px] -ml-[2px] h-[18px] w-[4px] rounded-sm bg-[#f1ede2]" />
        </span>
      </div>
      <span className="text-[15px] font-bold tracking-[.18em]">{label}</span>
    </div>
  );
}
