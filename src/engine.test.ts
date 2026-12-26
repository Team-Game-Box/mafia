import { test } from "node:test";
import assert from "node:assert/strict";
import { applyMergePatch, createMergePatch } from "@team-game-box/sdk";
import { type GameState, alive, aliveWith, apply, newGame, nightTargets, readableChannels, revealRows, syncPlayers, tick, writableChannel } from "./engine.ts";

const players = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}` }));
const HOST = "p0";

function started(n = 6): GameState {
  let s = syncPlayers(newGame(), players(n), 0);
  s = apply(s, HOST, { type: "start" }, true, 0);
  return s;
}
const byRole = (s: GameState, role: string) => Object.values(s.seats).filter((seat) => seat.role === role);
const lastEvent = (s: GameState) => s.chat[String(s.seq)];

test("start deals roles: 1 mafia for 6, detective, doctor, citizens", () => {
  const s = started(6);
  assert.equal(s.phase, "night");
  assert.equal(byRole(s, "mafia").length, 1);
  assert.equal(byRole(s, "detective").length, 1);
  assert.equal(byRole(s, "doctor").length, 1);
  assert.equal(byRole(s, "citizen").length, 3);
});

test("only the host starts, and not with too few players", () => {
  const s = syncPlayers(newGame(), players(3), 0);
  assert.equal(apply(s, HOST, { type: "start" }, true, 0).phase, "lobby");
  const six = syncPlayers(newGame(), players(6), 0);
  assert.equal(apply(six, "p3", { type: "start" }, false, 0).phase, "lobby");
});

test("night: mafia kills, doctor can save; night ends when everyone acted", () => {
  let s = started(6);
  const [mafia] = byRole(s, "mafia");
  const [doctor] = byRole(s, "doctor");
  const [detective] = byRole(s, "detective");
  const victim = byRole(s, "citizen")[0];

  s = apply(s, mafia.id, { type: "night", target: victim.id }, false, 1);
  s = apply(s, detective.id, { type: "night", target: mafia.id }, false, 2);
  assert.equal(s.checks[mafia.id], true, "detective learns the mafia");
  assert.equal(s.phase, "night", "doctor has not acted yet");
  s = apply(s, doctor.id, { type: "night", target: victim.id }, false, 3);
  assert.equal(s.phase, "day");
  assert.equal(s.seats[victim.id].alive, true, "doctor saved the victim");
  assert.ok(Object.values(s.chat).some((m) => m.text === "nobody_killed"));
});

test("mafia cannot target mafia; doctor cannot heal the same player twice in a row", () => {
  let s = started(8);
  const mafia = byRole(s, "mafia");
  assert.ok(mafia.length >= 2);
  assert.ok(!nightTargets(s, mafia[0].id).some((seat) => seat.id === mafia[1].id));
  const [doctor] = byRole(s, "doctor");
  s = apply(s, doctor.id, { type: "night", target: doctor.id }, false, 1);
  s = tick(s, s.deadline!); // night over
  s = tick(s, s.deadline!); // day over → vote
  s = tick(s, s.deadline!); // vote over (nobody voted) → result
  s = tick(s, s.deadline!); // next night
  assert.equal(s.phase, "night");
  assert.ok(!nightTargets(s, doctor.id).some((seat) => seat.id === doctor.id));
});

test("vote: plurality is out, a tie saves everyone", () => {
  let s = started(6);
  s = tick(s, s.deadline!); // night with no actions → day
  s = tick(s, s.deadline!); // → vote
  assert.equal(s.phase, "vote");
  const [a, b, c] = alive(s);
  s = apply(s, a.id, { type: "vote", target: c.id }, false, 1);
  s = apply(s, b.id, { type: "vote", target: c.id }, false, 2);
  s = tick(s, s.deadline!);
  assert.equal(s.seats[c.id].alive, false);

  let t = started(6);
  t = tick(tick(t, t.deadline!), t.deadline! + 999_999);
  const [x, y] = alive(t);
  t = apply(t, x.id, { type: "vote", target: y.id }, false, 1);
  t = apply(t, y.id, { type: "vote", target: x.id }, false, 2);
  t = tick(t, t.deadline!);
  assert.equal(alive(t).length, 6);
  assert.equal(lastEvent(t).text === "vote_tie" || Object.values(t.chat).some((m) => m.text === "vote_tie"), true);
});

test("town wins when the mafia is voted out", () => {
  let s = started(5);
  const [mafia] = byRole(s, "mafia");
  s = tick(s, s.deadline!);
  s = tick(s, s.deadline!);
  for (const seat of alive(s)) s = apply(s, seat.id, { type: "vote", target: mafia.id }, false, 5);
  assert.equal(s.phase, "over");
  assert.equal(s.winner, "town");
});

test("mafia wins when they are at least half", () => {
  let s = started(4); // 1 mafia, detective, doctor, citizen
  const [mafia] = byRole(s, "mafia");
  for (let night = 0; night < 3 && s.phase !== "over"; night++) {
    const target = alive(s).find((seat) => seat.role !== "mafia")!;
    s = apply(s, mafia.id, { type: "night", target: target.id }, false, night);
    s = tick(s, s.deadline!);
    if (s.phase === "over") break;
    s = tick(s, s.deadline!);
    s = tick(s, s.deadline!);
    s = tick(s, s.deadline!);
  }
  assert.equal(s.winner, "mafia");
});

test("chat channels: mafia talk at night, ghosts talk to ghosts, town sleeps", () => {
  let s = started(6);
  const [mafia] = byRole(s, "mafia");
  const citizen = byRole(s, "citizen")[0];
  assert.equal(writableChannel(s, mafia.id), "mafia");
  assert.equal(writableChannel(s, citizen.id), null);
  s = apply(s, citizen.id, { type: "chat", text: "кто тут?" }, false, 1);
  assert.ok(!Object.values(s.chat).some((m) => m.text === "кто тут?"), "the town sleeps at night");
  assert.deepEqual(readableChannels(s, citizen.id), ["town"]);
  assert.ok(readableChannels(s, mafia.id).includes("mafia"));
});

test("a player who leaves mid-game is out", () => {
  let s = started(6);
  const leaving = alive(s)[2];
  s = syncPlayers(s, players(6).filter((p) => p.id !== leaving.id), 5);
  assert.equal(s.seats[leaving.id].alive, false);
  assert.equal(aliveWith(s, s.seats[leaving.id].role!).some((seat) => seat.id === leaving.id), false);
});

test("state survives a JSON Merge Patch round trip (null fields are dropped)", () => {
  let s = started(5);
  const before = JSON.parse(JSON.stringify(s));
  const over = { ...s, phase: "over" as const, deadline: null, winner: "town" as const };
  const patched = applyMergePatch(before, createMergePatch(before, JSON.parse(JSON.stringify(over)))!) as Record<string, unknown>;
  assert.equal("deadline" in patched, false, "null removes the field on clients");
  const restored = { ...newGame(), ...patched } as { deadline: number | null };
  assert.equal(restored.deadline, null, "defaults bring it back");
});

test("host can end a game in progress; others cannot", () => {
  const s = started(6);
  assert.equal(apply(s, "p3", { type: "lobby" }, false, 1).phase, "night");
  const back = apply(s, HOST, { type: "lobby" }, true, 1);
  assert.equal(back.phase, "lobby");
  assert.deepEqual(back.order, s.order);
  assert.ok(Object.values(back.seats).every((seat) => seat.alive && !seat.role));
});

test("doctor cannot change the choice once made", () => {
  let s = started(6);
  const [doctor] = byRole(s, "doctor");
  const [first, second] = alive(s).filter((seat) => seat.id !== doctor.id);
  s = apply(s, doctor.id, { type: "night", target: first.id }, false, 1);
  assert.equal(s.night.heal, first.id);
  assert.deepEqual(nightTargets(s, doctor.id), []);
  const after = apply(s, doctor.id, { type: "night", target: second.id }, false, 2);
  assert.equal(after.night.heal, first.id);
});

test("who was who: roles, how and when each player went out", () => {
  let s = started(6);
  const [mafia] = byRole(s, "mafia");
  const [doctor] = byRole(s, "doctor");
  const victim = byRole(s, "citizen")[0];
  s = apply(s, mafia.id, { type: "night", target: victim.id }, false, 1);
  s = apply(s, doctor.id, { type: "night", target: doctor.id }, false, 1);
  s = tick(s, s.deadline!); // night ends: victim is killed in night 1
  assert.deepEqual(s.seats[victim.id].out, { how: "night", round: 1 });
  s = tick(s, s.deadline!); // vote begins
  const voted = byRole(s, "citizen")[1];
  for (const seat of alive(s)) s = apply(s, seat.id, { type: "vote", target: voted.id }, false, 5);
  assert.deepEqual(s.seats[voted.id].out, { how: "vote", round: 1 });
  const rows = revealRows(s);
  assert.equal(rows.length, 6);
  assert.deepEqual(rows.map((r) => r.id), s.order);
  assert.equal(rows.find((r) => r.id === victim.id)!.out!.how, "night");
  assert.equal(rows.find((r) => r.id === mafia.id)!.out, null);
  assert.equal(rows.find((r) => r.id === mafia.id)!.role, "mafia");
});

test("night: a mafioso cannot change the target; two mafiosi choose independently", () => {
  let s = syncPlayers(newGame(), players(8), 0);
  s = apply(s, HOST, { type: "settings", settings: { mafiaCount: 2 } }, true, 0);
  s = apply(s, HOST, { type: "start" }, true, 0);
  const [m1, m2] = byRole(s, "mafia");
  const [a, b] = byRole(s, "citizen");
  s = apply(s, m1.id, { type: "night", target: a.id }, false, 1);
  assert.deepEqual(nightTargets(s, m1.id), [], "no choices left after the first one");
  s = apply(s, m1.id, { type: "night", target: b.id }, false, 2);
  assert.equal(s.night.kills[m1.id], a.id, "the first choice stands");
  assert.ok(nightTargets(s, m2.id).length > 0, "the other mafioso can still choose");
  s = apply(s, m2.id, { type: "night", target: b.id }, false, 3);
  assert.equal(s.night.kills[m1.id], a.id);
  assert.equal(s.night.kills[m2.id], b.id);
});
