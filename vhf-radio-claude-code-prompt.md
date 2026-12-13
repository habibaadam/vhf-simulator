# Build: Browser VHF Radio Simulator (LiveKit + Next.js)

## Goal

Build a web app that simulates a marine VHF radio. Users join with a callsign, pick a channel, and talk to everyone on that channel using push-to-talk. It should behave and sound like a real VHF radio: one person transmits at a time, everyone else hears filtered, slightly crunchy radio audio with static and squelch tails.

This is a working simulator for a small group of people talking to each other. It does not need recording, moderation, or instructor features.

Work in the phases listed at the bottom. Stop after each phase, tell me how to test it, and wait for my go-ahead before starting the next one.

## Stack

- Next.js (App Router) with TypeScript, Tailwind for styling
- LiveKit Cloud for real-time audio (free tier). Packages: `livekit-client`, `@livekit/components-react`, `livekit-server-sdk`
- Token issuing in a Next.js route handler (`app/api/token/route.ts`), so the whole thing deploys as one app on Vercel
- No database

Before writing LiveKit code, check the current LiveKit docs for the installed package versions. APIs have changed between major versions (for example, `AccessToken.toJwt()` is async in newer `livekit-server-sdk` releases). Use whatever the installed version expects.

## Environment variables

```
LIVEKIT_API_KEY=
LIVEKIT_API_SECRET=
NEXT_PUBLIC_LIVEKIT_URL=wss://<project>.livekit.cloud
```

Create `.env.example` with these keys and a README section explaining where to get them.

## Core concepts

### Channels

- Each VHF channel is a LiveKit room named `vhf-ch-<number>` (for example `vhf-ch-16`).
- Support marine channels 1 to 88. Channel 16 is the default on join.
- Channel 70 is reserved for DSC (digital calling only). Show "DSC ONLY" on the display and disable PTT there.
- Changing channel disconnects from the current room and connects to the new one. Debounce the channel knob (about 400ms) so scrolling through channels doesn't open a connection for each one.

### Token endpoint

`GET /api/token?callsign=XYZ&channel=16`

- Validate the callsign: 2 to 16 characters, letters, numbers, and hyphens only. Uppercase it.
- Validate the channel number is between 1 and 88.
- Identity is the callsign plus a short random suffix so two people using the same callsign don't kick each other out. Display name is the plain callsign.
- Grants: `roomJoin`, `canPublish`, `canSubscribe`, `canPublishData`, and `canUpdateOwnMetadata` (needed for the TX attribute below).
- Return `{ token, url }`.

### Push-to-talk and floor control (one talker at a time)

- The mic is muted by default. Request mic permission when the user joins, so the first PTT press doesn't trigger a permission prompt.
- Hold to talk: pointer down on the PTT button, or hold the spacebar on desktop. Use pointer events so it works on touch screens, and handle `pointercancel` and `pointerleave` as a release. Ignore spacebar presses while an input is focused.
- Use LiveKit participant attributes for the floor lock: set `tx: "1"` with a `txStart` timestamp when transmitting, and clear them when releasing.
- On PTT press:
  - If another participant has `tx: "1"`, don't transmit. Show "CHANNEL BUSY", play a short error beep, and keep the mic muted.
  - Otherwise set the attributes and unmute the mic.
- Collision handling: if two people press at nearly the same moment, the earlier `txStart` wins. On a tie, the lower identity string wins. The loser mutes right away, clears its attributes, and sees "CHANNEL BUSY".
- Time-out timer: auto-release after 60 seconds of continuous transmission, like a real radio's TOT. Show a warning on the display at 50 seconds.
- Release on tab hide (`visibilitychange`) and on disconnect. LiveKit clears attributes when a participant leaves, so a dropped connection won't keep the channel locked. Verify this works.

### Radio audio processing (receive side)

Don't use `RoomAudioRenderer` or attach raw remote audio for playback, because that plays clean, unprocessed audio. Route every remote audio track through a Web Audio chain instead:

