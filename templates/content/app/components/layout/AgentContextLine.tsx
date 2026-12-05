import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { useOrg } from "@agent-native/core/client/org";
import type { ContextPreview } from "@agent-native/core/shared/context-xray";
import {
  useAgentKit,
  useAgentKitSelector,
} from "@agent-native/toolkit/app/agentkit/react";
import {
  IconArrowBackUp,
  IconChevronDown,
  IconChevronRight,
  IconChevronUp,
  IconLock,
} from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocation } from "react-router";

import { useDocument } from "@/hooks/use-documents";
import { cn } from "@/lib/utils";

import {
  agentContextSendCount,
  buildAgentContextRows,
  summarizeAgentContextRows,
  type AgentContextRowKey,
} from "./agent-context-line";

const PREVIEW_STALE_MS = 60_000;
const COMPOSER_ROOT_SELECTOR = ".agentkit-composer";

const lineButtonClass =
  "flex min-w-0 items-center gap-1.5 rounded-[var(--agent-kit-radius-xs,0.25rem)] px-1.5 text-start text-xs leading-4 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

const leaveOutButtonClass =
  "me-1.5 inline-flex h-5 shrink-0 items-center gap-0.5 rounded-[var(--agent-kit-radius-xs,0.25rem)] border border-border bg-background px-1.5 text-[11.5px] leading-4 text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";

type LeaveOutChange = { threadId: string; item: string; leftOut: boolean };
type LeaveOutList = { items: string[] };

