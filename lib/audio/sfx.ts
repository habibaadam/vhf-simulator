// Every sound effect is generated here with Web Audio. No audio files.
// All functions take the context and a destination node, so the caller
// decides where the sound goes (we route it through the volume knob).

// A buffer of random samples between -1 and 1. Looped, it is steady static.
export function createNoiseBuffer(ctx: AudioContext, seconds = 2): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

// Continuous static: looping noise -> bandpass -> gain. The gain is how loud
// the static is. It sits at 0 until someone transmits.
export function createStatic(ctx: AudioContext, dest: AudioNode, noise: AudioBuffer) {
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.loop = true;

  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 1800; // middle of the radio's voice band
  band.Q.value = 0.6;

  const gain = ctx.createGain();
  gain.gain.value = 0;

  src.connect(band).connect(gain).connect(dest);
  src.start();

  return {
    // Fade to a level over `seconds` (avoids clicks from sudden jumps).
    fadeTo(level: number, seconds = 0.08) {
      const t = ctx.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(gain.gain.value, t);
      gain.gain.linearRampToValueAtTime(level, t + seconds);
    },
    stop() {
      try {
        src.stop();
      } catch {
        // already stopped
      }
      src.disconnect();
      band.disconnect();
      gain.disconnect();
    },
  };
}

// A short burst of filtered noise with a fast fade. Building block for the
// click and the squelch tail.
function noiseBurst(
  ctx: AudioContext,
  dest: AudioNode,
  noise: AudioBuffer,
  opts: { seconds: number; level: number; freq: number; q?: number; hardCut?: boolean },
) {
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noise;

  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = opts.freq;
  band.Q.value = opts.q ?? 0.7;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(opts.level, t);
  if (opts.hardCut) {
    // Hold, then cut off sharply: the "kssht" ends abruptly.
    gain.gain.setValueAtTime(opts.level * 0.6, t + opts.seconds - 0.02);
    gain.gain.linearRampToValueAtTime(0, t + opts.seconds);
  } else {
    gain.gain.linearRampToValueAtTime(0, t + opts.seconds);
  }

  src.connect(band).connect(gain).connect(dest);
  src.start(t);
  src.stop(t + opts.seconds + 0.02);
  src.onended = () => {
    src.disconnect();
    band.disconnect();
    gain.disconnect();
  };
}

// Someone else started transmitting: a tiny crisp click.
export function playKeyUpClick(ctx: AudioContext, dest: AudioNode, noise: AudioBuffer, level = 0.6) {
  noiseBurst(ctx, dest, noise, { seconds: 0.03, level, freq: 2200, q: 0.4 });
}

// Someone else let go: ~200ms of noise that cuts off. `level` follows squelch.
export function playSquelchTail(ctx: AudioContext, dest: AudioNode, noise: AudioBuffer, level: number) {
  noiseBurst(ctx, dest, noise, { seconds: 0.2, level, freq: 1800, q: 0.5, hardCut: true });
}

// Soft click when YOU press or release PTT. Quieter and lower than the
// remote key-up click so you can tell them apart.
export function playOwnClick(ctx: AudioContext, dest: AudioNode, noise: AudioBuffer) {
  noiseBurst(ctx, dest, noise, { seconds: 0.025, level: 0.4, freq: 1500, q: 0.5 });
}

// Short, unpleasant double beep for CHANNEL BUSY.
export function playErrorBeep(ctx: AudioContext, dest: AudioNode) {
  const t = ctx.currentTime;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(dest);

  const osc = ctx.createOscillator();
  osc.type = "square";
  osc.frequency.value = 420;
  osc.connect(gain);

  // Two 90ms beeps with a short gap.
  for (const start of [0, 0.14]) {
    gain.gain.setValueAtTime(0.0001, t + start);
    gain.gain.linearRampToValueAtTime(0.12, t + start + 0.01);
    gain.gain.setValueAtTime(0.12, t + start + 0.08);
    gain.gain.linearRampToValueAtTime(0.0001, t + start + 0.09);
  }
  osc.start(t);
  osc.stop(t + 0.25);
  osc.onended = () => {
    osc.disconnect();
    gain.disconnect();
  };
}
