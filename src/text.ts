// Mafia texts in English and Russian. The Russian version must have the same shape.
import { type Gender, genderOf, isDeclinable, plural, refer } from "./declension.ts";
import type { ChatMessage, Phase, Role } from "./engine";

export type MafiaLang = "en" | "ru";

/** Words that agree with the gender of the player they are about. English has one form. */
type Gendered = Record<Gender, string>;
const same = (word: string): Gendered => ({ m: word, f: word, u: word });

const en = {
  lang: "en" as MafiaLang,
  title: "Mafia",
  madeWith: "Made on Team Game Box",
  tgbUrl: "https://tgb.kovalev.app/",
  tagline: "The classic party game. A narrator that never gets tired, chat for the town and a secret chat for the mafia.",
  name: "Your name",
  code: "Room code",
  create: "Create a room",
  join: "Join",
  connecting: "Connecting…",
  reconnecting: "Reconnecting…",
  room: "Room",
  copyLink: "Copy invite link",
  copied: "Link copied",
  leave: "Leave",
  soundOn: "Sound on: signal before the timer ends",
  soundOff: "Sound off",
  endGame: "End game",
  endGameConfirm: "End the game for everyone and go back to the lobby?",
  host: "host",
  you: "you",
  gendered: { dead: same("out"), away: same("away"), ready: same("Ready to vote"), deadNight: same("You are out. Watch the night with the other ghosts.") },
  lobby: {
    title: "Waiting for players",
    hint: "Share the code or the link. You need at least {min} players.",
    start: "Start the game",
    waitHost: "The host will start the game",
    needMore: "{n} more needed to start",
    ready: "{n} players, ready to start",
    settings: "Settings",
    night: "Night, s",
    day: "Discussion, s",
    vote: "Vote, s",
    doctor: "Doctor",
    detective: "Detective",
    mafia: "Mafia",
    auto: "auto",
    players: "Players",
    makeHost: "Make host",
  },
  phase: { lobby: "Lobby", night: "Night", day: "Day", vote: "Vote", result: "Verdict", over: "Game over" } satisfies Record<Phase, string>,
  role: {
    mafia: { name: "Mafia", text: "At night, agree with your partners in the secret chat and choose a victim. By day, pretend to be a peaceful citizen." },
    detective: { name: "Detective", text: "Each night, check one player: you will learn whether they are mafia. Help the town without getting killed." },
    doctor: { name: "Doctor", text: "Each night, save one player from the mafia. You cannot save the same player two nights in a row." },
    citizen: { name: "Citizen", text: "Sleep at night. By day, find the mafia in the discussion and vote them out." },
  } satisfies Record<Role, { name: string; text: string }>,
  yourRole: "Your card",
  tapToReveal: "Tap to look at your card",
  hideCard: "Hide",
  chosen: "Chosen: {name}",
  confirm: "Confirm",
  cancel: "Cancel",
  tabs: { players: "Players", chat: "Chat" },
  action: {
    mafia: "Choose a victim",
    doctor: "Choose who to save",
    detective: "Choose who to check",
    citizen: "The town sleeps. Wait for the morning.",
    done: "Your choice is made. Waiting for the others…",
    confirm: { kill: "Kill {name}?", save: "Save {name}?", check: "Check {name}?", vote: "Vote against {name}?" },
    saveFinal: "The choice is final: you can't change it tonight.",
    kill: "Kill",
    save: "Save",
    check: "Check",
    vote: "Vote",
    skip: "Skip vote",
    readyDone: "Waiting for others to be ready…",
    isMafia: "mafia",
    notMafia: "not mafia",
    votes: "votes",
  },
  chat: {
    town: "Town",
    mafia: "Mafia",
    ghosts: "Ghosts",
    placeholder: { town: "Say something…", mafia: "Only the mafia sees this…", ghosts: "Only the out players see this…" },
    sleeping: "The town is asleep",
    send: "Send",
    narrator: "Narrator",
  },
  over: { town: "The town wins!", mafia: "The mafia wins!", again: "Play again", toLobby: "Back to lobby", roles: "Who was who", colPlayer: "Player", colRole: "Role", colStatus: "Status", alive: "Survived", night: "Night {n}", vote: "Vote {n}", left: "Left", waitHost: "The host decides whether to play again" },
  events: {
    game_started: "The game begins: {players} players, {mafia} mafia among them. Look at your card.",
    night_falls: "Night {round}. The town falls asleep. The mafia wakes up.",
    killed_at_night: "Morning. {name} was killed tonight. They were {role}.",
    nobody_killed: "Morning. Nobody died tonight.",
    day_begins: "The town wakes up. Discuss: who is the mafia?",
    vote_begins: "Time to vote.",
    voted_out: "The town voted out {name} ({votes} votes). They were {role}.",
    vote_tie: "The votes are split. Nobody leaves today.",
    player_left: "{name} left the game.",
    game_over: "Game over.",
  },
  errors: { room_not_found: "Room not found", room_full: "The room is full", kicked: "You were removed from this room", network: "Cannot reach the server", generic: "Something went wrong" },
};

