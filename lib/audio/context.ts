// One shared AudioContext for the whole app. Browsers only let audio start
// after a user gesture, so unlockAudio() must be called from a click handler
// (the Join button). iOS Safari is the strictest: it also re-suspends the
// context sometimes, so we resume again on the next touch.

type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext };

let ctx: AudioContext | null = null;
let resumeHooked = false;

export function getAudioContext(): AudioContext {
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as WebkitWindow).webkitAudioContext;
    if (!Ctor) throw new Error("This browser does not support Web Audio.");
    ctx = new Ctor();
  }
  return ctx;
}

export async function unlockAudio(): Promise<AudioContext> {
  const c = getAudioContext();
  if (c.state !== "running") await c.resume().catch(() => {});

  if (!resumeHooked) {
    resumeHooked = true;
    const resumeIfNeeded = () => {
      if (c.state !== "running") c.resume().catch(() => {});
    };
    document.addEventListener("pointerdown", resumeIfNeeded, { passive: true });
    document.addEventListener("touchend", resumeIfNeeded, { passive: true });
  }
  return c;
}
