import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from "@agent-native/toolkit/ui/base-ui/alert-dialog";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Menu,
  MenuGroupLabel,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import { Spinner } from "@agent-native/toolkit/ui/base-ui/spinner";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import {
  CounterClockwiseClockIcon,
  ResetIcon,
  StopIcon,
  TrashIcon,
} from "@radix-ui/react-icons";
import { APP_RUN_ACTIONS, APP_RUNS_SHOWN } from "@shared/app-run-actions";
import { IconGitMerge } from "@tabler/icons-react";
import { useState } from "react";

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

export function FusionAppRunsMenu({ designId }: { designId: string }) {
  const t = useT();
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const { data } = useActionQuery<AppRunsResult>(
    APP_RUN_ACTIONS.list,
    { designId, limit: APP_RUNS_SHOWN },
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
  const onError = (error: Error) =>
    toast.add({ type: "error", title: error.message });

  const rejectLatest = () => {
    if (!data.rejectableRunId) return;
    reject.mutate({ designId, runId: data.rejectableRunId }, { onError });
  };

  return (
    <>
      <Menu>
        <Tooltip>
          <TooltipTrigger
            render={
              <MenuTrigger
                render={
                  <IconButton
                    variant="ghost"
                    color="gray"
                    className="design-focus-ring relative shrink-0"
                    aria-label={t("appRuns.title")}
                  />
                }
              />
            }
          >
            {running || busy ? (
              <Spinner />
            ) : (
              <CounterClockwiseClockIcon aria-hidden="true" />
            )}
            {broken ? (
              <span
                aria-hidden="true"
                className="absolute end-0.5 top-0.5 size-1.5 rounded-full bg-destructive"
              />
            ) : null}
          </TooltipTrigger>
          <TooltipPopup>{t("appRuns.title")}</TooltipPopup>
        </Tooltip>
        <MenuPopup
          size="sm"
          align="end"
          sideOffset={8}
          className="z-[100010] w-72"
        >
          {running ? (
            <MenuItem
              disabled={stop.isPending}
              leading={<StopIcon />}
              onClick={() => stop.mutate({ designId }, { onError })}
            >
              {t("appRuns.stop")}
            </MenuItem>
          ) : null}
          {broken ? (
            <MenuItem
              disabled={busy}
              leading={<ResetIcon />}
              onClick={rejectLatest}
            >
              {t("appRuns.broken")}
            </MenuItem>
          ) : null}
          <MenuItem
            disabled={busy || running}
            leading={<IconGitMerge />}
            onClick={() =>
              merge.mutate(
                { designId },
                {
                  onError,
                  onSuccess: () =>
                    toast.add({
                      type: "success",
                      title: t("appRuns.merged"),
                    }),
                },
              )
            }
          >
            {t("appRuns.merge")}
          </MenuItem>
          <MenuItem
            disabled={busy || running}
            leading={<TrashIcon />}
            onClick={() => setConfirmDiscard(true)}
          >
            {t("appRuns.discard")}
          </MenuItem>
          <MenuSeparator />
          <MenuGroupLabel>{t("appRuns.title")}</MenuGroupLabel>
          {data.runs.map((run) => (
            <MenuItem
              key={run.id}
              disabled={busy || !data.undoableRunIds.includes(run.id)}
              onClick={() =>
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
            </MenuItem>
          ))}
        </MenuPopup>
      </Menu>
      <AlertDialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
        <AlertDialogPopup>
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
                    onSuccess: () =>
                      toast.add({
                        type: "success",
                        title: t("appRuns.discarded"),
                      }),
                  },
                )
              }
            >
              {t("appRuns.discard")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogPopup>
      </AlertDialog>
    </>
  );
}
