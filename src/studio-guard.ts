// In the TGB studio the game lives in a phone frame next to a log of its
// traffic. A click on a link (the logo, "home", an outside link) would take the
// frame to another page, and the log would go quiet. So inside the studio
// (a frame opened with `?tgb_studio=<seat>`) navigation is switched off:
//   - clicks on links are cancelled (the studio page also drops `allow-popups`
//     and top navigation from the frame's `sandbox`);
//   - `window.open` does nothing.
// `location.assign/replace` cannot be replaced by a page (browsers forbid it); the game
// never calls them, and the sandbox keeps the frame from leaving through a new window.
// Outside the studio nothing here runs.

const MESSAGES = { ru: "В студии переходы отключены", en: "Navigation is off in the studio" } as const;

/** Seat number when this page is a studio phone (framed, with `tgb_studio`), else null. */
export function studioSeatOf(): number | null {
  try {
    if (typeof window === "undefined" || window.parent === window) return null;
    const value = new URLSearchParams(location.search).get("tgb_studio");
    return value !== null && /^[1-9]\d?$/.test(value) ? Number(value) : null;
  } catch {
    return null;
  }
}

/** Language of the studio page, given in the frame address (`?lang=ru`). */
export function studioLang(): "ru" | "en" | null {
  const value = new URLSearchParams(location.search).get("lang");
  return value === "ru" || value === "en" ? value : null;
}

let toast: HTMLElement | null = null;
let toastTimer: ReturnType<typeof setTimeout> | undefined;

function notify(lang: "ru" | "en"): void {
  if (!toast) {
    toast = document.createElement("div");
    toast.setAttribute("role", "status");
    toast.style.cssText =
      "position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483647;max-width:90%;padding:8px 14px;border-radius:999px;background:#fff;color:#111;font:14px system-ui,sans-serif;box-shadow:0 2px 12px rgba(0,0,0,.5);pointer-events:none";
    document.body.appendChild(toast);
  }
  toast.textContent = MESSAGES[lang];
  toast.style.display = "block";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast && (toast.style.display = "none"), 2500);
}

/** Switch navigation off. Returns the function that switches it back on. */
export function blockNavigation(getLang: () => "ru" | "en"): () => void {
  const onClick = (event: MouseEvent) => {
    const link = (event.target as Element | null)?.closest?.("a[href], area[href]");
    if (!link) return;
    event.preventDefault();
    event.stopPropagation();
    notify(getLang());
  };
  document.addEventListener("click", onClick, true);
  document.addEventListener("auxclick", onClick, true);
  const open = window.open;
  window.open = () => {
    notify(getLang());
    return null;
  };
  return () => {
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("auxclick", onClick, true);
    window.open = open;
  };
}
