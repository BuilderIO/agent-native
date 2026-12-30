import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";
import { IconChevronDown } from "@tabler/icons-react";

import { sharedEntry } from "./guides/comparisons";
import { additionalFeatures } from "./store-additional-features-data";
import { labels, statusTextKeys } from "./store-photo-report-data";

export function AdditionalFeatures({
  slug,
  apps,
  names,
}: {
  slug: string;
  apps: readonly string[];
  names?: readonly string[] | undefined;
}) {
  const t = useT();
  const { locale } = useOptionalLocale() ?? { locale: "en-US" as const };
  const english = locale === "en-US";
  const tracker = sharedEntry(additionalFeatures, slug);
  if (!tracker || !apps.includes(tracker.app)) return null;
  const { app, reference, rows } = tracker;
  return (
    <details
      id="additional-features"
      className="group scroll-mt-36 mt-4 border-t border-[var(--b-border-subtle)] text-sm"
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden py-4 font-medium">
        {english ? copy.heading : t("features.additionalHeading")}{" "}
        <span className="ml-2 font-normal text-[var(--b-text-secondary)]">
          {app} · {rows.length}
        </span>
        <IconChevronDown
          size={16}
          aria-hidden
          className="transition-transform group-open:rotate-180"
        />
      </summary>
      {english && (
        <p className="mb-4 max-w-prose leading-relaxed text-[var(--b-text-secondary)]">
          {app} {copy.scope} {reference}. {copy.method}
        </p>
      )}
      <ul className="m-0 list-none p-0">
        {rows.map(({ feature, status, note, url, originalUrl }, index) => (
          <li
            key={feature}
            className="grid items-baseline gap-x-5 gap-y-1 border-t border-[var(--b-border-subtle)] py-3 sm:grid-cols-[minmax(0,1fr)_2fr]"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 sm:block">
              <a
                className="font-medium underline-offset-4 hover:underline"
                href={originalUrl}
                aria-label={(names?.[index] ?? feature) + " · " + reference}
              >
                {names?.[index] ?? feature}
              </a>
              <a
                className="block text-xs text-[var(--b-text-secondary)] underline underline-offset-4 hover:text-[var(--b-text-primary)]"
                href={url}
                aria-label={
                  app +
                  " · " +
                  (names?.[index] ?? feature) +
                  " · " +
                  (english ? labels[status] : t(statusTextKeys[status]))
                }
              >
                {english ? labels[status] : t(statusTextKeys[status])}
              </a>
            </div>
            {english && (
              <span className="leading-relaxed text-[var(--b-text-secondary)]">
                {note}
              </span>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}

const copy = {
  heading: "Additional features", // i18n-ignore: English editorial edition only.
  scope:
    "support comes from its published documentation and code. Feature names link to",
  method:
    "The Features grade counts every row in the main list. These extra features can lower the app’s grade but never raise it. A row we couldn’t check can’t raise it either. Select a status to check the alternative’s support.",
};
