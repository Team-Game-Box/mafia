// Mafia UI. Everything is rendered from the game state; actions go through send().

import { cn } from "cn";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown, Copy, Flag, EyeOff, Handshake, X, LogOut, MessageCircle, Moon, Send, Skull, Sun, Users, Vote, Volume2, VolumeX } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  type Channel,
  type GameState,
  type Role,
  type Seat,
  MIN_PLAYERS,
  alive,
  mafiaCountFor,
  nightChoice,
  nightTargets,
  revealRows,
  readableChannels,
  voteCounts,
  writableChannel,
} from "./engine";
import { CardBackArt, DetectiveArt, MafiaWinArt, RoleArt, RoleWatermark, TownWinArt } from "./art";
import { type MafiaLang, type MafiaText, confirmText, eventText, fill, gendered, mafiaText } from "./text";
import { BorderBeam } from "./ui/border-beam";
import { DotPattern } from "./ui/dot-pattern";
import { Logo } from "./ui/logo";
import { ShimmerButton } from "./ui/shimmer-button";
import { useDemo } from "./use-demo";
import { useTimerSound } from "./use-timer-sound";
import { studioLang, studioSeatOf } from "./studio-guard";
import { type MafiaSession, useMafia } from "./use-mafia";

const AVATAR_COLORS = ["bg-sky-400", "bg-fuchsia-400", "bg-emerald-400", "bg-amber-400", "bg-rose-400", "bg-indigo-400", "bg-lime-400", "bg-orange-400"];
const ROLE_STYLE: Record<Role, { gradient: string; glow: string }> = {
  mafia: { gradient: "from-rose-500/90 via-red-700/80 to-zinc-950", glow: "bg-rose-400/40" },
  detective: { gradient: "from-sky-400/90 via-indigo-600/80 to-zinc-950", glow: "bg-sky-300/40" },
  doctor: { gradient: "from-emerald-400/90 via-teal-600/80 to-zinc-950", glow: "bg-emerald-300/40" },
  citizen: { gradient: "from-amber-300/90 via-orange-500/80 to-zinc-950", glow: "bg-amber-200/40" },
};
const ROLE_ORDER: Role[] = ["mafia", "detective", "doctor", "citizen"];

const LANG_KEY = "tgb-lang"; // same key as the TGB site, so the choice is shared
function useLang(): [MafiaLang, (lang: MafiaLang) => void] {
  const [lang, setLang] = useState<MafiaLang>("en");
  useEffect(() => {
    // Priority: studio page language, then the user's saved choice (the old game-specific key is
    // still read so nobody loses their choice), then the first supported entry of navigator.languages.
    const fromStudio = studioSeatOf() !== null ? studioLang() : null;
    if (fromStudio) return setLang(fromStudio);
    const saved = localStorage.getItem(LANG_KEY) ?? localStorage.getItem("tgb:lang");
    const languages = navigator.languages?.length ? navigator.languages : [navigator.language];
    const preferred = languages.map((l) => String(l).toLowerCase().split("-")[0]).find((l) => l === "ru" || l === "en");
    setLang(saved === "ru" || saved === "en" ? saved : preferred === "ru" ? "ru" : "en");
  }, []);
  return [lang, (next) => (localStorage.setItem(LANG_KEY, next), setLang(next))];
}

export function MafiaApp() {
  const session = useMafia();
  const [lang, setLang] = useLang();
  useDemo(session, lang);
  const [soundOn, setSoundOn] = useTimerSound(session.game, session.clockOffset);
  const t = mafiaText[lang];
  const night = session.game?.phase === "night";
  // A game is running: on a phone everything fits one screen, with no page scroll.
  const inGame = !!session.room && !!session.game && session.game.phase !== "lobby";
  const [chatOpen, setChatOpen] = useState(false);
  const unread = useUnread(session, chatOpen);

  return (
    <div className={cn("relative min-h-dvh overflow-hidden transition-colors duration-1000", inGame && "max-lg:flex max-lg:h-dvh max-lg:flex-col", !session.room && "flex h-dvh flex-col", night ? "bg-[#05060f]" : "bg-black")}>
      <Backdrop night={night} />
      <header className="relative z-10 border-b border-white/10 bg-black/40 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="mx-auto flex h-14 short:h-12 max-w-6xl items-center gap-1 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:gap-3">
          <a href="/" className="flex min-h-11 min-w-11 items-center justify-center gap-2 text-sm text-neutral-300 hover:text-white">
            <Logo size={22} />
            <span className="hidden sm:inline">TGB</span>
          </a>
          <span className="text-neutral-700">/</span>
          <span className="truncate font-semibold text-white">{t.title}</span>
          <div className="ml-auto flex items-center gap-0.5 sm:gap-2">
            {inGame && (
              <button onClick={() => setChatOpen(true)} aria-label={t.tabs.chat} className="relative flex min-h-11 min-w-11 items-center justify-center rounded-md px-2 text-neutral-300 hover:bg-white/5 hover:text-white lg:hidden">
                <MessageCircle className="size-5" />
                {unread > 0 && <span className="absolute right-0.5 top-0.5 grid min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-xs font-semibold text-white">{unread > 9 ? "9+" : unread}</span>}
              </button>
            )}
            <button onClick={() => setSoundOn(!soundOn)} aria-label={soundOn ? t.soundOn : t.soundOff} aria-pressed={soundOn} title={soundOn ? t.soundOn : t.soundOff} className="flex min-h-11 min-w-11 items-center justify-center rounded-md px-2 text-neutral-300 hover:bg-white/5 hover:text-white">
              {soundOn ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}
            </button>
            <button onClick={() => setLang(lang === "en" ? "ru" : "en")} aria-label="Language" className="flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-md px-2 font-mono text-sm uppercase hover:bg-white/5">
              <span className={lang === "ru" ? "font-semibold text-white" : "text-neutral-500"}>RU</span>
              <span className="text-neutral-600">|</span>
              <span className={lang === "en" ? "font-semibold text-white" : "text-neutral-500"}>EN</span>
            </button>
            {session.room?.isHost && session.game && session.game.phase !== "lobby" && session.game.phase !== "over" && (
              <button onClick={() => confirm(t.endGameConfirm) && session.send({ type: "lobby" })} className="flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-md px-2 text-sm text-neutral-300 hover:bg-white/5 hover:text-white">
                <Flag className="size-4" /> <span className="hidden sm:inline">{t.endGame}</span>
              </button>
            )}
            {session.room && (
              <button onClick={session.leave} aria-label={t.leave} title={t.leave} className="flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-md px-2 text-sm text-neutral-300 hover:bg-white/5 hover:text-white">
                <LogOut className="size-4" /> <span className="hidden sm:inline">{t.leave}</span>
              </button>
            )}
          </div>
        </div>
      </header>
      {/* A floating notice, not a line in the page: the layout must not move when the connection drops. */}
      <div role="status" aria-live="polite" className={cn("pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4 transition-opacity duration-200 top-[calc(env(safe-area-inset-top)+4rem)] short:top-[calc(env(safe-area-inset-top)+3.5rem)]", session.room && !session.online ? "opacity-100" : "opacity-0")}>
        <span className="rounded-full bg-amber-400 px-3 py-1 text-sm font-medium text-black shadow-lg">{t.reconnecting}</span>
      </div>
      <main className={cn("relative z-10 mx-auto w-full max-w-6xl pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pt-6", !session.room && "flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain [container:start/size]", inGame ? "max-lg:flex max-lg:min-h-0 max-lg:flex-1 max-lg:flex-col lg:pb-6" : "pb-[max(1.5rem,env(safe-area-inset-bottom))]")}>
        <Screen session={session} t={t} chatOpen={chatOpen} setChatOpen={setChatOpen} />
      </main>
    </div>
  );
}

