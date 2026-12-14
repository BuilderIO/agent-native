import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
  IconArrowRight,
  IconChevronLeft,
  IconChevronRight,
} from "@tabler/icons-react";
import { Children, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";

import { sitePathForLocale } from "../docs-locale";
import { apps } from "./store-content";
import { ModTile, mods } from "./store-mods";
import { storeDetailPath } from "./store-site-flag";
import { AppRow, PromoTile, rowGrid, tint } from "./store-tiles";

const byId = (ids: string[]) =>
  ids.flatMap((id) => apps.find((app) => app.id === id) ?? []);

const control =
  "grid size-10 cursor-pointer place-items-center rounded-full border border-solid border-[var(--b-border-default)] bg-transparent text-[var(--b-text-primary)] hover:bg-[var(--b-bg-raised)] disabled:cursor-default disabled:opacity-30";

/** Horizontally browsable snap row with previous/next controls. */
export function Rail({
  children,
  itemClass,
}: {
  children: ReactNode;
  itemClass: string;
}) {
  const t = useT();
  const rail = useRef<HTMLUListElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  useEffect(() => {
    const node = rail.current;
    if (!node) return;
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
  }, []);
  const move = (direction: number) => {
    const node = rail.current;
    if (!node) return;
    node.scrollBy({ left: direction * node.clientWidth * 0.8 });
  };
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <ul
        ref={rail}
        className="m-0 flex list-none snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain p-0 py-1 motion-safe:scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {Children.map(children, (child) => (
          <li className={`snap-start ${itemClass}`}>{child}</li>
        ))}
      </ul>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          className={control}
          aria-label={t("docs.previous")}
          disabled={atStart}
          onClick={() => move(-1)}
        >
          <IconChevronLeft className="rtl:rotate-180" size={20} aria-hidden />
        </button>
        <button
          type="button"
          className={control}
          aria-label={t("docs.next")}
          disabled={atEnd}
          onClick={() => move(1)}
        >
          <IconChevronRight className="rtl:rotate-180" size={20} aria-hidden />
        </button>
      </div>
    </div>
  );
}

export function FreeApps() {
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <Rail itemClass="w-[82%] shrink-0 sm:w-[46%] lg:w-[32%]">
        {byId([
          "t3",
          "figcraft",
          "excalidraw",
          "photocraft",
          "mermaid",
          "stackedit",
        ]).map((app, index) => (
          <PromoTile key={app.id} app={app} tintClass={tint(index)} />
        ))}
      </Rail>
      <div className={rowGrid}>
        {byId([
          "deckcraft",
          "jsoncrack",
          "filmcraft",
          "squoosh",
          "notecraft",
          "jspaint",
        ]).map((app, index) => (
          <AppRow key={app.id} app={app} index={index} />
        ))}
      </div>
    </div>
  );
}

// Start with different apps so a single publisher never fills the shelf.
export function ModsShelf() {
  const t = useT();
  const { locale } = useLocale();
  const picks = [
    "simple-sidebar",
    "mail-priority-inbox",
    "calendar-conflict-preview",
    "figcraft-classic-tools",
    "browser-element-picker",
    "mail-compose-dock",
  ];
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="m-0 text-[length:var(--b-t-heading-3)] font-medium tracking-tight">
          {t("store.mods")}
        </h2>
        <Link
          to={storeDetailPath(sitePathForLocale("/apps", locale) + "?tab=mods")}
          className="inline-flex items-center gap-2 rounded-full bg-[var(--b-action-primary-bg)] px-5 py-2.5 font-medium !text-[var(--b-action-primary-text)] no-underline hover:no-underline hover:opacity-85"
        >
          {t("store.seeAllMods")} <IconArrowRight size={18} aria-hidden />
        </Link>
      </div>
      <Rail itemClass="w-[78%] shrink-0 sm:w-[44%] lg:w-[24%]">
        {picks
          .flatMap((id) => mods.find((mod) => mod.id === id) ?? [])
          .map((mod, index) => (
            <ModTile key={mod.id} mod={mod} index={index} />
          ))}
      </Rail>
    </>
  );
}
