// Mafia UI. Everything is rendered from the game state; actions go through send().

import { cn } from "cn";
import { AnimatePresence, motion } from "motion/react";
import { Check, Copy, Flag, Handshake, LogOut, Moon, Send, Skull, Sun, Users, Vote } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  type Channel,
  type GameState,
  type Role,
  type Seat,
  MIN_PLAYERS,
  alive,
  mafiaCountFor,
  nightTargets,
  readableChannels,
  voteCounts,
  writableChannel,
} from "./engine";
import { CardBackArt, DetectiveArt, MafiaWinArt, RoleArt, RoleWatermark, TownWinArt } from "./art";
import { type MafiaLang, type MafiaText, eventText, fill, mafiaText } from "./text";
import { BorderBeam } from "./ui/border-beam";
import { DotPattern } from "./ui/dot-pattern";
import { Logo } from "./ui/logo";
import { ShimmerButton } from "./ui/shimmer-button";
import { type MafiaSession, useMafia } from "./use-mafia";

const AVATAR_COLORS = ["bg-sky-400", "bg-fuchsia-400", "bg-emerald-400", "bg-amber-400", "bg-rose-400", "bg-indigo-400", "bg-lime-400", "bg-orange-400"];
const ROLE_STYLE: Record<Role, { gradient: string; glow: string }> = {
  mafia: { gradient: "from-rose-500/90 via-red-700/80 to-zinc-950", glow: "bg-rose-400/40" },
  detective: { gradient: "from-sky-400/90 via-indigo-600/80 to-zinc-950", glow: "bg-sky-300/40" },
  doctor: { gradient: "from-emerald-400/90 via-teal-600/80 to-zinc-950", glow: "bg-emerald-300/40" },
  citizen: { gradient: "from-amber-300/90 via-orange-500/80 to-zinc-950", glow: "bg-amber-200/40" },
};
const ROLE_ORDER: Role[] = ["mafia", "detective", "doctor", "citizen"];

function useLang(): [MafiaLang, (lang: MafiaLang) => void] {
  const [lang, setLang] = useState<MafiaLang>("en");
  useEffect(() => {
    const saved = localStorage.getItem("tgb:lang");
    setLang(saved === "ru" || saved === "en" ? saved : navigator.language.toLowerCase().startsWith("ru") ? "ru" : "en");
  }, []);
  return [lang, (next) => (localStorage.setItem("tgb:lang", next), setLang(next))];
}

