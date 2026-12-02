import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { APP_RUN_ACTIONS } from "@shared/app-run-actions";
import { filesOutsideSelection } from "@shared/pending-changes";
import { useEffect } from "react";
import { toast } from "sonner";

interface LatestRun {
  runs: {
    id: string;
    kind: string;
    outcome: string;
    changedFiles: string[] | null;
  }[];
  rejectableRunId: string | null;
}

const POLL_MS = 10000;

export function TurnSelectionNotice({
  designId,
  selectionFile,
}: {
  designId: string;
  selectionFile: string | null;
}) {
  const t = useT();
  const { data } = useActionQuery<LatestRun>(
    APP_RUN_ACTIONS.list,
    { designId, limit: 1 },
    { refetchInterval: POLL_MS },
  );
  const { mutate: reject } = useActionMutation(APP_RUN_ACTIONS.reject);
  const run = data?.runs[0];
  const outside =
    run?.kind === "prompt" &&
    run.outcome === "completed" &&
    run.id === data?.rejectableRunId &&
    run.changedFiles &&
    selectionFile
      ? filesOutsideSelection(run.changedFiles, selectionFile).length
      : 0;
  const runId = run?.id;

  useEffect(() => {
    if (!runId || outside === 0) return;
    const id = `outside-selection-${runId}`;
    toast.warning(t("appRuns.outsideSelection", { count: outside }), {
      id,
      duration: Infinity,
      action: {
        label: t("appRuns.reject"),
        onClick: () =>
          reject(
            { designId, runId },
            { onError: (error: Error) => toast.error(error.message) },
          ),
      },
    });
    return () => {
      toast.dismiss(id);
    };
  }, [runId, outside, designId, reject, t]);

  return null;
}
