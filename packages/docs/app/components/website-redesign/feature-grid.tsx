import { Children, type ReactNode } from "react";

/* Dividers are a 1px gap over the border color, with each cell painting the
   page background on top, so a line only shows between cells that end up side
   by side at any column count. An odd count leaves a gap in the two-column
   layout, which the spacer fills. */
export function FeatureGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-3 gap-px border border-b-0 border-solid border-[var(--b-border-subtle)] bg-[var(--b-border-subtle)] mobile:grid-cols-2 narrow:grid-cols-1">
      {children}
      {Children.count(children) % 2 === 1 && (
        <div
          aria-hidden="true"
          className="hidden bg-[var(--b-bg-page)] mobile:block narrow:hidden"
        />
      )}
    </div>
  );
}

export function FeatureCell({
  art,
  title,
  body,
}: {
  art?: ReactNode;
  title: string;
  body: string;
}) {
  return (
    <div className="flex flex-col bg-[var(--b-bg-page)]">
      {art}
      <div className="flex flex-col gap-[var(--spacing-2)] px-[var(--spacing-10)] py-[var(--spacing-8)] mobile:px-[var(--spacing-6)] mobile:py-[var(--spacing-6)]">
        <h3 className="m-0 font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-heading-6)] font-medium leading-[1.15] tracking-[-0.02em] text-[var(--b-text-primary)]">
          {title}
        </h3>
        <p className="m-0 text-pretty font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-paragraph-2)] leading-[1.4] text-[var(--b-text-secondary)]">
          {body}
        </p>
      </div>
    </div>
  );
}
