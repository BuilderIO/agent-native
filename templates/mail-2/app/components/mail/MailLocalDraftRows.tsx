import { useFormatters, useT } from "@agent-native/core/client/i18n";
import type { ReactNode } from "react";

import type {
  DraftListState,
  LocalComposeDraftRow,
} from "../../hooks/use-local-compose-drafts";
import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";

import "./mail-drafts.css";

function renderSection(label: string, body: ReactNode) {
  return (
    <section aria-label={label} className="mail-local-drafts">
      <div className="mail-local-drafts-label">{label}</div>
      {body}
    </section>
  );
}

function renderLoadingSkeleton(loadingLabel: string) {
  return (
    <div className="mail-local-drafts-status space-y-2" role="status">
      <Skeleton className="h-8 w-full" />
      <Skeleton className="h-8 w-full" />
      <span className="sr-only">{loadingLabel}</span>
    </div>
  );
}

function renderDraftRows({
  drafts,
  draftBadgeLabel,
  noSubjectLabel,
  formatDateInLocale,
  onOpen,
}: {
  drafts: LocalComposeDraftRow[];
  draftBadgeLabel: string;
  noSubjectLabel: string;
  formatDateInLocale: ReturnType<typeof useFormatters>["formatDate"];
  onOpen: (draftId: string) => void;
}) {
  return (
    <div role="list">
      {drafts.map((draft) => {
        const date = new Date(draft.updatedAt);
        const timeLabel = Number.isNaN(date.getTime())
          ? ""
          : formatDateInLocale(date, {
              ...(date.toDateString() === new Date().toDateString()
                ? { hour: "numeric", minute: "2-digit" }
                : { month: "short", day: "numeric" }),
            });
        const preview = draft.preview
          .slice(0, 400)
          .replace(/[\u200B\uFEFF]/g, "")
          .replace(/\s+/g, " ")
          .trim();
        return (
          <div
            className="mail-draft-row-shell"
            key={draft.draftId}
            role="listitem"
          >
            <button
              className="mail-draft-row-hit"
              data-mail-local-draft-id={draft.draftId}
              onClick={() => onOpen(draft.draftId)}
              onKeyDown={(event) => {
                const key = event.key.toLowerCase();
                if (
                  key === "tab" ||
                  key === "escape" ||
                  event.metaKey ||
                  event.ctrlKey
                )
                  return;
                event.stopPropagation();
                if (!event.altKey && key === "o") {
                  event.preventDefault();
                  onOpen(draft.draftId);
                }
              }}
              type="button"
            >
              <span className="mail-draft-recipient">
                <span className="mail-draft-badge">{draftBadgeLabel}</span>
                <span data-user-content="" className="mail-row-sender">
                  {draft.to}
                </span>
              </span>
              <span className="mail-draft-subject">
                <span data-user-content="" className="mail-row-subject">
                  {draft.subject.trim() || noSubjectLabel}
                </span>
                {preview ? (
                  <span data-user-content="" className="mail-row-preview">
                    {" "}
                    — {preview}
                  </span>
                ) : null}
              </span>
              <time className="mail-row-time" dateTime={draft.updatedAt}>
                {timeLabel}
              </time>
            </button>
          </div>
        );
      })}
    </div>
  );
}

/**
 * The "On this device" region inside the Drafts view. These rows come from the
 * local compose cache only, so they never take part in provider selection,
 * pagination, or bulk actions.
 */
export function MailLocalDraftRows({
  state,
  onOpen,
  onRetry,
}: {
  state: DraftListState;
  onOpen: (draftId: string) => void;
  onRetry: () => void;
}) {
  const t = useT();
  const { formatDate: formatDateInLocale } = useFormatters();
  const sectionLabel = t("mail.workspace.onThisDevice");

  switch (state.kind) {
    case "disabled":
      return null;
    case "waiting-for-store":
      return renderSection(
        sectionLabel,
        renderLoadingSkeleton(t("mail.status.loadingConversations")),
      );
    case "reading":
      if (state.previousDrafts !== undefined) {
        if (state.previousDrafts.length === 0) return null;
        return renderSection(
          sectionLabel,
          renderDraftRows({
            drafts: state.previousDrafts,
            draftBadgeLabel: t("mail.compose.draft"),
            noSubjectLabel: t("mail.inbox.noSubject"),
            formatDateInLocale,
            onOpen,
          }),
        );
      }
      return renderSection(
        sectionLabel,
        renderLoadingSkeleton(t("mail.status.loadingConversations")),
      );
    case "failed":
      return renderSection(
        sectionLabel,
        <div
          className="mail-local-drafts-status"
          data-draft-list-failure={state.cause.kind}
          role="status"
        >
          <span>{t("mail.inbox.draftsLoadError")}</span>
          <Button
            className="h-auto rounded-sm px-2 py-1 text-[12px] text-primary hover:bg-accent"
            onClick={onRetry}
            size="sm"
            type="button"
            variant="ghost"
          >
            {t("mail.inbox.tryAgain")}
          </Button>
        </div>,
      );
    case "ready":
      if (state.drafts.length === 0) return null;
      return renderSection(
        sectionLabel,
        renderDraftRows({
          drafts: state.drafts,
          draftBadgeLabel: t("mail.compose.draft"),
          noSubjectLabel: t("mail.inbox.noSubject"),
          formatDateInLocale,
          onOpen,
        }),
      );
    default: {
      const _exhaustive: never = state;
      return _exhaustive;
    }
  }
}
