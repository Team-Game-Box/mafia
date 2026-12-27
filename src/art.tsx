// Mafia artwork: roles, card back and victory scenes. One style:
// a geometric 2.5px line plus a gradient fill in the role's colours.
// Every drawing sits on a 64×64 grid (scenes: 160×96) and scales with `size`.

import { useId } from "react";
import type { Role } from "./engine";

type ArtProps = { size?: number; className?: string };

/** The role gradient and the shared outline. */
function useGradient(from: string, to: string) {
  const id = useId().replace(/:/g, "");
  const defs = (
    <defs>
      <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={from} />
        <stop offset="1" stopColor={to} />
      </linearGradient>
    </defs>
  );
  return { defs, fill: `url(#g${id})` };
}

/** Sticker outline: always dark, so it reads on any background. */
const INK = "#0b0b10";
const LINE = { stroke: INK, strokeWidth: 2.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

/** Mafia: a fedora and a mask. */
export function MafiaArt({ size = 64, className }: ArtProps) {
  const { defs, fill } = useGradient("#fb7185", "#9f1239");
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {defs}
      {/* hat crown and brim */}
      <path d="M19 27 C19 15 24 11 32 11 C40 11 45 15 45 27 Z" fill={fill} {...LINE} />
      <path d="M22 22 C27 19.5 37 19.5 42 22" {...LINE} strokeOpacity={0.55} />
      <path d="M8 29 C14 25 50 25 56 29 C50 32.5 14 32.5 8 29 Z" fill={fill} {...LINE} />
      {/* mask */}
      <path d="M13 38 C18 34 27 35 32 38.5 C37 35 46 34 51 38 C50 46 43 50 37 47 C35 46 33.5 44.5 32 44.5 C30.5 44.5 29 46 27 47 C21 50 14 46 13 38 Z" fill={fill} {...LINE} />
      <ellipse cx="22.5" cy="41" rx="4" ry="2.6" fill={INK} />
      <ellipse cx="41.5" cy="41" rx="4" ry="2.6" fill={INK} />
      {/* chin shadow */}
      <path d="M24 54 C28 56.5 36 56.5 40 54" {...LINE} strokeOpacity={0.45} />
    </svg>
  );
}

/** Detective: a magnifying glass with an eye in the lens. */
export function DetectiveArt({ size = 64, className }: ArtProps) {
  const { defs, fill } = useGradient("#7dd3fc", "#4338ca");
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {defs}
      <path d="M39 39 L54 54" {...LINE} strokeWidth={6} />
      <path d="M39 39 L54 54" stroke={fill} strokeWidth={3} strokeLinecap="round" />
      <circle cx="27" cy="27" r="17" fill={fill} {...LINE} />
      <circle cx="27" cy="27" r="12.5" fill="#0a0a0a" fillOpacity={0.35} />
      {/* eye */}
      <path d="M15.5 27 C19 21 35 21 38.5 27 C35 33 19 33 15.5 27 Z" fill="#fff" fillOpacity={0.92} />
      <circle cx="27" cy="27" r="4.2" fill={fill} />
      <circle cx="27" cy="27" r="1.8" fill={INK} />
      <path d="M19 15.5 C22 13.5 26 13 29 13.5" {...LINE} strokeOpacity={0.6} />
    </svg>
  );
}

/** Doctor: a shield with a cross and a pulse line. */
export function DoctorArt({ size = 64, className }: ArtProps) {
  const { defs, fill } = useGradient("#6ee7b7", "#0f766e");
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {defs}
      <path d="M32 7 L52 14 V30 C52 43 43 52 32 57 C21 52 12 43 12 30 V14 Z" fill={fill} {...LINE} />
      <path d="M28 19 H36 V25 H42 V33 H36 V39 H28 V33 H22 V25 H28 Z" fill="#fff" fillOpacity={0.92} />
      <path d="M14 46 H22 L25 41 L29 50 L32 44 H50" {...LINE} strokeOpacity={0.9} />
    </svg>
  );
}

/** Citizen: a house with a lit window and the moon. */
export function CitizenArt({ size = 64, className }: ArtProps) {
  const { defs, fill } = useGradient("#fcd34d", "#c2410c");
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {defs}
      <path d="M44 9 A7 7 0 1 0 53 18 A5.5 5.5 0 1 1 44 9 Z" fill="#fde68a" {...LINE} strokeWidth={2} />
      <path d="M9 31 L32 12 L55 31" {...LINE} />
      <path d="M15 27 V54 H49 V27 L32 14 Z" fill={fill} {...LINE} />
      <rect x="20" y="33" width="10" height="9" rx="1.5" fill="#fff7d6" stroke={INK} strokeWidth={2} />
      <path d="M25 33 V42 M20 37.5 H30" stroke={INK} strokeWidth={1.6} />
      <path d="M36 54 V40 C36 37.8 37.8 36 40 36 C42.2 36 44 37.8 44 40 V54" fill="#0a0a0a" fillOpacity={0.35} {...LINE} />
      <path d="M6 54 H58" {...LINE} />
    </svg>
  );
}

