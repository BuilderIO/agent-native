import { useLocale, useT } from "@agent-native/core/client/i18n";
import { IconChevronRight } from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router";

import { getDocsNavSections, getStoreDocsNavSections } from "./docsNavItems";
import type { NavItem } from "./docsNavItems";
import {
  docsNavGroupClipId,
  getActiveDocsNavGroupPath,
  getActiveDocsNavSectionId,
  groupContainsActive,
  isDocsNavGroupItem,
  isDocsNavItemActive,
  sectionContainsActive,
} from "./docsNavState";
import { useStoreSite } from "./store-site/store-site-flag";

export default function DocsSidebar() {
  const location = useLocation();
  const { locale } = useLocale();
  const t = useT();
  const storeSite = useStoreSite();
  const navSections = useMemo(
    () =>
      storeSite
        ? getStoreDocsNavSections(locale, t)
        : getDocsNavSections(locale, t),
    [locale, t, storeSite],
  );
  const navRef = useRef<HTMLElement>(null);
  const [openSectionId, setOpenSectionId] = useState<string | null>(() =>
    getActiveDocsNavSectionId(navSections, location.pathname),
  );
  const [openPath, setOpenPath] = useState<string[]>(() =>
    getActiveDocsNavGroupPath(navSections, location.pathname),
  );

  useEffect(() => {
    setOpenSectionId(getActiveDocsNavSectionId(navSections, location.pathname));
    setOpenPath(getActiveDocsNavGroupPath(navSections, location.pathname));
  }, [location.pathname, navSections]);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;

    const frame = window.requestAnimationFrame(() => {
      const activeLink = nav.querySelector<HTMLAnchorElement>(
        ".sidebar-link.is-active",
      );
      if (!activeLink) return;

      const navRect = nav.getBoundingClientRect();
      const linkRect = activeLink.getBoundingClientRect();
      const topPadding = 24;
      const bottomPadding = 32;
      const isVisible =
        linkRect.top >= navRect.top + topPadding &&
        linkRect.bottom <= navRect.bottom - bottomPadding;

      if (isVisible) return;

      nav.scrollTo({
        top: Math.max(
          0,
          nav.scrollTop +
            linkRect.top +
            linkRect.height / 2 -
            (navRect.top + navRect.height / 2),
        ),
        behavior: "auto",
      });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [location.pathname, openSectionId]);

  const renderItems = (items: NavItem[], depth: number, tabbable: boolean) => (
    <ul
      className={
        depth === 0 ? "docs-sidebar-section-items" : "docs-sidebar-subitems"
      }
    >
      {items.map((item) => {
        const isGroup = isDocsNavGroupItem(item);
        const active = item.to
          ? isDocsNavItemActive(item.to, location.pathname)
          : false;
        const groupOpen = isGroup ? openPath[depth] === item.id : true;
        const clipId = isGroup ? docsNavGroupClipId(item) : undefined;
        const linkClass = `sidebar-link${depth > 0 ? " sidebar-sublink" : ""}`;
        const style = item.draft
          ? { color: "var(--approaches-warn)" }
          : undefined;
        return (
          <li key={item.id}>
            {isGroup ? (
              <button
                type="button"
                className={`${linkClass} sidebar-group-trigger`}
                data-active-descendant={
                  groupContainsActive(item, location.pathname)
                    ? "true"
                    : undefined
                }
                aria-expanded={groupOpen}
                aria-controls={clipId}
                tabIndex={tabbable ? undefined : -1}
                onClick={() =>
                  setOpenPath((current) => [
                    ...current.slice(0, depth),
                    ...(current[depth] === item.id ? [] : [item.id]),
                  ])
                }
                style={style}
              >
                <span>{item.label}</span>
                <IconChevronRight
                  size={16}
                  stroke={1.75}
                  className={`docs-sidebar-chevron rtl:-scale-x-100${groupOpen ? " is-open" : ""}`}
                  aria-hidden="true"
                />
              </button>
            ) : (
              <Link
                data-an-prefetch={tabbable ? "viewport" : undefined}
                to={item.to ?? "/docs/"}
                className={`${linkClass}${active ? " is-active" : ""}`}
                tabIndex={tabbable ? undefined : -1}
                style={style}
              >
                {item.label}
              </Link>
            )}
            {item.children ? (
              <div
                id={clipId}
                className="docs-sidebar-section-items-clip"
                data-state={groupOpen ? "open" : "closed"}
                aria-hidden={groupOpen ? undefined : true}
                inert={groupOpen ? undefined : true}
              >
                {renderItems(item.children, depth + 1, tabbable && groupOpen)}
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );

  return (
    <aside className="hidden w-[228px] shrink-0 lg:block">
      <nav
        ref={navRef}
        className="docs-sidebar-nav sticky top-[65px] max-h-[calc(100vh-65px)] overflow-y-auto pb-8 pt-8 pe-4"
      >
        {navSections.map((section, index) => {
          const isAlwaysOpen = Boolean(section.open);
          const isOpen = isAlwaysOpen || openSectionId === section.id;
          const sectionId = `docs-sidebar-section-${index}`;

          return (
            <section key={section.id} className="docs-sidebar-section">
              {isAlwaysOpen ? (
                <p className="docs-sidebar-section-label">{section.title}</p>
              ) : (
                <button
                  type="button"
                  className="docs-sidebar-section-trigger"
                  data-active-descendant={
                    sectionContainsActive(section, location.pathname)
                      ? "true"
                      : undefined
                  }
                  aria-expanded={isOpen}
                  aria-controls={sectionId}
                  onClick={() =>
                    setOpenSectionId((current) =>
                      current === section.id ? null : section.id,
                    )
                  }
                >
                  <span>{section.title}</span>
                  <IconChevronRight
                    size={16}
                    stroke={1.75}
                    className={`docs-sidebar-chevron rtl:-scale-x-100${isOpen ? " is-open" : ""}`}
                    aria-hidden="true"
                  />
                </button>
              )}

              <div
                id={sectionId}
                className="docs-sidebar-section-items-clip"
                data-state={isOpen ? "open" : "closed"}
                aria-hidden={isOpen ? undefined : true}
                inert={isOpen ? undefined : true}
              >
                {renderItems(section.items, 0, isOpen)}
              </div>
            </section>
          );
        })}
      </nav>
    </aside>
  );
}
