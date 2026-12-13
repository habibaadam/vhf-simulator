# VHF Simulator

A browser-based marine VHF radio simulator. Friends join a private **crew** with a code, tune to a channel (1 to 88), and talk using push-to-talk. One person transmits at a time, and everyone else hears band-limited radio audio with static, key-up clicks and a squelch tail.

Built with Next.js, LiveKit (WebRTC audio) and the Web Audio API. No database.

## What it does

- **Crews.** Joining needs a callsign and a crew code. The code is part of the room name, so two crews on the same channel number never hear each other.
- **Channels 1 to 88.** Channel 16 is the default. Channel 70 is digital calling only, so voice is disabled there (`DSC ONLY`).
- **One talker at a time.** Pressing push-to-talk while someone else is transmitting gives `CHANNEL BUSY`, and your mic never opens. If two people press at nearly the same moment, the earlier press wins (a tie goes to the lower identity string).
- **Time-out timer.** A transmission ends automatically after 60 seconds, with a warning at 50.
- **Safety releases.** Transmitting stops when you switch channel, hide the tab, or close the page. A closed tab frees the channel within about a second.
- **Radio sound.** Received voice is high-passed at 300 Hz, low-passed at 3 kHz and lightly saturated. Static fades in while someone talks, and a short "kssht" plays when they let go. Volume and squelch knobs control it. All sounds are generated in code, with no audio files.
- **Invite links.** The Invite button copies a link like `/?code=SEAGLASS&ch=72` that opens the radio on that crew and channel.

## Getting started

### Prerequisites

