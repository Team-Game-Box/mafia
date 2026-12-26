// Timer sound for this device: the on/off switch and the clock that plays the cues.

import { useEffect, useRef, useState } from "react";
import type { GameState } from "./engine.ts";
import { studioSeatOf } from "./studio-guard.ts";
import { cueFor, playCue, secondsLeft, unlockAudio } from "./timer-sound.ts";

const KEY = "tgb-mafia-sound";

/** Saved choice; default on. On a studio phone (four phones on one screen) it is off and not saved. */
function initialOn(): boolean {
  if (studioSeatOf() !== null) return false;
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function useTimerSound(game: GameState | null, offset: number): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(initialOn);
  const played = useRef("");

  // First touch on the page unlocks sound.
  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  const phase = game?.phase ?? "lobby";
  const deadline = game?.deadline ?? null;
  useEffect(() => {
    if (!on || deadline === null) return;
    const check = () => {
      const now = Date.now() - offset;
      const cue = cueFor(phase, deadline, now);
      if (!cue) return;
      const key = `${phase}:${deadline}:${secondsLeft(deadline, now)}`;
      if (played.current === key) return;
      played.current = key;
      playCue(cue);
    };
    check();
    const timer = setInterval(check, 200);
    return () => clearInterval(timer);
  }, [on, phase, deadline, offset]);

  const set = (next: boolean) => {
    setOn(next);
    if (next) unlockAudio();
    if (studioSeatOf() !== null) return;
    try {
      localStorage.setItem(KEY, next ? "on" : "off");
    } catch {
      /* private mode: the choice lasts until reload */
    }
  };
  return [on, set];
}