```
MediaStreamSource
  -> BiquadFilter highpass ~300 Hz
  -> BiquadFilter lowpass ~3000 Hz
  -> WaveShaper (light saturation for crunch)
  -> Gain (volume knob)
  -> destination
```

On top of that:

- **Static:** a looping white noise buffer through its own bandpass and gain. Fade it in at low level while someone is transmitting, mixed under their voice. The squelch knob controls how much static gets through.
- **Squelch tail:** when the transmitting participant's `tx` attribute clears, play a short burst of noise (about 150 to 250ms) that cuts off, the classic "kssht".
- **Key-up click:** a tiny click or short noise burst when a remote transmission starts.
- **Own transmissions:** you don't hear yourself. Play a soft local click on PTT press and release for feedback.

Browser quirks to handle:

- Use one shared `AudioContext`, created or resumed on a user gesture (the Join button). iOS Safari won't play audio otherwise.
- In Chrome, a `MediaStreamSource` fed from a remote WebRTC stream can stay silent unless the stream is also attached to an `<audio>` element. Attach each remote stream to a muted, hidden audio element as a workaround.
- Clean up the audio nodes when tracks unsubscribe or the channel changes. Don't leak nodes.

Generate all sound effects in code with Web Audio. Don't add audio files.

### UI

A single screen styled like a handheld marine VHF radio. It should look like a device, with no generic dashboard cards.

- **Join screen:** callsign input and a Join button (this click also unlocks audio).
- **Radio faceplate:**
  - An LCD-style display with a monospace font and a greenish or amber backlight look. It shows the large channel number, the user's callsign, and a status line: `RX` when idle, `TX` when transmitting, `BUSY <callsign>` when someone else is talking, `DSC ONLY` on ch 70, plus a TOT warning.
  - A channel knob or up/down buttons, plus a quick "16" button to jump to the distress channel.
  - Volume and squelch knobs or sliders.
  - A large PTT button that visibly depresses while held and glows red when transmitting.
  - A small "on channel" count showing how many people are in the room.
- Mobile first. The PTT button has to be easy to hold with a thumb. Prevent text selection, the long-press context menu, and scroll on the PTT button.

## Project structure (suggested)

```
app/
  page.tsx                 # join screen + radio
  api/token/route.ts
components/
  Radio.tsx                # faceplate layout
  LcdDisplay.tsx
  PttButton.tsx
  ChannelControl.tsx
  Knob.tsx
lib/
  audio/radioChain.ts      # Web Audio graph per remote track
  audio/sfx.ts             # static, squelch tail, clicks, error beep
  floor.ts                 # TX lock + collision logic (pure, unit-testable)
  channels.ts              # channel list, ch 70 rule
hooks/
  useRadio.ts              # connection, channel switching, PTT state
```

Keep the floor-control logic in `lib/floor.ts` as pure functions and add unit tests for it (Vitest): busy detection, collision tie-breaks, TOT expiry.

## Phases

1. **Voice works.** Token endpoint, join with callsign, connect to ch 16, and two browser tabs hear each other with a plain hold-to-talk button. No styling yet.
2. **Radio behavior.** Channel switching with debounce, the ch 70 rule, the floor lock with collision handling, CHANNEL BUSY, TOT, release on hide or disconnect. Unit tests for `floor.ts`.
3. **Radio sound.** The Web Audio receive chain, static, squelch tail, clicks, the error beep, and the Chrome and iOS workarounds.
4. **Radio UI.** The faceplate, LCD, knobs, PTT styling, mobile polish.
5. **Ship it.** README with setup, env vars, local testing (two tabs or two devices), and Vercel deploy steps. Run lint, typecheck, and tests clean.

## Acceptance checklist

- Two people on the same channel hear each other. People on different channels don't.
- Only one person can transmit at a time. A second person pressing PTT gets BUSY and their audio is never sent.
- Simultaneous presses resolve to exactly one transmitter.
- A user who closes the tab mid-transmission doesn't leave the channel stuck as busy.
- Received audio sounds like a radio (band-limited, slight crunch, static, squelch tail on release).
- Works in Chrome desktop, Chrome Android, and iOS Safari.
- No secrets reach the client; the API secret is only used in the route handler.
