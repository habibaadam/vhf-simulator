// The receive side of the radio. Every remote audio track is routed through:
//
//   MediaStreamSource -> highpass 300 Hz -> lowpass 3000 Hz
//     -> WaveShaper (light saturation) -> makeup gain -> volume -> speakers
//
// Static, the squelch tail and the clicks join at the volume node, so the
// volume knob controls everything you hear.

import {
  createNoiseBuffer,
  createStatic,
  playErrorBeep,
  playKeyUpClick,
  playOwnClick,
  playSquelchTail,
} from "./sfx";

const STATIC_MAX = 0.12; // static level when squelch is fully open
const VOICE_MAKEUP = 1.6; // band-limiting removes energy; put some back

// Soft clipping curve: gentle "crunch" without harsh distortion.
function makeSaturationCurve(drive = 2.2): Float32Array<ArrayBuffer> {
  const n = 1024;
  const curve = new Float32Array(n);
  const norm = Math.tanh(drive);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * drive) / norm;
  }
  return curve;
}

export function createRadioReceiver(ctx: AudioContext) {
  const noise = createNoiseBuffer(ctx);
  const curve = makeSaturationCurve();

  // Volume knob: everything audible goes through this.
  const volume = ctx.createGain();
  volume.gain.value = 0.8;
  volume.connect(ctx.destination);

  const staticGen = createStatic(ctx, volume, noise);
  let squelch = 0.5; // 0 = silent static, 1 = lots of static
  let receiving = false;

  const tracks = new Map<
    string,
    { stream: MediaStream; el: HTMLAudioElement; nodes: AudioNode[] }
  >();

  const staticLevel = () => STATIC_MAX * squelch;

  return {
    // Add a remote audio track to the radio.
    addTrack(id: string, mediaTrack: MediaStreamTrack) {
      this.removeTrack(id);
      const stream = new MediaStream([mediaTrack]);

      // Chrome quirk: a MediaStreamSource fed from a remote WebRTC stream can
      // stay silent unless the stream is also attached to a media element.
      // The element is muted so only the processed audio is heard.
      const el = document.createElement("audio");
      el.dataset.vhf = "remote";
      el.muted = true;
      el.autoplay = true;
      el.setAttribute("playsinline", "");
      el.style.display = "none";
      el.srcObject = stream;
      document.body.appendChild(el);
      el.play().catch(() => {});

      const source = ctx.createMediaStreamSource(stream);
      const highpass = ctx.createBiquadFilter();
      highpass.type = "highpass";
      highpass.frequency.value = 300;
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = "lowpass";
      lowpass.frequency.value = 3000;
      const shaper = ctx.createWaveShaper();
      shaper.curve = curve;
      shaper.oversample = "2x";
      const makeup = ctx.createGain();
      makeup.gain.value = VOICE_MAKEUP;

      source.connect(highpass);
      highpass.connect(lowpass);
      lowpass.connect(shaper);
      shaper.connect(makeup);
      makeup.connect(volume);

      tracks.set(id, {
        stream,
        el,
        nodes: [source, highpass, lowpass, shaper, makeup],
      });
    },

    removeTrack(id: string) {
      const t = tracks.get(id);
      if (!t) return;
      t.nodes.forEach((n) => n.disconnect());
      t.el.srcObject = null;
      t.el.remove();
      tracks.delete(id);
    },

    clearTracks() {
      [...tracks.keys()].forEach((id) => this.removeTrack(id));
    },

    // Someone on the channel started or stopped transmitting.
    setReceiving(on: boolean, opts: { tail?: boolean } = {}) {
      if (on === receiving) return;
      receiving = on;
      if (on) {
        playKeyUpClick(ctx, volume, noise);
        staticGen.fadeTo(staticLevel());
      } else {
        staticGen.fadeTo(0, 0.02);
        // The tail is static, so it follows the squelch knob all the way to
        // zero: squelch 0 means no static of any kind.
        if (opts.tail !== false && squelch > 0.02) {
          playSquelchTail(ctx, volume, noise, 0.45 * squelch);
        }
      }
    },

    ownClick() {
      playOwnClick(ctx, volume, noise);
    },

    errorBeep() {
      playErrorBeep(ctx, volume);
    },

    setVolume(v: number) {
      volume.gain.setTargetAtTime(Math.min(1, Math.max(0, v)), ctx.currentTime, 0.02);
    },

    setSquelch(s: number) {
      squelch = Math.min(1, Math.max(0, s));
      if (receiving) staticGen.fadeTo(staticLevel());
    },

    dispose() {
      this.clearTracks();
      staticGen.stop();
      volume.disconnect();
    },
  };
}

export type RadioReceiver = ReturnType<typeof createRadioReceiver>;
