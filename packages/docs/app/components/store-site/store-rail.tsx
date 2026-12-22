import { useT } from "@agent-native/core/client/i18n";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import {
  Children,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { prefersReducedMotion } from "./store-section-nav";

const control =
  "absolute top-1/2 z-10 grid max-sm:hidden size-9 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-page)] text-[var(--b-text-primary)] shadow-sm hover:bg-[var(--b-bg-raised)] aria-disabled:pointer-events-none aria-disabled:opacity-0 aria-disabled:focus-visible:opacity-60";

const headingControl =
  "grid size-9 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-[var(--b-text-primary)] hover:bg-[var(--b-bg-raised)] aria-disabled:cursor-default aria-disabled:opacity-40";

function compactRows(count: number) {
  if (count <= 1) return "grid-rows-1";
  if (count === 2) return "grid-rows-2 sm:grid-rows-1";
  if (count === 3) return "grid-rows-3 sm:grid-rows-2 lg:grid-rows-1";
  if (count === 4) return "grid-rows-3 sm:grid-rows-2";
  if (count <= 6) return "grid-rows-3 lg:grid-rows-2";
  return "grid-rows-3";
}

// Keep only the last Featured position in this document. A fresh navigation
// has a new router key, so it still opens at the first pair.
let lastPosition: { key: string; left: number } | undefined;

export function Rail({
  children,
  compact = false,
  restoreKey,
  hero,
}: {
  children: ReactNode;
  compact?: boolean;
  restoreKey?: string;
  // One full-width card at a time that rotates while idle, with its controls
  // in the heading.
  hero?: (controls: ReactNode) => ReactNode;
}) {
  const t = useT();
  const rail = useRef<HTMLUListElement>(null);
  const items = Children.toArray(children);
  const count = items.length;
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(true);
  useLayoutEffect(() => {
    const node = rail.current;
    if (!node || !restoreKey) return;
    if (lastPosition?.key === restoreKey && lastPosition.left) {
      node.scrollTo({ left: lastPosition.left, behavior: "instant" });
    }
    return () => {
      lastPosition = { key: restoreKey, left: node.scrollLeft };
    };
  }, [restoreKey]);
  useEffect(() => {
    const node = rail.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const update = () => {
      const offset = Math.abs(node.scrollLeft);
      setAtStart(offset < 1);
      setAtEnd(offset + node.clientWidth >= node.scrollWidth - 1);
    };
    update();
    const resize = new ResizeObserver(update);
    resize.observe(node);
    node.addEventListener("scroll", update, { passive: true });
    return () => {
      resize.disconnect();
      node.removeEventListener("scroll", update);
    };
  }, [count]);
  const move = (direction: number) => {
    const node = rail.current;
    if (!node) return;
    const style = getComputedStyle(node);
    node.scrollBy({
      left:
        direction *
        (style.direction === "rtl" ? -1 : 1) *
        (node.clientWidth + parseFloat(style.columnGap)),
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  };
  const rotates = !!hero && count > 1;
  const advance = useRef(move);
  useEffect(() => {
    advance.current = move;
  });
  useEffect(() => {
    if (!rotates) return;
    const timer = window.setInterval(() => {
      const node = rail.current;
      if (
        !node?.clientWidth ||
        document.hidden ||
        prefersReducedMotion() ||
        node.closest("section")?.matches(":hover, :focus-within")
      )
        return;
      const { top, bottom } = node.getBoundingClientRect();
      if (bottom <= 0 || top >= window.innerHeight) return;
      if (Math.abs(node.scrollLeft) + node.clientWidth >= node.scrollWidth - 1)
        node.scrollTo({ left: 0, behavior: "smooth" });
      else advance.current(1);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [rotates]);
  function button(direction: -1 | 1, className: string) {
    const blocked = direction < 0 ? atStart : atEnd;
    const Icon = direction < 0 ? IconChevronLeft : IconChevronRight;
    return (
      <button
        type="button"
        className={className}
        aria-label={t(direction < 0 ? "docs.previous" : "docs.next")}
        aria-disabled={blocked}
        tabIndex={blocked ? -1 : 0}
        onClick={() => !blocked && move(direction)}
      >
        <Icon className="rtl:rotate-180" size={20} aria-hidden />
      </button>
    );
  }
  const scrolls = !(atStart && atEnd);
  const layout = compact
    ? `lg:auto-cols-[calc((100%-2rem)/3)] gap-y-1 sm:max-lg:[&>li>a]:px-5 ${compactRows(count)}`
    : "grid-rows-1";
  return (
    <div className="relative min-w-0">
      {hero?.(
        scrolls && (
          <span className="flex gap-1">
            {button(-1, headingControl)}
            {button(1, headingControl)}
          </span>
        ),
      )}
      <ul
        ref={rail}
        className={`m-0 grid grid-flow-col ${hero ? "auto-cols-[100%]" : count > 1 ? "auto-cols-[88%] sm:auto-cols-[calc((100%-1rem)/2)]" : "auto-cols-[100%] sm:auto-cols-[calc((100%-1rem)/2)]"} list-none snap-x snap-mandatory gap-x-4 overflow-x-auto overscroll-x-contain p-0 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${layout}`}
      >
        {/* Snap targets belong to slots. Otherwise the browser follows the
            first server-rendered item when the visit order takes over. */}
        {items.map((child, index) => (
          <li
            key={index}
            className="min-w-0 snap-start [&>a]:focus-visible:-outline-offset-2"
          >
            {child}
          </li>
        ))}
      </ul>
      {!hero && scrolls && (
        <>
          {button(-1, control + " -start-5 lg:-start-7")}
          {button(1, control + " -end-5 lg:-end-7")}
        </>
      )}
    </div>
  );
}
