// Russian declension of player names, written by hand (no dependency).
//
// Why our own module and not petrovich/shevchenko: we only need first names and nicknames in five
// cases, and the important thing is knowing what NOT to decline. The libraries decline anything that
// looks like a word and are tuned for full names with patronymics. Here a small dictionary of
// known names gives confident forms and a gender; everything else is declined only when it clearly
// looks like a Russian name, otherwise it stays as typed.
//
// The rules (what is declined and how a name is referred to) are in `declineName` and `refer`.

export type Case = "nom" | "gen" | "dat" | "acc" | "ins" | "prep";
/** m, f, or u when the name does not tell (Саша, Женя) or is not a known name. */
export type Gender = "m" | "f" | "u";

const MALE = `Александр Алексей Андрей Антон Артём Артур Борис Вадим Валентин Валерий Василий Виктор Виталий Владимир Владислав
Вячеслав Геннадий Георгий Глеб Григорий Данил Даниил Денис Дмитрий Евгений Егор Иван Игорь Илья Кирилл Константин Лев Леонид Максим
Марк Матвей Михаил Никита Николай Олег Павел Пётр Роман Руслан Рустам Семён Сергей Станислав Степан Тимофей Тимур Фёдор Юрий
Ярослав Эдуард Ян Влад Гена Дима Саня Миша Гриша Гоша Лёша Лёха Андрюша Вася Ваня Коля Петя Витя Толя Серёжа Паша Костя Стёпа Лёня
Тёма Рома Юра Жора Боря Лёва Тима Макс Данила Лука Фома Кузьма Ильдар Айрат Артемий Арсений Богдан Всеволод Гавриил Давид Захар Назар
Платон Святослав Эмиль Мирон Прохор Ренат Марат Тихон Елисей Ефим Герман Альберт Анатолий Аркадий Вениамин Вито Эрик Яков Лазарь Никодим
Валера Гарик Дэн Жека Кирюша Ромка Тимоха Вовка Вова Женёк Славик Стас Дениска Лёшка Санёк`.split(/\s+/);
const FEMALE = `Анна Анастасия Алина Алиса Алёна Александра Алла Валентина Валерия Вера Вероника Виктория Галина Дарья Диана
Евгения Екатерина Елена Елизавета Зоя Инна Ирина Карина Кира Клавдия Кристина Ксения Лариса Лидия Лилия Лия Любовь Людмила Маргарита
Марина Мария Милана Надежда Наталья Наталия Нина Оксана Олеся Ольга Полина Раиса Регина Светлана София Софья Тамара Татьяна Ульяна
Юлия Яна Аня Ася Вика Галя Даша Дана Катя Лена Лера Лиза Люба Люда Маша Надя Наташа Оля Рита Соня Таня Тоня Ира Юля Настя Ната
Света Зина Зара Эльвира Эльза Элина Злата Мила Майя Лада Ева Эмма Лиана Амина Алсу Гузель Ангелина Василиса Варвара Дарина Мирослава
Стефания Агата Агния Арина Кася Тася Уля Мира Маруся Дашка Анька Катюша Танюша Юлька Ленка Олька Настёна Алёнка Анюта Лиля Лилия`.split(/\s+/);
const EITHER = `Саша Женя Валя Шура Слава Сева Ника`.split(/\s+/);

/** Oblique stems that differ from the nominative (fleeting vowels). */
const OBLIQUE_STEM: Record<string, string> = { лев: "льв", пётр: "петр", павел: "павл" };

const norm = (s: string) => s.toLowerCase().replace(/ё/g, "е");
const DICT = new Map<string, Gender>();
for (const n of MALE) DICT.set(norm(n), "m");
for (const n of FEMALE) DICT.set(norm(n), "f");
for (const n of EITHER) DICT.set(norm(n), "u"); // last: wins over male/female duplicates (Рома, Дана)

const SIBILANT = /[жчшщ]$/;
const VELAR = /[гкх]$/;

interface Word {
  gender: Gender;
  forms: Record<Case, string>;
}

