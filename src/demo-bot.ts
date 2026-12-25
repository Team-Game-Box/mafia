// Demo bot: pure functions that choose a move for one player by the rules and the
// role the player can see. No React, no network, no timers: the hook in
// use-demo.ts runs them. The bot only sends ordinary actions, so the rules and the
// network format stay as they are.

import { type Action, type GameState, alive, nightTargets } from "./engine.ts";

export type DemoLang = "ru" | "en";

/** What the bot remembers within one phase of one round. */
export interface BotMemory {
  key: string;
  acted: boolean;
  chats: number;
  ready: boolean;
  /** The player it suspects today: it says the name, then votes for it. */
  suspect: string | null;
}

export interface BotStep {
  action: Action;
  /** Human pace: wait this long before sending. */
  delayMs: number;
  /** Memory after the action is sent. */
  memory: BotMemory;
}

/**
 * Names the studio phones use in a demo and when the visitor plays alone: ordinary full first
 * names of the interface language, never nicknames and never a transliteration of the other
 * language. The Russian ones are all in the declension dictionary.
 */
export const NAMES: Record<DemoLang, string[]> = {
  ru: ["Анна", "Дмитрий", "Елена", "Глеб"],
  en: ["Emma", "James", "Olivia", "Noah"],
};

/** Spare names for a seat whose default name equals the first player's name (the visitor typed it on phone 1). */
const SPARE: Record<DemoLang, string[]> = {
  ru: ["Игорь", "Марина", "Олег", "Ольга"],
  en: ["Lucas", "Grace", "Henry", "Chloe"],
};

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The default name of a phone. `avoid` is the first player's name: no phone gets the same one (not even the last). */
export function seatName(lang: DemoLang, seat: number, avoid = ""): string {
  const index = (seat - 1) % NAMES[lang].length;
  const own = NAMES[lang][index];
  if (!avoid || !same(own, avoid)) return own;
  const spare = SPARE[lang].filter((name) => !same(name, avoid));
  return spare[index % spare.length];
}

const DAY_LINES: Record<DemoLang, string[]> = {
  ru: ["Пока всё тихо.", "Кто-то ведёт себя странно.", "Я за мирных, честно.", "Давайте смотреть, кто молчит.", "Не торопимся, подумаем."],
  en: ["Quiet so far.", "Somebody is acting strange.", "I'm on the town's side, honest.", "Let's see who stays silent.", "No rush, let's think."],
};
const SUSPECT_LINES: Record<DemoLang, string[]> = {
  ru: ["Мне кажется, это {name}.", "Подозреваю {name}.", "{name}, что скажешь?"],
  en: ["I think it's {name}.", "I suspect {name}.", "{name}, what do you say?"],
};
const NIGHT_LINES: Record<DemoLang, string[]> = {
  ru: ["Берём одного из них.", "Выберем тихо."],
  en: ["We take one of them.", "Let's pick quietly."],
};

export const emptyMemory = (key = ""): BotMemory => ({ key, acted: false, chats: 0, ready: false, suspect: null });

const pick = <T>(items: T[], rnd: () => number): T => items[Math.floor(rnd() * items.length)];
const between = (min: number, max: number, rnd: () => number) => Math.round(min + rnd() * (max - min));

/** Who to vote against: a mafia the detective found, else a random player the bot has no reason to trust. */
export function chooseVote(game: GameState, me: string, rnd: () => number = Math.random): string | null {
  const mine = game.seats[me];
  const others = alive(game).filter((seat) => seat.id !== me);
  if (!mine || others.length === 0) return null;
  if (mine.role === "detective") {
    const found = others.find((seat) => game.checks[seat.id] === true);
    if (found) return found.id;
  }
  // Mafia never votes for a partner; the detective does not vote for someone cleared.
  let candidates = others;
  if (mine.role === "mafia") candidates = others.filter((seat) => seat.role !== "mafia");
  if (mine.role === "detective") candidates = others.filter((seat) => game.checks[seat.id] !== false);
  if (candidates.length === 0) candidates = others;
  return pick(candidates, rnd).id;
}

/** Night target by role: the mafia hits a non-mafia, the doctor heals, the detective checks. */
export function chooseNight(game: GameState, me: string, rnd: () => number = Math.random): string | null {
  const targets = nightTargets(game, me);
  if (targets.length === 0) return null;
  return pick(targets, rnd).id;
}

/** The next move of this player, or null when there is nothing to do right now. */
export function decide(game: GameState, me: string, prev: BotMemory, lang: DemoLang, rnd: () => number = Math.random): BotStep | null {
  const mine = game.seats[me];
  if (!mine || !mine.alive) return null;
  const key = `${game.round}:${game.phase}`;
  const mem = prev.key === key ? prev : emptyMemory(key);

  if (game.phase === "night") {
    if (mine.role === "mafia" && mem.chats === 0 && !mem.acted) {
      return { action: { type: "chat", text: pick(NIGHT_LINES[lang], rnd) }, delayMs: between(1000, 2500, rnd), memory: { ...mem, chats: 1 } };
    }
    const target = mem.acted ? null : chooseNight(game, me, rnd);
    if (!target) return null;
    return { action: { type: "night", target }, delayMs: between(1000, 4000, rnd), memory: { ...mem, acted: true } };
  }

  if (game.phase === "day") {
    const suspect = mem.suspect ?? chooseVote(game, me, rnd);
    if (mem.chats < 2 && mem.chats < (rnd() < 0.5 ? 1 : 2)) {
      const name = suspect ? game.seats[suspect]?.name : null;
      // The first line is a general remark, the second names the suspect.
      const text = mem.chats === 1 && name ? pick(SUSPECT_LINES[lang], rnd).replace("{name}", name) : pick(DAY_LINES[lang], rnd);
      return { action: { type: "chat", text }, delayMs: between(1500, 4000, rnd), memory: { ...mem, chats: mem.chats + 1, suspect } };
    }
    if (!mem.ready) return { action: { type: "ready" }, delayMs: between(1000, 3000, rnd), memory: { ...mem, ready: true, suspect } };
    return null;
  }

  if (game.phase === "vote") {
    if (mem.acted || me in game.votes) return null;
    const target = mem.suspect && game.seats[mem.suspect]?.alive && mem.suspect !== me ? mem.suspect : chooseVote(game, me, rnd);
    if (!target) return null;
    return { action: { type: "vote", target }, delayMs: between(1000, 4000, rnd), memory: { ...mem, acted: true } };
  }

  return null;
}