export type MafiaText = typeof en;

const ru: MafiaText = {
  lang: "ru",
  title: "Мафия",
  madeWith: "Сделано на Team Game Box",
  tgbUrl: "https://tgb.kovalev.app/ru/",
  tagline: "Классическая игра для компании. Ведущий, который не устаёт, чат для города и тайный чат для мафии.",
  name: "Твоё имя",
  code: "Код комнаты",
  create: "Создать комнату",
  join: "Войти",
  connecting: "Подключаюсь…",
  reconnecting: "Переподключаюсь…",
  room: "Комната",
  copyLink: "Скопировать ссылку",
  copied: "Ссылка скопирована",
  leave: "Выйти",
  soundOn: "Звук включён: сигнал перед концом таймера",
  soundOff: "Звук выключен",
  endGame: "Закончить игру",
  endGameConfirm: "Закончить игру для всех и вернуться в лобби?",
  host: "хост",
  you: "ты",
  gendered: {
    dead: { m: "выбыл", f: "выбыла", u: "выбыл(а)" },
    away: { m: "отошёл", f: "отошла", u: "отошёл(ла)" },
    ready: { m: "Готов голосовать", f: "Готова голосовать", u: "Готов(а) голосовать" },
    deadNight: { m: "Ты выбыл. Наблюдай за ночью вместе с другими призраками.", f: "Ты выбыла. Наблюдай за ночью вместе с другими призраками.", u: "Ты выбыл(а). Наблюдай за ночью вместе с другими призраками." },
  },
  lobby: {
    title: "Ждём игроков",
    hint: "Отправь код или ссылку. Нужно минимум {min} игрока.",
    start: "Начать игру",
    waitHost: "Игру начнёт хост",
    needMore: "Нужно ещё игроков: {n}",
    ready: "Игроков: {n}, можно начинать",
    settings: "Настройки",
    night: "Ночь, с",
    day: "Обсуждение, с",
    vote: "Голосование, с",
    doctor: "Доктор",
    detective: "Комиссар",
    mafia: "Мафия",
    auto: "авто",
    players: "Игроки",
    makeHost: "Сделать хостом",
  },
  phase: { lobby: "Лобби", night: "Ночь", day: "День", vote: "Голосование", result: "Итог", over: "Конец игры" },
  role: {
    mafia: { name: "Мафия", text: "Ночью договорись с сообщниками в тайном чате и выбери жертву. Днём притворяйся мирным жителем." },
    detective: { name: "Комиссар", text: "Каждую ночь проверяй одного игрока: узнаешь, мафия он или нет. Помоги городу и не попадись." },
    doctor: { name: "Доктор", text: "Каждую ночь спасай одного игрока от мафии. Одного и того же — не две ночи подряд." },
    citizen: { name: "Мирный житель", text: "Ночью спи. Днём вычисли мафию в обсуждении и проголосуй против неё." },
  },
  yourRole: "Твоя карта",
  tapToReveal: "Нажми, чтобы посмотреть карту",
  hideCard: "Спрятать",
  chosen: "Выбрано: {name}",
  confirm: "Подтвердить",
  cancel: "Отмена",
  tabs: { players: "Игроки", chat: "Чат" },
  action: {
    mafia: "Выбери жертву",
    doctor: "Выбери, кого спасти",
    detective: "Выбери, кого проверить",
    citizen: "Город спит. Дождись утра.",
    done: "Выбор сделан. Ждём остальных…",
    confirm: { kill: "Убить {name}?", save: "Спасти {name}?", check: "Проверить {name}?", vote: "Голос против {name}?" },
    saveFinal: "Выбор окончательный: этой ночью его не изменить.",
    kill: "Убить",
    save: "Спасти",
    check: "Проверить",
    vote: "Против",
    skip: "Воздержаться",
    readyDone: "Ждём, пока все будут готовы…",
    isMafia: "мафия",
    notMafia: "не мафия",
    votes: "голосов",
  },
  chat: {
    town: "Город",
    mafia: "Мафия",
    ghosts: "Призраки",
    placeholder: { town: "Скажи что-нибудь…", mafia: "Это видит только мафия…", ghosts: "Это видят только выбывшие…" },
    sleeping: "Город спит",
    send: "Отправить",
    narrator: "Ведущий",
  },
  over: { town: "Победил город!", mafia: "Победила мафия!", again: "Сыграть ещё", toLobby: "В лобби", roles: "Кто кем был", colPlayer: "Игрок", colRole: "Роль", colStatus: "Итог", alive: "Дожил", night: "Ночь {n}", vote: "Голосование {n}", left: "Вышел", waitHost: "Хост решает, играть ли снова" },
  events: {
    game_started: "Игра началась: {players} игроков, среди них {mafia} мафии. Посмотри свою карту.",
    night_falls: "Ночь {round}. Город засыпает. Просыпается мафия.",
    killed_at_night: "Утро. Этой ночью убит(а) {name}. Карта: {role}.",
    nobody_killed: "Утро. Этой ночью никто не погиб.",
    day_begins: "Город просыпается. Обсуждаем: кто мафия?",
    vote_begins: "Время голосовать.",
    voted_out: "Город изгнал {name} ({votes} голосов). Карта: {role}.",
    vote_tie: "Голоса разделились. Сегодня никто не уходит.",
    player_left: "{name} покинул(а) игру.",
    game_over: "Игра окончена.",
  },
  errors: { room_not_found: "Комната не найдена", room_full: "В комнате нет мест", kicked: "Тебя убрали из этой комнаты", network: "Сервер не отвечает", generic: "Что-то пошло не так" },
};