export function MafiaApp() {
  const session = useMafia();
  const [lang, setLang] = useLang();
  const t = mafiaText[lang];
  const night = session.game?.phase === "night";

  return (
    <div className={cn("relative min-h-dvh overflow-hidden transition-colors duration-1000", night ? "bg-[#05060f]" : "bg-black")}>
      <Backdrop night={night} />
      <header className="relative z-10 border-b border-white/10 bg-black/40 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
          <a href="/" className="flex items-center gap-2 text-sm text-neutral-400 hover:text-white">
            <Logo size={22} />
            <span className="hidden sm:inline">TGB</span>
          </a>
          <span className="text-neutral-700">/</span>
          <span className="font-semibold text-white">{t.title}</span>
          <div className="ml-auto flex items-center gap-2">
            <button onClick={() => setLang(lang === "en" ? "ru" : "en")} className="rounded-md px-2 py-1 font-mono text-xs uppercase text-neutral-400 hover:bg-white/5 hover:text-white">
              {lang === "en" ? "ru" : "en"}
            </button>
            {session.room?.isHost && session.game && session.game.phase !== "lobby" && session.game.phase !== "over" && (
              <button onClick={() => confirm(t.endGameConfirm) && session.send({ type: "lobby" })} className="flex items-center gap-1.5 rounded-md px-2 py-1 text-sm text-neutral-400 hover:bg-white/5 hover:text-white">
                <Flag className="size-4" /> <span className="hidden sm:inline">{t.endGame}</span>
              </button>
            )}
            {session.room && (
              <button onClick={session.leave} className="flex items-center gap-1.5 rounded-md px-2 py-1 text-sm text-neutral-400 hover:bg-white/5 hover:text-white">
                <LogOut className="size-4" /> <span className="hidden sm:inline">{t.leave}</span>
              </button>
            )}
          </div>
        </div>
      </header>
      {!session.online && <div className="relative z-10 bg-amber-500/15 py-1.5 text-center text-sm text-amber-300">{t.reconnecting}</div>}
      <main className="relative z-10 mx-auto max-w-6xl px-4 py-6">
        <Screen session={session} t={t} />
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

function Screen({ session, t }: { session: MafiaSession; t: MafiaText }) {
  if (session.status === "connecting") return <p className="py-24 text-center text-neutral-500">{t.connecting}</p>;
  if (session.status === "error") return <p className="py-24 text-center text-rose-400">{t.errors[session.error as keyof MafiaText["errors"]] ?? t.errors.generic}</p>;
  if (!session.room || !session.game) return <StartScreen session={session} t={t} />;
  if (session.game.phase === "lobby") return <Lobby session={session} t={t} />;
  return <Table session={session} t={t} />;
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
    <div className="mx-auto grid max-w-4xl items-center gap-10 py-10 md:grid-cols-2">
      <div>
        <CardFan />
        <h1 className="bg-gradient-to-b from-white to-neutral-400 bg-clip-text text-5xl font-semibold tracking-tight text-transparent">{t.title}</h1>
        <p className="mt-4 text-lg text-neutral-400">{t.tagline}</p>
        <a href={t.tgbUrl} target="_blank" rel="noopener" className="mt-5 inline-flex items-center gap-2 text-sm text-neutral-500 hover:text-white">
          <Logo size={16} /> {t.madeWith}
        </a>
      </div>
      <form
        onSubmit={(event) => event.preventDefault()}
        className="relative overflow-hidden rounded-2xl border border-white/10 bg-neutral-950/80 p-6 backdrop-blur"
      >
        <RoleWatermark role="mafia" size={240} opacity={0.05} className="-right-16 -top-12 rotate-12" />
        <label className="mb-1.5 block text-sm text-neutral-400" htmlFor="name">{t.name}</label>
        <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} autoComplete="nickname"
          className="mb-4 w-full rounded-lg border border-white/10 bg-black px-3 py-2.5 text-base text-white outline-none focus:border-indigo-400" />
        <ShimmerButton type="button" disabled={busy || !name.trim()} onClick={() => run(() => session.create(name))} className="w-full py-3 text-sm font-medium" background="rgba(10,10,10,1)" shimmerColor="#fda4af">
          {t.create}
        </ShimmerButton>
        <div className="my-5 flex items-center gap-3 text-xs text-neutral-600"><span className="h-px flex-1 bg-white/10" />{t.code}<span className="h-px flex-1 bg-white/10" /></div>
        <div className="flex gap-2">
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4))} placeholder="KQZT" aria-label={t.code}
            className="w-full rounded-lg border border-white/10 bg-black px-3 py-2.5 text-center font-mono text-lg tracking-[0.4em] text-white outline-none focus:border-indigo-400" />
          <button type="button" disabled={busy || code.length !== 4 || !name.trim()} onClick={() => run(() => session.join(code, name))}
            className="rounded-lg border border-white/15 px-5 text-sm font-medium text-white transition hover:bg-white/5 disabled:opacity-40">{t.join}</button>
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

  return (
    <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
      <section className="rounded-2xl border border-white/10 bg-neutral-950/70 p-6 backdrop-blur">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-neutral-500">{t.room}</p>
            <p className="font-mono text-5xl font-semibold tracking-[0.3em] text-white">{room.code}</p>
          </div>
          <CopyLink code={room.code} t={t} />
        </div>
        <h2 className="mt-8 text-xl font-semibold text-white">{t.lobby.title}</h2>
        <p className="mt-1 text-sm text-neutral-500">{fill(t.lobby.hint, { min: String(MIN_PLAYERS) })}</p>
        <ul className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <AnimatePresence>
            {players.map((seat, i) => (
              <motion.li key={seat.id} layout initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
                className="flex min-h-20 flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3.5">
                {/* Имя не помещается рядом с кнопкой — кнопка уходит на строку ниже. */}
                <div className="flex min-w-0 flex-auto items-center gap-4">
                  <Avatar seat={seat} index={i} large />
                  <div className="min-w-0 flex-1 basis-auto">
                    <p className="break-words text-base font-medium leading-snug text-white">{seat.name}</p>
                    <Badges seat={seat} session={session} t={t} />
                  </div>
                </div>
                {isHost && seat.id !== room.me && (
                  <button onClick={() => session.transferHost(seat.id)} className="shrink-0 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-neutral-300 transition hover:border-amber-400/40 hover:text-amber-200">
                    {t.lobby.makeHost}
                  </button>
                )}
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        <div className="mt-8">
          {isHost ? (
            <ShimmerButton disabled={players.length < MIN_PLAYERS} onClick={() => session.send({ type: "start" })} className="px-8 py-3 text-sm font-medium disabled:opacity-40" background="rgba(10,10,10,1)" shimmerColor="#fda4af">
              {t.lobby.start}
            </ShimmerButton>
          ) : (
            <p className="text-sm text-neutral-500">{t.lobby.waitHost}</p>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-neutral-950/70 p-6 backdrop-blur">
        <h2 className="mb-4 font-semibold text-white">{t.lobby.settings}</h2>
        <div className="space-y-4 text-sm">
          <NumberField label={t.lobby.night} min={15} max={180} value={settings.nightSeconds} disabled={!isHost} onChange={(v) => set({ nightSeconds: v })} />
          <NumberField label={t.lobby.day} min={30} max={600} value={settings.daySeconds} disabled={!isHost} onChange={(v) => set({ daySeconds: v })} />
          <NumberField label={t.lobby.vote} min={15} max={120} value={settings.voteSeconds} disabled={!isHost} onChange={(v) => set({ voteSeconds: v })} />
          <Toggle icon={<RoleArt role="doctor" size={22} />} label={t.lobby.doctor} value={settings.doctor} disabled={!isHost} onChange={(v) => set({ doctor: v })} />
          <Toggle icon={<RoleArt role="detective" size={22} />} label={t.lobby.detective} value={settings.detective} disabled={!isHost} onChange={(v) => set({ detective: v })} />
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2.5 text-neutral-400"><RoleArt role="mafia" size={22} />{t.lobby.mafia}</span>
            <select disabled={!isHost} value={settings.mafiaCount} onChange={(e) => set({ mafiaCount: Number(e.target.value) })}
              className="rounded-md border border-white/10 bg-black px-2 py-1 text-white disabled:opacity-60">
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
 * Число в настройках. Пока человек печатает, значение живёт только здесь
 * (черновиком): иначе каждое нажатие уходило бы хосту, обрезалось по границам
 * и «6» на пути к «60» сразу превращалось бы в минимум. Отправляем, когда ввод
 * закончен: ушли из поля или нажали Enter. Тогда же применяем границы.
 */
function NumberField({ label, value, min, max, disabled, onChange }: { label: string; value: number; min: number; max: number; disabled: boolean; onChange: (v: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (!editing) setDraft(String(value)); // значение поменял хост (или другой человек) — показываем его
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
        {label} <span className="text-xs text-neutral-600">{min}–{max}</span>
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
        className="w-20 rounded-md border border-white/10 bg-black px-2 py-1 text-right text-base text-white tabular-nums outline-none focus:border-indigo-400 disabled:opacity-60"
      />
    </label>
  );
}

function Toggle({ icon, label, value, disabled, onChange }: { icon?: React.ReactNode; label: string; value: boolean; disabled: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" disabled={disabled} onClick={() => onChange(!value)} className="flex w-full items-center justify-between disabled:cursor-default">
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
      className="grid place-items-center rounded-full border border-white/15 px-4 py-2 text-sm text-white transition *:[grid-area:1/1] hover:bg-white/5"
    >
      {/* Обе надписи в одной ячейке, видна одна: кнопка не меняет размер при нажатии. */}
      <span className={cn("flex items-center gap-2", copied && "invisible")}><Copy className="size-4" /> {t.copyLink}</span>
      <span className={cn("flex items-center gap-2", !copied && "invisible")}><Check className="size-4 text-emerald-400" /> {t.copied}</span>
    </button>
  );
}

// ---------- the table: game in progress ----------

function Table({ session, t }: { session: MafiaSession; t: MafiaText }) {
  const game = session.game!;
  const me = session.room!.me;
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
      <div className="min-w-0 space-y-5">
        <PhaseBar game={game} offset={session.clockOffset} t={t} />
        {game.phase === "over" ? <GameOver session={session} t={t} /> : <MyRole seat={game.seats[me]} game={game} t={t} />}
        <Players session={session} t={t} />
      </div>
      <Chat session={session} t={t} />
    </div>
  );
}

function PhaseBar({ game, offset, t }: { game: GameState; offset: number; t: MafiaText }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);
  const left = game.deadline === null ? null : Math.max(0, Math.ceil((game.deadline + offset - now) / 1000));
  const Icon = game.phase === "night" ? Moon : game.phase === "vote" ? Vote : game.phase === "over" ? Skull : Sun;
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-neutral-950/70 px-5 py-4 backdrop-blur">
      <motion.span key={game.phase} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }}
        className={cn("grid size-11 place-items-center rounded-xl", game.phase === "night" ? "bg-indigo-500/20 text-indigo-300" : "bg-amber-400/15 text-amber-300")}>
        <Icon className="size-5" />
      </motion.span>
      <div>
        <p className="text-lg font-semibold text-white">{t.phase[game.phase]}</p>
        {game.round > 0 && <p className="text-xs text-neutral-500">#{game.round}</p>}
      </div>
      {left !== null && (
        <span className={cn("ml-auto font-mono text-3xl tabular-nums", left <= 10 ? "text-rose-400" : "text-white")}>
          {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
        </span>
      )}
    </div>
  );
}

function MyRole({ seat, game, t }: { seat: Seat | undefined; game: GameState; t: MafiaText }) {
  const [open, setOpen] = useState(false);
  if (!seat?.role) return null;
  const role = seat.role;
  const style = ROLE_STYLE[role];
  const partners = role === "mafia" ? alive(game).filter((s) => s.role === "mafia" && s.id !== seat.id) : [];
  return (
    <button onClick={() => setOpen(!open)} className="block w-full text-left [perspective:1200px]" aria-label={t.tapToReveal}>
      <motion.div animate={{ rotateY: open ? 180 : 0 }} transition={{ type: "spring", stiffness: 120, damping: 16 }} className="relative h-56 [transform-style:preserve-3d] sm:h-40">
        {/* рубашка */}
        <div className="absolute inset-0 flex items-center gap-5 overflow-hidden rounded-2xl border border-white/10 bg-neutral-950 px-6 [backface-visibility:hidden]">
          <CardBackArt size={104} className="shrink-0 -rotate-6 drop-shadow-[0_10px_30px_rgba(99,102,241,0.35)]" />
          <div>
            <p className="text-sm text-neutral-500">{t.yourRole}</p>
            <p className="text-lg text-white">{t.tapToReveal}</p>
          </div>
        </div>
        {/* лицо карты */}
        <div className={cn("absolute inset-0 flex items-center gap-4 overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br px-4 [backface-visibility:hidden] [transform:rotateY(180deg)] sm:gap-6 sm:px-6", style.gradient)}>
          <RoleWatermark role={role} size={220} opacity={0.14} className="-right-8 -bottom-14 rotate-[-14deg]" />
          <div className="relative grid size-24 shrink-0 place-items-center sm:size-28">
            <span className={cn("absolute inset-2 rounded-full blur-2xl", style.glow)} />
            <span className="absolute inset-0 rounded-full border border-white/20 bg-black/15" />
            <RoleArt role={role} size={84} className="relative drop-shadow-[0_8px_16px_rgba(0,0,0,0.45)]" />
          </div>
          <div className="min-w-0">
            <p className="text-2xl font-semibold tracking-tight text-white">{t.role[role].name}{!seat.alive && <span className="ml-2 text-sm font-normal text-white/60">· {t.dead}</span>}</p>
            <p className="mt-1.5 max-w-md text-sm leading-relaxed text-white/85">{t.role[role].text}</p>
            {partners.length > 0 && (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-white/75"><Handshake className="size-3.5" /> {partners.map((p) => p.name).join(", ")}</p>
            )}
          </div>
        </div>
      </motion.div>
    </button>
  );
}

/** Веер из четырёх карт ролей на стартовом экране. */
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

function Players({ session, t }: { session: MafiaSession; t: MafiaText }) {
  const game = session.game!;
  const me = session.room!.me;
  const mySeat = game.seats[me];
  const targets = new Set(nightTargets(game, me).map((seat) => seat.id));
  const counts = voteCounts(game);
  const myVote = game.votes[me];
  const nightDone =
    (mySeat?.role === "mafia" && me in game.night.kills) ||
    (mySeat?.role === "doctor" && game.night.heal !== null) ||
    (mySeat?.role === "detective" && game.night.check !== null);
  const actionLabel = mySeat?.role === "mafia" ? t.action.kill : mySeat?.role === "doctor" ? t.action.save : t.action.check;

  let hint = "";
  if (game.phase === "night") {
    if (!mySeat?.alive) hint = t.action.deadNight;
    else if (nightDone) hint = t.action.done;
    else hint = t.action[mySeat.role ?? "citizen"];
  }

  return (
    <section className="rounded-2xl border border-white/10 bg-neutral-950/70 p-5 backdrop-blur">
      <div className="mb-4 flex items-center gap-2 text-sm text-neutral-400">
        <Users className="size-4" /> {t.lobby.players} · {alive(game).length}/{game.order.length}
        {hint && <span className="ml-auto text-right text-indigo-300">{hint}</span>}
      </div>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {game.order.map((id, i) => {
          const seat = game.seats[id];
          if (!seat) return null;
          const showRole = game.phase === "over" || !seat.alive || id === me || (mySeat?.role === "mafia" && seat.role === "mafia");
          const checked = mySeat?.role === "detective" && id in game.checks;
          const canNight = game.phase === "night" && targets.has(id) && !nightDone;
          const canVote = game.phase === "vote" && mySeat?.alive && seat.alive && id !== me;
          const chosen = game.phase === "night" && (game.night.kills[me] === id || (mySeat?.role === "doctor" && game.night.heal === id) || (mySeat?.role === "detective" && game.night.check === id));
          return (
            <li key={id} className={cn("relative overflow-hidden rounded-2xl border px-4 py-3.5 transition", seat.alive ? "border-white/10 bg-white/[0.03]" : "border-white/5 bg-white/[0.01] opacity-50", (chosen || myVote === id) && "border-indigo-400/60 bg-indigo-500/10")}>
              {showRole && seat.role && <RoleWatermark role={seat.role} size={96} opacity={0.07} className="-right-4 -bottom-6 rotate-[-12deg]" />}
              <div className="relative flex items-center gap-3">
                <Avatar seat={seat} index={i} />
                <div className="min-w-0 flex-1">
                  <p className={cn("break-words text-base font-medium leading-snug", seat.alive ? "text-white" : "text-neutral-500 line-through")}>{seat.name}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-1 text-xs text-neutral-400">
                    {showRole && seat.role ? <span className="inline-flex items-center gap-1"><RoleArt role={seat.role} size={14} />{t.role[seat.role].name}</span> : ""}
                    {checked && <span className={cn("ml-1 inline-flex items-center gap-1", game.checks[id] ? "text-rose-400" : "text-emerald-400")}><DetectiveArt size={14} />{game.checks[id] ? t.action.isMafia : t.action.notMafia}</span>}
                  </p>
                </div>
                {game.phase === "vote" && counts[id] ? <span className="ml-auto rounded-full bg-rose-500/20 px-2 py-0.5 text-xs text-rose-300">{counts[id]}</span> : null}
              </div>
              {(canNight || canVote) && (
                <button
                  onClick={() => session.send(canNight ? { type: "night", target: id } : { type: "vote", target: id })}
                  className={cn("mt-3 w-full rounded-lg py-2 text-sm font-medium transition", canNight && mySeat?.role === "mafia" ? "bg-rose-500/80 text-white hover:bg-rose-500" : "bg-white/10 text-white hover:bg-white/20")}
                >
                  {canNight ? actionLabel : t.action.vote}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {game.phase === "day" && mySeat?.alive && (
        <button disabled={!!game.ready[me]} onClick={() => session.send({ type: "ready" })} className="mt-4 w-full rounded-lg border border-white/15 py-2 text-sm text-white transition hover:bg-white/5 disabled:opacity-50">
          {game.ready[me] ? t.action.readyDone : `${t.action.ready} · ${Object.keys(game.ready).length}/${alive(game).length}`}
        </button>
      )}
      {game.phase === "vote" && mySeat?.alive && (
        <button onClick={() => session.send({ type: "vote", target: "" })} className={cn("mt-4 w-full rounded-lg border py-2 text-sm transition", myVote === "" ? "border-indigo-400/60 bg-indigo-500/10 text-white" : "border-white/15 text-neutral-300 hover:bg-white/5")}>
          {t.action.skip}
        </button>
      )}
    </section>
  );
}

function GameOver({ session, t }: { session: MafiaSession; t: MafiaText }) {
  const game = session.game!;
  const isHost = session.room!.isHost;
  return (
    <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      className={cn("relative overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br p-8 text-center", game.winner === "mafia" ? "from-rose-600/40 to-black" : "from-amber-400/30 to-black")}>
      {game.winner === "mafia" ? <MafiaWinArt className="mx-auto h-auto w-60" /> : <TownWinArt className="mx-auto h-auto w-60" />}
      <h2 className="mt-3 text-3xl font-semibold text-white">{game.winner === "mafia" ? t.over.mafia : t.over.town}</h2>
      {isHost && (
        <div className="mt-6 flex justify-center gap-3">
          <ShimmerButton onClick={() => session.send({ type: "start" })} className="px-6 py-2.5 text-sm" background="rgba(10,10,10,1)">{t.over.again}</ShimmerButton>
          <button onClick={() => session.send({ type: "lobby" })} className="rounded-full border border-white/20 px-6 py-2.5 text-sm text-white hover:bg-white/5">{t.over.toLobby}</button>
        </div>
      )}
      <BorderBeam size={140} duration={8} colorFrom="#fbbf24" colorTo="#f43f5e" />
    </motion.section>
  );
}

// ---------- chat ----------

function Chat({ session, t }: { session: MafiaSession; t: MafiaText }) {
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
  }, [messages.length]);

  const canWrite = writable === active;
  const submit = () => {
    if (!text.trim() || !canWrite) return;
    session.send({ type: "chat", text });
    setText("");
  };

  return (
    <aside className="flex h-[70dvh] min-h-[420px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-neutral-950/80 backdrop-blur lg:sticky lg:top-6 lg:h-[calc(100dvh-8rem)]">
      <div className="flex gap-1 border-b border-white/10 p-2">
        {channels.map((channel) => (
          <button key={channel} onClick={() => setTab(channel)}
            className={cn("rounded-lg px-3 py-1.5 text-sm transition", active === channel ? (channel === "mafia" ? "bg-rose-500/20 text-rose-200" : "bg-white/10 text-white") : "text-neutral-500 hover:text-white")}>
            {t.chat[channel]}
          </button>
        ))}
      </div>
      <div ref={list} className="flex-1 space-y-2.5 overflow-y-auto p-4">
        {messages.map((message) =>
          message.from === "narrator" ? (
            <p key={message.seq} className="rounded-lg border border-white/5 bg-white/[0.03] px-3 py-2 text-center text-xs text-neutral-400">
              {eventText(t, message)}
            </p>
          ) : (
            <div key={message.seq} className={cn("max-w-[85%]", message.from === me && "ml-auto text-right")}>
              <p className="text-[11px] text-neutral-500">{game.seats[message.from]?.name ?? "?"}</p>
              <p className={cn("inline-block rounded-2xl px-3 py-1.5 text-sm", message.from === me ? "bg-indigo-500/80 text-white" : active === "mafia" ? "bg-rose-500/15 text-rose-100" : "bg-white/[0.06] text-neutral-100")}>
                {message.text}
              </p>
            </div>
          ),
        )}
      </div>
      <form onSubmit={(e) => (e.preventDefault(), submit())} className="flex gap-2 border-t border-white/10 p-3">
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={300} disabled={!canWrite}
          placeholder={canWrite ? t.chat.placeholder[active] : t.chat.sleeping}
          className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black px-3 py-2 text-base text-white outline-none focus:border-indigo-400 disabled:opacity-50" />
        <button disabled={!canWrite || !text.trim()} aria-label={t.chat.send} className="grid size-10 place-items-center rounded-lg bg-white text-black transition hover:bg-neutral-200 disabled:opacity-30">
          <Send className="size-4" />
        </button>
      </form>
    </aside>
  );
}

// ---------- small pieces ----------

function Avatar({ seat, index, large = false }: { seat: Seat; index: number; large?: boolean }) {
  return (
    <span className={cn("grid shrink-0 place-items-center rounded-full font-semibold text-black", large ? "size-12 text-lg" : "size-10 text-base", AVATAR_COLORS[index % AVATAR_COLORS.length], !seat.alive && "grayscale")}>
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
      {player && !player.online && <span className="rounded-md bg-white/5 px-2 py-0.5 text-xs text-neutral-400">{t.away}</span>}
    </span>
  );
}
