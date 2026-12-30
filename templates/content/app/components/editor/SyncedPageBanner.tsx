import { useActionMutation } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import type {
  ContentDatabaseResponse,
  ContentDatabaseSource,
  Document,
} from "@shared/api";
import { useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  isContentDatabaseUnavailable,
  useContentDatabaseById,
  useContentDatabaseRowSourceOverlays,
} from "@/hooks/use-content-database";
import { documentQueryFilter } from "@/lib/document-query";

import { builderSourceWriteMode } from "./database/builder-source-progress";
import { dbText } from "./database/text";
import { GitHubWriteBackNote } from "./GitHubWriteBackNote";

type GitHubWriteBack = NonNullable<
  NonNullable<Document["source"]>["githubWriteBack"]
>;

function SyncedPageLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="underline underline-offset-2 hover:text-foreground"
    >
      {children}
    </a>
  );
}

function SyncedPageLine({
  provider,
  children,
  link,
}: {
  provider: string;
  children: ReactNode;
  link?: { href: string; label: string } | null;
}) {
  return (
    <div
      className="border-b bg-muted/20 px-4 py-1.5 text-xs text-muted-foreground"
      role="status"
      data-synced-page-banner={provider}
    >
      {children}
      {link ? (
        <>
          {" "}
          <SyncedPageLink href={link.href}>{link.label}</SyncedPageLink>
        </>
      ) : null}
    </div>
  );
}

function UnreadableSourceLine({ retry }: { retry: () => void }) {
  const t = useT();
  return (
    <SyncedPageLine provider="unknown">
      {t("editor.syncedPageSourceUnreadable")}{" "}
      <button
        type="button"
        className="underline underline-offset-2 hover:text-foreground"
        onClick={retry}
      >
        {t("editor.syncedPageCheckAgain")}
      </button>
    </SyncedPageLine>
  );
}

function GitHubWriteBackStatus({
  writeBack: { pullRequest, note },
  linkFollows,
}: {
  writeBack: GitHubWriteBack;
  linkFollows: boolean;
}) {
  const t = useT();
  return (
    <>
      {pullRequest ? (
        <>
          {" "}
          <SyncedPageLink href={pullRequest.url}>
            <span className="whitespace-nowrap">
              {t("editor.githubWriteBackInPullRequest", {
                number: pullRequest.number,
              })}
            </span>
          </SyncedPageLink>
          {note || linkFollows ? <span aria-hidden="true"> ·</span> : null}
        </>
      ) : null}
      {note ? (
        <>
          {" "}
          <GitHubWriteBackNote note={note} />
        </>
      ) : null}
    </>
  );
}

