// Mafia rules. Pure functions: (state, action) → new state. No React, no network,
// so the rules are easy to read and to test. The host runs them (see host.ts).
//
// Classic card Mafia with an automatic narrator:
//   lobby → night → morning (result) → day (discussion) → vote → result → night …
//   Night: mafia picks a victim in their own chat, the doctor saves someone,
//          the detective checks someone. Day: everyone talks, then votes.
//   Town wins when no mafia is left; mafia wins when they are at least half.
//
// No anti-cheat: TGB is for friends. Roles are in the shared state; the UI shows
// each player only what they should see.

export type Role = "mafia" | "detective" | "doctor" | "citizen";
export type Phase = "lobby" | "night" | "day" | "vote" | "result" | "over";
export type Channel = "town" | "mafia" | "ghosts";
export type Winner = "town" | "mafia";

export interface Settings {
  nightSeconds: number;
  daySeconds: number;
  voteSeconds: number;
  doctor: boolean;
  detective: boolean;
  /** 0 = automatic: one mafia per 3–4 players. */
  mafiaCount: number;
}

export interface Seat {
  id: string;
  name: string;
  role: Role | null; // null in the lobby
  alive: boolean;
  /** Left the room during the game: counts as dead. */
  left?: boolean;
  /** How and when the player went out: night N, vote N or left the room. Set once, never changed. */
  out?: { how: "night" | "vote" | "left"; round: number };
}

export interface ChatMessage {
  seq: number;
  channel: Channel;
  /** Player id, or "narrator" for game events. */
  from: string;
  /** Text typed by a player, or an event code for the narrator (see EventCode). */
  text: string;
  /** Event parameters for narrator messages. */
  params?: Record<string, string>;
  at: number;
}

export type EventCode =
  | "game_started"
  | "night_falls"
  | "killed_at_night"
  | "nobody_killed"
  | "day_begins"
  | "vote_begins"
  | "voted_out"
  | "vote_tie"
  | "player_left"
  | "game_over";

export interface GameState {
  phase: Phase;
  round: number;
  settings: Settings;
  /** Seats by player id. Object with keys, not an array: small patches. */
  seats: Record<string, Seat>;
  /** Seating order (join order). */
  order: string[];
  /** When the current phase ends, host clock (ms). */
  deadline: number | null;
  /** Night choices of this round. */
  night: { kills: Record<string, string>; heal: string | null; check: string | null; lastHeal: string | null };
  /** Detective results: target id → is mafia. */
  checks: Record<string, boolean>;
  /** Day votes: voter id → target id ("" = skip). */
  votes: Record<string, string>;
  /** Players who are ready to vote early. */
  ready: Record<string, true>;
  /** Chat keyed by sequence number; only the latest messages are kept. */
  chat: Record<string, ChatMessage>;
  seq: number;
  winner: Winner | null;
  /** Host clock at the last change: clients use it to show deadlines in their own clock. */
  clock: number;
}

export type Action =
  | { type: "settings"; settings: Partial<Settings> }
  | { type: "start" }
  | { type: "chat"; text: string }
  | { type: "night"; target: string }
  | { type: "ready" }
  | { type: "vote"; target: string }
  | { type: "lobby" };

export const MIN_PLAYERS = 4;
export const MAX_PLAYERS = 16;
const CHAT_KEEP = 150;
const RESULT_MS = 6000;
const CHAT_MAX_LENGTH = 300;

export const DEFAULT_SETTINGS: Settings = {
  nightSeconds: 45,
  daySeconds: 120,
  voteSeconds: 40,
  doctor: true,
  detective: true,
  mafiaCount: 0,
};

export function newGame(): GameState {
  return {
    phase: "lobby",
    round: 0,
    settings: { ...DEFAULT_SETTINGS },
    seats: {},
    order: [],
    deadline: null,
    night: { kills: {}, heal: null, check: null, lastHeal: null },
    checks: {},
    votes: {},
    ready: {},
    chat: {},
    seq: 0,
    winner: null,
    clock: 0,
  };
}

// ---------- queries (used by the rules and the UI) ----------

export const alive = (s: GameState) => s.order.map((id) => s.seats[id]).filter((seat) => seat && seat.alive);
export const aliveWith = (s: GameState, role: Role) => alive(s).filter((seat) => seat.role === role);
export const isMafia = (seat: Seat | undefined) => seat?.role === "mafia";