function Backdrop({ night }: { night: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0">
      <DotPattern className={cn("transition-opacity duration-1000 [mask-image:radial-gradient(700px_circle_at_50%_0%,white,transparent)]", night ? "text-indigo-300/20" : "text-white/[0.06]")} />
      <div className={cn("absolute -top-40 left-1/2 h-96 w-[60rem] -translate-x-1/2 rounded-full blur-3xl transition-colors duration-1000", night ? "bg-indigo-700/25" : "bg-amber-500/10")} />
    </div>
  );
}

/** How many player messages arrived while the chat was closed. */
function useUnread(session: MafiaSession, open: boolean): number {
  const game = session.game;
  const me = session.room?.me;
  const seq = game?.seq ?? 0;
  const [seen, setSeen] = useState(seq);
  useEffect(() => {
    if (open) setSeen(seq);
  }, [open, seq]);
  if (!game || open) return 0;
  return Object.values(game.chat).filter((m) => m.seq > seen && m.from !== "narrator" && m.from !== me).length;
}

function Screen({ session, t, chatOpen, setChatOpen }: { session: MafiaSession; t: MafiaText; chatOpen: boolean; setChatOpen: (open: boolean) => void }) {
  if (session.status === "connecting") return <p className="py-24 text-center text-neutral-400">{t.connecting}</p>;
  if (session.status === "error") return <p className="py-24 text-center text-rose-400">{t.errors[session.error as keyof MafiaText["errors"]] ?? t.errors.generic}</p>;
  if (!session.room || !session.game) return <StartScreen session={session} t={t} />;
  if (session.game.phase === "lobby") return <Lobby session={session} t={t} />;
  return <Table session={session} t={t} chatOpen={chatOpen} setChatOpen={setChatOpen} />;
}

// ---------- start ----------