export function AgentContextLine({ documentId }: { documentId: string }) {
  const t = useT();
  const location = useLocation();
  const search = new URLSearchParams(location.search);
  const page = useDocument(
    documentId,
    {
      databaseId: search.get("databaseId"),
      databaseDocumentId: search.get("databaseDocumentId"),
    },
    { enabled: false },
  ).data;
  const previewQuery = useActionQuery(
    "context-preview-get",
    { scope: "user" },
    { staleTime: PREVIEW_STALE_MS },
  );
  const preview = previewQuery.data as ContextPreview | undefined;
  const workspaceName = useOrg().data?.orgName;
  const { threadId } = useAgentKit();
  const sendCount = useAgentKitSelector((snapshot) =>
    agentContextSendCount(snapshot.threads[threadId]),
  );
  const queryClient = useQueryClient();
  const leaveOutQuery = useActionQuery(
    "context-leave-out-list",
    { threadId },
    { staleTime: PREVIEW_STALE_MS },
  );
  const leaveOut = useActionMutation("context-leave-out-set", {
    skipActionQueryInvalidation: true,
    errorLabel: t("agentContext.leaveOutFailed"),
    onSuccess: async (saved: unknown, change: unknown) => {
      const queryKey = [
        "action",
        "context-leave-out-list",
        { threadId: (change as LeaveOutChange).threadId },
      ];
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData(queryKey, saved);
    },
  });
  const savedItems = (leaveOutQuery.data as LeaveOutList | undefined)?.items;
  const leftOut = useMemo(() => new Set(savedItems ?? []), [savedItems]);
  const [open, setOpen] = useState(false);
  const [detailKey, setDetailKey] = useState<AgentContextRowKey | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const sentRef = useRef(sendCount);
  const listId = useId();

  const fold = useCallback(() => {
    setOpen(false);
    setDetailKey(null);
  }, []);

  useEffect(() => {
    if (sendCount > sentRef.current) fold();
    sentRef.current = sendCount;
  }, [fold, sendCount]);
  useEffect(() => fold(), [documentId, threadId, fold]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing) return;
      const line = rootRef.current;
      const scope = line?.closest(COMPOSER_ROOT_SELECTOR) ?? line;
      const target = event.target;
      if (!(target instanceof Node) || !scope?.contains(target)) return;
      event.preventDefault();
      event.stopPropagation();
      fold();
      if (line?.contains(target)) toggleRef.current?.focus();
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [fold, open]);

  const rows = useMemo(
    () =>
      page
        ? buildAgentContextRows(
            {
              title: page.title,
              content: page.content,
              contextPath: page.contextPath,
              spaceDatabaseId: page.databaseMembership?.systemRole
                ? page.databaseMembership.databaseId
                : null,
              parentNotShared: page.parentNotShared,
            },
            preview,
            { t, workspaceName, leftOut },
          )
        : null,
    [leftOut, page, preview, t, workspaceName],
  );
  if (!rows) return null;
  const [pageRow] = rows;
  const summary = summarizeAgentContextRows(rows);

  return (
    <div ref={rootRef} data-agent-context-line="" className="min-w-0">
      <button
        ref={toggleRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => {
          if (!open) {
            void previewQuery.refetch();
            void leaveOutQuery.refetch();
          }
          setOpen(!open);
          setDetailKey(null);
        }}
        className={cn(lineButtonClass, "-mx-1.5 h-6 w-[calc(100%+0.75rem)]")}
      >
        {open ? (
          <span className="min-w-0 truncate font-medium text-foreground">
            {t("agentContext.openTitle")}
          </span>
        ) : (
          <>
            <span className="shrink-0 text-muted-foreground">
              {t("agentContext.agentGets")}
            </span>
            <span className="min-w-0 truncate font-medium text-foreground">
              {pageRow.name}
            </span>
            {summary.more > 0 ? (
              <span className="shrink-0 text-muted-foreground">
                {t("agentContext.more", { number: summary.more })}
              </span>
            ) : null}
            {summary.left > 0 ? (
              <span className="shrink-0 text-muted-foreground">
                {t("agentContext.leftOutCount", { number: summary.left })}
              </span>
            ) : null}
            {summary.pagesNotRead ? (
              <span className="shrink-0 text-warning-foreground">
                {t("agentContext.pagesNotRead")}
              </span>
            ) : null}
          </>
        )}
        {open ? (
          <IconChevronDown
            aria-hidden="true"
            className="ms-auto size-3.5 shrink-0 text-muted-foreground"
          />
        ) : (
          <IconChevronUp
            aria-hidden="true"
            className="ms-auto size-3.5 shrink-0 text-muted-foreground"
          />
        )}
      </button>
      {open ? (
        <ul
          id={listId}
          className="-mx-1.5 max-h-[260px] overflow-y-auto overflow-x-hidden px-1.5 pb-0.5"
        >
          {rows.map((row) => {
            const expanded = detailKey === row.key;
            const detailId = `${listId}-${row.key}`;
            const item = row.leaveOutItem;
            return (
              <li key={row.key}>
                <div className="-mx-1.5 flex h-[26px] min-w-0 items-center gap-1">
                  <button
                    type="button"
                    aria-expanded={expanded}
                    aria-controls={expanded ? detailId : undefined}
                    onClick={() => setDetailKey(expanded ? null : row.key)}
                    className={cn(lineButtonClass, "h-full flex-1")}
                  >
                    {row.locked ? (
                      <IconLock
                        aria-hidden="true"
                        className="size-3 shrink-0 text-muted-foreground"
                      />
                    ) : null}
                    <span
                      title={row.name}
                      className={cn(
                        "max-w-[58%] shrink-0 truncate font-medium text-foreground",
                        row.leftOut && "text-muted-foreground line-through",
                      )}
                    >
                      {row.name}
                    </span>
                    <span
                      title={row.meta}
                      className="min-w-0 truncate text-muted-foreground"
                    >
                      {row.meta}
                    </span>
                    <IconChevronRight
                      aria-hidden="true"
                      className={cn(
                        "ms-auto size-3 shrink-0 text-muted-foreground rtl:rotate-180",
                        expanded && "rotate-90 rtl:rotate-90",
                      )}
                    />
                  </button>
                  {item ? (
                    <button
                      type="button"
                      disabled={leaveOut.isPending}
                      aria-label={t(
                        row.leftOut
                          ? "agentContext.restoreLabel"
                          : "agentContext.leaveOutLabel",
                        { name: row.name },
                      )}
                      onClick={() =>
                        leaveOut.mutate({
                          threadId,
                          item,
                          leftOut: !row.leftOut,
                        })
                      }
                      className={leaveOutButtonClass}
                    >
                      {row.leftOut ? (
                        <>
                          <IconArrowBackUp
                            aria-hidden="true"
                            className="size-3"
                          />
                          {t("agentContext.restore")}
                        </>
                      ) : (
                        t("agentContext.leaveOut")
                      )}
                    </button>
                  ) : null}
                </div>
                {expanded ? (
                  <p
                    id={detailId}
                    className="pb-1.5 text-[11.5px] leading-4 text-muted-foreground"
                  >
                    {row.detail}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
