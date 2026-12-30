import type { ReactNode } from "react";

export function BesideTable({
  fits,
  lead,
  rest,
  children,
}: {
  lead?: ReactNode;
  rest?: ReactNode;
  fits?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={
        "grid min-w-0 gap-5 " +
        (fits
          ? "xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] xl:grid-rows-[auto_1fr] xl:gap-x-10"
          : "")
      }
    >
      {lead && <div className="min-w-0 max-w-[68ch]">{lead}</div>}
      <div
        className={
          fits
            ? "min-w-0 xl:col-start-2 xl:row-start-1 xl:row-span-2"
            : "min-w-0"
        }
      >
        {children}
      </div>
      {rest && (
        <div className="grid min-w-0 max-w-[68ch] content-start gap-3">
          {rest}
        </div>
      )}
    </div>
  );
}