function GitHubConflictLine({
  documentId,
  takingFile,
  canEdit,
  writeBackStatus,
  link,
}: {
  documentId: string;
  takingFile: boolean;
  canEdit: boolean;
  writeBackStatus: ReactNode;
  link: { href: string; label: string } | null;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const resolve = useActionMutation<
    { pageStatus: "synced" | "taking-file" | "conflicted" | "not-linked" },
    { documentId: string }
  >("resolve-github-sync-conflict", {
    onSuccess: (result) => {
      if (result.pageStatus === "conflicted") {
        toast(t("editor.githubSourceUseFileHeldAgain"));
      } else if (result.pageStatus === "taking-file") {
        toast(t("editor.githubSourceUseFileQueued"));
      }
    },
    onSettled: () =>
      queryClient.invalidateQueries(documentQueryFilter(documentId)),
    onError: () => {
      toast.error(t("editor.githubSourceUseFileFailed"));
    },
  });
  const taking = takingFile || resolve.isPending;
  return (
    <SyncedPageLine provider="github" link={link}>
      {taking
        ? t("editor.githubSourceTakingFile")
        : t("editor.githubSourceConflict")}
      {canEdit && !resolve.isPending ? (
        <>
          {" "}
          <button
            type="button"
            className="underline underline-offset-2 hover:text-foreground"
            onClick={() => setConfirming(true)}
          >
            {takingFile
              ? t("editor.githubSourceTryAgain")
              : t("editor.githubSourceUseFile")}
          </button>
          {writeBackStatus || link ? <span aria-hidden="true"> ·</span> : null}
        </>
      ) : null}
      {writeBackStatus}
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("editor.githubSourceUseFileConfirmTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("editor.githubSourceUseFileConfirmBody")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{dbText("cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => resolve.mutate({ documentId })}>
              {t("editor.githubSourceUseFile")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SyncedPageLine>
  );
}

const BUILDER_EDIT_KEYS = {
  read_only: "editor.syncedPageBuilderReadOnly",
  stage_only: "editor.syncedPageBuilderStageOnly",
  publish_updates: "editor.syncedPageBuilderPublish",
} as const;

type RowPageSources =
  | { state: "pending" }
  | { state: "unreadable"; retry: () => void }
  | { state: "read"; sources: ContentDatabaseSource[] };

function useRowPageSources(document: Document): RowPageSources {
  const membership = document.databaseMembership;
  const databaseId =
    membership?.databaseId &&
    !membership.systemRole &&
    document.source?.mode !== "github"
      ? membership.databaseId
      : null;
  const read = useContentDatabaseById(databaseId, { limit: 0 });
  const available =
    read.data && !isContentDatabaseUnavailable(read.data)
      ? read.data
      : undefined;
  const [lastRead, setLastRead] = useState<{
    databaseId: string | null;
    data: ContentDatabaseResponse;
  } | null>(null);
  if (available && lastRead?.data !== available) {
    setLastRead({ databaseId, data: available });
  }
  const data =
    available ??
    (!read.data && lastRead?.databaseId === databaseId
      ? lastRead.data
      : undefined);
  if (data) {
    return {
      state: "read",
      sources: data.sources ?? (data.source ? [data.source] : []),
    };
  }
  if (read.data || read.isError) {
    return { state: "unreadable", retry: () => void read.refetch() };
  }
  return { state: "pending" };
}

export function SyncedPageBanner({ document }: { document: Document }) {
  const t = useT();
  const rowPage = useRowPageSources(document);
  const sources = rowPage.state === "read" ? rowPage.sources : [];
  const notionSources = sources.filter(
    (source) =>
      source.sourceType === "notion-database" &&
      source.metadata.federation?.role === "secondary",
  );
  const overlays = useContentDatabaseRowSourceOverlays(
    notionSources.length > 0
      ? (document.databaseMembership?.databaseId ?? null)
      : null,
    document.id,
  );

  if (document.source?.mode === "github") {
    const fileLink = document.source.url
      ? { href: document.source.url, label: t("editor.githubSourceOpenFile") }
      : null;
    const review = document.source.writeMode === "review";
    const writeBack = document.source.githubWriteBack;
    const writeBackStatus =
      writeBack?.pullRequest || writeBack?.note ? (
        <GitHubWriteBackStatus
          writeBack={writeBack}
          linkFollows={fileLink !== null}
        />
      ) : null;
    if (review && document.source.syncState) {
      return (
        <GitHubConflictLine
          documentId={document.id}
          takingFile={document.source.syncState === "taking-file"}
          canEdit={document.canEdit === true}
          writeBackStatus={writeBackStatus}
          link={fileLink}
        />
      );
    }
    return (
      <SyncedPageLine provider="github" link={fileLink}>
        {!review
          ? t("editor.githubSourceReadOnly")
          : writeBackStatus
            ? t("editor.githubSourceReviewSends")
            : t("editor.githubSourceReview")}
        {writeBackStatus}
      </SyncedPageLine>
    );
  }

  if (rowPage.state === "unreadable") {
    return <UnreadableSourceLine retry={rowPage.retry} />;
  }
  const membershipSourceId = document.databaseMembership?.sourceId ?? null;
  const builder = sources.find(
    (source) =>
      source.sourceType === "builder-cms" &&
      source.metadata.federation?.role !== "secondary" &&
      (source.id === membershipSourceId ||
        document.bodyHydration?.sourceId === source.id),
  );
  if (builder) {
    return (
      <SyncedPageLine provider="builder">
        {t("editor.syncedPageBuilder", { name: builder.sourceName })}{" "}
        {t(BUILDER_EDIT_KEYS[builderSourceWriteMode(builder)])}
      </SyncedPageLine>
    );
  }

  if (notionSources.length > 0 && overlays.state === "unreadable") {
    return <UnreadableSourceLine retry={overlays.retry} />;
  }
  const notion =
    overlays.state === "read"
      ? notionSources.find((source) =>
          overlays.overlays.some((overlay) => overlay.sourceId === source.id),
        )
      : undefined;
  if (notion) {
    return (
      <SyncedPageLine provider="notion">
        {t("editor.syncedPageNotion", { name: notion.sourceName })}
      </SyncedPageLine>
    );
  }

  return null;
}
