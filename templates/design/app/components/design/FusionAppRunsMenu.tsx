import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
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

const COPY = {
  title: "Agent turns", // i18n-copy-ignore: flag-gated full-app copy stays English; i18n-ignore
  stop: "Stop",
  merge: "Merge to main",
  discard: "Discard draft",
  discardWarning:
    "The draft's unmerged changes are lost and a fresh draft starts from main.",
  cancel: "Cancel",
  broken: "The app stopped working. Reject the last change",
  reject: "Reject",
  undo: "Ask agent to undo this",
  merged: "Merged to main",
  discarded: "Draft discarded",
};

interface AppRunRow {
  id: string;
  kind: string;
  outcome: string;
  summary: string | null;
}

interface AppRunsResult {
  runs: AppRunRow[];
  rejectableRunId: string | null;
  appServing: boolean | null;
}

const POLL_MS = 10000;
const RUNNING_POLL_MS = 3000;
const SHOWN_RUNS = 5;

export function FusionAppRunsMenu({ designId }: { designId: string }) {
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const { data } = useActionQuery<AppRunsResult>(
    "list-app-runs",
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
                aria-label={COPY.title}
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
          <TooltipContent>{COPY.title}</TooltipContent>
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
              {COPY.stop}
            </DropdownMenuItem>
          ) : null}
          {broken ? (
            <DropdownMenuItem disabled={busy} onSelect={rejectLatest}>
              <IconArrowBackUp className="size-4" />
              {COPY.broken}
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem
            disabled={busy || running}
            onSelect={() =>
              merge.mutate(
                { designId },
                { onError, onSuccess: () => toast.success(COPY.merged) },
              )
            }
          >
            <IconGitMerge className="size-4" />
            {COPY.merge}
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={busy || running}
            onSelect={() => setConfirmDiscard(true)}
          >
            <IconTrash className="size-4" />
            {COPY.discard}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuLabel>{COPY.title}</DropdownMenuLabel>
          {data.runs.map((run) => (
            <DropdownMenuItem
              key={run.id}
              disabled={
                busy || run.outcome !== "completed" || run.kind === "reject"
              }
              onSelect={() =>
                run.id === data.rejectableRunId
                  ? rejectLatest()
                  : undo.mutate({ designId, runId: run.id }, { onError })
              }
            >
              <span className="min-w-0 flex-1 truncate">
                {run.summary?.split("\n")[0] || run.kind}
              </span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {run.outcome !== "completed"
                  ? run.outcome
                  : run.kind === "reject"
                    ? ""
                    : run.id === data.rejectableRunId
                      ? COPY.reject
                      : COPY.undo}
              </span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{COPY.discard}</AlertDialogTitle>
            <AlertDialogDescription>
              {COPY.discardWarning}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{COPY.cancel}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                discard.mutate(
                  { designId },
                  { onError, onSuccess: () => toast.success(COPY.discarded) },
                )
              }
            >
              {COPY.discard}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
