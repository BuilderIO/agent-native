import { useLocale, useT } from "@agent-native/core/client/i18n";
import { IconChevronDown } from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router";

import { getDocsNavSections } from "./docsNavItems";
import { getActiveDocsNavSection } from "./docsNavState";
import DocsNavTree from "./DocsNavTree";

const DESKTOP_NAV_QUERY = "(min-width: 1024px)";
const MENU_ID = "mobile-docs-nav-menu";

/** The sidebar's sections and pages, for widths without room for a sidebar. */
export default function MobileDocsNav() {
  const [open, setOpen] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();
  const { locale } = useLocale();
  const t = useT();
  const sections = useMemo(() => getDocsNavSections(locale, t), [locale, t]);
  const activeSection = getActiveDocsNavSection(sections, pathname);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;

    const query = window.matchMedia(DESKTOP_NAV_QUERY);
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) setOpen(false);
    };
    const closeOnOutsidePress = (event: PointerEvent) => {
      if (!navRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    };
    query.addEventListener("change", closeOnDesktop);
    document.addEventListener("pointerdown", closeOnOutsidePress);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      query.removeEventListener("change", closeOnDesktop);
      document.removeEventListener("pointerdown", closeOnOutsidePress);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <div ref={navRef} className="mobile-docs-nav z-0">
      <nav
        aria-label={t("docs.navigateAria")}
        className="mobile-docs-nav-sections"
      >
        {sections.map((section) => (
          <Link
            data-an-prefetch="viewport"
            key={section.id}
            to={section.to}
            className="mobile-docs-nav-section"
            aria-current={section === activeSection ? "true" : undefined}
          >
            {section.title}
          </Link>
        ))}
      </nav>
      {activeSection ? (
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen(!open)}
          className="mobile-docs-nav-trigger"
          aria-expanded={open}
          aria-controls={MENU_ID}
        >
          {t("docs.pages")}
          <IconChevronDown
            size={16}
            stroke={1.75}
            className={`mobile-docs-nav-chevron${open ? " is-open" : ""}`}
            aria-hidden="true"
          />
        </button>
      ) : null}
      {open && activeSection ? (
        <nav
          id={MENU_ID}
          aria-label={activeSection.title}
          className="mobile-docs-nav-dropdown"
        >
          <DocsNavTree
            items={activeSection.items}
            onNavigate={() => setOpen(false)}
          />
        </nav>
      ) : null}
    </div>
  );
}
