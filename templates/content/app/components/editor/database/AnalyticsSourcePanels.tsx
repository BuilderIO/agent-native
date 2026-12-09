import {
  actionErrorMessage,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { parseAnalyticsPanelLink } from "@agent-native/core/shared";
import {
  ANALYTICS_PANEL_SOURCE_TYPE,
  analyticsPanelSourceTable,
} from "@shared/analytics-panel-source";
import type { ContentDatabaseSource } from "@shared/api";
import { IconTimeline, IconX } from "@tabler/icons-react";
import { useEffect, useId, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import {
  useContentDatabaseSourceRefreshing,
  useRefreshContentDatabaseSource,
} from "@/hooks/use-content-database";

import { createEmbedRefreshAsks } from "../embed-refresh-asks";
import { sourceMatchedOnText } from "./DetailsSourcePanel";
import { sourceRelativeTime, sourceUpdatedText } from "./source-status-text";
import {
  SourcePanel,
  SourcePanelActions,
  SourcePanelEditing,
  SourcePanelStatus,
} from "./SourcePanel";
import {
  SentenceWithName,
  SourceFacts,
  SourceStatusLine,
  SourceSyncNowButton,
  useNow,
} from "./SourceStatusLine";
import { dbText } from "./text";

const asks = createEmbedRefreshAsks("content:analytics-source-refresh-asked");

export function AnalyticsPanelLinkView({
  canEdit,
  onPick,
}: {
  canEdit: boolean;
  onPick: (sourceTable: string) => void;
}) {
  const t = useT();
  const inputId = useId();
  const [link, setLink] = useState("");
  const [invalid, setInvalid] = useState(false);
  const links = useActionQuery<{ linkOrigins?: string[] }>(
    "get-analytics-links",
    {},
    { staleTime: Infinity, retry: false },
  );
  const origins = links.data?.linkOrigins ?? [];
  const unavailable = !links.isLoading && origins.length === 0;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const request = parseAnalyticsPanelLink(link, origins);
    if (!request) {
      setInvalid(true);
      return;
    }
    onPick(analyticsPanelSourceTable(request));
  };

  return (
    <form className="grid min-w-0 gap-3 text-sm" onSubmit={submit}>
      <p className="break-words text-xs text-muted-foreground">
        {t("analyticsSource.linkIntro")}
      </p>
      <div className="grid min-w-0 gap-1.5">
        <label htmlFor={inputId} className="text-xs font-medium">
          {t("analyticsSource.linkLabel")}
        </label>
        <Input
          id={inputId}
          value={link}
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          placeholder="https://"
          disabled={!canEdit || unavailable}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? `${inputId}-error` : undefined}
          onChange={(event) => {
            setLink(event.target.value);
            setInvalid(false);
          }}
        />
        {invalid ? (
          <p
            id={`${inputId}-error`}
            role="alert"
            className="break-words text-xs text-destructive"
          >
            {t("analyticsSource.linkInvalid")}
          </p>
        ) : null}
        {unavailable ? (
          <p className="break-words text-xs text-muted-foreground">
            {t("analyticsSource.unavailable")}
          </p>
        ) : null}
      </div>
      <p className="break-words text-xs text-muted-foreground">
        {t("analyticsSource.limits")}
      </p>
      <Button
        type="submit"
        size="sm"
        className="justify-self-start"
        disabled={!canEdit || unavailable || !link.trim() || links.isLoading}
      >
        {links.isLoading ? <Spinner className="me-1 size-3.5" /> : null}
        {t("analyticsSource.continue")}
      </Button>
    </form>
  );
}

