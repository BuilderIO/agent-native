import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router";

// Height of the sticky site header the section bar docks under.
const HEADER = 64;
// Height of the sticky bar itself.
const BAR = 54;
// Slack so a section counts as current once its heading docks under the bar.
const SLACK = 32;

export type StoreSection = { id: string; label: string };

export function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// The site shell scrolls inside a wrapper element, not the window.
export function scrollerOf(node: HTMLElement | null): HTMLElement | Window {
  for (let el = node?.parentElement; el; el = el.parentElement) {
    const { overflowY } = getComputedStyle(el);
    if (
      (overflowY === "auto" || overflowY === "scroll") &&
      el.scrollHeight > el.clientHeight
    )
      return el;
  }
  return window;
}

function scrollToSection(id: string) {
  const node = document.getElementById(id);
  if (!node) return;
  node.scrollIntoView({
    behavior: prefersReducedMotion() ? "auto" : "smooth",
    block: "start",
  });
}

export function highlightMod(id: string) {
  const mod = document.getElementById(id);
  mod?.setAttribute("data-highlighted", "true");
  return () => mod?.removeAttribute("data-highlighted");
}

/**
 * Sticky Overview | Mods bar for the one-page app listing. Real `#anchor`
 * links keep it working without JavaScript and for crawlers. Old
 * `?tab=mods[&mod=...]` links scroll to the Mods section and mark that mod.
 */
export function StoreSectionNav({
  sections,
  action,
  label,
}: {
  sections: readonly StoreSection[];
  action?: ReactNode;
  label: string;
}) {
  const nav = useRef<HTMLElement>(null);
  const [docked, setDocked] = useState(false);
  const [active, setActive] = useState(sections.at(0)?.id ?? "");
  const [params] = useSearchParams();
  const deepTab = params.get("tab");
  const deepMod = params.get("mod");

  useEffect(() => {
    let frame = 0;
    const scroller = scrollerOf(document.getElementById(sections[0]?.id ?? ""));
    const update = () => {
      frame = 0;
      setDocked(
        Math.round(nav.current?.getBoundingClientRect().top ?? 0) === HEADER,
      );
      const line = HEADER + BAR + SLACK;
      const box = scroller instanceof Window ? undefined : scroller;
      const atEnd = box
        ? box.scrollTop > 0 &&
          box.scrollTop + box.clientHeight >= box.scrollHeight - 2
        : window.scrollY > 0 &&
          window.innerHeight + window.scrollY >=
            document.documentElement.scrollHeight - 2;
      let current = sections.at(0)?.id ?? "";
      for (const { id } of sections) {
        const top = document.getElementById(id)?.getBoundingClientRect().top;
        if (top !== undefined && top <= line) current = id;
      }
      if (atEnd) current = sections.at(-1)?.id ?? current;
      setActive(current);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    scroller.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      scroller.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [sections]);

  useEffect(() => {
    if (deepTab !== "mods" && !deepMod) return;
    const id = deepMod ? "mod-" + deepMod : "";
    const clear = highlightMod(id);
    scrollToSection(id && document.getElementById(id) ? id : "mods");
    return clear;
  }, [deepTab, deepMod]);

  return (
    <nav
      ref={nav}
      aria-label={label}
      className="sticky top-[64px] z-40 flex min-h-[58px] items-center justify-between gap-2 -mx-[var(--b-hero-px)] border-0 border-y border-solid border-[var(--b-border-default)] bg-[var(--b-bg-page)] px-[var(--b-hero-px)] py-2"
    >
      <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
        {sections.map(({ id, label: text }) => (
          <a
            key={id}
            href={"#" + id}
            aria-current={active === id ? "true" : undefined}
            onClick={(event) => {
              event.preventDefault();
              history.replaceState(null, "", "#" + id);
              scrollToSection(id);
            }}
            className={
              "cursor-pointer whitespace-nowrap rounded-[var(--b-radius)] px-4 py-1.5 text-sm font-medium no-underline transition-colors hover:no-underline " +
              (active === id
                ? "bg-[var(--b-text-primary)] text-[var(--b-bg-page)]"
                : "text-[var(--b-text-secondary)] hover:bg-[var(--b-bg-raised)] hover:text-[var(--b-text-primary)]")
            }
          >
            {text}
          </a>
        ))}
      </div>
      {docked && action && <div className="hidden sm:block">{action}</div>}
    </nav>
  );
}