function StartScreen({ session, t }: { session: MafiaSession; t: MafiaText }) {
  const [name, setName] = useState(session.savedName);
  const [code, setCode] = useState(() => (typeof location === "undefined" ? "" : new URLSearchParams(location.search).get("room") ?? ""));
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<void>) => {
    if (!name.trim()) return;
    setBusy(true);
    await action();
    setBusy(false);
  };
  return (
    <div className="my-auto grid w-full max-w-4xl items-center gap-5 self-center landscape:grid-cols-2 md:grid-cols-2 sm:gap-10 tight:gap-3 landscape:tight:gap-6">
      <div>
        <div className="hidden roomy:block landscape:roomy:hidden landscape:tall:block"><CardFan /></div>
        <h1 className="bg-gradient-to-b from-white to-neutral-400 bg-clip-text text-4xl font-semibold tracking-tight text-transparent sm:text-5xl tight:text-3xl portrait:cramped:text-2xl">{t.title}</h1>
        <p className="mt-3 text-lg text-neutral-400 tight:mt-1 tight:text-base portrait:cramped:hidden">{t.tagline}</p>
        <a href={t.tgbUrl} target="_blank" rel="noopener" className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm text-neutral-400 hover:text-white tight:hidden">
          <Logo size={16} /> {t.madeWith}
        </a>
      </div>
      <form
        onSubmit={(event) => event.preventDefault()}
        className="relative overflow-hidden rounded-2xl border border-white/10 bg-neutral-950/80 p-4 backdrop-blur sm:p-6 tight:p-3"
      >
        <RoleWatermark role="mafia" size={240} opacity={0.05} className="-right-16 -top-12 rotate-12" />
        <label className="mb-1.5 tight:mb-1 block text-sm text-neutral-400" htmlFor="name">{t.name}</label>
        <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} autoComplete="nickname"
          className="mb-4 tight:mb-2 min-h-12 tight:min-h-11 w-full rounded-lg border border-white/10 bg-black px-3 py-2.5 text-base text-white outline-none focus:border-indigo-400" />
        <ShimmerButton type="button" disabled={busy || !name.trim()} onClick={() => run(() => session.create(name))} className="min-h-12 tight:min-h-11 w-full py-3 tight:py-2 text-base font-medium" background="rgba(10,10,10,1)" shimmerColor="#fda4af">
          {t.create}
        </ShimmerButton>
        <div className="my-5 tight:my-2 flex items-center gap-3 text-xs text-neutral-500"><span className="h-px flex-1 bg-white/10" />{t.code}<span className="h-px flex-1 bg-white/10" /></div>
        <div className="flex gap-2">
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4))} placeholder="KQZT" aria-label={t.code}
            className="min-h-12 tight:min-h-11 w-full min-w-0 rounded-lg border border-white/10 bg-black px-3 py-2.5 text-center font-mono text-lg tracking-[0.4em] text-white outline-none focus:border-indigo-400" />
          <button type="button" disabled={busy || code.length !== 4 || !name.trim()} onClick={() => run(() => session.join(code, name))}
            className="min-h-12 tight:min-h-11 shrink-0 rounded-lg border border-white/15 px-5 text-base font-medium text-white transition hover:bg-white/5 disabled:opacity-40">{t.join}</button>
        </div>
        {session.error && <p className="mt-4 text-sm text-rose-400">{t.errors[session.error as keyof MafiaText["errors"]] ?? t.errors.generic}</p>}
        <BorderBeam size={100} duration={10} colorFrom="#f43f5e" colorTo="#6366f1" />
      </form>
    </div>
  );
}

// ---------- lobby ----------

