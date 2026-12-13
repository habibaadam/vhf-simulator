import { DSC_CHANNEL } from "@/lib/channels";

export type LcdStatusKind = "rx" | "tx" | "warn" | "busy" | "off";

type Props = {
  callsign: string;
  onChannelCount: number;
  channel: number;
  status: string;
  statusKind: LcdStatusKind;
  volume: number;
  squelch: number;
};

// Short names for the two channels with a fixed job.
function channelName(channel: number): string {
  if (channel === 16) return "DISTRESS\nSAFETY\nCALLING";
  if (channel === DSC_CHANNEL) return "DIGITAL\nCALLING";
  return "";
}

function Segments({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center gap-[6px] text-[11px] font-bold tracking-[.08em]">
      <span className="w-[26px]">{label}</span>
      <span className="flex flex-1 gap-[2px]" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => (
          <span
            key={i}
            className="h-[10px] flex-1"
            style={{ background: i < value ? "#7ee2a0" : "rgba(126,226,160,.18)" }}
          />
        ))}
      </span>
    </div>
  );
}

// The green LCD: callsign, channel, who is on, status and the two levels.
export function LcdDisplay({
  callsign,
  onChannelCount,
  channel,
  status,
  statusKind,
  volume,
  squelch,
}: Props) {
  const inverse = statusKind === "tx" || statusKind === "warn";
  return (
    <div
      className="rounded-xl p-[9px]"
      style={{
        background: "#2b2a27",
        boxShadow: "inset 0 2px 5px rgba(0,0,0,.6), 0 1px 0 rgba(255,255,255,.7)",
      }}
    >
      <div
        className="rounded-md px-4 py-[14px] font-mono text-[#7ee2a0]"
        style={{
          background: "linear-gradient(180deg,#112419,#0c1b12)",
          boxShadow: "inset 0 0 0 1px rgba(126,226,160,.14)",
        }}
      >
        <div className="flex justify-between text-[13px] font-bold tracking-[.08em] text-[#5dbb82]">
          <span>{callsign}</span>
          <span>{onChannelCount} ON CH</span>
        </div>

        <div className="mt-[6px] grid grid-cols-[minmax(0,1fr)_112px] items-end gap-[10px]">
          <div className="flex items-end gap-2">
            <span
              className="lcd-digits font-extrabold leading-[.86] tracking-[-.05em]"
              aria-label={`Channel ${channel}`}
            >
              {String(channel).padStart(2, "0")}
            </span>
            <span className="pb-1 text-[13px] font-bold tracking-[.1em] text-[#5dbb82]">CH</span>
          </div>
          <div className="flex flex-col gap-[7px] pb-[2px]">
            <div className="min-h-[30px] whitespace-pre-line text-right text-[11px] font-bold leading-[1.35] tracking-[.08em] text-[#5dbb82]">
              {channelName(channel)}
            </div>
            <Segments label="VOL" value={volume} />
            <Segments label="SQL" value={squelch} />
          </div>
        </div>

        <div
          role="status"
          className={`mt-3 border-2 border-[#7ee2a0] px-3 py-[7px] text-[19px] font-extrabold tracking-[.06em] ${
            statusKind === "warn" ? "lcd-blink" : ""
          }`}
          style={
            inverse
              ? { background: "#7ee2a0", color: "#0c1b12" }
              : { background: "transparent", color: "#7ee2a0" }
          }
        >
          {status}
        </div>
      </div>
    </div>
  );
}
