"use client";

import { useEffect, useState } from "react";
import type { RadioApi } from "@/hooks/useRadio";
import { ChannelControl } from "./ChannelControl";
import { Knob } from "./Knob";
import { LcdDisplay, type LcdStatusKind } from "./LcdDisplay";
import { PttButton } from "./PttButton";

type Props = {
  radio: RadioApi;
  callsign: string;
  crewCode: string;
};

// The radio faceplate. All behaviour lives in useRadio; this lays it out.
export function Radio({ radio, callsign, crewCode }: Props) {
  const { setTalking } = radio;
  const [copied, setCopied] = useState<"idle" | "ok" | "fail">("idle");

  // Hold the spacebar to talk (desktop). Ignored while typing in an input.
  useEffect(() => {
    const typing = () => {
      const el = document.activeElement;
      return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
    };
    const down = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat || typing()) return;
      e.preventDefault();
      setTalking(true);
    };
    const up = (e: KeyboardEvent) => {
      if (e.code !== "Space" || typing()) return;
      e.preventDefault();
      setTalking(false);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [setTalking]);

  const connected = radio.status === "connected";

  let status = "RX";
  let kind: LcdStatusKind = "rx";
  if (radio.status === "connecting") {
    status = "TUNING...";
    kind = "off";
  } else if (radio.status === "error") {
    status = "NO SIGNAL";
    kind = "off";
  } else if (radio.dscOnly) {
    status = "DSC ONLY";
    kind = "off";
  } else if (radio.denied) {
    status = "CHANNEL BUSY";
    kind = "busy";
  } else if (radio.transmitting) {
    status = radio.totWarning ? "TX  TIME-OUT SOON" : "TX";
    kind = radio.totWarning ? "warn" : "tx";
  } else if (radio.busyBy) {
    status = `BUSY ${radio.busyBy}`;
    kind = "busy";
  }

  const ledColor = radio.transmitting
    ? "#d8362d"
    : radio.busyBy || radio.denied
      ? "#b9770e"
      : connected && !radio.dscOnly
        ? "#1f8a52"
        : "#7d7a70";

  const copyInvite = async () => {
    const url = `${window.location.origin}/?code=${encodeURIComponent(crewCode)}&ch=${radio.channel}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied("ok");
    } catch {
      setCopied("fail");
    }
    setTimeout(() => setCopied("idle"), 2000);
  };

  return (
    <main className="flex min-h-[100dvh] justify-center md:items-center md:py-3">
      <div
        className="flex min-h-[100dvh] w-full max-w-[420px] flex-col gap-[14px] px-4 pb-3 pt-4 md:min-h-0 md:rounded-[36px]"
        style={{
          background: "linear-gradient(180deg,#e9e4d8 0%,#ddd7c8 100%)",
          boxShadow: "0 30px 60px rgba(0,0,0,.45)",
        }}
      >
        <div className="flex h-6 items-center justify-between">
          <span className="text-[20px] font-bold tracking-[.18em]">VHF MARINE</span>
          <span className="flex items-center gap-2 text-[15px] font-semibold tracking-[.14em] text-[#4a4842]">
            {radio.transmitting ? "TX" : "RX"}
            <span
              className="h-[11px] w-[11px] rounded-full"
              style={{ background: ledColor, boxShadow: "inset 0 0 0 1px rgba(0,0,0,.3)" }}
            />
          </span>
        </div>

        <LcdDisplay
          callsign={callsign}
          onChannelCount={radio.participantCount}
          channel={radio.channel}
          status={status}
          statusKind={kind}
          volume={Math.round(radio.volume * 10)}
          squelch={Math.round(radio.squelch * 10)}
        />

        <div className="grid grid-cols-[96px_minmax(0,1fr)] items-center gap-2">
          <div className="flex flex-col items-center gap-4">
            <Knob
              label="VOL"
              value={Math.round(radio.volume * 10)}
              onChange={(v) => radio.setVolume(v / 10)}
            />
            <Knob
              label="SQL"
              value={Math.round(radio.squelch * 10)}
              onChange={(v) => radio.setSquelch(v / 10)}
            />
          </div>
          <ChannelControl channel={radio.channel} onChange={radio.changeChannel} />
        </div>

        <div className="flex flex-1 items-center">
          <PttButton
            transmitting={radio.transmitting}
            denied={radio.denied}
            dscOnly={radio.dscOnly}
            disabled={!connected || radio.dscOnly}
            onPress={() => setTalking(true)}
            onRelease={() => setTalking(false)}
          />
        </div>

        <div className="flex min-h-[44px] items-center justify-between gap-2 text-[14px] text-[#55534c]">
          {radio.error ? (
            <span role="alert" className="font-semibold text-[#9a2a22]">
              {radio.error}
            </span>
          ) : (
            <span className="hidden [@media(hover:hover)]:inline">Hold SPACE to talk</span>
          )}
          <span className="ml-auto flex items-center">
            <button
              type="button"
              onClick={copyInvite}
              className="min-h-[44px] px-3 text-[14px] font-bold tracking-[.16em]"
            >
              {copied === "ok" ? "LINK COPIED" : copied === "fail" ? "COPY FAILED" : "INVITE"}
            </button>
            <button
              type="button"
              onClick={radio.leave}
              className="min-h-[44px] px-3 text-[14px] font-bold tracking-[.16em]"
            >
              POWER OFF
            </button>
          </span>
        </div>
      </div>
    </main>
  );
}
