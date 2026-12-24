// Mafia texts in English and Russian. The Russian version must have the same shape.
import type { ChatMessage, Phase, Role } from "./engine";

const en = {
  title: "Mafia",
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
  host: "host",
  you: "you",
  away: "away",
  dead: "out",
  lobby: {
    title: "Waiting for players",
    hint: "Share the code or the link. You need at least {min} players.",
    start: "Start the game",
    waitHost: "The host will start the game",
    settings: "Settings",
    night: "Night, s",
    day: "Discussion, s",
    vote: "Vote, s",
    doctor: "Doctor",
    detective: "Detective",
    mafia: "Mafia",
    auto: "auto",
    players: "Players",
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
  action: {
    mafia: "Choose a victim",
    doctor: "Choose who to save",
    detective: "Choose who to check",
    citizen: "The town sleeps. Wait for the morning.",
    deadNight: "You are out. Watch the night with the other ghosts.",
    done: "Your choice is made. Waiting for the others…",
    kill: "Kill",
    save: "Save",
    check: "Check",
    vote: "Vote",
    skip: "Skip vote",
    ready: "Ready to vote",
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
  over: { town: "The town wins!", mafia: "The mafia wins!", again: "Play again", toLobby: "Back to lobby", roles: "Everyone's cards" },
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
  title: "Мафия",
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
  host: "хост",
  you: "ты",
  away: "отошёл",
  dead: "выбыл",
  lobby: {
    title: "Ждём игроков",
    hint: "Отправь код или ссылку. Нужно минимум {min} игрока.",
    start: "Начать игру",
    waitHost: "Игру начнёт хост",
    settings: "Настройки",
    night: "Ночь, с",
    day: "Обсуждение, с",
    vote: "Голосование, с",
    doctor: "Доктор",
    detective: "Комиссар",
    mafia: "Мафия",
    auto: "авто",
    players: "Игроки",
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
  action: {
    mafia: "Выбери жертву",
    doctor: "Выбери, кого спасти",
    detective: "Выбери, кого проверить",
    citizen: "Город спит. Дождись утра.",
    deadNight: "Ты выбыл. Наблюдай за ночью вместе с другими призраками.",
    done: "Выбор сделан. Ждём остальных…",
    kill: "Убить",
    save: "Спасти",
    check: "Проверить",
    vote: "Против",
    skip: "Воздержаться",
    ready: "Готов голосовать",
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
  over: { town: "Победил город!", mafia: "Победила мафия!", again: "Сыграть ещё", toLobby: "В лобби", roles: "Карты игроков" },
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

export type MafiaLang = "en" | "ru";
export const mafiaText: Record<MafiaLang, MafiaText> = { en, ru };

/** "{name} was …" → text with parameters. */
export function fill(template: string, params: Record<string, string> = {}): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => params[key] ?? "");
}

/** Narrator message text in the chosen language. */
export function eventText(t: MafiaText, message: ChatMessage): string {
  const template = t.events[message.text as keyof MafiaText["events"]];
  if (!template) return message.text;
  const params = { ...(message.params ?? {}) };
  if (params.role) params.role = t.role[params.role as Role]?.name ?? params.role;
  return fill(template, params);
}
