import { test } from "node:test";
import assert from "node:assert/strict";
import type { ChatMessage } from "./engine.ts";
import { confirmText, eventText, gendered, mafiaText } from "./text.ts";

const ru = mafiaText.ru;
const en = mafiaText.en;
const event = (text: string, params: Record<string, string>): ChatMessage => ({ seq: 1, channel: "town", from: "narrator", text, params, at: 0 });
const killed = (name: string, role = "citizen") => eventText(ru, event("killed_at_night", { name, role }));
const voted = (name: string, votes: number, role = "mafia") => eventText(ru, event("voted_out", { name, role, votes: String(votes) }));
const left = (name: string) => eventText(ru, event("player_left", { name }));

test("night kill: accusative, role agrees with the gender", () => {
  assert.equal(killed("Анна", "mafia"), "Утро. Этой ночью убили Анну. Она была мафией.");
  assert.equal(killed("Дима", "doctor"), "Утро. Этой ночью убили Диму. Он был доктором.");
  assert.equal(killed("Саша", "detective"), "Утро. Этой ночью убили Сашу. Карта: комиссар.");
  assert.equal(killed("Игорь"), "Утро. Этой ночью убили Игоря. Он был мирным жителем.");
  assert.equal(killed("Любовь"), "Утро. Этой ночью убили Любовь. Она была мирным жителем.");
});

test("vote out: plural of голос and the same agreement", () => {
  assert.equal(voted("Лена", 1), "Город изгнал Лену: 1 голос. Она была мафией.");
  assert.equal(voted("Тимур", 3), "Город изгнал Тимура: 3 голоса. Он был мафией.");
  assert.equal(voted("Женя", 5, "citizen"), "Город изгнал Женю: 5 голосов. Карта: мирный житель.");
});

test("leaving: verb by gender, no verb when unsure, quoted nickname otherwise", () => {
  assert.equal(left("Анна"), "Анна покинула игру.");
  assert.equal(left("Дима"), "Дима покинул игру.");
  assert.equal(left("Саша"), "Саши больше нет в игре.");
  assert.equal(left("Валя"), "Вали больше нет в игре.");
});

test("names we cannot decline: «игрок «ник»» in every sentence", () => {
  assert.equal(killed("xX_Killer_Xx", "mafia"), "Утро. Этой ночью убили игрока «xX_Killer_Xx». Карта: мафия.");
  assert.equal(voted("Dima", 2), "Город изгнал игрока «Dima»: 2 голоса. Карта: мафия.");
  assert.equal(left("xX_Killer_Xx"), "Игрок «xX_Killer_Xx» покинул игру.");
  assert.equal(left("😎"), "Игрок «😎» покинул игру.");
});

test("other narrator lines are unchanged apart from the numbers", () => {
  assert.equal(eventText(ru, event("night_falls", { round: "2" })), "Ночь 2. Город засыпает. Просыпается мафия.");
  assert.equal(eventText(ru, event("game_started", { players: "6", mafia: "2" })), "Игра началась: игроков — 6, мафии — 2. Посмотри свою карту.");
  assert.equal(eventText(ru, event("vote_tie", {})), "Голоса разделились. Сегодня никто не уходит.");
});

test("English text is unchanged and names stay as typed", () => {
  assert.equal(eventText(en, event("killed_at_night", { name: "Анна", role: "mafia" })), "Morning. Анна was killed tonight. They were Mafia.");
  assert.equal(eventText(en, event("voted_out", { name: "Dima", role: "citizen", votes: "3" })), "The town voted out Dima (3 votes). They were Citizen.");
  assert.equal(eventText(en, event("player_left", { name: "Саша" })), "Саша left the game.");
  assert.equal(confirmText(en, "kill", "Анна"), "Kill Анна?");
  assert.equal(confirmText(en, "vote", "Dima"), "Vote against Dima?");
});

test("confirmation sheet: kill, save, check and vote take the right case", () => {
  assert.equal(confirmText(ru, "kill", "Анна"), "Убить Анну?");
  assert.equal(confirmText(ru, "save", "Саша"), "Спасти Сашу?");
  assert.equal(confirmText(ru, "check", "Дима"), "Проверить Диму?");
  assert.equal(confirmText(ru, "vote", "Анна"), "Голос против Анны?");
  assert.equal(confirmText(ru, "vote", "xX_Killer_Xx"), "Голос против игрока «xX_Killer_Xx»?");
});

test("your own status words agree with your name", () => {
  assert.equal(gendered(ru, "dead", "Анна"), "выбыла");
  assert.equal(gendered(ru, "dead", "Дима"), "выбыл");
  assert.equal(gendered(ru, "dead", "Саша"), "выбыл(а)");
  assert.equal(gendered(ru, "away", "xX_Killer_Xx"), "отошёл(ла)");
  assert.equal(gendered(ru, "ready", "Анна"), "Готова голосовать");
  assert.equal(gendered(en, "dead", "Анна"), "out");
});
