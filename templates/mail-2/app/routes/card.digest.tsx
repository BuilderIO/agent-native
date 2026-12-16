import { appBasePath } from "@agent-native/core/client/api-path";
import { useLocale, useT } from "@agent-native/core/client/i18n";
import { InlineFrame } from "@agent-native/toolkit/app/house/inline-embed";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useLocation, useSearchParams } from "react-router";

import { Alert, AlertDescription } from "@/components/ui/alert";

import {
  MailChatFolderSchema,
  type MailChatResult,
} from "../../shared/mail-chat-list";
import { mailSessionViewerId } from "../components/mail/inbox-query-cache";
import { MailSkeleton } from "../components/mail/mail-loading";
import { Button } from "../components/ui/button";
import { useActionQuery, useSession } from "../lib/mail-action-hooks";
import { readProvisionalMailViewer } from "../lib/mail-provisional-viewer";
import {
  readMailSwrList,
  toMailChatResultFromSwr,
  toMailSwrSummaryFromChatThread,
  writeMailSwrList,
} from "../lib/mail-swr-cache";

const DIGEST_CARD_LIMIT = 5;
const DIGEST_SKELETON_ROWS = [0, 1, 2, 3, 4] as const;
const DIGEST_STALE_TIME_MS = 30_000;
const noopSubscribe = () => () => {};

function useClientHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

