import { test } from "node:test";
import assert from "node:assert/strict";
import { cueFor } from "./timer-sound.ts";

const D = 100_000;
const at = (left: number) => D - left * 1000;

test("beep at 10 s before the end of discussion and vote", () => {
  assert.equal(cueFor("day", D, at(10)), "warn");
  assert.equal(cueFor("vote", D, at(10)), "warn");
  assert.equal(cueFor("day", D, at(9.5)), "warn", "still 10 s on the screen");
  assert.equal(cueFor("day", D, at(11)), null);
  assert.equal(cueFor("day", D, at(9)), null);
});

test("quiet ticks on the last three seconds", () => {
  for (const left of [3, 2, 1]) assert.equal(cueFor("vote", D, at(left)), "tick");
  assert.equal(cueFor("vote", D, at(0)), null, "time is up");
  assert.equal(cueFor("vote", D, at(-5)), null);
});

test("other phases and no deadline are silent", () => {
  for (const phase of ["lobby", "night", "result", "over"] as const) assert.equal(cueFor(phase, D, at(10)), null);
  assert.equal(cueFor("day", null, 0), null);
});