function Lobby({ session, t }: { session: MafiaSession; t: MafiaText }) {
  const room = session.room!;
  const game = session.game!;
  const players = game.order.map((id) => game.seats[id]).filter(Boolean);
  const isHost = room.isHost;
  const settings = game.settings;
  const set = (patch: Partial<typeof settings>) => session.send({ type: "settings", settings: patch });
  // On a phone the settings hide behind a button: most players never change them, and not in the first game.
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
      <section className="rounded-2xl border border-white/10 bg-neutral-950/70 p-4 backdrop-blur sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-neutral-400">{t.room}</p>
            <p className="font-mono text-4xl font-semibold tracking-[0.25em] text-white sm:text-5xl sm:tracking-[0.3em]">{room.code}</p>
          </div>
          <CopyLink code={room.code} t={t} />
        </div>
        <h2 className="mt-8 text-xl font-semibold text-white">{t.lobby.title}</h2>
        <p className="mt-1 text-sm text-neutral-400">{fill(t.lobby.hint, { min: String(MIN_PLAYERS) })}</p>
        <ul className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <AnimatePresence>
            {players.map((seat, i) => (
              <motion.li key={seat.id} layout initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
                className="flex min-h-20 flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3.5">
                {/* If the name does not fit next to the button, the button wraps to the next line. */}
                <div className="flex min-w-0 flex-auto items-center gap-4">
                  <Avatar seat={seat} index={i} large />
                  <div className="min-w-0 flex-1 basis-auto">
                    <p className="text-base font-medium leading-snug text-white [overflow-wrap:anywhere]">{seat.name}</p>
                    <Badges seat={seat} session={session} t={t} />
                  </div>
                </div>
                {isHost && seat.id !== room.me && (
                  <button onClick={() => session.transferHost(seat.id)} className="min-h-11 shrink-0 rounded-lg border border-white/10 px-3 text-sm text-neutral-300 transition hover:border-amber-400/40 hover:text-amber-200">
                    {t.lobby.makeHost}
                  </button>
                )}
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        <div className="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 mt-6 rounded-2xl bg-neutral-950/90 py-2 backdrop-blur sm:static sm:bg-transparent sm:py-0 sm:backdrop-blur-none">
          {isHost ? (
            <>
              <p className="mb-2 text-sm text-neutral-300">{players.length < MIN_PLAYERS ? fill(t.lobby.needMore, { n: String(MIN_PLAYERS - players.length) }) : fill(t.lobby.ready, { n: String(players.length) })}</p>
              <ShimmerButton disabled={players.length < MIN_PLAYERS} onClick={() => session.send({ type: "start" })} className="min-h-12 w-full px-8 py-3 text-base font-medium disabled:opacity-40 sm:w-auto" background="rgba(10,10,10,1)" shimmerColor="#fda4af">
                {t.lobby.start}
              </ShimmerButton>
            </>
          ) : (
            <p className="text-sm text-neutral-300">{t.lobby.waitHost}</p>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-neutral-950/70 p-4 backdrop-blur sm:p-6">
        <h2 className="font-semibold text-white lg:mb-4">
          <button type="button" aria-expanded={settingsOpen} aria-controls="lobby-settings" onClick={() => setSettingsOpen((open) => !open)}
            className="flex min-h-11 w-full items-center justify-between gap-2 text-left lg:pointer-events-none lg:min-h-0">
            {t.lobby.settings}
            <ChevronDown aria-hidden="true" className={cn("size-5 text-neutral-400 transition-transform lg:hidden", settingsOpen && "rotate-180")} />
          </button>
        </h2>
        <div id="lobby-settings" className={cn("mt-4 space-y-4 text-sm lg:mt-0 lg:block", settingsOpen ? "block" : "hidden")}>
          <NumberField label={t.lobby.night} min={15} max={180} value={settings.nightSeconds} disabled={!isHost} onChange={(v) => set({ nightSeconds: v })} />
          <NumberField label={t.lobby.day} min={30} max={600} value={settings.daySeconds} disabled={!isHost} onChange={(v) => set({ daySeconds: v })} />
          <NumberField label={t.lobby.vote} min={15} max={120} value={settings.voteSeconds} disabled={!isHost} onChange={(v) => set({ voteSeconds: v })} />
          <Toggle icon={<RoleArt role="doctor" size={22} />} label={t.lobby.doctor} value={settings.doctor} disabled={!isHost} onChange={(v) => set({ doctor: v })} />
          <Toggle icon={<RoleArt role="detective" size={22} />} label={t.lobby.detective} value={settings.detective} disabled={!isHost} onChange={(v) => set({ detective: v })} />
          <div className="flex min-h-11 items-center justify-between">
            <span className="flex items-center gap-2.5 text-neutral-400"><RoleArt role="mafia" size={22} />{t.lobby.mafia}</span>
            <select disabled={!isHost} value={settings.mafiaCount} onChange={(e) => set({ mafiaCount: Number(e.target.value) })}
              className="min-h-11 rounded-md border border-white/10 bg-black px-2 py-1 text-base text-white disabled:opacity-60">
              <option value={0}>{t.lobby.auto} ({mafiaCountFor(Math.max(players.length, MIN_PLAYERS), settings)})</option>
              {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        </div>
      </section>
    </div>
  );
}

/**
 * A number setting. While the user types, the value lives only here, as a draft.
 * Otherwise every keystroke would go to the host and be clamped, so the "6" on the
 * way to "60" would instantly turn into the minimum. The value is sent when typing
 * ends (the field loses focus or Enter is pressed), and only then are limits applied.
 */
function NumberField({ label, value, min, max, disabled, onChange }: { label: string; value: number; min: number; max: number; disabled: boolean; onChange: (v: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (!editing) setDraft(String(value)); // the host (or someone else) changed the value: show it
  }, [value, editing]);

  const commit = () => {
    setEditing(false);
    const number = Number.parseInt(draft, 10);
    const clamped = Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : value;
    setDraft(String(clamped));
    if (clamped !== value) onChange(clamped);
  };

  return (
    <label className="flex items-center justify-between gap-3">
      <span className="text-neutral-400">
        {label} <span className="text-xs text-neutral-500">{min}–{max}</span>
      </span>
      <input
        type="text"
        inputMode="numeric"
        value={draft}
        disabled={disabled}
        onFocus={() => setEditing(true)}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, "").slice(0, 3))}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
        className="min-h-11 w-20 rounded-md border border-white/10 bg-black px-2 py-1 text-right text-base text-white tabular-nums outline-none focus:border-indigo-400 disabled:opacity-60"
      />
    </label>
  );
}

function Toggle({ icon, label, value, disabled, onChange }: { icon?: React.ReactNode; label: string; value: boolean; disabled: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" disabled={disabled} onClick={() => onChange(!value)} className="flex min-h-11 w-full items-center justify-between disabled:cursor-default">
      <span className="flex items-center gap-2.5 text-neutral-400">{icon}{label}</span>
      <span className={cn("relative h-6 w-11 rounded-full transition", value ? "bg-indigo-500" : "bg-white/10", disabled && "opacity-60")}>
        <span className={cn("absolute top-0.5 size-5 rounded-full bg-white transition-all", value ? "left-5.5" : "left-0.5")} />
      </span>
    </button>
  );
}

function CopyLink({ code, t }: { code: string; t: MafiaText }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => {
        void navigator.clipboard?.writeText(`${location.origin}${location.pathname}?room=${code}`);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="grid min-h-11 place-items-center rounded-full border border-white/15 px-4 py-2 text-sm text-white transition *:[grid-area:1/1] hover:bg-white/5"
    >
      {/* Both labels share one grid cell and only one is visible, so the button never changes size. */}
      <span className={cn("flex items-center gap-2", copied && "invisible")}><Copy className="size-4" /> {t.copyLink}</span>
      <span className={cn("flex items-center gap-2", !copied && "invisible")}><Check className="size-4 text-emerald-400" /> {t.copied}</span>
    </button>
  );
}

// ---------- the table: game in progress ----------

function Table({ session, t, chatOpen, setChatOpen }: { session: MafiaSession; t: MafiaText; chatOpen: boolean; setChatOpen: (open: boolean) => void }) {
  const game = session.game!;
  const me = session.room!.me;
  const mySeat = game.seats[me];

  // Hint and choice: what the player has to do now and what is already chosen.
  const night = game.phase === "night";
  const myNightChoice = nightChoice(game, me);
  const nightDone = myNightChoice !== null;
  const chosenId = night ? myNightChoice : game.phase === "vote" ? game.votes[me] || null : null;
  let hint = "";
  if (night) {
    if (!mySeat?.alive) hint = gendered(t, "deadNight", mySeat?.name);
    else if (nightDone) hint = t.action.done;
    else hint = t.action[mySeat.role ?? "citizen"];
  } else if (game.phase === "vote" && mySeat?.alive) hint = t.action.vote + "?";
  const chosenName = chosenId ? game.seats[chosenId]?.name : null;
  const over = game.phase === "over";

  return (
    <div className="grid gap-4 max-lg:min-h-0 max-lg:flex-1 lg:grid-cols-[1fr_380px] lg:gap-5">
      {/* Phone: one screen; only the player list scrolls (at the end of a game, the whole column). */}
      <div className={cn("flex min-h-0 min-w-0 flex-col gap-3 lg:block lg:space-y-5", "max-lg:short:grid max-lg:short:grid-cols-[17rem_minmax(0,1fr)] max-lg:short:items-start max-lg:short:gap-3", over && "max-lg:overflow-y-auto")}>
        <div className="flex shrink-0 flex-col gap-3 lg:space-y-5 lg:block">
          <PhaseBar game={game} offset={session.clockOffset} t={t} hint={hint} chosen={chosenName ? fill(t.chosen, { name: chosenName }) : null} />
          {over ? <GameOver session={session} t={t} /> : <MyRole seat={mySeat} game={game} t={t} />}
        </div>
        {over ? <RevealTable game={game} t={t} /> : <Players session={session} t={t} nightDone={nightDone} />}
      </div>
      <Chat session={session} t={t} open={chatOpen} onClose={() => setChatOpen(false)} />
    </div>
  );
}

function PhaseBar({ game, offset, t, hint, chosen }: { game: GameState; offset: number; t: MafiaText; hint: string; chosen: string | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);
  const left = game.deadline === null ? null : Math.max(0, Math.ceil((game.deadline + offset - now) / 1000));
  const Icon = game.phase === "night" ? Moon : game.phase === "vote" ? Vote : game.phase === "over" ? Skull : Sun;
  // The bar sticks to the top: phase, timer and the current task are always visible.
  return (
    <div className="rounded-2xl border border-white/10 bg-neutral-950/90 px-4 py-2.5 backdrop-blur-xl sm:px-5 sm:py-3">
      <div className="flex items-center gap-3">
        <motion.span key={game.phase} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }}
          className={cn("grid size-10 shrink-0 place-items-center rounded-xl", game.phase === "night" ? "bg-indigo-500/20 text-indigo-300" : "bg-amber-400/15 text-amber-300")}>
          <Icon className="size-5" />
        </motion.span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-semibold leading-tight text-white">{t.phase[game.phase]}</p>
          {game.round > 0 && <p className="text-sm text-neutral-400">#{game.round}</p>}
        </div>
        {left !== null && (
          <span className={cn("ml-auto shrink-0 font-mono text-3xl tabular-nums short:text-2xl", left <= 10 ? "text-rose-400" : "text-white")} aria-live="off">
            {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
          </span>
        )}
      </div>
      {(hint || chosen) && (
        <p className="mt-2 text-base font-medium leading-snug text-indigo-200" aria-live="polite">
          {hint}
          {chosen && <span className="block text-emerald-300">{chosen}</span>}
        </p>
      )}
    </div>
  );
}

function MyRole({ seat, game, t }: { seat: Seat | undefined; game: GameState; t: MafiaText }) {
  const [open, setOpen] = useState(false);
  // A card must not stay open: a neighbour could see it. It hides itself after 5 seconds.
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => setOpen(false), 5000);
    return () => clearTimeout(timer);
  }, [open]);
  if (!seat?.role) return null;
  const role = seat.role;
  const style = ROLE_STYLE[role];
  const partners = role === "mafia" ? alive(game).filter((s) => s.role === "mafia" && s.id !== seat.id) : [];
  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-white/10 bg-neutral-950/80 px-4 text-left" aria-label={t.tapToReveal}>
        <CardBackArt size={32} className="shrink-0 -rotate-6" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm text-neutral-400">{t.yourRole}</span>
          <span className="block truncate text-base text-white">{t.tapToReveal}</span>
        </span>
        {!seat.alive && <span className="text-sm text-neutral-400">· {gendered(t, "dead", seat.name)}</span>}
      </button>
    );
  }
  return (
    <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className={cn("relative flex items-center gap-3 overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br px-4 py-4 sm:gap-6 sm:px-6", style.gradient)}>
      <RoleWatermark role={role} size={200} opacity={0.14} className="-right-8 -bottom-14 rotate-[-14deg]" />
      <div className="relative grid size-20 shrink-0 place-items-center sm:size-28">
        <span className={cn("absolute inset-2 rounded-full blur-2xl", style.glow)} />
        <span className="absolute inset-0 rounded-full border border-white/20 bg-black/15" />
        <RoleArt role={role} size={68} className="relative drop-shadow-[0_8px_16px_rgba(0,0,0,0.45)]" />
      </div>
      <div className="relative min-w-0 flex-1">
        <p className="text-2xl font-semibold tracking-tight text-white">{t.role[role].name}{!seat.alive && <span className="ml-2 text-sm font-normal text-white/70">· {gendered(t, "dead", seat.name)}</span>}</p>
        <p className="mt-1 max-w-md text-sm leading-relaxed text-white/90">{t.role[role].text}</p>
        {partners.length > 0 && (
          <p className="mt-2 flex items-center gap-1.5 text-sm text-white/85"><Handshake className="size-4 shrink-0" /> <span className="[overflow-wrap:anywhere]">{partners.map((p) => p.name).join(", ")}</span></p>
        )}
        <button onClick={() => setOpen(false)} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg bg-black/40 px-4 text-sm font-medium text-white">
          <EyeOff className="size-4" /> {t.hideCard}
        </button>
      </div>
    </motion.div>
  );
}