export function mafiaCountFor(players: number, settings: Settings): number {
  if (settings.mafiaCount > 0) return Math.min(settings.mafiaCount, Math.floor((players - 1) / 2));
  return Math.max(1, Math.floor(players / 3.5));
}

/** Which chat channel a player may write to right now. null = may not write. */
export function writableChannel(s: GameState, playerId: string): Channel | null {
  const seat = s.seats[playerId];
  if (s.phase === "lobby" || s.phase === "over") return "town";
  if (!seat || !seat.alive) return "ghosts"; // spectators and eliminated players talk to the ghosts
  if (s.phase === "night") return seat.role === "mafia" ? "mafia" : null;
  return "town";
}

/** Which channels a player can read. */
export function readableChannels(s: GameState, playerId: string): Channel[] {
  const seat = s.seats[playerId];
  if (!seat || s.phase === "over") return ["town", "mafia", "ghosts"];
  const channels: Channel[] = ["town"];
  if (seat.role === "mafia" || !seat.alive) channels.push("mafia"); // ghosts see everything
  if (!seat.alive) channels.push("ghosts");
  return channels;
}

/** The target this player has already picked tonight, or null. Mafia, doctor and detective only. */
export function nightChoice(s: GameState, playerId: string): string | null {
  switch (s.seats[playerId]?.role) {
    case "mafia":
      return s.night.kills[playerId] ?? null;
    case "doctor":
      return s.night.heal;
    case "detective":
      return s.night.check;
    default:
      return null;
  }
}

/** Who this player may target at night, if anyone. */
export function nightTargets(s: GameState, playerId: string): Seat[] {
  const me = s.seats[playerId];
  if (s.phase !== "night" || !me?.alive) return [];
  const others = alive(s);
  // Nobody at night can change their mind: once a mafioso (or the doctor) has chosen, there is nothing left to choose.
  if (me.role === "mafia") return me.id in s.night.kills ? [] : others.filter((seat) => seat.role !== "mafia");
  if (me.role === "doctor") return s.night.heal !== null ? [] : others.filter((seat) => seat.id !== s.night.lastHeal); // no same patient twice in a row
  if (me.role === "detective") return others.filter((seat) => seat.id !== me.id && !(seat.id in s.checks));
  return [];
}

export function voteCounts(s: GameState): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const target of Object.values(s.votes)) if (target) counts[target] = (counts[target] ?? 0) + 1;
  return counts;
}

/** One row of the «who was who» table at the end of the game. */
export interface RevealRow {
  id: string;
  name: string;
  role: Role;
  alive: boolean;
  out: Seat["out"] | null;
}

/** Everyone who played, in seating order, with the role and how they went out. */
export function revealRows(s: GameState): RevealRow[] {
  return s.order
    .map((id) => s.seats[id])
    .filter((seat): seat is Seat & { role: Role } => !!seat && seat.role !== null)
    .map((seat) => ({ id: seat.id, name: seat.name, role: seat.role, alive: seat.alive, out: seat.alive ? null : (seat.out ?? { how: "left", round: s.round }) }));
}

// ---------- membership (from TGB room players) ----------

export function syncPlayers(s: GameState, players: { id: string; name: string }[], now: number): GameState {
  let next = s;
  const present = new Set(players.map((p) => p.id));

  if (s.phase === "lobby") {
    const seats: Record<string, Seat> = {};
    const order: string[] = [];
    for (const p of players.slice(0, MAX_PLAYERS)) {
      seats[p.id] = { id: p.id, name: p.name, role: null, alive: true };
      order.push(p.id);
    }
    return { ...s, seats, order };
  }

  // Mid-game: newcomers watch; players who left are out of the game.
  for (const id of s.order) {
    const seat = next.seats[id];
    if (seat.alive && !present.has(id)) {
      next = { ...next, seats: { ...next.seats, [id]: { ...seat, alive: false, left: true, out: { how: "left", round: next.round } } } };
      next = say(next, "town", "player_left", { name: seat.name }, now);
    }
  }
  return next === s ? s : checkWinner(next, now);
}

// ---------- actions ----------

