import type { ReactNode } from "react";

import { GridInner } from "./page-grid";

interface SectionCopyProps {
  title: string;
  children: ReactNode;
}

export function SectionCopy({ title, children }: SectionCopyProps) {
  return (
    <>
      <h2 className="m-0 text-balance font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-heading-2)] font-medium leading-[1.1] tracking-[-0.02em] text-[var(--b-text-primary)]">
        {title}
      </h2>
      <p className="m-0 max-w-[633px] text-pretty font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-paragraph-1)] leading-[1.35] text-[var(--b-text-secondary)]">
        {children}
      </p>
    </>
  );
}

export function SectionIntro(props: SectionCopyProps) {
  return (
    <GridInner className="flex flex-col gap-[var(--spacing-4)] border-t border-solid border-[var(--b-border-subtle)] px-[var(--spacing-10)] py-[var(--spacing-16)] mobile:px-[var(--spacing-6)] mobile:py-[var(--spacing-12)]">
      <SectionCopy {...props} />
    </GridInner>
  );
}
