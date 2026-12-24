/** Знак TGB — «коробка»: три грани — участники одной игры, точка сверху — общее состояние. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="drop-shadow-[0_0_12px_rgba(99,102,241,0.45)]">
      <defs>
        <linearGradient id="tgb-top" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7dd3fc" /><stop offset="1" stopColor="#818cf8" /></linearGradient>
        <linearGradient id="tgb-left" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6366f1" /><stop offset="1" stopColor="#4338ca" /></linearGradient>
        <linearGradient id="tgb-right" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#c026d3" /><stop offset="1" stopColor="#a21caf" /></linearGradient>
      </defs>
      <path d="M32 6 L55 19 L32 32 L9 19 Z" fill="url(#tgb-top)" />
      <path d="M9 19 L32 32 L32 58 L9 45 Z" fill="url(#tgb-left)" />
      <path d="M55 19 L32 32 L32 58 L55 45 Z" fill="url(#tgb-right)" />
      <path d="M32 32 L32 58" stroke="#fff" strokeOpacity=".35" strokeWidth="1.2" />
      <circle cx="32" cy="19" r="3.4" fill="#fff" />
    </svg>
  );
}
