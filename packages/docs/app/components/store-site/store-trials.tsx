import { IconDownload } from "@tabler/icons-react";

import { StoreScreenshot } from "./store-tiles";
import { comparisonTrial } from "./store-trial-data";
export function StoreTrial({ slug }: { slug: string }) {
  const trial = comparisonTrial(slug);
  if (!trial) return null;
  const compact = trial.width <= 560;
  return (
    <section
      className={
        "grid items-center gap-8 border-t border-[var(--b-border-subtle)] pt-8 " +
        (compact ? "md:grid-cols-[1fr_2fr]" : "md:grid-cols-2")
      }
    >
      <div className="flex min-w-0 flex-col gap-4">
        <h2 className="m-0 text-2xl font-medium tracking-tight">
          {trial.heading}
        </h2>
        <p className="m-0 max-w-prose text-base leading-relaxed text-[var(--b-text-secondary)]">
          {trial.instructions}
        </p>
        {trial.text && (
          <blockquote className="m-0 select-all border-s-2 border-[var(--b-border-default)] ps-4 leading-relaxed">
            {trial.text}
          </blockquote>
        )}
        <p className="m-0 max-w-prose text-base leading-relaxed text-[var(--b-text-secondary)]">
          {trial.check}
        </p>
        {trial.samples.length > 0 && (
          <div className="flex flex-wrap gap-x-5 gap-y-3">
            {trial.samples.map(([label, file]) => (
              <a
                key={file}
                href={"/store-preview/samples/" + file}
                download
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--b-text-primary)] underline-offset-4 hover:underline"
              >
                <IconDownload size={16} aria-hidden />
                {label}
              </a>
            ))}
          </div>
        )}
      </div>
      <figure
        className={compact ? "m-0 min-w-0 md:order-first" : "m-0 min-w-0"}
      >
        <StoreScreenshot
          hero={false}
          src={trial.image}
          width={trial.width}
          height={trial.height}
          className={
            compact
              ? "mx-auto block max-h-60 max-w-full rounded-xl object-contain"
              : "block h-auto w-full rounded-xl border border-[var(--b-border-subtle)]"
          }
          alt={trial.alt}
        />
        {trial.caption && (
          <figcaption className="mt-3 text-sm leading-relaxed text-[var(--b-text-secondary)]">
            {trial.caption}
          </figcaption>
        )}
      </figure>
    </section>
  );
}
