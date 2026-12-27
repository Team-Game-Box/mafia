// The host side of Mafia: runs the rules, keeps the authoritative copy of the
// state, sends changes to TGB and fires phase timers. Only the room host runs it.
// If the host disappears, TGB picks a new host, and its MafiaHost continues from
// room.state (everything needed is in the state, deadlines included).

import { createMergePatch, type Json, type Room } from "@team-game-box/sdk";
import { type Action, type GameState, apply, newGame, syncPlayers, tick } from "./engine.ts";

/**
 * The game from the room state. In JSON Merge Patch `null` means "delete the
 * field", so fields that are null on the host (deadline, heal, winner…) are
 * simply missing on the other players: fill them back with defaults.
 */
export function readGame(room: Room): GameState | null {
  const state = room.state as Partial<GameState> | null;
  if (!state || typeof state !== "object" || !("phase" in state)) return null;
  const empty = newGame();
  return { ...empty, ...state, night: { ...empty.night, ...state.night }, settings: { ...empty.settings, ...state.settings } };
}

export class MafiaHost {
  private room: Room;
  private state: GameState;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(room: Room) {
    this.room = room;
    const saved = readGame(room);
    this.state = saved ?? newGame();
    if (saved && saved.deadline !== null) {
      // Our clock may differ from the previous host's: keep the time that was left.
      const left = Math.max(5000, saved.deadline - saved.clock);
      this.state = { ...saved, deadline: Date.now() + left };
    }
    this.commit(syncPlayers(this.state, room.players, Date.now()), true);
  }

  handle(playerId: string, action: Action): void {
    if (!action || typeof action !== "object" || typeof action.type !== "string") return;
    this.commit(apply(this.state, playerId, action, playerId === this.room.me, Date.now()));
  }

  syncPlayers(): void {
    this.commit(syncPlayers(this.state, this.room.players, Date.now()));
    this.returnHostToCreator();
  }

  /**
   * In the lobby the host should be the room creator (the first to join).
   * If they stepped away and someone else became host, give the role back
   * as soon as the creator is online again, without asking.
   */
  private returnHostToCreator(): void {
    if (this.state.phase !== "lobby") return;
    const creator = this.state.order[0];
    if (!creator || creator === this.room.me) return;
    if (this.room.players.find((p) => p.id === creator)?.online) this.room.transferHost(creator);
  }

  /** Connection came back: changes made offline did not reach the server. */
  resync(): void {
    this.room.setState({ ...this.state, clock: Date.now() } as unknown as Json);
  }

  stop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private commit(next: GameState, force = false): void {
    if (next !== this.state || force) {
      next = { ...next, clock: Date.now() };
      const patch = force ? (next as unknown as Json) : createMergePatch(this.state as unknown as Json, next as unknown as Json);
      this.state = next;
      if (force) this.room.setState(patch as Json);
      else if (patch !== undefined) this.room.updateState(patch);
    }
    this.armTimer();
  }

  private armTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const deadline = this.state.deadline;
    if (deadline === null) return;
    this.timer = setTimeout(() => this.commit(tick(this.state, Date.now())), Math.max(0, deadline - Date.now()) + 50);
  }
}
