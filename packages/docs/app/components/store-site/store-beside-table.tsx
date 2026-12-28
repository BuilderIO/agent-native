import type { ReactNode } from "react";

export function BesideTable({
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
    <div className="grid min-w-0 gap-5">
      {lead && <div className="min-w-0 max-w-[68ch]">{lead}</div>}
      <div className="min-w-0">{children}</div>
      {rest && (
        <div className="grid min-w-0 max-w-[68ch] content-start gap-3">
          {rest}
        </div>
      )}
    </div>
  );
}