export function apply(s: GameState, playerId: string, action: Action, isHost: boolean, now: number): GameState {
  switch (action.type) {
    case "settings":
      if (!isHost || s.phase !== "lobby") return s;
      return { ...s, settings: cleanSettings({ ...s.settings, ...action.settings }) };

    case "start":
      if (!isHost || (s.phase !== "lobby" && s.phase !== "over")) return s;
      return startGame(s, now);

    case "lobby":
      // The host may send everyone back to the lobby even mid-game (e.g. it was started by mistake).
      if (!isHost || s.phase === "lobby") return s;
      return { ...newGame(), settings: s.settings, seats: resetSeats(s), order: s.order, chat: s.chat, seq: s.seq };

    case "chat": {
      const text = action.text.trim().slice(0, CHAT_MAX_LENGTH);
      const channel = writableChannel(s, playerId);
      if (!text || !channel) return s;
      return addMessage(s, { channel, from: playerId, text, at: now });
    }

    case "night":
      return chooseAtNight(s, playerId, action.target, now);

    case "ready": {
      if (s.phase !== "day" || !s.seats[playerId]?.alive) return s;
      const next = { ...s, ready: { ...s.ready, [playerId]: true as const } };
      return alive(next).every((seat) => next.ready[seat.id]) ? startVote(next, now) : next;
    }

    case "vote": {
      if (s.phase !== "vote" || !s.seats[playerId]?.alive) return s;
      if (action.target && !s.seats[action.target]?.alive) return s;
      const next = { ...s, votes: { ...s.votes, [playerId]: action.target } };
      return alive(next).every((seat) => seat.id in next.votes) ? endVote(next, now) : next;
    }
  }
}

/** Time passed: end the phase whose deadline is over. */
export function tick(s: GameState, now: number): GameState {
  if (s.deadline === null || now < s.deadline) return s;
  switch (s.phase) {
    case "night":
      return endNight(s, now);
    case "day":
      return startVote(s, now);
    case "vote":
      return endVote(s, now);
    case "result":
      return startNight(s, now);
    default:
      return s;
  }
}

// ---------- phases ----------

/** Records a night choice. The night ends early as soon as everyone with a night role has acted. */
function chooseAtNight(s: GameState, playerId: string, target: string, now: number): GameState {
  if (!nightTargets(s, playerId).some((seat) => seat.id === target)) return s;
  const role = s.seats[playerId].role;
  const night = { ...s.night };
  let next: GameState = s;
  if (role === "mafia") night.kills = { ...night.kills, [playerId]: target };
  if (role === "doctor") night.heal = target;
  if (role === "detective" && !night.check) { // one check per night; a second tap changes nothing
    night.check = target;
    // The detective learns the answer at once, not in the morning.
    next = { ...s, checks: { ...s.checks, [target]: s.seats[target].role === "mafia" } };
  }
  next = { ...next, night };
  return nightDone(next) ? endNight(next, now) : next;
}

function startGame(s: GameState, now: number): GameState {
  const ids = s.order.filter((id) => s.seats[id]);
  if (ids.length < MIN_PLAYERS) return s;

  const roles: Role[] = [];
  const mafia = mafiaCountFor(ids.length, s.settings);
  for (let i = 0; i < mafia; i++) roles.push("mafia");
  if (s.settings.detective) roles.push("detective");
  if (s.settings.doctor) roles.push("doctor");
  while (roles.length < ids.length) roles.push("citizen");
  shuffle(roles);

  const seats: Record<string, Seat> = {};
  ids.forEach((id, i) => (seats[id] = { id, name: s.seats[id].name, role: roles[i], alive: true }));

  let next: GameState = { ...s, seats, round: 0, checks: {}, votes: {}, ready: {}, winner: null };
  next = say(next, "town", "game_started", { mafia: String(mafia), players: String(ids.length) }, now);
  return startNight(next, now);
}

function startNight(s: GameState, now: number): GameState {
  const next: GameState = {
    ...s,
    phase: "night",
    round: s.round + 1,
    deadline: now + s.settings.nightSeconds * 1000,
    night: { kills: {}, heal: null, check: null, lastHeal: s.night.heal ?? s.night.lastHeal },
    votes: {},
    ready: {},
  };
  return say(next, "town", "night_falls", { round: String(next.round) }, now);
}

/** Everyone with a night role has acted. */
function nightDone(s: GameState): boolean {
  const mafiaDone = aliveWith(s, "mafia").every((seat) => seat.id in s.night.kills);
  const doctorDone = aliveWith(s, "doctor").length === 0 || s.night.heal !== null;
  const detectiveDone =
    aliveWith(s, "detective").length === 0 || s.night.check !== null || nightTargets(s, aliveWith(s, "detective")[0].id).length === 0;
  return mafiaDone && doctorDone && detectiveDone;
}

