import {
  createAgentNativeChatRuntime,
  isAgentChatAiSetupRequiredError,
} from "@agent-native/core/client/agent-chat";
import { useT } from "@agent-native/core/client/i18n";
import {
  SILENT_PREP_ACTION_SCOPE,
  SILENT_PREP_BUILT_IN_BOTS,
  SILENT_PREP_PENDING_MS,
  type ReadySilentPrepBrief,
  type SilentPrepBrief,
} from "@shared/silent-prep-bot";
import { IconListDetails, IconRefresh } from "@tabler/icons-react";
import { QueryClientContext } from "@tanstack/react-query";
import { useContext, useId, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getBrowserTabId,
  useActionMutation,
  useActionQuery,
} from "@/lib/calendar-action-hooks";
import {
  SILENT_PREP_BOT_RESOURCE,
  SILENT_PREP_BRIEF_RESOURCE,
  type SilentPrepRequest,
  type SilentPrepRoster,
  useSilentPrepFlag,
} from "@/lib/calendar-silent-prep";

const BRIEF_ERRORS = {
  generate: "calendarSilentPrep.generateFailed",
  dismiss: "calendarSilentPrep.dismissFailed",
  providerMissing: "errorMessages.noProviderConnected",
  providerUnavailable: "setup.providerStatusUnavailable",
} as const;

async function runSilentPrep({
  eventId,
  requestId,
  prompt,
}: SilentPrepRequest) {
  const browserTabId = getBrowserTabId();
  const runtime = createAgentNativeChatRuntime({
    ...(browserTabId ? { browserTabId } : {}),
    surface: "app",
    mode: "act",
    scope: { type: SILENT_PREP_ACTION_SCOPE, id: requestId },
    actionScope: { kind: SILENT_PREP_ACTION_SCOPE, eventId, requestId },
  });
  const session = await runtime.createSession({
    threadId: `${SILENT_PREP_ACTION_SCOPE}-${requestId}`,
  });
  try {
    const turn = await session.startTurn({
      prompt,
      abortSignal: AbortSignal.timeout(SILENT_PREP_PENDING_MS),
      metadata: { agentNativeSkipPendingSelectionContext: true },
    });
    for await (const event of turn.events) {
      if (event.type === "done" && event.reason === "complete") return;
      if (event.type === "error") throw new Error("Calendar prep chat failed");
    }
    throw new Error("Calendar prep chat ended without completing");
  } finally {
    await session.dispose?.();
  }
}

export function CalendarSilentPrepBrief({ eventId }: { eventId: string }) {
  const queryClient = useContext(QueryClientContext);
  return queryClient ? <EnabledBrief key={eventId} eventId={eventId} /> : null;
}

function EnabledBrief({ eventId }: { eventId: string }) {
  const { enabled } = useSilentPrepFlag();
  return enabled ? <PrepBrief eventId={eventId} /> : null;
}

