// A short warning sound before a discussion or vote ends. No audio files: a tone made with
// the Web Audio API. Sound is local to each device (not sent through the server) and
// follows the shared game clock, like the on-screen timer.

import type { Phase } from "./engine.ts";

export const WARN_SECONDS = 10;
export type Cue = "warn" | "tick";

/** Whole seconds left, rounded up, as the timer on screen shows it. */
export const secondsLeft = (deadline: number, now: number) => Math.max(0, Math.ceil((deadline - now) / 1000));

/**
 * Which sound is due at this moment. Pure: only the phase, the deadline and the time.
 * Discussion and vote only; night, results and lobby are silent.
 * One beep at 10 s, quiet ticks at 3, 2 and 1 s.
 */
export function cueFor(phase: Phase, deadline: number | null, now: number): Cue | null {
  if (deadline === null || (phase !== "day" && phase !== "vote")) return null;
  const left = secondsLeft(deadline, now);
  if (left === WARN_SECONDS) return "warn";
  if (left >= 1 && left <= 3) return "tick";
  return null;
}

// ---------- Web Audio ----------

let context: AudioContext | null = null;

/** Browsers allow sound only after a touch: create and resume the context on the first one. */
export function unlockAudio(): void {
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    context ??= new Ctor();
    if (context.state === "suspended") void context.resume();
  } catch {
    /* no audio: stay silent */
  }
}

/** Play the cue. Silently does nothing while the context is not unlocked. */
export function playCue(cue: Cue): void {
  if (!context || context.state !== "running") return;
  const t = context.currentTime;
  const beep = (at: number, freq: number, length: number, volume: number) => {
    const osc = context!.createOscillator();
    const gain = context!.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(context!.destination);
    osc.start(at);
    osc.stop(at + length + 0.02);
  };
  if (cue === "warn") {
    beep(t, 880, 0.15, 0.2);
    beep(t + 0.2, 880, 0.15, 0.2);
  } else {
    beep(t, 660, 0.06, 0.08);
  }
}