/** A fan of the four role cards on the start screen. */
function CardFan() {
  const tilt = [-14, -5, 5, 14];
  const lift = [10, 0, 0, 10];
  return (
    <div className="relative mb-8 flex h-36 items-end">
      {ROLE_ORDER.map((role, i) => (
        <motion.div
          key={role}
          initial={{ opacity: 0, y: 30, rotate: 0 }}
          animate={{ opacity: 1, y: lift[i], rotate: tilt[i] }}
          whileHover={{ y: lift[i] - 12, rotate: tilt[i] * 0.6 }}
          transition={{ type: "spring", stiffness: 160, damping: 18, delay: i * 0.08 }}
          className={cn(
            "relative -ml-6 grid h-32 w-24 origin-bottom place-items-center rounded-xl border border-white/15 bg-gradient-to-b shadow-2xl shadow-black/60 first:ml-0",
            ROLE_STYLE[role].gradient,
          )}
          style={{ zIndex: i }}
        >
          <span className={cn("absolute inset-6 rounded-full blur-xl", ROLE_STYLE[role].glow)} />
          <RoleArt role={role} size={60} className="relative" />
        </motion.div>
      ))}
    </div>
  );
}

function Players({ session, t, nightDone }: { session: MafiaSession; t: MafiaText; nightDone: boolean }) {
  const game = session.game!;
  const me = session.room!.me;
  const mySeat = game.seats[me];
  const targets = new Set(nightTargets(game, me).map((seat) => seat.id));
  const counts = voteCounts(game);
  const myVote = game.votes[me];
  const actionLabel = mySeat?.role === "mafia" ? t.action.kill : mySeat?.role === "doctor" ? t.action.save : t.action.check;
  // Tapping a player only selects them; the action is sent after confirming in the sheet.
  const [pending, setPending] = useState<{ id: string; kind: "night" | "vote" } | null>(null);
  useEffect(() => setPending(null), [game.phase]);
  const pendingSeat = pending ? game.seats[pending.id] : null;
  const confirm = () => {
    if (!pending) return;
    navigator.vibrate?.(40);
    session.send({ type: pending.kind, target: pending.id });
    setPending(null);
  };
  const stickyBottom = "max-lg:shrink-0 lg:sticky lg:bottom-3 lg:z-20";

  return (
    <section className="flex min-h-0 flex-1 flex-col rounded-2xl border border-white/10 bg-neutral-950/70 p-3 backdrop-blur max-lg:short:h-full lg:block sm:p-5">
      <div className="mb-3 flex shrink-0 items-center gap-2 text-sm text-neutral-300">
        <Users className="size-4" /> {t.lobby.players} · {alive(game).length}/{game.order.length}
      </div>
      <ul className="grid min-h-0 auto-rows-max grid-cols-2 content-start gap-2 max-lg:short:grid-cols-3 max-lg:flex-1 max-lg:overflow-y-auto lg:gap-2.5 xl:grid-cols-3">
        {game.order.map((id, i) => {
          const seat = game.seats[id];
          if (!seat) return null;
          const showRole = game.phase === "over" || !seat.alive || id === me || (mySeat?.role === "mafia" && seat.role === "mafia");
          const checked = mySeat?.role === "detective" && id in game.checks;
          const canNight = game.phase === "night" && targets.has(id) && !nightDone;
          const canVote = game.phase === "vote" && mySeat?.alive && seat.alive && id !== me;
          const actionable = canNight || canVote;
          const chosen = game.phase === "night" && nightChoice(game, me) === id;
          const Row = actionable ? "button" : "div";
          return (
            <li key={id} className={cn("relative overflow-hidden rounded-2xl border transition", seat.alive ? "border-white/10 bg-white/[0.03]" : "border-white/5 bg-white/[0.01] opacity-60", (chosen || myVote === id) && "border-indigo-400/70 bg-indigo-500/15", pending?.id === id && "border-amber-300/70")}>
              {showRole && seat.role && <RoleWatermark role={seat.role} size={96} opacity={0.07} className="-right-4 -bottom-6 rotate-[-12deg]" />}
              <Row
                {...(actionable ? { type: "button" as const, onClick: () => (navigator.vibrate?.(15), setPending({ id, kind: canNight ? "night" : "vote" })) } : {})}
                className={cn("relative flex min-h-14 w-full items-center gap-2 px-3 py-2 text-left sm:gap-3 sm:px-4", actionable && "flex-wrap active:bg-white/10")}
              >
                <Avatar seat={seat} index={i} />
                <div className="min-w-0 flex-1">
                  <p className={cn("text-sm font-medium leading-snug sm:text-base [overflow-wrap:anywhere]", seat.alive ? "text-white" : "text-neutral-400 line-through")}>{seat.name}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-1 text-sm text-neutral-300 empty:hidden">
                    {showRole && seat.role ? <span className="inline-flex items-center gap-1"><RoleArt role={seat.role} size={14} />{t.role[seat.role].name}</span> : ""}
                    {checked && <span className={cn("ml-1 inline-flex items-center gap-1", game.checks[id] ? "text-rose-400" : "text-emerald-400")}><DetectiveArt size={14} />{game.checks[id] ? t.action.isMafia : t.action.notMafia}</span>}
                  </p>
                </div>
                {game.phase === "vote" && counts[id] ? <span className="rounded-full bg-rose-500/20 px-2.5 py-1 text-sm text-rose-300">{counts[id]}</span> : null}
                {actionable && (
                  <span className={cn("grid min-h-11 shrink-0 place-items-center rounded-lg px-4 text-base font-medium w-full", canNight && mySeat?.role === "mafia" ? "bg-rose-500/80 text-white" : "bg-white/10 text-white")}>
                    {canNight ? actionLabel : t.action.vote}
                  </span>
                )}
              </Row>
            </li>
          );
        })}
      </ul>
      {game.phase === "day" && mySeat?.alive && (
        <button disabled={!!game.ready[me]} onClick={() => session.send({ type: "ready" })} className={cn(stickyBottom, "mt-4 min-h-12 w-full rounded-lg border border-white/15 bg-neutral-900 py-3 text-base text-white shadow-lg shadow-black/50 transition hover:bg-neutral-800 disabled:opacity-70")}>
          {game.ready[me] ? t.action.readyDone : `${gendered(t, "ready", mySeat?.name)} · ${Object.keys(game.ready).length}/${alive(game).length}`}
        </button>
      )}
      {game.phase === "vote" && mySeat?.alive && (
        <button onClick={() => session.send({ type: "vote", target: "" })} className={cn(stickyBottom, "mt-4 min-h-12 w-full rounded-lg border bg-neutral-900 py-3 text-base shadow-lg shadow-black/50 transition", myVote === "" ? "border-indigo-400/70 bg-indigo-950 text-white" : "border-white/15 text-neutral-200 hover:bg-neutral-800")}>
          {t.action.skip}
        </button>
      )}
      <ConfirmSheet
        t={t}
        text={pending && pendingSeat ? confirmText(t, pending.kind === "vote" ? "vote" : mySeat?.role === "mafia" ? "kill" : mySeat?.role === "doctor" ? "save" : "check", pendingSeat.name) : null}
        final={pending?.kind === "night" && (mySeat?.role === "doctor" || mySeat?.role === "mafia")}
        danger={pending?.kind === "night" && mySeat?.role === "mafia"}
        onConfirm={confirm}
        onCancel={() => setPending(null)}
      />
    </section>
  );
}