export const mafiaText: Record<MafiaLang, MafiaText> = { en, ru };

/** "{name} was …" → text with parameters. */
export function fill(template: string, params: Record<string, string> = {}): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => params[key] ?? "");
}

/** Short pronoun-free sentence about the role, agreeing with the gender: «Она была мафией.» */
const ROLE_INSTRUMENTAL: Record<Role, string> = { mafia: "мафией", detective: "комиссаром", doctor: "доктором", citizen: "мирным жителем" };
const roleSentence = (t: MafiaText, role: Role, gender: Gender): string =>
  gender === "m" ? `Он был ${ROLE_INSTRUMENTAL[role]}.` : gender === "f" ? `Она была ${ROLE_INSTRUMENTAL[role]}.` : `Карта: ${t.role[role].name.toLowerCase()}.`;

/** Text for a confirmation sheet: «Убить Анну?», «Голос против Димы?». */
export function confirmText(t: MafiaText, kind: "kill" | "save" | "check" | "vote", name: string): string {
  const shown = t.lang === "ru" ? refer(name, kind === "vote" ? "gen" : "acc") : name;
  return fill(t.action.confirm[kind], { name: shown });
}

/** Russian narrator sentences that mention a player. Names go into the right case; gender comes from the name. */
function russianEvent(t: MafiaText, code: string, p: Record<string, string>): string | null {
  const name = p.name ?? "";
  const gender = genderOf(name);
  const role = (p.role as Role) in ROLE_INSTRUMENTAL ? (p.role as Role) : "citizen";
  switch (code) {
    case "killed_at_night":
      return `Утро. Этой ночью убили ${refer(name, "acc")}. ${roleSentence(t, role, gender)}`;
    case "voted_out": {
      const n = Number(p.votes);
      return `Город изгнал ${refer(name, "acc")}: ${n} ${plural(n, "голос", "голоса", "голосов")}. ${roleSentence(t, role, gender)}`;
    }
    case "player_left":
      if (!isDeclinable(name)) return `Игрок «${name.trim()}» покинул игру.`; // «игрок» is masculine
      if (gender === "m") return `${name.trim()} покинул игру.`;
      if (gender === "f") return `${name.trim()} покинула игру.`;
      // Саша, Женя: the verb would have to guess, so say it without one.
      return `${refer(name, "gen")} больше нет в игре.`;
    case "game_started":
      return `Игра началась: игроков — ${p.players}, мафии — ${p.mafia}. Посмотри свою карту.`;
    default:
      return null;
  }
}

/** Narrator message text in the chosen language. */
export function eventText(t: MafiaText, message: ChatMessage): string {
  const template = t.events[message.text as keyof MafiaText["events"]];
  if (!template) return message.text;
  const params = { ...(message.params ?? {}) };
  if (t.lang === "ru") {
    const text = russianEvent(t, message.text, params);
    if (text) return text;
  }
  if (params.role) params.role = t.role[params.role as Role]?.name ?? params.role;
  return fill(template, params);
}

/** A word about the player that agrees with their gender (выбыл / выбыла). */
export function gendered(t: MafiaText, key: keyof MafiaText["gendered"], name: string | undefined): string {
  return t.gendered[key][name ? genderOf(name) : "u"];
}
