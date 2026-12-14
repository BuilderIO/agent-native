import { useLocale, useT } from "@agent-native/core/client/i18n";
import { IconArrowRight, IconDownload } from "@tabler/icons-react";
import { Link, useLocation } from "react-router";

import { docsSlugFromPathname, sitePathForLocale } from "../docs-locale";
import { STORE_SITE_ENABLED } from "./store-site-flag";

export function DocsSections() {
  const { locale } = useLocale();
  const t = useT();
  const slug = docsSlugFromPathname(useLocation().pathname);
  if (!STORE_SITE_ENABLED || !slug) return null;
  const current = slug === "desktop" || slug === "mods" ? slug : "framework";
  return (
    <nav
      aria-label={t("docs.navigateAria")}
      className="border-b border-[var(--docs-border)]"
    >
      <div className="mx-auto flex max-w-site gap-6 overflow-x-auto px-4 sm:px-6">
        {(
          [
            ["desktop", t("store.apps"), "/docs/desktop"],
            ["mods", t("guides.mods"), "/docs/mods"],
            ["framework", t("homepage.footer.framework"), "/docs"],
          ] as const
        ).map(([id, label, path]) => (
          <Link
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

export function DesktopGuide({ mods = false }: { mods?: boolean }) {
  const t = useT();
  const { locale } = useLocale();
  const steps = mods
    ? [
        [t("guides.review"), t("guides.reviewBody")],
        [t("guides.preview"), t("guides.previewBody")],
        [t("guides.keep"), t("guides.keepBody")],
        [t("guides.custom"), t("guides.customBody")],
      ]
    : [
        [t("guides.install"), t("guides.installBody")],
        [t("guides.open"), t("guides.openBody")],
        [t("guides.save"), t("guides.saveBody")],
      ];
  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-10 sm:px-8 sm:py-16">
      <article>
        <h1 className="text-balance text-4xl font-medium tracking-tight sm:text-5xl">
          {mods ? t("guides.modTitle") : t("guides.appTitle")}
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-[var(--fg-secondary)]">
          {mods ? t("guides.modIntro") : t("guides.appIntro")}
        </p>
        <ol className="my-10 list-none space-y-8 p-0">
          {steps.map(([title, body], i) => (
            <li key={title} className="flex gap-4">
              <span
                aria-hidden="true"
                className="flex size-7 shrink-0 items-center justify-center rounded-full border border-[var(--docs-border)] font-mono text-sm"
              >
                {i + 1}
              </span>
              <div>
                <h2 className="text-xl font-medium">{title}</h2>
                <p className="mt-2 leading-7 text-[var(--fg-secondary)]">
                  {body}
                </p>
                {!mods && i === 0 && (
                  <Link
                    className="mt-3 inline-flex items-center gap-2 underline underline-offset-4"
                    to={sitePathForLocale("/download", locale)}
                  >
                    <IconDownload size={17} />
                    {t("store.download")}
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ol>
        <Link
          className="flex items-center justify-between gap-4 border-t border-[var(--docs-border)] py-5 text-lg font-medium hover:underline"
          to={sitePathForLocale(mods ? "/docs" : "/docs/mods", locale)}
        >
          {mods ? t("store.make") : t("guides.modTitle")}{" "}
          <IconArrowRight className="shrink-0 rtl:rotate-180" size={20} />
        </Link>
      </article>
    </main>
  );
}
