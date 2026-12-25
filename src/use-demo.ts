// The TGB studio side of Mafia. Inside a studio phone (a frame opened with
// `?tgb_studio=<seat>`) this hook:
//   - switches page navigation off (studio-guard.ts) and shows scrolling as on a phone (studio-scroll.ts);
//   - joins the room by itself when the studio opens the phone with `?room=<code>`
//     (a visitor playing alone types no names), unless the visitor already typed;
//   - with `&auto=1` plays this seat by the rules (demo-bot.ts): the first phone
//     creates the room, the host starts the match, every phone acts at a human pace;
//   - reports the phase of the match to the studio page and obeys it: pause,
//     "play myself" (bot off on this phone), "again", "close".
// Messages go only to and from the parent window of the same origin. Nothing here
// changes the rules or the network format: the bot sends ordinary actions.

import { useEffect, useRef, useState } from "react";
import { type BotMemory, decide, emptyMemory, seatName } from "./demo-bot";
import { blockNavigation, studioSeatOf } from "./studio-guard";
import { overlayScrollbars } from "./studio-scroll";
import type { MafiaSession } from "./use-mafia";

type Lang = "ru" | "en";

/** Studio → phone. */
export type DemoCommand =
  | { tgbDemo: "control"; mode: "auto" | "manual"; paused: boolean }
  | { tgbDemo: "again" }
  | { tgbDemo: "close" };

/** Phone → studio. Only public facts of the match: the same ones every player sees. */
export interface DemoStatus {
  tgbDemo: "status";
  seat: number;
  mode: "auto" | "manual";
  paused: boolean;
  phase: string;
  round: number;
  winner: string | null;
}

export function useDemo(session: MafiaSession, lang: Lang): { seat: number | null; mode: "auto" | "manual"; paused: boolean } {
  const [seat] = useState(studioSeatOf);
  const [mode, setMode] = useState<"auto" | "manual">(() => (new URLSearchParams(location.search).get("auto") === "1" ? "auto" : "manual"));
  const [paused, setPaused] = useState(false);
  const langRef = useRef(lang);
  langRef.current = lang;
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const typed = useRef(false);
  const memory = useRef<BotMemory>(emptyMemory());
  const pending = useRef<{ key: string; timer: ReturnType<typeof setTimeout> } | null>(null);
  const tried = useRef<string>("");

  // Navigation off, and the visitor's own typing turns the auto-join off.
  useEffect(() => {
    if (seat === null) return;
    const onInput = (event: Event) => {
      if (event.isTrusted) typed.current = true;
    };
    document.addEventListener("input", onInput, true);
    const unblock = blockNavigation(() => langRef.current);
    const unscroll = overlayScrollbars();
    return () => {
      document.removeEventListener("input", onInput, true);
      unblock();
      unscroll();
    };
  }, [seat]);

  // Commands from the studio page.
  useEffect(() => {
    if (seat === null) return;
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window.parent || event.origin !== location.origin) return;
      const data = event.data as Partial<DemoCommand> | null;
      if (!data || typeof data !== "object") return;
      if (data.tgbDemo === "control") {
        setMode(data.mode === "auto" ? "auto" : "manual");
        setPaused(data.paused === true);
      } else if (data.tgbDemo === "again") {
        if (sessionRef.current.room?.isHost && sessionRef.current.game?.phase === "over") sessionRef.current.send({ type: "start" });
      } else if (data.tgbDemo === "close") {
        if (sessionRef.current.room?.isHost) void sessionRef.current.end();
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [seat]);

  // The visitor left the studio page (closed the tab or went elsewhere on the site):
  // the room phone 1 created is closed instead of hanging around for 30 minutes.
  // The request is sent with `keepalive`, so it survives the page going away.
  useEffect(() => {
    if (seat !== 1) return;
    const closeRoom = () => {
      if (sessionRef.current.room?.isHost) void sessionRef.current.end();
    };
    window.addEventListener("pagehide", closeRoom);
    return () => window.removeEventListener("pagehide", closeRoom);
  }, [seat]);

  // Entering the room: seat 1 creates (only in a demo), the others join by the code in the address.
  const { status, savedName, error } = session;
  useEffect(() => {
    if (seat === null || status !== "start" || error) return;
    const code = (new URLSearchParams(location.search).get("room") ?? "").toUpperCase();
    // Demo match: the same default names every time (a name saved earlier does not change them).
    // «Start» by hand: phone 1 is the visitor (types their own name), phones 2-4 get the same defaults.
    // `first` in the address: the studio passes the name of the first player, no default repeats it.
    const first = new URLSearchParams(location.search).get("first") ?? "";
    // Phones 2-4 always take the default of the current language: a name saved on that phone
    // earlier may be in the other language. Only phone 1 (the visitor) keeps a saved name.
    const name = mode === "auto" ? seatName(lang, seat) : (seat === 1 && savedName) || seatName(lang, seat, first);
    if (seat > 1 && code.length === 4) {
      if (typed.current || tried.current === code) return;
      const timer = setTimeout(() => {
        if (typed.current) return;
        tried.current = code;
        void sessionRef.current.join(code, name);
      }, 400);
      return () => clearTimeout(timer);
    }
    if (seat === 1 && mode === "auto" && !paused && tried.current !== "create") {
      const timer = setTimeout(() => {
        tried.current = "create";
        void sessionRef.current.create(name);
      }, 1200);
      return () => clearTimeout(timer);
    }
  }, [seat, status, savedName, error, lang, mode, paused]);

  // The bot: one move at a time, at a human pace.
  const { game, room } = session;
  useEffect(() => {
    if (seat === null || mode !== "auto" || paused || !game || !room) return;
    let step = decide(game, room.me, memory.current, lang);
    // The host starts the match when the table is full (4 players at least).
    if (!step && room.isHost && game.phase === "lobby" && game.order.length >= 4) {
      step = { action: { type: "start" }, delayMs: 2500, memory: memory.current };
    }
    if (!step) return;
    const key = `${step.memory.key}|${step.action.type}|${step.memory.chats}|${game.order.length}`;
    if (pending.current?.key === key) return;
    if (pending.current) clearTimeout(pending.current.timer);
    const chosen = step;
    const timer = setTimeout(() => {
      pending.current = null;
      memory.current = chosen.memory;
      sessionRef.current.send(chosen.action);
    }, chosen.delayMs);
    pending.current = { key, timer };
  }, [seat, mode, paused, game, room, lang]);
  useEffect(
    () => () => {
      if (pending.current) clearTimeout(pending.current.timer);
    },
    [],
  );
  // Pause or "play myself": drop the move that was waiting.
  useEffect(() => {
    if ((mode !== "auto" || paused) && pending.current) {
      clearTimeout(pending.current.timer);
      pending.current = null;
    }
  }, [mode, paused]);

  // Tell the studio how the match goes.
  const phase = game?.phase ?? (status === "room" ? "lobby" : status);
  const round = game?.round ?? 0;
  const winner = game?.winner ?? null;
  useEffect(() => {
    if (seat === null) return;
    const message: DemoStatus = { tgbDemo: "status", seat, mode, paused, phase, round, winner };
    window.parent.postMessage(message, location.origin);
  }, [seat, mode, paused, phase, round, winner]);

  return { seat, mode, paused };
}
