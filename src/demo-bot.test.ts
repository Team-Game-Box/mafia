import { test } from "node:test";
import assert from "node:assert/strict";
import { type GameState, apply, newGame, syncPlayers, tick } from "./engine.ts";
import { type BotMemory, NAMES, chooseNight, chooseVote, decide, emptyMemory, seatName } from "./demo-bot.ts";
import { declineName } from "./declension.ts";

const players = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}` }));
const started = (n = 4): GameState => apply(syncPlayers(newGame(), players(n), 0), "p0", { type: "start" }, true, 0);
const withRole = (s: GameState, role: string) => Object.values(s.seats).find((seat) => seat.role === role)!;
const rnd = () => 0.3;

test("night: mafia targets a non-mafia, doctor and detective get legal targets", () => {
  const s = started(6);
  for (const seat of Object.values(s.seats)) {
    const target = chooseNight(s, seat.id, rnd);
    if (seat.role === "citizen") assert.equal(target, null);
    else assert.ok(target);
    if (seat.role === "mafia") assert.notEqual(s.seats[target!].role, "mafia");
    if (seat.role === "detective") assert.notEqual(target, seat.id);
  }
});

test("vote: the detective votes for a mafia it found, mafia spares partners", () => {
  let s = started(6);
  const detective = withRole(s, "detective");
  const mafia = withRole(s, "mafia");
  s = { ...s, checks: { [mafia.id]: true } };
  assert.equal(chooseVote(s, detective.id, rnd), mafia.id);
  for (let i = 0; i < 10; i++) assert.notEqual(s.seats[chooseVote(s, mafia.id, Math.random)!].role, "mafia");
});

/** Four bots play against the real rules to the end: every step is legal and the match finishes. */
test("four bots play a whole match", () => {
  for (let game = 0; game < 30; game++) {
    let s = started(4);
    const memory: Record<string, BotMemory> = {};
    for (let step = 0; step < 400 && s.phase !== "over"; step++) {
      let moved = false;
      for (const id of s.order) {
        const next = decide(s, id, memory[id] ?? emptyMemory(), "ru");
        if (!next) continue;
        assert.ok(next.delayMs >= 1000 && next.delayMs <= 4000);
        const after = apply(s, id, next.action, id === "p0", 0);
        memory[id] = next.memory;
        moved = moved || after !== s;
        s = after;
      }
      // Nobody can act: only time passes (the result phase, a tied vote).
      if (!moved) s = tick(s, 1e12);
    }
    assert.equal(s.phase, "over", "the match finished");
    assert.ok(s.winner);
  }
});

test("chat lines are short and never say the speaker is a bot", () => {
  const s = started(4);
  const me = Object.keys(s.seats)[0];
  const day = { ...s, phase: "day" as const, round: 1 };
  for (const lang of ["ru", "en"] as const) {
    let mem = emptyMemory();
    for (let i = 0; i < 20; i++) {
      const step = decide(day, me, mem, lang, Math.random);
      if (!step) break;
      mem = step.memory;
      if (step.action.type === "chat") {
        assert.ok(step.action.text.length <= 60);
        assert.doesNotMatch(step.action.text, /\b(ИИ|бот|AI|bot)\b/i);
      }
    }
  }
});

test("demo names are known names for declension", () => {
  assert.equal(declineName("Анна", "acc"), "Анну");
  assert.equal(declineName("Дмитрий", "gen"), "Дмитрия");
  assert.equal(declineName("Елена", "dat"), "Елене");
  assert.equal(declineName("Глеб", "gen"), "Глеба");
  assert.equal(NAMES.ru.length, 4);
  for (const name of [...NAMES.ru, "Игорь", "Марина", "Олег", "Ольга"]) assert.notEqual(declineName(name, "gen"), null, name);
});

test("demo names are written in the interface language", () => {
  for (const name of NAMES.ru) assert.match(name, /^[А-ЯЁ][а-яё]+$/);
  for (const name of NAMES.en) assert.match(name, /^[A-Z][a-z]+$/);
  for (const seat of [1, 2, 3, 4]) {
    assert.match(seatName("ru", seat, NAMES.ru[seat - 1]), /^[А-ЯЁ]/);
    assert.match(seatName("en", seat, NAMES.en[seat - 1]), /^[A-Z][a-z]+$/);
  }
});

test("the default name of a phone never repeats the first player's name", () => {
  assert.equal(seatName("ru", 2), "Дмитрий");
  assert.equal(seatName("ru", 4), "Глеб");
  assert.notEqual(seatName("ru", 4, "глеб"), "Глеб");
  assert.notEqual(seatName("ru", 2, "Дмитрий "), "Дмитрий");
  assert.equal(seatName("en", 3, "Emma"), "Olivia");
  const names = [2, 3, 4].map((seat) => seatName("ru", seat, "Елена"));
  assert.equal(new Set([...names, "Елена"].map((n) => n.toLowerCase())).size, 4);
});