function MailDigestCardSkeleton({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-label={label}
      aria-busy="true"
      data-mail-digest-skeleton
    >
      <ul className="divide-y" aria-hidden="true">
        {DIGEST_SKELETON_ROWS.map((row) => (
          <li key={row} className="grid gap-1.5 px-4 py-2">
            <div className="flex items-center gap-2">
              <MailSkeleton width="28%" height={13} />
              <MailSkeleton width="52%" height={13} />
            </div>
            <MailSkeleton width="76%" height={11} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function MailDigestCardRoute() {
  const t = useT();
  const { locale } = useLocale();
  const { search } = useLocation();
  const [params] = useSearchParams();
  const { status, session } = useSession();
  const hydrated = useClientHydrated();
  const [mountTime] = useState(() => Date.now());
  const accountEmail = params.get("account")?.trim() || undefined;
  const folder = MailChatFolderSchema.safeParse(
    params.get("folder") ?? "inbox",
  );
  const resolvedFolder = folder.success ? folder.data : "inbox";
  const split = params.get("split")?.trim() || undefined;
  const viewerId = mailSessionViewerId(session)?.trim() ?? "";
  const orgId = session?.orgId?.trim() ?? "";
  const authenticated =
    status === "authenticated" && Boolean(viewerId && orgId);
  const provisionalViewer = useMemo(
    () =>
      hydrated && status === "loading" ? readProvisionalMailViewer() : null,
    [hydrated, status],
  );
  const swrOwnerId = authenticated
    ? viewerId
    : (provisionalViewer?.userId ?? "");
  const swrOrgId = authenticated ? orgId : (provisionalViewer?.orgId ?? "");
  const swrEntry = useMemo(
    () =>
      hydrated && swrOwnerId && swrOrgId
        ? readMailSwrList(
            { ownerId: swrOwnerId, orgId: swrOrgId, accountEmail },
            { folder: resolvedFolder, split },
          )
        : undefined,
    [accountEmail, hydrated, resolvedFolder, split, swrOrgId, swrOwnerId],
  );
  const swrInitialData = useMemo(
    () =>
      swrEntry
        ? toMailChatResultFromSwr(swrEntry.snapshot, swrEntry.accountEmail, {
            folder: resolvedFolder,
            split: split ?? null,
            limit: DIGEST_CARD_LIMIT,
            basePath: appBasePath(),
          })
        : undefined,
    [resolvedFolder, split, swrEntry],
  );
  const digest = useActionQuery<MailChatResult>(
    "list-mail-for-chat",
    {
      folder: resolvedFolder,
      limit: DIGEST_CARD_LIMIT,
      ...(accountEmail ? { accountEmail } : {}),
      ...(split ? { split } : {}),
    },
    {
      method: "POST",
      enabled: authenticated,
      queryKeyScope: [viewerId, orgId],
      initialData: () => swrInitialData,
      initialDataUpdatedAt: () =>
        swrEntry
          ? Math.min(swrEntry.snapshot.updatedAt, mountTime - 1)
          : undefined,
      staleTime: (query) =>
        query.state.dataUpdatedAt < mountTime ? 0 : DIGEST_STALE_TIME_MS,
    },
  );
  useEffect(() => {
    if (
      !authenticated ||
      !digest.data ||
      digest.dataUpdatedAt < mountTime ||
      digest.data.status !== "ok" ||
      digest.data.source === "sample" ||
      !digest.data.accountEmail ||
      !digest.data.threads
    ) {
      return;
    }
    writeMailSwrList(
      { ownerId: viewerId, orgId, accountEmail: digest.data.accountEmail },
      { folder: resolvedFolder, split },
      digest.data.threads.map(toMailSwrSummaryFromChatThread),
      digest.dataUpdatedAt,
    );
  }, [
    authenticated,
    digest.data,
    digest.dataUpdatedAt,
    mountTime,
    orgId,
    resolvedFolder,
    split,
    viewerId,
  ]);
  const displayResult = authenticated
    ? (digest.data ?? swrInitialData)
    : status === "loading"
      ? swrInitialData
      : undefined;
  const threads =
    displayResult?.status === "ok" ? displayResult.threads : undefined;
  const dateFormat = new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
  });
  return (
    <InlineFrame
      search={search}
      minContentHeight={80}
      className="bg-background text-foreground"
    >
      {threads ? (
        threads.length ? (
          <ul className="divide-y">
            {threads.map((thread) => {
              const date = new Date(thread.date);
              return (
                <li key={thread.threadId}>
                  <a
                    href={thread.url}
                    target="_top"
                    className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1 px-4 py-2 text-sm hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto]"
                  >
                    <span
                      className={
                        thread.unread
                          ? "truncate font-semibold"
                          : "truncate text-muted-foreground"
                      }
                    >
                      {thread.from.name || thread.from.email}
                    </span>
                    <span className="col-span-2 row-start-2 min-w-0 truncate sm:col-span-1 sm:row-start-1">
                      <span
                        className={thread.unread ? "font-semibold" : undefined}
                      >
                        {thread.subject || t("mail.inbox.noSubject")}
                      </span>
                      {thread.snippet ? (
                        <span className="ms-2 text-muted-foreground">
                          {thread.snippet}
                        </span>
                      ) : null}
                    </span>
                    {Number.isNaN(date.getTime()) ? null : (
                      <time
                        className="col-start-2 row-start-1 whitespace-nowrap text-xs text-muted-foreground sm:col-start-3"
                        dateTime={thread.date}
                      >
                        {dateFormat.format(date)}
                      </time>
                    )}
                  </a>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="p-4 text-sm text-muted-foreground" role="status">
            {t("mail.inbox.noConversations")}
          </div>
        )
      ) : status === "loading" || (authenticated && digest.isPending) ? (
        <MailDigestCardSkeleton label={t("mail.inbox.loading")} />
      ) : !authenticated ? (
        <div className="p-4" role="alert">
          <Button variant="outline" size="sm" asChild>
            <a href={appBasePath() + "/home"} target="_top">
              {t("mail.accounts.connectGmail" /* i18n-key-ignore */)}
            </a>
          </Button>
        </div>
      ) : (
        <div className="p-3">
          <Alert
            variant="destructive"
            className="flex flex-wrap items-center justify-between gap-2"
          >
            <AlertDescription>{t("mail.inbox.loadError")}</AlertDescription>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void digest.refetch()}
            >
              {t("mail.accounts.retry")}
            </Button>
          </Alert>
        </div>
      )}
    </InlineFrame>
  );
}
