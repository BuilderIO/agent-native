import { subscribeAgentChatComposerSubmit } from "@agent-native/core/client/agent-chat";
import {
  useActionMutation,
  useActionQuery,
  useSession,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { APP_RUN_ACTIONS } from "@shared/app-run-actions";
import { filesOutsideSelection } from "@shared/pending-changes";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

interface LatestRun {
  runs: {
    id: string;
    kind: string;
    outcome: string;
    requestedBy: string;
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
  const { session } = useSession();
  const { data } = useActionQuery<LatestRun>(
    APP_RUN_ACTIONS.list,
    { designId, limit: 1 },
    { refetchInterval: POLL_MS },
  );
  const { mutate: reject } = useActionMutation(APP_RUN_ACTIONS.reject);
  const run = data?.runs[0];

  const latest = useRef({ runId: run?.id ?? null, file: selectionFile });
  latest.current = { runId: run?.id ?? null, file: selectionFile };
  const [sent, setSent] = useState<{
    file: string | null;
    afterRunId: string | null;
  } | null>(null);
  const [handledRunId, setHandledRunId] = useState<string | null>(null);
  useEffect(
    () =>
      subscribeAgentChatComposerSubmit((detail) => {
        if (detail.withdrawn) return;
        setSent({
          file: latest.current.file,
          afterRunId: latest.current.runId,
        });
      }),
    [],
  );

  const outside =
    sent?.file &&
    run &&
    run.id !== sent.afterRunId &&
    run.id !== handledRunId &&
    run.kind === "prompt" &&
    run.outcome === "completed" &&
    run.requestedBy === session?.email &&
    run.id === data.rejectableRunId &&
    run.changedFiles
      ? filesOutsideSelection(run.changedFiles, sent.file).length
      : 0;
  const runId = run?.id;

  useEffect(() => {
    if (!runId || outside === 0) return;
    const id = `outside-selection-${runId}`;
    toast.warning(t("appRuns.outsideSelection", { count: outside }), {
      id,
      duration: Infinity,
      onDismiss: () => setHandledRunId(runId),
      action: {
        label: t("appRuns.reject"),
        onClick: () => {
          setHandledRunId(runId);
          reject(
            { designId, runId },
            { onError: (error: Error) => toast.error(error.message) },
          );
        },
      },
    });
    return () => {
      toast.dismiss(id);
    };
  }, [runId, outside, designId, reject, t]);

  return null;
}
