import { IconChevronDown } from "@tabler/icons-react";

import { additionalFeatures } from "./store-additional-features-data";
import { labels } from "./store-photo-report-data";

export function AdditionalFeatures({
  slug,
  apps,
}: {
  slug: string;
  apps: readonly string[];
}) {
  const tracker = additionalFeatures[slug];
  if (!tracker || !apps.includes(tracker.app)) return null;
  const { app, reference, rows } = tracker;
  return (
    <details
      id="additional-features"
      className="group scroll-mt-36 mt-4 border-t border-[var(--b-border-subtle)] text-sm"
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden py-4 font-medium">
        {copy.heading}{" "}
        <span className="ml-2 font-normal text-[var(--b-text-secondary)]">
          {app} · {rows.length}
        </span>
        <IconChevronDown
          size={16}
          aria-hidden
          className="transition-transform group-open:rotate-180"
        />
      </summary>
      <p className="mb-4 max-w-prose leading-relaxed text-[var(--b-text-secondary)]">
        {app} {copy.scope} {reference}.{" "}
        {rows.some((row) => row.status !== "unknown")
          ? copy.method
          : copy.unscored}
      </p>
      <ul className="m-0 list-none p-0">
        {rows.map(({ feature, status, note, url, originalUrl }) => (
          <li
            key={feature}
            className="grid items-baseline gap-x-5 gap-y-1 border-t border-[var(--b-border-subtle)] py-3 sm:grid-cols-[minmax(0,1fr)_2fr]"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 sm:block">
              <a
                className="font-medium underline-offset-4 hover:underline"
                href={originalUrl}
                aria-label={feature + " · " + reference}
              >
                {feature}
              </a>
              <a
                className="block text-xs text-[var(--b-text-secondary)] underline underline-offset-4 hover:text-[var(--b-text-primary)]"
                href={url}
                aria-label={app + " · " + feature + " · " + labels[status]}
              >
                {labels[status]}
              </a>
            </div>
            <span className="leading-relaxed text-[var(--b-text-secondary)]">
              {note}
            </span>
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
  unscored:
    "We couldn’t verify these features in this edition. The grade uses core features only.",
  method:
    "Select a status to see the evidence. These checks count for 25% of this app’s feature grade. Core features count for 75%. Other apps use core features alone.",
};
