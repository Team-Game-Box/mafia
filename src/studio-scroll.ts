// Scrolling inside a studio phone looks like on a phone: no thick system
// scrollbar (it would take room and look like a desktop page inside a phone), only a
// thin translucent indicator over the content that shows while scrolling and fades
// after about a second. Plain CSS plus one small script for the whole page, so no
// screen needs its own code. Runs only in the studio; the usual game keeps its scrollbars.

const HIDE_DELAY_MS = 1000;

const CSS = `
*{scrollbar-width:none;-ms-overflow-style:none;-webkit-overflow-scrolling:touch}
*::-webkit-scrollbar{display:none;width:0;height:0}
.tgb-ov{position:fixed;z-index:2147483646;width:3px;border-radius:2px;background:rgba(255,255,255,.55);pointer-events:none;opacity:0;transition:opacity .35s ease}
.tgb-ov.on{opacity:1;transition:none}
@media (prefers-reduced-motion:reduce){.tgb-ov{transition:none}}
`;

export function overlayScrollbars(): () => void {
  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.appendChild(style);
  const bar = document.createElement("div");
  bar.className = "tgb-ov";
  bar.setAttribute("aria-hidden", "true");
  document.body.appendChild(bar);
  let timer: ReturnType<typeof setTimeout> | undefined;

  const onScroll = (event: Event) => {
    const target = event.target;
    const root = document.scrollingElement ?? document.documentElement;
    const element = target === document || target === root ? root : (target as Element);
    if (!(element instanceof Element) || element.scrollHeight <= element.clientHeight + 1) return;
    const box = element === root ? { top: 0, right: window.innerWidth, height: window.innerHeight } : element.getBoundingClientRect();
    const ratio = element.clientHeight / element.scrollHeight;
    const height = Math.max(24, box.height * ratio);
    const travel = box.height - height;
    const max = element.scrollHeight - element.clientHeight;
    bar.style.height = `${height}px`;
    bar.style.top = `${box.top + (travel * element.scrollTop) / max}px`;
    bar.style.left = `${(element === root ? window.innerWidth : box.right) - 5}px`;
    bar.classList.add("on");
    clearTimeout(timer);
    timer = setTimeout(() => bar.classList.remove("on"), HIDE_DELAY_MS);
  };
  // Scroll events do not bubble, but a capturing listener on the document sees all of them.
  document.addEventListener("scroll", onScroll, true);
  return () => {
    document.removeEventListener("scroll", onScroll, true);
    clearTimeout(timer);
    style.remove();
    bar.remove();
  };
}
