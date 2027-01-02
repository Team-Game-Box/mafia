import { studioLang, studioSeatOf } from "./studio-guard";
import type { MafiaLang } from "./text";

/** Same key as the TGB site, so the choice is shared. */
export const LANG_KEY = "tgb-lang";

/**
 * The language the game starts in. Priority: studio page language, then the user's saved choice (the old
 * game-specific key is still read so nobody loses their choice), then the first supported entry of navigator.languages.
 */
export function detectLang(): MafiaLang {
  const fromStudio = studioSeatOf() !== null ? studioLang() : null;
  if (fromStudio) return fromStudio;
  const saved = localStorage.getItem(LANG_KEY) ?? localStorage.getItem("tgb:lang");
  if (saved === "ru" || saved === "en") return saved;
  const languages = navigator.languages?.length ? navigator.languages : [navigator.language];
  const preferred = languages.map((l) => String(l).toLowerCase().split("-")[0]).find((l) => l === "ru" || l === "en");
  return preferred === "ru" ? "ru" : "en";
}
