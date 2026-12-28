import type { ReactNode } from "react";

export const beforeAfterShot =
  "block aspect-[16/10] h-auto w-full rounded-xl border border-solid border-[var(--b-border-default)] object-cover shadow-xl";

export function BeforeAfter({
  before,
  after,
  compact,
}: {
  before: ReactNode;
  after: ReactNode;
  compact?: boolean;
}) {
  return (
    <span className={`relative block ps-[16%] ${compact ? "pb-[4%]" : "pb-6"}`}>
      {after}
      <span
        className={`absolute bottom-0 start-0 ${compact ? "w-[40%]" : "w-[44%]"}`}
      >
        {/* From the app, up to the same app with the mod. */}
        <svg
          aria-hidden
          viewBox="0 0 56 48"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="absolute bottom-full end-[66%] mb-2 h-auto w-[22%] max-w-16 text-[var(--b-text-secondary)] rtl:-scale-x-100"
        >
          <path
            vectorEffect="non-scaling-stroke"
            d="M8 46C10 24 26 10 53 10M44 3l9 7-9 7"
          />
        </svg>
        {before}
      </span>
    </span>
  );
}
