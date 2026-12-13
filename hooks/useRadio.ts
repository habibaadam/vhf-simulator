"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Room, RoomEvent, Track } from "livekit-client";
import {
  DEFAULT_CHANNEL,
  DSC_CHANNEL,
  MAX_CHANNEL,
  MIN_CHANNEL,
} from "@/lib/channels";
import {
  floorHolder,
  isChannelBusy,
  parseTalker,
  shouldYield,
  totState,
  type Talker,
} from "@/lib/floor";

export type RadioStatus = "idle" | "connecting" | "connected" | "error";

const CHANNEL_DEBOUNCE_MS = 400;

export function useRadio() {
  const roomRef = useRef<Room | null>(null);
  const callsignRef = useRef("");
  const attemptRef = useRef(0); // bumped on every connect/leave to cancel stale attempts
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const channelRef = useRef(DEFAULT_CHANNEL);

  // Transmit bookkeeping (refs: read inside event handlers and timers).
  const wantTalkRef = useRef(false); // is the user holding PTT right now?
  const txRef = useRef<Talker | null>(null); // my own talker record while keyed up
  const totTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [joined, setJoined] = useState(false);
  const [status, setStatus] = useState<RadioStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [channel, setChannel] = useState(DEFAULT_CHANNEL);
  const [transmitting, setTransmitting] = useState(false);
  const [busyBy, setBusyBy] = useState<string | null>(null); // callsign of who else is talking
  const [denied, setDenied] = useState(false); // I pressed PTT and was refused
  const [totWarning, setTotWarning] = useState(false);
  const [participantCount, setParticipantCount] = useState(0);

  const dscOnly = channel === DSC_CHANNEL;

  // ---- transmit control ---------------------------------------------------

  const stopTx = useCallback(async () => {
    if (totTimerRef.current) clearInterval(totTimerRef.current);
    totTimerRef.current = null;
    const wasTx = txRef.current !== null;
    txRef.current = null;
    setTransmitting(false);
    setTotWarning(false);
    const room = roomRef.current;
    if (!room || !wasTx) return;
    try {
      await room.localParticipant.setMicrophoneEnabled(false);
      // Empty string removes an attribute in LiveKit.
      await room.localParticipant.setAttributes({ tx: "", txStart: "" });
    } catch {
      // Room may already be closing; the server clears our attributes anyway.
    }
  }, []);

  const startTx = useCallback(async () => {
    const room = roomRef.current;
    if (!room || channelRef.current === DSC_CHANNEL) return;

    const others = otherTalkers(room);
    if (isChannelBusy(others)) {
      setDenied(true); // CHANNEL BUSY: mic stays muted, nothing is sent
      return;
    }

    const me: Talker = {
      identity: room.localParticipant.identity,
      name: callsignRef.current,
      txStart: Date.now(),
    };
    txRef.current = me;
    setTransmitting(true);
    setError(null);
    try {
      await room.localParticipant.setAttributes({
        tx: "1",
        txStart: String(me.txStart),
      });
      await room.localParticipant.setMicrophoneEnabled(true);
    } catch {
      // Network hiccup or the room closed under us: back out cleanly.
      await stopTx();
      setError("Could not key up. Try again.");
      return;
    }

    // The user may have let go while we were awaiting the network.
    if (!wantTalkRef.current) {
      await stopTx();
      return;
    }

    // Time-out timer: warn at 50s, release at 60s.
    totTimerRef.current = setInterval(() => {
      const state = totState(me.txStart, Date.now());
      setTotWarning(state === "warning");
      if (state === "expired") stopTx();
    }, 250);
  }, [stopTx]);

  const setTalking = useCallback(
    async (talking: boolean) => {
      wantTalkRef.current = talking;
      if (talking) {
        await startTx();
      } else {
        setDenied(false);
        await stopTx();
      }
    },
    [startTx, stopTx],
  );

  // ---- connection ---------------------------------------------------------

  const leaveRoom = useCallback(async () => {
    await stopTx();
    const room = roomRef.current;
    roomRef.current = null; // clear first so the Disconnected handler ignores this
    document
      .querySelectorAll('audio[data-vhf="remote"]')
      .forEach((el) => el.remove());
    setBusyBy(null);
    setParticipantCount(0);
    // Disconnecting drops our attributes on the server, so we can't leave
    // the channel stuck on busy.
    if (room) await room.disconnect();
  }, [stopTx]);

  const connectTo = useCallback(
    async (channelNumber: number) => {
      const attempt = ++attemptRef.current;
      await leaveRoom();
      if (attempt !== attemptRef.current) return;
      setStatus("connecting");
      setError(null);

      let room: Room | null = null;
      try {
        const res = await fetch(
          `/api/token?callsign=${encodeURIComponent(callsignRef.current)}&channel=${channelNumber}`,
        );
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? "Could not get a token.");
        if (attempt !== attemptRef.current) return;

        room = new Room();
        const r = room;

        const refresh = () => {
          setParticipantCount(r.remoteParticipants.size + 1); // numParticipants lags behind
          const others = otherTalkers(r);
          setBusyBy(floorHolder(others)?.name ?? null);

          // Collision: someone else keyed up at nearly the same moment.
          const me = txRef.current;
          if (me && shouldYield(me, others)) {
            setDenied(true);
            stopTx();
          }
        };

        r.on(RoomEvent.ParticipantConnected, refresh)
          .on(RoomEvent.ParticipantDisconnected, refresh)
          .on(RoomEvent.ParticipantAttributesChanged, refresh)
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
            if (roomRef.current === r) {
              roomRef.current = null;
              txRef.current = null;
              setTransmitting(false);
              setBusyBy(null);
              setParticipantCount(0);
              setStatus("error");
              setError("Disconnected from the channel.");
            }
          });

        await r.connect(body.url, body.token);
        if (attempt !== attemptRef.current) {
          await r.disconnect();
          return;
        }
        roomRef.current = r;
        await r.startAudio();

        // Ask for mic permission now so the first PTT press doesn't prompt,
        // then mute straight away.
        await r.localParticipant.setMicrophoneEnabled(true);
        await r.localParticipant.setMicrophoneEnabled(false);
        if (attempt !== attemptRef.current) return;

        refresh();
        setStatus("connected");
      } catch (e) {
        if (attempt !== attemptRef.current) return;
        await room?.disconnect();
        roomRef.current = null;
        setError(e instanceof Error ? e.message : String(e));
        setStatus("error");
      }
    },
    [leaveRoom, stopTx],
  );

  // Must be called from a click handler so the browser allows audio playback.
  const join = useCallback(
    async (callsign: string) => {
      callsignRef.current = callsign;
      channelRef.current = DEFAULT_CHANNEL;
      setChannel(DEFAULT_CHANNEL);
      setJoined(true);
      await connectTo(DEFAULT_CHANNEL);
    },
    [connectTo],
  );

  const leave = useCallback(async () => {
    attemptRef.current++; // cancel anything in flight
    if (debounceRef.current) clearTimeout(debounceRef.current);
    await leaveRoom();
    setJoined(false);
    setStatus("idle");
    setError(null);
  }, [leaveRoom]);

  // Change channel: the display updates instantly, the connection waits until
  // the knob has been still for 400ms.
  const changeChannel = useCallback(
    (next: number) => {
      const clamped = Math.min(MAX_CHANNEL, Math.max(MIN_CHANNEL, next));
      if (clamped === channelRef.current) return;
      channelRef.current = clamped;
      setChannel(clamped);
      wantTalkRef.current = false;
      stopTx(); // never carry a transmission across channels
      setStatus("connecting");
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => connectTo(clamped), CHANNEL_DEBOUNCE_MS);
    },
    [connectTo, stopTx],
  );

  const stepChannel = useCallback(
    (delta: number) => changeChannel(channelRef.current + delta),
    [changeChannel],
  );

  // ---- safety releases ----------------------------------------------------

  // Release if the tab is hidden (we can't be sure the user is still holding).
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) {
        wantTalkRef.current = false;
        stopTx();
      }
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [stopTx]);

  // Leave the room if the component unmounts.
  useEffect(() => {
    return () => {
      // attemptRef is a plain counter, not a DOM ref: we want its latest value.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      attemptRef.current++;
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (totTimerRef.current) clearInterval(totTimerRef.current);
      roomRef.current?.disconnect();
      roomRef.current = null;
    };
  }, []);

  return {
    joined,
    status,
    error,
    channel,
    dscOnly,
    transmitting,
    busyBy,
    denied,
    totWarning,
    participantCount,
    join,
    leave,
    stepChannel,
    changeChannel,
    setTalking,
  };
}

// ---- helpers --------------------------------------------------------------

function otherTalkers(room: Room): Talker[] {
  const list: Talker[] = [];
  room.remoteParticipants.forEach((p) => {
    const t = parseTalker(p);
    if (t) list.push(t);
  });
  return list;
}
