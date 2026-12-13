"use client";

import { useState } from "react";
import { JoinScreen } from "@/components/JoinScreen";
import { Radio } from "@/components/Radio";
import { useRadio } from "@/hooks/useRadio";

export default function Home() {
  const radio = useRadio();
  const [session, setSession] = useState({ callsign: "", crewCode: "" });

  if (!radio.joined) {
    return (
      <JoinScreen
        busy={radio.status === "connecting"}
        serverError={radio.error}
        onJoin={(callsign, crewCode, channel) => {
          setSession({ callsign, crewCode });
          radio.join(callsign, crewCode, channel);
        }}
      />
    );
  }

  return <Radio radio={radio} callsign={session.callsign} crewCode={session.crewCode} />;
}