/** Declines one capitalised/known Cyrillic word, or returns null when it is not safe to. */
function declineWord(word: string): Word | null {
  if (!/^[А-Яа-яЁё]+$/.test(word)) return null;
  const lower = word.toLowerCase();
  const known = DICT.get(norm(word));
  const allCaps = word.length > 1 && word === word.toUpperCase();
  const capitalised = word[0] === word[0].toUpperCase() && word.slice(1) === word.slice(1).toLowerCase();
  // Unknown words only when they are neatly Capitalised: «Кактус», but not «кактус» or «ТЕНЬ».
  if (known === undefined && (!capitalised || word.length < 3)) return null;
  // Fleeting vowels (Игорёк → Игорька) are easy to get wrong: leave such nicknames alone.
  if (known === undefined && /(ок|ёк|ек|ец)$/.test(lower)) return null;
  const gender: Gender = known ?? "u";
  const stemWord = OBLIQUE_STEM[lower] ?? lower;
  const surname = known === undefined && /(ов|ев|ёв|ин|ын)$/.test(lower);

  let forms: Record<Case, string> | null = null;
  const make = (stem: string, e: [string, string, string, string, string]): Record<Case, string> => ({
    nom: lower,
    gen: stem + e[0],
    dat: stem + e[1],
    acc: stem + e[2],
    ins: stem + e[3],
    prep: stem + e[4],
  });
  const end = (s: string) => lower.endsWith(s);
  const cut = (n: number) => stemWord.slice(0, stemWord.length - n);

  if (end("ия")) forms = make(cut(1), ["и", "и", "ю", "ей", "и"]); // Мария, Анастасия
  else if (end("ья")) {
    const ins = lower === "илья" ? "ёй" : "ей"; // Ильёй, but Софьей
    forms = make(cut(1), ["и", "е", "ю", ins, "е"]); // Софья, Илья
  } else if (end("я")) forms = make(cut(1), ["и", "е", "ю", "ей", "е"]); // Юля, Катя, Женя
  else if (end("а")) {
    const stem = cut(1);
    const gen = SIBILANT.test(stem) || VELAR.test(stem) ? "и" : "ы";
    const ins = SIBILANT.test(stem) || stem.endsWith("ц") ? "ей" : "ой";
    forms = make(stem, [gen, "е", "у", ins, "е"]); // Анна, Дима, Никита, Маша
  } else if (end("ий")) forms = make(cut(1), ["я", "ю", "я", "ем", "и"]); // Юрий, Василий
  else if (end("й")) forms = make(cut(1), ["я", "ю", "я", "ем", "е"]); // Сергей, Николай
  else if (end("ь")) {
    if (known === undefined) return null; // Тень, Игорь-like nicknames: gender unknown, do not guess
    if (known === "f") forms = make(cut(1), ["и", "и", "ь", "ью", "и"]); // Любовь (acc = nom)
    else forms = make(cut(1), ["я", "ю", "я", "ем", "е"]); // Игорь, Лазарь
  } else if (/[бвгджзклмнпрстфхцчшщ]$/.test(lower)) {
    const ins = surname ? "ым" : SIBILANT.test(lower) ? "ем" : "ом";
    forms = make(stemWord, ["а", "у", "а", ins, "е"]); // Тимур, Марк, Лев, Иванов
  }
  if (!forms) return null; // ends in -о, -и, -у, -ы…: indeclinable (Ли, Дарио) or unclear

  const shaped = {} as Record<Case, string>;
  for (const c of Object.keys(forms) as Case[]) {
    const f = forms[c];
    shaped[c] = allCaps ? f.toUpperCase() : word[0] === word[0].toUpperCase() ? f[0].toUpperCase() + f.slice(1) : f;
  }
  shaped.nom = word;
  return { gender, forms: shaped };
}

/** All parts of a Russian name ("Анна-Мария"), or null when it is not a Russian name we can decline. */
function parse(name: string): Word[] | null {
  const parts = name.trim().split("-");
  const words: Word[] = [];
  for (const part of parts) {
    const w = declineWord(part);
    if (!w) return null;
    words.push(w);
  }
  return words;
}

/** True when `declineName` can put this name into a case. */
export function isDeclinable(name: string): boolean {
  return parse(name) !== null;
}

/** Gender by name; "u" for ambiguous names and for anything we cannot decline. */
export function genderOf(name: string): Gender {
  const words = parse(name);
  return words?.map((w) => w.gender).find((g) => g !== "u") ?? "u";
}

/** The name in the given case. Names we do not know how to decline come back as typed. */
export function declineName(name: string, c: Case): string {
  const words = parse(name);
  if (!words) return name;
  return words.map((w) => w.forms[c]).join("-");
}

const PLAYER: Record<Case, string> = { nom: "игрок", gen: "игрока", dat: "игроку", acc: "игрока", ins: "игроком", prep: "игроке" };

/**
 * How to name a player in a sentence in the given case: «Анну» for a name we can decline,
 * «игрока «xX_Killer_Xx»» for anything else (Latin letters, digits, emoji, mixes). The name stays as typed.
 */
export function refer(name: string, c: Case): string {
  return isDeclinable(name) ? declineName(name, c) : `${PLAYER[c]} «${name.trim()}»`;
}

/** Russian plural: 1 голос, 2 голоса, 5 голосов. */
export function plural(n: number, one: string, few: string, many: string): string {
  const mod100 = Math.abs(n) % 100;
  const mod10 = mod100 % 10;
  if (mod100 >= 11 && mod100 <= 14) return many;
  if (mod10 === 1) return one;
  if (mod10 >= 2 && mod10 <= 4) return few;
  return many;
}
