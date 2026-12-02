import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { APP_RUN_ACTIONS } from "@shared/app-run-actions";
import {
  IconArrowBackUp,
  IconGitMerge,
  IconHistory,
  IconPlayerStop,
  IconTrash,
} from "@tabler/icons-react";
import { useState } from "react";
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
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface AppRunRow {
  id: string;
  kind: keyof typeof KIND_KEYS;
  outcome: keyof typeof OUTCOME_KEYS;
  summary: string | null;
}

const OUTCOME_KEYS = {
  running: "appRuns.running",
  completed: "appRuns.completed",
  failed: "appRuns.failed",
  unconfirmed: "appRuns.unconfirmed",
  stopped: "appRuns.stopped",
} as const;

const KIND_KEYS = {
  prompt: "appRuns.kindPrompt",
  build: "appRuns.kindBuild",
  "interact-chat": "appRuns.kindInteractChat",
  reject: "appRuns.kindReject",
} as const;

interface AppRunsResult {
  runs: AppRunRow[];
  rejectableRunId: string | null;
  undoableRunIds: string[];
  appServing: boolean | null;
}

const POLL_MS = 10000;
const RUNNING_POLL_MS = 3000;
const SHOWN_RUNS = 5;

export function FusionAppRunsMenu({ designId }: { designId: string }) {
  const t = useT();
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const { data } = useActionQuery<AppRunsResult>(
    APP_RUN_ACTIONS.list,
    { designId, limit: SHOWN_RUNS },
    {
      refetchInterval: (query) =>
        query.state.data?.runs[0]?.outcome === "running"
          ? RUNNING_POLL_MS
          : POLL_MS,
    },
  );
  const stop = useActionMutation(APP_RUN_ACTIONS.stop);
  const reject = useActionMutation(APP_RUN_ACTIONS.reject);
  const undo = useActionMutation(APP_RUN_ACTIONS.undo);
  const merge = useActionMutation(APP_RUN_ACTIONS.merge);
  const discard = useActionMutation(APP_RUN_ACTIONS.discard);

  if (!data || data.runs.length === 0) return null;
  const running = data.runs[0]?.outcome === "running";
  const broken = data.appServing === false && data.rejectableRunId !== null;
  const busy =
    stop.isPending ||
    reject.isPending ||
    undo.isPending ||
    merge.isPending ||
    discard.isPending;
  const onError = (error: Error) => toast.error(error.message);

  const rejectLatest = () => {
    if (!data.rejectableRunId) return;
    reject.mutate({ designId, runId: data.rejectableRunId }, { onError });
  };

  return (
    <>
      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-xs"
                className="design-focus-ring relative shrink-0 cursor-pointer text-foreground hover:bg-accent hover:text-foreground [&_svg]:size-[var(--design-icon-size)]"
                aria-label={t("appRuns.title")}
              >
                {running || busy ? (
                  <Spinner className="design-ui-icon" />
                ) : (
                  <IconHistory className="design-ui-icon" aria-hidden="true" />
                )}
                {broken ? (
                  <span
                    aria-hidden="true"
                    className="absolute end-0.5 top-0.5 size-1.5 rounded-full bg-destructive"
                  />
                ) : null}
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent>{t("appRuns.title")}</TooltipContent>
        </Tooltip>
        <DropdownMenuContent
          align="end"
          sideOffset={8}
          className="design-editor-app-menu-content z-[100010] w-72"
        >
          {running ? (
            <DropdownMenuItem
              disabled={stop.isPending}
              onSelect={() => stop.mutate({ designId }, { onError })}
            >
              <IconPlayerStop className="size-4" />
              {t("appRuns.stop")}
            </DropdownMenuItem>
          ) : null}
          {broken ? (
            <DropdownMenuItem disabled={busy} onSelect={rejectLatest}>
              <IconArrowBackUp className="size-4" />
              {t("appRuns.broken")}
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem
            disabled={busy || running}
            onSelect={() =>
              merge.mutate(
                { designId },
                {
                  onError,
                  onSuccess: () => toast.success(t("appRuns.merged")),
                },
              )
            }
          >
            <IconGitMerge className="size-4" />
            {t("appRuns.merge")}
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={busy || running}
            onSelect={() => setConfirmDiscard(true)}
          >
            <IconTrash className="size-4" />
            {t("appRuns.discard")}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuLabel>{t("appRuns.title")}</DropdownMenuLabel>
          {data.runs.map((run) => (
            <DropdownMenuItem
              key={run.id}
              disabled={busy || !data.undoableRunIds.includes(run.id)}
              onSelect={() =>
                run.id === data.rejectableRunId
                  ? rejectLatest()
                  : undo.mutate({ designId, runId: run.id }, { onError })
              }
            >
              <span className="min-w-0 flex-1 truncate">
                {run.summary?.split("\n")[0] || t(KIND_KEYS[run.kind])}
              </span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {!data.undoableRunIds.includes(run.id)
                  ? t(OUTCOME_KEYS[run.outcome])
                  : run.id === data.rejectableRunId
                    ? t("appRuns.reject")
                    : t("appRuns.undo")}
              </span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("appRuns.discard")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("appRuns.discardWarning")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("appRuns.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                discard.mutate(
                  { designId },
                  {
                    onError,
                    onSuccess: () => toast.success(t("appRuns.discarded")),
                  },
                )
              }
            >
              {t("appRuns.discard")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
