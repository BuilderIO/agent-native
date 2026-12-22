import type { ReactNode } from "react";

/**
 * Questions in two columns on a wide screen. Each column is its own stack, so
 * opening an answer never moves the questions beside it.
 */
export function QuestionColumns({
  items,
  className,
}: {
  items: ReactNode[];
  /** The two columns. */
  className: string;
}) {
  const half = Math.ceil(items.length / 2);
  return (
    <div className={"lg:grid lg:items-start lg:gap-x-11 " + className}>
      <div className="min-w-0">{items.slice(0, half)}</div>
      <div className="min-w-0">{items.slice(half)}</div>
    </div>
  );
}
