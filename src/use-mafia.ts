// React hook: connection to TGB, the room, the host role and the game state.
// Components only read `game` and call `send(action)`.

import { detectLang } from "./lang";
import { TGB, TgbError, type Room } from "@team-game-box/sdk";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Action, GameState } from "./engine";
import { MafiaHost, readGame } from "./host";

/** Public key of the Mafia game on TGB: public by design, every player sees it. */
const PUBLIC_KEY = import.meta.env.VITE_MAFIA_KEY || "tgb_pk_7b985a93adaa470cbcbf7ce7c13378f1e86f754fdbad40f48853bdb984c7f6f1";
const TGB_URL = import.meta.env.VITE_TGB_URL || undefined;
const HOST_TIMEOUT_SECONDS = 30;

export type Status = "connecting" | "start" | "room" | "error";

export interface MafiaSession {
  status: Status;
  error: string | null;
  room: Room | null;
  game: GameState | null;
  /** My clock minus the host's clock: to show deadlines correctly. */
  clockOffset: number;
  online: boolean;
  savedName: string;
  create: (name: string) => Promise<void>;
  join: (code: string, name: string) => Promise<void>;
  send: (action: Action) => void;
  /** Hand the host role to another player (host only). */
  transferHost: (playerId: string) => void;
  leave: () => void;
  /** Game over: TGB draws its "rate the game" card in `container` (the SDK decides whether it makes sense). */
  suggestReview: (container: HTMLElement) => void;
  /** Puts the TGB profile badge (name, save progress) into a place of the page. */
  mountProfile: (slot: HTMLElement) => void;
  /** Close the room for everyone (host only). */
  end: () => Promise<void>;
}

export function useMafia(): MafiaSession {
  const [status, setStatus] = useState<Status>("connecting");
  const [error, setError] = useState<string | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [game, setGame] = useState<GameState | null>(null);
  const [clockOffset, setClockOffset] = useState(0);
  const [online, setOnline] = useState(true);
  const [savedName, setSavedName] = useState("");
  const tgb = useRef<TGB | null>(null);
  const host = useRef<MafiaHost | null>(null);

  const enter = useCallback((joined: Room) => {
    const followHost = () => {
      if (joined.isHost && !host.current) host.current = new MafiaHost(joined);
      if (!joined.isHost && host.current) {
        host.current.stop();
        host.current = null;
      }
    };
    const showState = () => {
      const next = readGame(joined);
      setGame(next);
      if (next) setClockOffset(Date.now() - next.clock);
    };

    joined.on("state", showState);
    joined.on("players", () => host.current?.syncPlayers());
    joined.on("host", followHost);
    joined.on("message", (data, from) => host.current?.handle(from, data as unknown as Action));
    joined.on("connection", (connection) => {
      // Only a lost connection shows the notice: "closed" is handled below and is not "reconnecting".
      setOnline(connection !== "reconnecting");
      if (connection === "online") host.current?.resync();
    });
    joined.on("closed", () => {
      setOnline(true);
      host.current?.stop();
      host.current = null;
      setRoom(null);
      setGame(null);
      setStatus("start");
      setRoomInAddress(null);
    });

    setRoomInAddress(joined.code);
    setRoom(joined);
    setStatus("room");
    followHost();
    showState();
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const client = await TGB.connect({ key: PUBLIC_KEY, url: TGB_URL, lang: detectLang(), ui: { profile: "none" } });
        if (cancelled) return;
        tgb.current = client;
        setSavedName(client.currentPlayer?.name ?? "");
        const code = new URLSearchParams(location.search).get("room") ?? client.lastRoomCode();
        if (client.currentPlayer && code) {
          try {
            return enter(await client.joinRoom(code));
          } catch {
            client.forgetLastRoom();
          }
        }
        setStatus("start");
      } catch (problem) {
        if (cancelled) return;
        setError(errorCode(problem));
        setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [enter]);

  const create = useCallback(
    async (name: string) => {
      const client = tgb.current!;
      setError(null);
      try {
        await client.player(name);
        enter(await client.createRoom({ hostTimeoutSeconds: HOST_TIMEOUT_SECONDS, maxPlayers: 16 }));
      } catch (problem) {
        setError(errorCode(problem));
      }
    },
    [enter],
  );

  const join = useCallback(
    async (code: string, name: string) => {
      const client = tgb.current!;
      setError(null);
      try {
        await client.player(name);
        enter(await client.joinRoom(code));
      } catch (problem) {
        setError(errorCode(problem));
      }
    },
    [enter],
  );

  const send = useCallback(
    (action: Action) => {
      if (!room) return;
      if (host.current) host.current.handle(room.me, action);
      else room.sendToHost(action as never);
    },
    [room],
  );

  const leave = useCallback(() => void room?.leave(), [room]);
  const end = useCallback(async () => {
    try {
      await room?.end();
    } catch {
      // The room is already gone: the "closed" event resets the screen.
    }
  }, [room]);
  const transferHost = useCallback((playerId: string) => room?.transferHost(playerId), [room]);

  const suggestReview = useCallback((container: HTMLElement) => void tgb.current?.review.suggest({ container }), []);

  const mountProfile = useCallback((slot: HTMLElement) => tgb.current?.ui.profile.mount(slot), []);

  return { status, error, room, game, clockOffset, online, savedName, create, join, send, transferHost, leave, suggestReview, mountProfile, end };
}

/**
 * Put the room code in the address (or remove it) and keep the other
 * parameters: the TGB studio opens the game with `tgb_studio=<seat>`, and a
 * reload of the frame must stay in the studio.
 */
function setRoomInAddress(code: string | null): void {
  const params = new URLSearchParams(location.search);
  if (code) params.set("room", code);
  else params.delete("room");
  const query = params.toString();
  history.replaceState(null, "", location.pathname + (query ? `?${query}` : ""));
}

function errorCode(problem: unknown): string {
  return problem instanceof TgbError ? problem.code : "generic";
}