/** Bottom sheet that asks the player to confirm a night action or a vote. `text` null = closed. */
function ConfirmSheet({ t, text, final, danger, onConfirm, onCancel }: { t: MafiaText; text: string | null; final: boolean; danger: boolean; onConfirm: () => void; onCancel: () => void }) {
  return (
    <AnimatePresence>
      {text !== null && (
        <>
          <motion.div key="shade" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onCancel} className="fixed inset-0 z-50 bg-black/60" />
          <motion.div key="sheet" role="dialog" initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-lg rounded-t-3xl border border-white/10 bg-neutral-950 px-4 pt-5 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <p className="mb-4 text-center text-xl font-semibold text-white [overflow-wrap:anywhere]">{text}</p>
            {final && <p className="-mt-2 mb-4 text-center text-sm text-neutral-300">{t.action.saveFinal}</p>}
            <div className="grid grid-cols-2 gap-3">
              <button onClick={onCancel} className="min-h-14 rounded-xl border border-white/15 text-base text-white">{t.cancel}</button>
              <button onClick={onConfirm} className={cn("min-h-14 rounded-xl text-base font-semibold text-white", danger ? "bg-rose-500" : "bg-indigo-500")}>{t.confirm}</button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

/** «Who was who»: every player with their role and how and when they went out. */
export function RevealTable({ game, t }: { game: GameState; t: MafiaText }) {
  const status = (row: ReturnType<typeof revealRows>[number]) =>
    !row.out ? t.over.alive : row.out.how === "left" ? t.over.left : fill(row.out.how === "night" ? t.over.night : t.over.vote, { n: String(row.out.round) });
  return (
    <section className="rounded-2xl border border-white/10 bg-neutral-950/70 p-3 backdrop-blur sm:p-5">
      <h3 className="mb-3 text-base font-semibold text-white">{t.over.roles}</h3>
      <table className="w-full table-fixed border-collapse text-left text-sm">
        <thead>
          <tr className="text-neutral-400">
            <th className="w-[33%] pb-2 pr-2 font-normal">{t.over.colPlayer}</th>
            <th className="w-[37%] pb-2 pr-2 font-normal">{t.over.colRole}</th>
            <th className="pb-2 font-normal">{t.over.colStatus}</th>
          </tr>
        </thead>
        <tbody>
          {revealRows(game).map((row) => (
            <tr key={row.id} className="border-t border-white/10 align-top">
              <td className={cn("py-2 pr-2 font-medium [overflow-wrap:anywhere]", row.alive ? "text-white" : "text-neutral-300")}>{row.name}</td>
              <td className="py-2 pr-2 text-neutral-200"><span className="inline-flex items-start gap-1.5"><RoleArt role={row.role} size={18} className="mt-0.5 shrink-0" /><span className="[overflow-wrap:break-word]">{t.role[row.role].name}</span></span></td>
              <td className={cn("py-2 [overflow-wrap:break-word]", row.alive ? "text-emerald-300" : "text-neutral-400")}>{status(row)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function GameOver({ session, t }: { session: MafiaSession; t: MafiaText }) {
  const game = session.game!;
  const isHost = session.room!.isHost;
  // The end of the game is the moment to ask for a rating. The card is drawn by TGB; once per game
  // (this component lives only while the game is over).
  const review = useRef<HTMLDivElement>(null);
  const { suggestReview } = session;
  useEffect(() => {
    if (review.current) suggestReview(review.current);
  }, [suggestReview]);
  return (
    <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      className={cn("relative overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br p-5 text-center sm:p-8", game.winner === "mafia" ? "from-rose-600/40 to-black" : "from-amber-400/30 to-black")}>
      {game.winner === "mafia" ? <MafiaWinArt className="mx-auto h-auto w-44 max-w-full sm:w-60" /> : <TownWinArt className="mx-auto h-auto w-44 max-w-full sm:w-60" />}
      <h2 className="mt-3 text-3xl font-semibold text-white">{game.winner === "mafia" ? t.over.mafia : t.over.town}</h2>
      {!isHost && <p className="mt-4 text-base text-neutral-300">{t.over.waitHost}</p>}
      {isHost && (
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <ShimmerButton onClick={() => session.send({ type: "start" })} className="min-h-12 px-6 py-2.5 text-base" background="rgba(10,10,10,1)">{t.over.again}</ShimmerButton>
          <button onClick={() => session.send({ type: "lobby" })} className="min-h-12 rounded-full border border-white/20 px-6 py-2.5 text-base text-white hover:bg-white/5">{t.over.toLobby}</button>
        </div>
      )}
      <div ref={review} className="mt-4 empty:hidden" />
      <BorderBeam size={140} duration={8} colorFrom="#fbbf24" colorTo="#f43f5e" />
    </motion.section>
  );
}

// ---------- chat ----------

function Chat({ session, t, open, onClose }: { session: MafiaSession; t: MafiaText; open: boolean; onClose: () => void }) {
  const game = session.game!;
  const me = session.room!.me;
  const channels = readableChannels(game, me);
  const writable = writableChannel(game, me);
  const [tab, setTab] = useState<Channel>("town");
  const [text, setText] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const active = channels.includes(tab) ? tab : "town";

  // At night the mafia chat opens by itself; in the morning — the town.
  useEffect(() => {
    if (writable && writable !== tab && channels.includes(writable)) setTab(writable);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.phase, writable]);

  const messages = useMemo(
    () => Object.values(game.chat).filter((m) => m.channel === active).sort((a, b) => a.seq - b.seq).slice(-100),
    [game.chat, active],
  );
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, open]);

  const canWrite = writable === active;
  const submit = () => {
    if (!text.trim() || !canWrite) return;
    session.send({ type: "chat", text });
    setText("");
  };

  return (
    <aside className={cn("flex-col overflow-hidden border-white/10 bg-neutral-950 max-lg:fixed max-lg:inset-0 max-lg:z-50 max-lg:pl-[env(safe-area-inset-left)] max-lg:pr-[env(safe-area-inset-right)] max-lg:pt-[env(safe-area-inset-top)] lg:sticky lg:top-6 lg:flex lg:h-[calc(100dvh-8rem)] lg:min-h-[420px] lg:rounded-2xl lg:border lg:bg-neutral-950/80 lg:backdrop-blur", open ? "flex" : "hidden")}>
      <div className="flex gap-1 overflow-x-auto border-b border-white/10 p-2">
        {channels.map((channel) => (
          <button key={channel} onClick={() => setTab(channel)}
            className={cn("min-h-11 rounded-lg px-4 text-sm transition", active === channel ? (channel === "mafia" ? "bg-rose-500/20 text-rose-200" : "bg-white/10 text-white") : "text-neutral-300 hover:text-white")}>
            {t.chat[channel]}
          </button>
        ))}
        <button onClick={onClose} aria-label={t.cancel} className="ml-auto grid min-h-11 min-w-11 place-items-center rounded-lg text-neutral-300 hover:text-white lg:hidden"><X className="size-5" /></button>
      </div>
      <div ref={list} className="flex-1 space-y-2.5 overflow-y-auto p-4">
        {messages.map((message) =>
          message.from === "narrator" ? (
            <p key={message.seq} className="rounded-lg border border-white/5 bg-white/[0.03] px-3 py-2 text-center text-xs text-neutral-400">
              {eventText(t, message)}
            </p>
          ) : (
            <div key={message.seq} className={cn("max-w-[85%] [overflow-wrap:anywhere]", message.from === me && "ml-auto text-right")}>
              <p className="text-xs text-neutral-400">{game.seats[message.from]?.name ?? "?"}</p>
              <p className={cn("inline-block rounded-2xl px-3 py-1.5 text-sm", message.from === me ? "bg-indigo-500/80 text-white" : active === "mafia" ? "bg-rose-500/15 text-rose-100" : "bg-white/[0.06] text-neutral-100")}>
                {message.text}
              </p>
            </div>
          ),
        )}
      </div>
      <form onSubmit={(e) => (e.preventDefault(), submit())} className="flex gap-2 border-t border-white/10 p-3 max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={300} disabled={!canWrite}
          placeholder={canWrite ? t.chat.placeholder[active] : t.chat.sleeping}
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-white/10 bg-black px-3 py-2 text-base text-white outline-none focus:border-indigo-400 disabled:opacity-50" />
        <button disabled={!canWrite || !text.trim()} aria-label={t.chat.send} className="grid size-11 shrink-0 place-items-center rounded-lg bg-white text-black transition hover:bg-neutral-200 disabled:opacity-30">
          <Send className="size-4" />
        </button>
      </form>
    </aside>
  );
}

// ---------- small pieces ----------

function Avatar({ seat, index, large = false }: { seat: Seat; index: number; large?: boolean }) {
  return (
    <span className={cn("grid shrink-0 place-items-center rounded-full font-semibold text-black", large ? "size-12 text-lg" : "size-8 text-sm sm:size-10 sm:text-base", AVATAR_COLORS[index % AVATAR_COLORS.length], !seat.alive && "grayscale")}>
      {seat.name.slice(0, 1).toUpperCase()}
    </span>
  );
}

function Badges({ seat, session, t }: { seat: Seat; session: MafiaSession; t: MafiaText }) {
  const room = session.room!;
  const player = room.players.find((p) => p.id === seat.id);
  return (
    <span className="mt-1 flex flex-wrap gap-1.5 empty:hidden">
      {seat.id === room.host && <span className="rounded-md bg-amber-400/15 px-2 py-0.5 text-xs text-amber-300">{t.host}</span>}
      {seat.id === room.me && <span className="rounded-md bg-indigo-400/15 px-2 py-0.5 text-xs text-indigo-300">{t.you}</span>}
      {player && !player.online && <span className="rounded-md bg-white/5 px-2 py-0.5 text-xs text-neutral-400">{gendered(t, "away", seat.name)}</span>}
    </span>
  );
}
