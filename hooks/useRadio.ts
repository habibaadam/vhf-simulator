"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Room, RoomEvent, Track } from "livekit-client";

export type RadioStatus = "idle" | "connecting" | "connected" | "error";

// Phase 1: connect to a channel's room, hear others, hold-to-talk.
// Later phases add channel switching, floor control and radio audio.
export function useRadio() {
  const roomRef = useRef<Room | null>(null);
  const [status, setStatus] = useState<RadioStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [transmitting, setTransmitting] = useState(false);
  const [participantCount, setParticipantCount] = useState(0);

  const disconnect = useCallback(async () => {
    const room = roomRef.current;
    roomRef.current = null;
    if (room) await room.disconnect(); // also stops the mic and detaches audio
    setTransmitting(false);
    setParticipantCount(0);
    setStatus("idle");
  }, []);

  // Must be called from a click handler so the browser allows audio playback.
  const join = useCallback(
    async (callsign: string, channel: number) => {
      if (roomRef.current) return;
      setStatus("connecting");
      setError(null);

      try {
        const res = await fetch(
          `/api/token?callsign=${encodeURIComponent(callsign)}&channel=${channel}`,
        );
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? "Could not get a token.");

        const room = new Room();
        roomRef.current = room;

        const updateCount = () => setParticipantCount(room.numParticipants);
        room
          .on(RoomEvent.ParticipantConnected, updateCount)
          .on(RoomEvent.ParticipantDisconnected, updateCount)
          .on(RoomEvent.TrackSubscribed, (track) => {
            if (track.kind !== Track.Kind.Audio) return;
            // Plain playback for now. Phase 3 replaces this with a Web Audio chain.
            const el = track.attach();
            el.dataset.vhf = "remote";
            document.body.appendChild(el);
          })
          .on(RoomEvent.TrackUnsubscribed, (track) => {
            track.detach().forEach((el) => el.remove());
          })
          .on(RoomEvent.Disconnected, () => {
            if (roomRef.current === room) {
              roomRef.current = null;
              setTransmitting(false);
              setParticipantCount(0);
              setStatus("idle");
            }
          });

        await room.connect(body.url, body.token);
        await room.startAudio(); // unlock playback (needs the click gesture)

        // Ask for mic permission now so the first PTT press doesn't prompt,
        // then mute straight away. The mic stays muted until PTT.
        await room.localParticipant.setMicrophoneEnabled(true);
        await room.localParticipant.setMicrophoneEnabled(false);

        updateCount();
        setStatus("connected");
      } catch (e) {
        await roomRef.current?.disconnect();
        roomRef.current = null;
        setError(e instanceof Error ? e.message : String(e));
        setStatus("error");
      }
    },
    [],
  );

  const setTalking = useCallback(async (talking: boolean) => {
    const room = roomRef.current;
    if (!room) return;
    setTransmitting(talking);
    await room.localParticipant.setMicrophoneEnabled(talking);
  }, []);

  // Leave the room if the component unmounts.
  useEffect(() => {
    return () => {
      roomRef.current?.disconnect();
      roomRef.current = null;
    };
  }, []);

  return { status, error, transmitting, participantCount, join, disconnect, setTalking };
}
