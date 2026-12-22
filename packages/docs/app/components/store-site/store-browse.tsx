import { useT } from "@agent-native/core/client/i18n";
import { IconChevronRight, IconSearch } from "@tabler/icons-react";
import { useLayoutEffect, useRef } from "react";
import { Link, useLocation } from "react-router";

import { useShellSettled } from "../../shell-ready";
import type { AppGroupId } from "./store-content";
import { scrollerOf } from "./store-section-nav";

export const storeTitle =
  "m-0 text-[length:var(--b-t-heading-4)] font-medium leading-tight tracking-[-0.025em]";
export const storeMuted =
  "m-0 text-[15px] leading-[1.45] text-[var(--b-text-secondary)]";
export const storePanel =
  "flex flex-col gap-6 px-[var(--b-hero-px)] py-[var(--spacing-12)]";
export const shelfLink =
  "inline-flex shrink-0 items-center gap-1 border-0 bg-transparent p-0 text-sm font-medium text-[var(--b-text-primary)] no-underline hover:opacity-75 cursor-pointer";

export function StoreSearch({
  label,
  value,
  onChange,
  className = "",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <label
      className={
        "flex w-full items-center gap-3 rounded-lg border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-raised)] px-4 py-3 focus-within:ring-2 " +
        className
      }
    >
      <IconSearch size={20} aria-hidden />
      <input
        aria-label={label}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={label}
        className="min-w-0 w-full border-0 bg-transparent text-base outline-none"
      />
    </label>
  );
}

export function StoreFilters({
  label,
  items,
}: {
  label: string;
  items: { id: string; label: string; to: string; current: boolean }[];
}) {
  return (
    <nav
      aria-label={label}
      className="flex gap-1.5 max-md:-mx-[var(--b-hero-px)] max-md:overflow-x-auto max-md:px-[var(--b-hero-px)] md:flex-wrap [scrollbar-width:none]"
    >
      {items.map((item) => (
        <Link
          key={item.id}
          to={item.to}
          preventScrollReset
          aria-current={item.current ? "page" : undefined}
          className="inline-flex shrink-0 items-center rounded-full border border-solid border-[var(--b-border-default)] px-3 py-1.5 text-sm text-[var(--b-text-secondary)] no-underline max-sm:px-4 hover:text-[var(--b-text-primary)] hover:no-underline aria-[current]:border-[var(--b-text-primary)] aria-[current]:text-[var(--b-text-primary)] max-sm:min-h-11"
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

function pageScroller(element: HTMLElement) {
  const scroller = scrollerOf(element);
  return scroller instanceof Window
    ? (document.scrollingElement ?? document.documentElement)
    : scroller;
}

// Return to the same shelf, and the same place in its row, after See all.
export function useSeeAll() {
  const t = useT();
  const { key } = useLocation();
  const settled = useShellSettled();
  const position = useRef<{
    key: string;
    id: AppGroupId;
    top: number;
    left: number;
  } | null>(null);
  useLayoutEffect(() => {
    const saved = position.current;
    if (!saved || saved.key !== key) return;
    const section = document
      .getElementById("category-" + saved.id)
      ?.closest("section");
    if (!section) return;
    pageScroller(section).scrollTop = saved.top;
    section
      .querySelector("ul")
      ?.scrollTo({ left: saved.left, behavior: "instant" });
    section
      .querySelector<HTMLAnchorElement>("h2 + a")
      ?.focus({ preventScroll: true });
  }, [key, settled]);
  return (to: string, id?: AppGroupId) => (
    <Link
      className={shelfLink}
      to={to}
      onClick={(event) => {
        if (!id) return;
        const rail = event.currentTarget
          .closest("section")
          ?.querySelector("ul");
        position.current = {
          key,
          id,
          top: pageScroller(event.currentTarget).scrollTop,
          left: rail?.scrollLeft ?? 0,
        };
      }}
    >
      {t("store.seeAll")}
      <IconChevronRight size={16} className="rtl:rotate-180" aria-hidden />
    </Link>
  );
}
