import { useLocale, useT } from "@agent-native/core/client/i18n";
import { useEffect, useMemo, useRef } from "react";
import { Link, useLocation } from "react-router";

import { getDocsNavSections } from "./docsNavItems";
import { getActiveDocsNavSection } from "./docsNavState";
import DocsNavTree from "./DocsNavTree";

export default function DocsSidebar() {
  const { pathname } = useLocation();
  const { locale } = useLocale();
  const t = useT();
  const navRef = useRef<HTMLElement>(null);
  const sections = useMemo(() => getDocsNavSections(locale, t), [locale, t]);
  const activeSection = getActiveDocsNavSection(sections, pathname);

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
  }, [pathname]);

  return (
    <aside className="hidden w-[228px] shrink-0 lg:block">
      <nav
        ref={navRef}
        aria-label={t("docs.navigateAria")}
        className="docs-sidebar-nav sticky top-[65px] max-h-[calc(100vh-65px)] overflow-y-auto pb-8 pt-8 pe-4"
      >
        {sections.map((section) => {
          const active = section === activeSection;
          return (
            <section key={section.id} className="docs-sidebar-section">
              <Link
                data-an-prefetch="viewport"
                to={section.to}
                className="docs-sidebar-section-link"
                aria-current={active ? "true" : undefined}
              >
                {section.title}
              </Link>
              {active ? <DocsNavTree items={section.items} /> : null}
            </section>
          );
        })}
      </nav>
    </aside>
  );
}
