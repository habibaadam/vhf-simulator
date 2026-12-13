"use client";

import { useEffect, useState } from "react";
import {
  DEFAULT_CHANNEL,
  isValidChannel,
  normalizeCallsign,
  normalizeCrewCode,
} from "@/lib/channels";

type Props = {
  busy: boolean; // connecting
  serverError: string | null;
  // Called from the click, so the browser lets us start audio.
  onJoin: (callsign: string, crewCode: string, channel: number) => void;
};

const STORE_CALLSIGN = "vhf:callsign";
const STORE_CODE = "vhf:crew";

const labelClass = "text-[13px] font-bold tracking-[.18em] text-[#5dbb82]";
const inputClass =
  "w-full border-0 border-b-2 border-[#5dbb82] bg-transparent py-1 font-mono text-[26px] font-extrabold uppercase tracking-[.06em] text-[#7ee2a0] placeholder:text-[#7ee2a0]/35 focus-visible:border-[#7ee2a0] focus-visible:outline-[#7ee2a0]";

// "Power on": the same radio body, with the callsign and crew code typed on
// the LCD. Pressing POWER ON is the click that unlocks audio.
export function JoinScreen({ busy, serverError, onJoin }: Props) {
  const [callsign, setCallsign] = useState("");
  const [code, setCode] = useState("");
  const [channel, setChannel] = useState(DEFAULT_CHANNEL);
  const [errors, setErrors] = useState<{ callsign?: string; code?: string }>({});

  // Fill from an invite link (?code=SEAGLASS&ch=72) or from last time.
  // Done after mount because the server render can't know either.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ch = Number(params.get("ch"));
    /* eslint-disable react-hooks/set-state-in-effect */
    setCallsign(localStorage.getItem(STORE_CALLSIGN) ?? "");
    setCode(params.get("code") ?? localStorage.getItem(STORE_CODE) ?? "");
    if (isValidChannel(ch)) setChannel(ch);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const cs = normalizeCallsign(callsign);
    const cc = normalizeCrewCode(code);
    const next = {
      callsign: cs ? undefined : "Use 2-16 letters, numbers or hyphens.",
      code: cc ? undefined : "Use 3-12 letters or numbers.",
    };
    setErrors(next);
    if (!cs || !cc) return;
    localStorage.setItem(STORE_CALLSIGN, cs);
    localStorage.setItem(STORE_CODE, cc);
    onJoin(cs, cc, channel);
  };

  return (
    <main className="flex min-h-[100dvh] justify-center md:items-center md:py-3">
      <form
        onSubmit={submit}
        noValidate
        className="flex min-h-[100dvh] w-full max-w-[420px] flex-col gap-[18px] px-4 pb-4 pt-4 md:min-h-0 md:rounded-[36px]"
        style={{
          background: "linear-gradient(180deg,#e9e4d8 0%,#ddd7c8 100%)",
          boxShadow: "0 30px 60px rgba(0,0,0,.45)",
        }}
      >
        <span className="text-[20px] font-bold leading-6 tracking-[.18em]">VHF MARINE</span>

        <div
          className="rounded-xl p-[9px]"
          style={{
            background: "#2b2a27",
            boxShadow: "inset 0 2px 5px rgba(0,0,0,.6), 0 1px 0 rgba(255,255,255,.7)",
          }}
        >
          <div
            className="flex flex-col gap-5 rounded-md px-4 py-5 font-mono"
            style={{
              background: "linear-gradient(180deg,#112419,#0c1b12)",
              boxShadow: "inset 0 0 0 1px rgba(126,226,160,.14)",
            }}
          >
            <div className="text-[13px] font-bold tracking-[.08em] text-[#5dbb82]">
              POWER ON
              {channel !== DEFAULT_CHANNEL && ` · OPENS ON CH ${channel}`}
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="callsign" className={labelClass}>
                CALLSIGN
              </label>
              <input
                id="callsign"
                className={inputClass}
                value={callsign}
                onChange={(e) => setCallsign(e.target.value)}
                maxLength={16}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                placeholder="HALCYON"
                aria-describedby="callsign-help"
                aria-invalid={!!errors.callsign}
              />
              <p
                id="callsign-help"
                className={`min-h-[18px] text-[12px] font-bold tracking-[.04em] ${
                  errors.callsign ? "text-[#ff9b8f]" : "text-[#5dbb82]"
                }`}
              >
                {errors.callsign ?? "Your name on the air."}
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="crew" className={labelClass}>
                CREW CODE
              </label>
              <input
                id="crew"
                className={inputClass}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                maxLength={12}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                placeholder="SEAGLASS"
                aria-describedby="crew-help"
                aria-invalid={!!errors.code}
              />
              <p
                id="crew-help"
                className={`min-h-[18px] text-[12px] font-bold tracking-[.04em] ${
                  errors.code ? "text-[#ff9b8f]" : "text-[#5dbb82]"
                }`}
              >
                {errors.code ?? "Share it with friends. Same code, same channels."}
              </p>
            </div>
          </div>
        </div>

        {serverError && (
          <p role="alert" className="text-[15px] font-semibold text-[#9a2a22]">
            {serverError}
          </p>
        )}

        <div className="flex flex-1 items-end">
          <button
            type="submit"
            disabled={busy}
            className="flex h-[132px] w-full select-none flex-col items-center justify-center gap-[6px] rounded-[30px] text-[#f1ede2] transition-transform active:translate-y-[5px] disabled:opacity-60"
            style={{
              border: "2px solid #1a1916",
              background:
                "repeating-linear-gradient(90deg,rgba(255,255,255,.06) 0 2px,transparent 2px 11px),linear-gradient(180deg,#4a4945,#2a2925)",
              boxShadow:
                "inset 0 1px 0 rgba(255,255,255,.14), 0 6px 0 #8f8a7a, 0 14px 20px rgba(40,35,20,.4)",
            }}
          >
            <span className="text-[34px] font-bold leading-none tracking-[.16em]">
              {busy ? "TUNING..." : "POWER ON"}
            </span>
            <span className="text-[15px] font-semibold tracking-[.16em] opacity-80">
              {busy ? "PLEASE WAIT" : "AND ALLOW THE MICROPHONE"}
            </span>
          </button>
        </div>
      </form>
    </main>
  );
}
