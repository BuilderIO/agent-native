import type { ReactNode } from "react";

/**
 * Keeps the lead summary aligned above the full-width table, with supporting
 * notes and evidence links directly below so tables never get squeezed and
 * short intros never leave tall empty gaps beside them.
 */
export function BesideTable({
  lead,
  rest,
  children,
}: {
  lead?: ReactNode;
  rest?: ReactNode;
  /** Retained for caller compatibility; tables always use full section width. */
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
