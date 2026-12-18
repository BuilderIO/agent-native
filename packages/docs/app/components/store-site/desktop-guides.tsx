import { useLocale, useT } from "@agent-native/core/client/i18n";
import { IconArrowRight } from "@tabler/icons-react";
import { Link, useLocation } from "react-router";

import DocContent from "../DocContent";
import {
  DEFAULT_DOCS_LOCALE,
  docsLocaleFromSegment,
  docsSlugFromPathname,
  sitePathForLocale,
} from "../docs-locale";
import { slugifyHeading } from "../heading-slug";
import { GUIDE_DOCS } from "./desktop-guide-copy";
import { MacDownload } from "./store-parts";
import { useStoreSite } from "./store-site-flag";

export function DocsSections() {
  const { locale } = useLocale();
  const t = useT();
  const slug = docsSlugFromPathname(useLocation().pathname);
  if (!useStoreSite() || !slug) return null;
  const current =
    slug === "desktop" || slug === "mods"
      ? slug
      : slug === "mod-cli" || slug.startsWith("mod-cli-")
        ? "mod-cli"
        : "framework";
  return (
    <nav
      aria-label={t("docs.navigateAria")}
      className="border-b border-[var(--docs-border)] lg:hidden"
    >
      <div className="mx-auto flex max-w-site gap-4 overflow-x-auto px-4 sm:px-6">
        {(
          [
            ["desktop", t("store.apps"), "/docs/desktop"],
            ["mods", t("guides.mods"), "/docs/mods"],
            ["mod-cli", t("nav.modCli"), "/docs/mod-cli"],
            ["framework", t("homepage.footer.framework"), "/docs"],
          ] as const
        ).map(([id, label, path]) => (
          <Link
            data-an-prefetch="viewport"
            key={id}
            to={sitePathForLocale(path, locale)}
            aria-current={current === id ? "page" : undefined}
            className="shrink-0 border-b-2 border-transparent py-3 text-sm font-medium text-[var(--fg-secondary)] no-underline hover:text-[var(--fg)] aria-[current=page]:border-current aria-[current=page]:text-[var(--fg)]"
          >
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}

type GuideId = keyof typeof GUIDE_DOCS;

/** Table of contents entries for the guide's h2 and h3 headings. */
export function guideToc(id: GuideId) {
  return GUIDE_DOCS[id].body
    .split("\n")
    .map((line) => /^(#{2,3})\s+(.+?)\s*$/.exec(line))
    .filter((match): match is RegExpExecArray => match !== null)
    .map(([, hashes = "", text = ""]) => ({
      id: slugifyHeading(text),
      label: text,
      level: hashes.length,
    }));
}

export function DesktopGuide({ id }: { id: GuideId }) {
  const t = useT();
  const { locale } = useLocale();
  const guide = GUIDE_DOCS[id];
  const docsLocale = docsLocaleFromSegment(locale) ?? DEFAULT_DOCS_LOCALE;
  const next =
    id === "app"
      ? { to: "/docs/mods", label: GUIDE_DOCS.mods.nav }
      : { to: "/docs", label: t("store.make") };
  return (
    <>
      <DocContent markdown={guide.head} locale={docsLocale} />
      {id === "app" && (
        <div className="my-8">
          <MacDownload />
        </div>
      )}
      <DocContent markdown={guide.body} locale={docsLocale} />
      <Link
        data-an-prefetch="viewport"
        className="mt-10 flex items-center justify-between gap-4 border-t border-[var(--docs-border)] py-5 text-lg font-medium no-underline hover:underline"
        to={sitePathForLocale(next.to, locale)}
      >
        {next.label}{" "}
        <IconArrowRight className="shrink-0 rtl:rotate-180" size={20} />
      </Link>
    </>
  );
}
