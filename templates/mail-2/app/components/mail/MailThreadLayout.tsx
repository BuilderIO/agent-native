import type { ReactNode } from "react";

export function MailThreadLayout({
  backLabel,
  backControl,
  inbox,
  children,
}: {
  backLabel?: string;
  backControl?: ReactNode;
  inbox?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mail-thread-layout">
      {backControl || inbox ? (
        <aside aria-label={backLabel} className="mail-thread-inbox relative">
          {inbox ? <div className="mail-thread-inbox-list">{inbox}</div> : null}
        </aside>
      ) : (
        <aside className="mail-thread-inbox" aria-hidden="true" />
      )}
      {/* The back control lives in the conversation region, not the list pane: the
          pane stacks over the full-width list, so a control left in the list would
          be buried under it and the only way back would be the Escape key. */}
      <section className="mail-thread-detail-region">
        {backControl ? (
          <div className="mail-thread-detail-back">{backControl}</div>
        ) : null}
        {children}
      </section>
    </div>
  );
}
