import type { ReactNode } from "react";

/**
 * On a wide screen the short text sits beside the table it explains.
 * Elsewhere the lead comes first, then the table, then the rest of the text.
 */
export function BesideTable({
  lead,
  rest,
  fits = true,
  children,
}: {
  lead?: ReactNode;
  rest?: ReactNode;
  /** False for a table that needs the full width. */
  fits?: boolean;
  children: ReactNode;
}) {
  const beside = fits && Boolean(lead || rest);
  const side = beside ? " xl:col-start-1" : "";
  return (
    <div
      className={
        "grid min-w-0 gap-4" +
        (beside
          ? " xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] xl:grid-rows-[auto_1fr] xl:gap-x-10"
          : "")
      }
    >
      {lead && <div className={"min-w-0" + side}>{lead}</div>}
      <div
        className={
          "min-w-0" +
          (beside ? " xl:col-start-2 xl:row-span-2 xl:row-start-1" : "")
        }
      >
        {children}
      </div>
      {rest && (
        <div className={"grid min-w-0 content-start gap-4" + side}>{rest}</div>
      )}
    </div>
  );
}