- Node.js 20 or newer
- A free [LiveKit Cloud](https://cloud.livekit.io) account

### 1. Install

```bash
npm install
```

### 2. Get your LiveKit keys

1. Sign in at [cloud.livekit.io](https://cloud.livekit.io) and create a project.
2. Open the project's **Settings**, then **Keys**, and create a key.
3. Copy the **API key**, the **API secret**, and the project **URL** (it looks like `wss://your-project.livekit.cloud`).

### 3. Configure

```bash
cp .env.example .env.local
```

Fill in the three values:

| Variable | What it is | Visible to the browser? |
|---|---|---|
| `LIVEKIT_API_KEY` | Key from LiveKit Settings, Keys | No |
| `LIVEKIT_API_SECRET` | Secret for that key | **No. Server only.** |
| `NEXT_PUBLIC_LIVEKIT_URL` | Your project's `wss://` URL | Yes (it is not a secret) |

The secret is used only in `app/api/token/route.ts`, which signs a short-lived token for each join. Never put it in a variable that starts with `NEXT_PUBLIC_`. `.env*` files are git-ignored, except `.env.example`.

### 4. Run

```bash
npm run dev
```

Open <http://localhost:3000>.

## Trying it out

### Two tabs on one computer

1. Open <http://localhost:3000> in two tabs.
2. Join both with **different callsigns** (for example `ALPHA` and `BRAVO`) and the **same crew code** (for example `TESTCREW`). Allow the microphone.
3. Hold the big talk bar, or hold the spacebar, in one tab. The other tab should hear you.

Use **headphones**. With speakers, the second tab's output is picked up by the first tab's microphone and feeds back.

Things worth checking:

- Hold talk in one tab, then press it in the other: you get `CHANNEL BUSY` and a double beep.
- Step to a different channel in one tab: the two tabs stop hearing each other.
- Join a third tab with a different crew code on the same channel: it hears nothing.
- Close the transmitting tab: the channel frees up immediately.

### Two devices (a phone and a laptop)

Browsers only allow microphone access on **secure (HTTPS) pages**, and `localhost` counts as secure. A plain `http://192.168.x.x:3000` address does **not**, so a phone cannot use the microphone over it. Two options:

- **Deploy it** (see below) and open the Vercel URL on both devices. This is the easiest route.
- **Local HTTPS (experimental):** run `npm run dev -- --experimental-https`, then open the `https://` **Network** address it prints on the phone. Next.js generates a self-signed certificate (it may ask for your password to trust it, and it creates a git-ignored `certificates/` folder). The phone will show a certificate warning that you have to accept. Only one dev server can run per project, so stop any other `npm run dev` first.

## Checks

```bash
npm run lint      # ESLint
npx tsc --noEmit  # type check
npm test          # unit tests (Vitest)
npm run build     # production build
```

The unit tests cover the floor-control rules in `lib/floor.ts` (busy detection, collision tie-breaks, time-out) and the crew and channel rules in `lib/channels.ts`.

## Deploy to Vercel

1. Push this repository to GitHub.
2. In Vercel, choose **Add New, Project** and import the repository. The Next.js defaults work as they are.
3. Under **Environment Variables**, add `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` and `NEXT_PUBLIC_LIVEKIT_URL` with the same values as `.env.local`.
4. Deploy. Vercel serves HTTPS, so microphones work on phones.
5. If you change an environment variable later, redeploy. `NEXT_PUBLIC_` values are baked in at build time.

## How it works

```
app/
  page.tsx              join screen, then the radio
  api/token/route.ts    validates callsign, crew code and channel; signs the LiveKit token
components/
  JoinScreen.tsx        callsign + crew code on the LCD, POWER ON
  Radio.tsx             faceplate layout, spacebar PTT, invite link
  LcdDisplay.tsx        the green LCD
  PttButton.tsx         the talk bar (pointer events, touch-safe)
  ChannelControl.tsx    channel dial and prev / 16 / next keys
  Knob.tsx              volume and squelch knobs
hooks/
  useRadio.ts           connection, channel switching, floor lock, time-out
lib/
  channels.ts           channel and crew rules, room names
  floor.ts              floor-control rules (pure functions, unit tested)
  audio/context.ts      the shared AudioContext
  audio/radioChain.ts   per-track filter chain, static, volume
  audio/sfx.ts          generated sounds: static, clicks, squelch tail, beep
```

- **Rooms.** Each crew and channel is a LiveKit room named `vhf-<CODE>-ch-<number>`.
- **Floor lock.** A transmitting radio sets two LiveKit participant attributes, `tx` and `txStart`. Everyone in the room sees them. `lib/floor.ts` turns them into decisions, and every radio applies the same rule to the same data, so they agree on one winner. When a participant disconnects, LiveKit drops their attributes, so a crashed tab cannot hold the channel.
- **Audio.** Remote audio never plays directly. Each track is routed through a Web Audio chain. The raw stream is also attached to a muted, hidden `<audio>` element, which works around a Chrome quirk where the Web Audio source stays silent otherwise.

## Troubleshooting

**I can't hear the other person.**
- Check both people are on the same crew code and channel.
- Check volume (VOL) is up.
- Try other headphones or the laptop speakers. Bluetooth headsets in particular can switch into a low-quality "hands-free" mode when the microphone opens and drop or garble playback.

**The radio sits on `TUNING...` for a long time.** The connection to LiveKit is slow. It usually completes. On a poor connection it can take 20 seconds or more.

**The microphone prompt never appears, or the talk bar does nothing on a phone.** The page needs HTTPS (see "Two devices" above). Also check the browser's site permissions for the microphone.

**`npm test` fails with `Cannot find module '@rolldown/binding-...'` on an Intel Mac.** An npm quirk skipped a platform package. Install it without saving it to `package.json`:

```bash
npm install --no-save @rolldown/binding-darwin-x64@$(node -p "require('rolldown/package.json').version")
```

## Limitations

- **A crew code is a shared word, not a password.** Anyone who knows it can join. It keeps friend groups apart, but it is not real access control.
- **Transmit start times come from each device's own clock.** Two devices always agree on who wins a collision, because they compare the same two numbers. But if the clocks differ noticeably, the winner may not be the person who really pressed first.
- **Browser support.** Developed and tested on desktop Chromium browsers (Brave and Edge). iOS Safari and Chrome on Android are designed for (the audio context starts on the join click, touch events are handled, and the long-press menu is suppressed) but have not been tested on real devices.
- **No recording, moderation or instructor features.**
