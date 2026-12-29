import { IconChevronDown } from "@tabler/icons-react";
import type { ReactNode } from "react";

// The last question has no line under it, so columns of different lengths don't
// end in a stray one. On a phone the columns run together, so the lines stay.
const column = "min-w-0 lg:[&>details:last-child]:border-b-0";

/**
 * Questions in two columns on a wide screen. Each column is its own stack, so
 * opening an answer never moves the questions beside it. One question gets the
 * full width.
 */
export function QuestionColumns({
  items,
  className,
}: {
  items: ReactNode[];
  /** The two columns. */
  className: string;
}) {
  if (items.length < 2) return <div className={column}>{items}</div>;
  const half = Math.ceil(items.length / 2);
  return (
    <div className={"lg:grid lg:items-start lg:gap-x-11 " + className}>
      <div className={column}>{items.slice(0, half)}</div>
      <div className={column}>{items.slice(half)}</div>
    </div>
  );
}

export function GuideQuestion({
  question,
  compact = false,
  children,
}: {
  question: string;
  compact?: boolean;
  children: ReactNode;
}) {
  return (
    <details className="group border-b border-[var(--b-border-subtle)]">
      <summary
        className={
          "flex cursor-pointer list-none items-center leading-snug [&::-webkit-details-marker]:hidden " +
          (compact
            ? "ms-auto w-fit gap-1 py-3 text-sm text-[var(--b-text-secondary)]"
            : "justify-between gap-5 py-4 text-base")
        }
      >
        {question}
        <IconChevronDown
          size={18}
          aria-hidden
          className="shrink-0 group-open:rotate-180"
        />
      </summary>
      {children}
    </details>
  );
}