export const ROLE_ART: Record<Role, (props: ArtProps) => React.ReactElement> = {
  mafia: MafiaArt,
  detective: DetectiveArt,
  doctor: DoctorArt,
  citizen: CitizenArt,
};

export function RoleArt({ role, ...props }: ArtProps & { role: Role }) {
  const Art = ROLE_ART[role];
  return <Art {...props} />;
}

/** Card back: a diamond grid with the TGB mark in the centre. */
export function CardBackArt({ size = 64, className }: ArtProps) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={size * 0.72} height={size} viewBox="0 0 46 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <pattern id={`p${id}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0 V6" stroke="#6366f1" strokeOpacity={0.45} strokeWidth={1.2} />
        </pattern>
        <linearGradient id={`b${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1e1b4b" />
          <stop offset="1" stopColor="#3b0764" />
        </linearGradient>
      </defs>
      <rect x="1.5" y="1.5" width="43" height="61" rx="6" fill={`url(#b${id})`} stroke="#a5b4fc" strokeOpacity={0.6} strokeWidth={1.5} />
      <rect x="5" y="5" width="36" height="54" rx="3.5" fill={`url(#p${id})`} stroke="#a5b4fc" strokeOpacity={0.35} />
      <g transform="translate(13 22) scale(0.31)">
        <path d="M32 6 L55 19 L32 32 L9 19 Z" fill="#7dd3fc" />
        <path d="M9 19 L32 32 L32 58 L9 45 Z" fill="#6366f1" />
        <path d="M55 19 L32 32 L32 58 L55 45 Z" fill="#c026d3" />
      </g>
    </svg>
  );
}

/** Town victory: dawn over the rooftops. */
export function TownWinArt({ className }: { className?: string }) {
  const { defs, fill } = useGradient("#fde68a", "#f97316");
  return (
    <svg width="160" height="96" viewBox="0 0 160 96" fill="none" className={className} aria-hidden="true">
      {defs}
      {[...Array(9)].map((_, i) => {
        const angle = Math.PI * (0.1 + (i * 0.8) / 8);
        const x1 = 80 - Math.cos(angle) * 36, y1 = 70 - Math.sin(angle) * 36;
        const x2 = 80 - Math.cos(angle) * 52, y2 = 70 - Math.sin(angle) * 52;
        return <path key={i} d={`M${x1} ${y1} L${x2} ${y2}`} stroke="#fcd34d" strokeWidth={3} strokeLinecap="round" />;
      })}
      <path d="M50 70 A30 30 0 0 1 110 70 Z" fill={fill} stroke={INK} strokeWidth={2.5} />
      <path d="M8 70 V56 L22 44 L36 56 V70 M36 70 V60 L48 50 L60 60 V70 M100 70 V58 L114 46 L128 58 V70 M128 70 V54 L140 44 L152 54 V70" fill="#18120a" stroke="#f59e0b" strokeOpacity={0.8} strokeWidth={2.5} strokeLinejoin="round" />
      <rect x="18" y="58" width="7" height="6" fill="#fde68a" /><rect x="110" y="60" width="7" height="6" fill="#fde68a" /><rect x="137" y="56" width="6" height="6" fill="#fde68a" />
      <path d="M2 70 H158" stroke="#f59e0b" strokeOpacity={0.8} strokeWidth={2.5} strokeLinecap="round" />
    </svg>
  );
}

/** Mafia victory: the moon and a silhouette in a hat. */
export function MafiaWinArt({ className }: { className?: string }) {
  const { defs, fill } = useGradient("#fb7185", "#881337");
  return (
    <svg width="160" height="96" viewBox="0 0 160 96" fill="none" className={className} aria-hidden="true">
      {defs}
      <circle cx="80" cy="44" r="34" fill={fill} stroke={INK} strokeWidth={2.5} />
      <circle cx="68" cy="34" r="4" fill="#0a0a0a" fillOpacity={0.25} /><circle cx="92" cy="54" r="6" fill="#0a0a0a" fillOpacity={0.2} />
      {/* silhouette: hat, shoulders, coat */}
      <path d="M68 48 C68 40 72 37 80 37 C88 37 92 40 92 48 Z" fill="#0a0a0a" />
      <path d="M60 49 C66 46 94 46 100 49 C94 51.5 66 51.5 60 49 Z" fill="#0a0a0a" />
      <path d="M72 51 C72 56 75 60 80 60 C85 60 88 56 88 51 Z M58 92 C58 72 66 62 80 62 C94 62 102 72 102 92 Z" fill="#0a0a0a" />
      {[[20, 18], [36, 30], [130, 16], [146, 34], [118, 8], [28, 52]].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r={1.6} fill="#fecdd3" />
      ))}
    </svg>
  );
}

/**
 * A faint grey copy of a drawing for a card background: a watermark.
 * Put it inside a card with `relative overflow-hidden`; it does not capture clicks.
 */
export function RoleWatermark({ role, size = 160, opacity = 0.1, className }: { role: Role; size?: number; opacity?: number; className?: string }) {
  const Art = ROLE_ART[role];
  return (
    <span className={`pointer-events-none absolute select-none grayscale ${className ?? ""}`} style={{ opacity }} aria-hidden="true">
      <Art size={size} />
    </span>
  );
}