function endNight(s: GameState, now: number): GameState {
  // Several mafiosi may pick different victims: the most named one dies, ties go to chance.
  const victim = pickMajority(Object.values(s.night.kills));
  let next: GameState = s;
  if (victim && victim !== s.night.heal) { // the doctor's patient survives
    const seat = s.seats[victim];
    next = { ...next, seats: { ...next.seats, [victim]: { ...seat, alive: false, out: { how: "night", round: s.round } } } };
    next = say(next, "town", "killed_at_night", { name: seat.name, role: seat.role ?? "citizen" }, now);
  } else {
    next = say(next, "town", "nobody_killed", {}, now);
  }
  next = checkWinner(next, now);
  if (next.phase === "over") return next;
  next = { ...next, phase: "day", deadline: now + s.settings.daySeconds * 1000, ready: {} };
  return say(next, "town", "day_begins", { round: String(s.round) }, now);
}

function startVote(s: GameState, now: number): GameState {
  const next: GameState = { ...s, phase: "vote", deadline: now + s.settings.voteSeconds * 1000, votes: {} };
  return say(next, "town", "vote_begins", {}, now);
}

function endVote(s: GameState, now: number): GameState {
  const counts = voteCounts(s);
  const top = Math.max(0, ...Object.values(counts));
  const leaders = Object.keys(counts).filter((id) => counts[id] === top);
  let next: GameState = s;
  if (top > 0 && leaders.length === 1) {
    const seat = s.seats[leaders[0]];
    next = { ...next, seats: { ...next.seats, [seat.id]: { ...seat, alive: false, out: { how: "vote", round: s.round } } } };
    next = say(next, "town", "voted_out", { name: seat.name, role: seat.role ?? "citizen", votes: String(top) }, now);
  } else {
    next = say(next, "town", "vote_tie", {}, now);
  }
  next = checkWinner(next, now);
  if (next.phase === "over") return next;
  return { ...next, phase: "result", deadline: now + RESULT_MS };
}

function checkWinner(s: GameState, now: number): GameState {
  if (s.phase === "lobby" || s.phase === "over") return s;
  const mafia = aliveWith(s, "mafia").length;
  const others = alive(s).length - mafia;
  const winner: Winner | null = mafia === 0 ? "town" : mafia >= others ? "mafia" : null;
  if (!winner) return s;
  return say({ ...s, phase: "over", deadline: null, winner }, "town", "game_over", { winner }, now);
}

// ---------- helpers ----------

function say(s: GameState, channel: Channel, code: EventCode, params: Record<string, string>, now: number): GameState {
  return addMessage(s, { channel, from: "narrator", text: code, params, at: now });
}

function addMessage(s: GameState, message: Omit<ChatMessage, "seq">): GameState {
  const seq = s.seq + 1;
  const chat: Record<string, ChatMessage> = { ...s.chat, [String(seq)]: { ...message, seq } };
  // Keep the latest messages. Removed keys become null in the patch, so this stays small.
  const keys = Object.keys(chat);
  if (keys.length > CHAT_KEEP) for (const key of keys.sort((a, b) => +a - +b).slice(0, keys.length - CHAT_KEEP)) delete chat[key];
  return { ...s, chat, seq };
}

function resetSeats(s: GameState): Record<string, Seat> {
  const seats: Record<string, Seat> = {};
  for (const id of s.order) if (!s.seats[id]?.left) seats[id] = { id, name: s.seats[id].name, role: null, alive: true };
  return seats;
}

function cleanSettings(settings: Settings): Settings {
  const clamp = (value: unknown, min: number, max: number, fallback: number) =>
    typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback;
  return {
    nightSeconds: clamp(settings.nightSeconds, 15, 180, DEFAULT_SETTINGS.nightSeconds),
    daySeconds: clamp(settings.daySeconds, 30, 600, DEFAULT_SETTINGS.daySeconds),
    voteSeconds: clamp(settings.voteSeconds, 15, 120, DEFAULT_SETTINGS.voteSeconds),
    doctor: settings.doctor !== false,
    detective: settings.detective !== false,
    mafiaCount: clamp(settings.mafiaCount, 0, 5, 0),
  };
}

/** The most common value; ties are broken at random. */
function pickMajority(values: string[]): string | null {
  if (!values.length) return null;
  const counts: Record<string, number> = {};
  for (const value of values) counts[value] = (counts[value] ?? 0) + 1;
  const top = Math.max(...Object.values(counts));
  const leaders = Object.keys(counts).filter((value) => counts[value] === top);
  return leaders[Math.floor(Math.random() * leaders.length)];
}

function shuffle<T>(items: T[]): void {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
}
