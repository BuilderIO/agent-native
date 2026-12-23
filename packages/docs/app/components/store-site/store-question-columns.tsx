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
  children,
}: {
  question: string;
  children: ReactNode;
}) {
  return (
    <details className="group border-b border-[var(--b-border-subtle)]">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-5 py-5 text-lg leading-snug lg:py-4 lg:text-base [&::-webkit-details-marker]:hidden">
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