function sourceNumber(source: ContentDatabaseSource, key: string) {
  const value = (source.metadata as Record<string, unknown>)[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function sourceDashboardTitle(source: ContentDatabaseSource) {
  const dashboard = (source.metadata as Record<string, unknown>).dashboard;
  if (!dashboard || typeof dashboard !== "object") return null;
  const title = (dashboard as { title?: unknown }).title;
  return typeof title === "string" && title.trim() ? title.trim() : null;
}

function asSentence(reason: string | null | undefined) {
  const trimmed = reason?.trim();
  if (!trimmed) return null;
  return /[.!?…。！？]$/u.test(trimmed) ? trimmed : `${trimmed}.`;
}

function useAnalyticsSourceRefresh(
  source: ContentDatabaseSource,
  documentId: string,
) {
  const t = useT();
  const refresh = useRefreshContentDatabaseSource(documentId);
  const pending = useContentDatabaseSourceRefreshing(source.id);
  const run = () => {
    asks.remember(source.id, Date.now());
    refresh.mutate(
      { documentId, sourceId: source.id, fullRefresh: true },
      {
        onSuccess: () => toast.success(t("analyticsSource.refreshed")),
        onError: (error) =>
          toast.error(
            [
              t("analyticsSource.problem"),
              asSentence(
                actionErrorMessage(error) ??
                  (error instanceof Error ? error.message : null),
              ),
            ]
              .filter(Boolean)
              .join(" "),
          ),
      },
    );
  };
  return { pending, run };
}

export function AnalyticsDetailsSourcePanel({
  source,
  documentId,
  canEdit,
  rolePending,
  onChooseDetails,
  onRemove,
}: {
  source: ContentDatabaseSource;
  documentId: string;
  canEdit: boolean;
  rolePending: boolean;
  onChooseDetails: () => void;
  onRemove: () => void;
}) {
  const t = useT();
  const now = useNow();
  const sync = useAnalyticsSourceRefresh(source, documentId);
  const failed = source.syncState === "error" || !!source.lastError;
  const dashboard = sourceDashboardTitle(source);
  const kept = sourceNumber(source, "fetchedRowCount");
  const total = sourceNumber(source, "totalRows");
  const matchedOn = sourceMatchedOnText(source.metadata.federation);
  const notes = [
    dashboard ? t("analyticsSource.dashboard", { dashboard }) : null,
    kept !== null && total !== null && kept < total
      ? t("analyticsSource.keptRows", { kept, total })
      : null,
    matchedOn,
  ].filter((note): note is string => Boolean(note));

  return (
    <SourcePanel provider="analytics">
      <SentenceWithName
        name={source.sourceName}
        sentence={(mark) => t("analyticsSource.detailsFrom", { name: mark })}
      />
      <SourcePanelStatus
        checkedAt={source.lastRefreshedAt}
        now={now}
        notes={notes}
        problem={
          failed
            ? {
                text: [
                  t("analyticsSource.problem"),
                  asSentence(source.lastError),
                ]
                  .filter(Boolean)
                  .join(" "),
                actions: canEdit ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={sync.pending}
                    onClick={sync.run}
                  >
                    {dbText("retry")}
                  </Button>
                ) : null,
              }
            : null
        }
      />
      <SourcePanelEditing>{t("analyticsSource.editing")}</SourcePanelEditing>
      {canEdit ? (
        <SourcePanelActions>
          <SourceSyncNowButton
            size="sm"
            pending={sync.pending}
            disabled={rolePending}
            onClick={sync.run}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={rolePending}
            onClick={onChooseDetails}
          >
            {dbText("sourceChooseDetails")}
          </Button>
        </SourcePanelActions>
      ) : null}
      {canEdit ? (
        <div className="grid min-w-0 gap-1 border-t border-border pt-3 text-xs">
          <div className="font-medium">{t("analyticsSource.remove")}</div>
          <p className="break-words text-muted-foreground">
            {t("analyticsSource.removeDescription")}
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline-destructive"
            className="mt-1 justify-self-start"
            disabled={rolePending || sync.pending}
            onClick={onRemove}
          >
            <IconX className="me-1 size-3.5" />
            {t("analyticsSource.removeButton")}
          </Button>
        </div>
      ) : null}
    </SourcePanel>
  );
}

export function AnalyticsSourceStatusLine({
  source,
  documentId,
  canEdit,
  onOpenSource,
}: {
  source: ContentDatabaseSource;
  documentId: string;
  canEdit: boolean;
  onOpenSource?: (() => void) | undefined;
}) {
  const t = useT();
  const now = useNow();
  const sync = useAnalyticsSourceRefresh(source, documentId);
  const failed = source.syncState === "error" || !!source.lastError;
  const dashboard = sourceDashboardTitle(source);
  return (
    <SourceStatusLine
      provider="analytics"
      icon={<IconTimeline className="me-1.5 size-3.5 shrink-0" />}
      from={
        <SentenceWithName
          name={source.sourceName}
          sentence={(mark) => t("analyticsSource.detailsFrom", { name: mark })}
        />
      }
      onOpenSource={onOpenSource}
      updated={failed ? null : sourceUpdatedText(source.lastRefreshedAt, now)}
      facts={
        <SourceFacts
          rows={[
            ...(dashboard
              ? [
                  {
                    label: t("analyticsSource.dashboardLabel"),
                    value: dashboard,
                  },
                ]
              : []),
            {
              label: dbText("sourceDetailUpdated"),
              value: source.lastRefreshedAt
                ? sourceRelativeTime(source.lastRefreshedAt, now)
                : dbText("sourceNotUpdatedYet"),
            },
          ]}
        />
      }
      sync={canEdit ? { pending: sync.pending, run: sync.run } : null}
      unlink={null}
      problem={
        failed
          ? {
              text: [t("analyticsSource.problem"), asSentence(source.lastError)]
                .filter(Boolean)
                .join(" "),
              actions: canEdit ? (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  disabled={sync.pending}
                  onClick={sync.run}
                >
                  {dbText("retry")}
                </Button>
              ) : null,
            }
          : null
      }
    />
  );
}

export function useAnalyticsSourceAutoRefresh({
  documentId,
  sources,
  enabled,
}: {
  documentId: string;
  sources: readonly ContentDatabaseSource[];
  enabled: boolean;
}) {
  const refresh = useRefreshContentDatabaseSource(documentId);
  const due = enabled
    ? sources
        .filter(
          (source) =>
            source.sourceType === ANALYTICS_PANEL_SOURCE_TYPE &&
            asks.due(source.id, source.lastRefreshedAt ?? ""),
        )
        .map((source) => source.id)
        .join(",")
    : "";
  const { mutate } = refresh;
  useEffect(() => {
    if (!due) return;
    for (const sourceId of due.split(",")) {
      asks.remember(sourceId, Date.now());
      mutate({ documentId, sourceId, fullRefresh: true });
    }
  }, [due, documentId, mutate]);
}