function PrepBrief({ eventId }: { eventId: string }) {
  const t = useT();
  const titleId = useId();
  const [selectedHandle, setSelectedHandle] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [failure, setFailure] = useState<keyof typeof BRIEF_ERRORS | null>(
    null,
  );
  const brief = useActionQuery<SilentPrepBrief>(
    "get-silent-prep-brief",
    { eventId },
    {
      foregroundRefetch: true,
      refetchInterval: (query) =>
        query.state.data?.status === "pending" ? 2000 : false,
      resources: [SILENT_PREP_BRIEF_RESOURCE],
    },
  );
  const roster = useActionQuery<SilentPrepRoster>(
    "get-silent-prep-bots",
    {},
    { foregroundRefetch: true, resources: [SILENT_PREP_BOT_RESOURCE] },
  );
  const request = useActionMutation<
    SilentPrepRequest,
    { eventId: string; botHandle: string }
  >("request-silent-prep-brief", {
    errorNotification: "caller",
    resources: [SILENT_PREP_BRIEF_RESOURCE],
  });
  const dismiss = useActionMutation<
    SilentPrepBrief,
    { eventId: string; requestId: string; pendingOnly?: boolean }
  >("dismiss-silent-prep-brief", {
    errorNotification: "caller",
    resources: [SILENT_PREP_BRIEF_RESOURCE],
  });

  const current: SilentPrepBrief | undefined = brief.data;
  let ready: ReadySilentPrepBrief | undefined;
  if (current?.status === "ready") {
    ready = current;
  } else if (current?.status === "pending" || current?.status === "expired") {
    ready = current.previous;
  }
  const active = working || current?.status === "pending";
  const loading = brief.isPending || roster.isPending;
  const readFailure = brief.isError || roster.isError;
  const botHandle =
    selectedHandle ??
    (current && current.status !== "idle"
      ? current.bot.handle
      : SILENT_PREP_BUILT_IN_BOTS[0].handle);

  async function generate() {
    setFailure(null);
    setWorking(true);
    try {
      const generation = await request.mutateAsync({ eventId, botHandle });
      let runFailure: keyof typeof BRIEF_ERRORS = "generate";
      try {
        await runSilentPrep(generation);
      } catch (error) {
        if (isAgentChatAiSetupRequiredError(error)) {
          runFailure =
            error.state === "missing"
              ? "providerMissing"
              : "providerUnavailable";
        }
      }
      const { data } = await brief.refetch({ throwOnError: true });
      if (data?.status === "ready" && data.requestId === generation.requestId) {
        return;
      }
      setFailure(runFailure);
      if (
        data?.status === "pending" &&
        data.requestId === generation.requestId
      ) {
        await dismiss.mutateAsync({
          eventId: generation.eventId,
          requestId: generation.requestId,
          pendingOnly: true,
        });
      }
    } catch {
      setFailure("generate");
    } finally {
      setWorking(false);
    }
  }

  function dismissReady() {
    if (!current || current.status === "idle") return;
    setFailure(null);
    dismiss.mutate(
      { eventId, requestId: current.requestId },
      { onError: () => setFailure("dismiss") },
    );
  }

  return (
    <section
      aria-labelledby={titleId}
      className="grid gap-2 border-t border-border px-2 py-2.5"
    >
      <div className="flex items-center gap-2">
        <IconListDetails
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground"
        />
        <h2 className="text-xs font-medium" id={titleId}>
          {t("calendarSilentPrep.brief")}
        </h2>
      </div>
      <p className="w-fit rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">
        {t("calendarSilentPrep.privacy")}
      </p>
      {readFailure ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="text-xs text-destructive" role="alert">
            {t("calendarSilentPrep.loadBriefFailed")}
          </p>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => {
              void brief.refetch();
              void roster.refetch();
            }}
          >
            {t("calendarStudio.retry")}
          </Button>
        </div>
      ) : loading ? (
        <Skeleton className="h-8 w-44" />
      ) : (
        <>
          {ready && !dismiss.isPending ? (
            <>
              <ul className="grid list-disc gap-1 wrap-break-word ps-4 text-xs leading-relaxed">
                {ready.bullets.map((bullet, index) => (
                  <li key={index}>{bullet}</li>
                ))}
              </ul>
              <div className="flex flex-wrap items-center justify-between gap-x-2">
                <span className="text-xs text-muted-foreground">
                  {t("calendarSilentPrep.attribution", {
                    name: ready.bot.name,
                  })}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  disabled={active}
                  onClick={dismissReady}
                >
                  {t("calendarSilentPrep.dismiss")}
                </Button>
              </div>
            </>
          ) : null}
          <div className="flex flex-wrap items-center gap-1.5">
            <Select
              disabled={active || dismiss.isPending}
              value={botHandle}
              onValueChange={setSelectedHandle}
            >
              <SelectTrigger
                className="w-auto max-w-full text-xs"
                size="sm"
                aria-label={t("calendarSilentPrep.chooseBot")}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {roster.data.bots.map((bot) => (
                  <SelectItem key={bot.handle} value={bot.handle}>
                    {bot.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={active || dismiss.isPending}
              onClick={() => void generate()}
            >
              {ready && !active ? <IconRefresh aria-hidden="true" /> : null}
              {active
                ? t("calendarSilentPrep.generating")
                : ready
                  ? t("calendarSilentPrep.refresh")
                  : t("calendarSilentPrep.generate")}
            </Button>
          </div>
        </>
      )}
      {failure || current?.status === "expired" ? (
        <p className="text-xs text-destructive" role="alert">
          {t(BRIEF_ERRORS[failure ?? "generate"])}
        </p>
      ) : null}
    </section>
  );
}
