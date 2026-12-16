import { useT } from "@agent-native/core/client/i18n";
import {
  IconChevronDown,
  IconChevronUp,
  IconClipboard,
} from "@tabler/icons-react";
import { lazy, Suspense } from "react";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";

// The summary renders markdown only once expanded; lazy-load the renderer so it stays out of the first Mail chunk (client graph budget).
const ThreadSummaryContent = lazy(() =>
  import("./ThreadSummaryContent").then((module) => ({
    default: module.ThreadSummaryContent,
  })),
);

import "./thread-summary.css";

/**
 * Placement marker used to split the localized hint sentence around the key
 * cap, mirroring the existing thread header hint.
 */
const SHORTCUT_MARKER = "__SUMMARY_SHORTCUT__";

type ThreadSummaryCallbacks = {
  /** Explicit hint click only; keyboard activation is owned by the parent. */
  onRequest: () => void;
  onToggle: () => void;
  onCopy: () => void;
};

export type ThreadSummaryState =
  | { state: "hidden" }
  | { state: "hint" }
  | { state: "loading" }
  | { state: "ready"; summary: string; preview: string; expanded: boolean };

export type ThreadSummaryProps = ThreadSummaryCallbacks & ThreadSummaryState;

function KeyCap({ label }: { label: string }) {
  return (
    <kbd className="mail-thread-summary-key">
      <span className="mail-thread-summary-key-inner">{label}</span>
    </kbd>
  );
}

function HintSummary({
  onRequest,
  hintText,
}: {
  onRequest: () => void;
  hintText: string;
}) {
  const t = useT();
  const [before, after = ""] = hintText.split(SHORTCUT_MARKER);
  return (
    <TooltipProvider delayDuration={0}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            className="mail-thread-summary mail-thread-summary--hint"
            onClick={onRequest}
          >
            <span className="mail-thread-summary-hint-text">{before}</span>
            <KeyCap label="I" />
            <span className="mail-thread-summary-hint-text">{after}</span>
          </button>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          {t("mail.thread.summarizeConversation")} <KeyCap label="I" />
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function ReadySummary({
  summary,
  preview,
  expanded,
  onToggle,
  onCopy,
}: {
  summary: string;
  preview: string;
  expanded: boolean;
  onToggle: () => void;
  onCopy: () => void;
}) {
  const t = useT();
  return (
    <div
      className={`mail-thread-summary mail-thread-summary--ready${
        expanded ? " is-expanded" : ""
      }`}
    >
      <div className="mail-thread-summary-header">
        <TooltipProvider delayDuration={0}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className="mail-thread-summary-button"
                aria-expanded={expanded}
                aria-label={
                  expanded
                    ? t("mail.thread.collapseSummary")
                    : t("mail.thread.expandSummary")
                }
                onClick={onToggle}
              >
                <span className="mail-thread-summary-label">
                  {expanded ? t("mail.thread.summary") : preview}
                </span>
                <span className="mail-thread-summary-toggle" aria-hidden="true">
                  {expanded ? (
                    <IconChevronUp aria-hidden="true" strokeWidth={1.5} />
                  ) : (
                    <IconChevronDown aria-hidden="true" strokeWidth={1.5} />
                  )}
                </span>
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              {expanded
                ? t("mail.thread.collapseSummaryTooltip")
                : t("mail.thread.expandSummaryTooltip")}{" "}
              <KeyCap label="I" />
            </TooltipContent>
          </Tooltip>
          {expanded ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="mail-thread-summary-copy"
                  aria-label={t("mail.thread.copySummary")}
                  onClick={onCopy}
                >
                  <IconClipboard aria-hidden="true" strokeWidth={1.5} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">{t("common.copy")}</TooltipContent>
            </Tooltip>
          ) : null}
        </TooltipProvider>
      </div>
      {expanded ? (
        <div className="mail-thread-summary-multiline">
          <div className="mail-thread-summary-body">
            <Suspense
              fallback={<div style={{ whiteSpace: "pre-wrap" }}>{summary}</div>}
            >
              <ThreadSummaryContent summary={summary} />
            </Suspense>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Inline conversation summary surface. All eligibility (demo, draft,
 * secondary-action and consent checks) lives with the caller: the component
 * only renders the three visible states plus `hidden`. It performs no AI,
 * provider, storage or clipboard work — the summary is rendered as inert
 * markdown (no raw HTML, no dangerous URLs) and every action is reported
 * through a callback.
 */
export function ThreadSummary(props: ThreadSummaryProps) {
  const t = useT();
  const { onRequest, onToggle, onCopy } = props;

  if (props.state === "hidden") return null;

  if (props.state === "hint") {
    const hintText = t("mail.thread.summarizeHint", {
      shortcut: SHORTCUT_MARKER,
    });
    return <HintSummary onRequest={onRequest} hintText={hintText} />;
  }

  if (props.state === "loading") {
    return (
      <div className="mail-thread-summary mail-thread-summary--loading">
        <div className="mail-thread-summary-header">
          <span>{t("mail.thread.summarizing")}</span>
        </div>
      </div>
    );
  }

  return (
    <ReadySummary
      summary={props.summary}
      preview={props.preview}
      expanded={props.expanded}
      onToggle={onToggle}
      onCopy={onCopy}
    />
  );
}
