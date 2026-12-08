import {
  AGENT_CHAT_SUBMIT_TARGET_EVENT,
  type AgentChatSubmitTarget,
} from "@agent-native/core/client/agent-chat";
import { callAction } from "@agent-native/core/client/hooks";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import type { Dispatch, RefObject, SetStateAction } from "react";

import { sendDesignSourceHandoffAndConfirm } from "@/lib/agent-chat";
import { actionErrorDetail } from "@/pages/design-editor/action-error";
import type {
  PendingStructureVerificationSession,
  PendingStructureVerificationStatus,
  RuntimeLayerSnapshot,
} from "@/pages/design-editor/command-types";
import type { OverviewScreen } from "@/pages/design-editor/derive/overview-screens";
import {
  HOST_TURN_START_TIMEOUT_MS,
  PENDING_STRUCTURE_HARD_TIMEOUT_MS,
  PENDING_STRUCTURE_RUNTIME_POLL_MS,
  PENDING_STRUCTURE_SOURCE_POLL_MS,
} from "@/pages/design-editor/editor-constants";
import type {
  PendingLiveNonStyleEdit,
  PendingLiveStructureEdit,
  PendingVisualStyleEdit,
} from "@/pages/design-editor/pending-edits";
import {
  buildPendingVisualStyleRevertPatches,
  pendingLiveStructureEditsFromEdit,
  pendingStructureEditSourcePaths,
} from "@/pages/design-editor/pending-edits";
import {
  partitionPendingStructuresRuntime,
  type RuntimeStructureVerificationFailure,
  verifyPendingStructuresRuntime,
} from "@/pages/design-editor/pending-structure-verification";
import type { DesignLeftPanel } from "@/pages/design-editor/types";

export interface ApplyPendingVisualStylesWithAgentArgs {
  /** True once the submitted batch's agent turn finished; reset by the owner when a new batch appears. */
  applyHintDismissedRef: RefObject<boolean>;
  setApplyHintDismissed: (dismissed: boolean) => void;
  cancelPendingStructureVerification: (
    nextStatus?: PendingStructureVerificationStatus,
  ) => void;
  id: string | undefined;
  overviewScreens: OverviewScreen[];
  pendingAgentHandoffBusyRef: RefObject<boolean>;
  pendingLiveNonStyleEdits: PendingLiveNonStyleEdit[];
  stagedHandoffStartTimerRef: RefObject<number | undefined>;
  stagedSourceHandoffRef: RefObject<"idle" | "awaiting-start" | "running">;
  stagedHandoffStartedRef: RefObject<(() => void) | undefined>;
  pendingStructureVerificationRevisionRef: RefObject<number>;
  pendingStructureVerificationSessionRef: RefObject<
    PendingStructureVerificationSession | undefined
  >;
  pendingLiveNonStyleEditsRef: RefObject<PendingLiveNonStyleEdit[]>;
  pendingVisualStyleEditsRef: RefObject<PendingVisualStyleEdit[]>;
  pendingStructureVerificationSnapshotsRef: RefObject<
    Map<number, Record<string, RuntimeLayerSnapshot>>
  >;
  pendingStructureVerificationStatus: PendingStructureVerificationStatus;
  pendingVisualStyleEdits: PendingVisualStyleEdit[];
  pendingVisualStylePrompt: string;
  hasPendingTweakChanges?: boolean;
  includedVisualEditIds: string[];
  finalizeIncludedHistory: (includedIds: string[]) => void;
  hasStandalonePrompt: boolean;
  setActiveLeftPanel: Dispatch<SetStateAction<DesignLeftPanel | null>>;
  setApplyingViaHost: Dispatch<SetStateAction<boolean>>;
  setPendingAgentHandoffBusy: Dispatch<SetStateAction<boolean>>;
  setPendingLiveNonStyleEdits: Dispatch<
    SetStateAction<PendingLiveNonStyleEdit[]>
  >;
  setPendingVisualStyleEdits: Dispatch<
    SetStateAction<PendingVisualStyleEdit[]>
  >;
  setPendingStructureAckRequest: Dispatch<
    SetStateAction<{
      requestId: number;
      acks: Array<{ screenId: string; requestId: string; applied: boolean }>;
    } | null>
  >;
  setPendingStructureVerificationStatus: Dispatch<
    SetStateAction<PendingStructureVerificationStatus>
  >;
  setPendingVisualStyleBaselineResetRequest: Dispatch<
    SetStateAction<number | null>
  >;
  setPendingVisualStyleRevertRequest: Dispatch<
    SetStateAction<{
      requestId: number;
      patches: ReturnType<typeof buildPendingVisualStyleRevertPatches>;
    } | null>
  >;
  setRuntimeStructureVerificationRequest: Dispatch<
    SetStateAction<{ requestId: number; screenIds: string[] } | null>
  >;
  t: (key: string, options?: Record<string, unknown>) => string;
}

/**
 * Mirrors the host's chat-state lifecycle for a local agent chat turn. The chat
 * may route the submit to an existing thread, so the thread that owns the run
 * is the one the chat reports for `submitMessageId`, not the id the submit was
 * created with. The chat reports that target before it hands the prompt off,
 * so run events seen after it are buffered until `bind` confirms acceptance.
 */
function observeLocalChatTurns({
  submitMessageId,
  stagedSourceHandoffRef,
  stagedHandoffStartTimerRef,
  onComplete,
}: {
  submitMessageId: string;
  stagedSourceHandoffRef: RefObject<"idle" | "awaiting-start" | "running">;
  stagedHandoffStartTimerRef: RefObject<number | undefined>;
  onComplete: () => void;
}) {
  type Detail =
    | { isRunning?: boolean; tabId?: string; threadId?: string }
    | undefined;
  let routedTo: string | undefined;
  let bound = false;
  const buffered: Detail[] = [];
  const dispose = () => {
    window.removeEventListener("agentNative.chatRunning", handler);
    window.removeEventListener(AGENT_CHAT_SUBMIT_TARGET_EVENT, targetHandler);
  };
  const advance = (detail: Detail) => {
    const stage = stagedSourceHandoffRef.current;
    // Released by the start timeout or an editor reset.
    if (stage === "idle") return dispose();
    if (!detail || (detail.threadId !== routedTo && detail.tabId !== routedTo))
      return;
    if (detail.isRunning && stage === "awaiting-start") {
      stagedSourceHandoffRef.current = "running";
      if (stagedHandoffStartTimerRef.current !== undefined) {
        window.clearTimeout(stagedHandoffStartTimerRef.current);
        stagedHandoffStartTimerRef.current = undefined;
      }
    } else if (!detail.isRunning && stage === "running") {
      stagedSourceHandoffRef.current = "idle";
      dispose();
      onComplete();
    }
  };
  const targetHandler = (event: Event) => {
    const detail = (event as CustomEvent<AgentChatSubmitTarget | undefined>)
      .detail;
    if (detail?.submitMessageId !== submitMessageId || !detail.tabId) return;
    routedTo = detail.tabId;
    // Anything earlier belongs to a run that predates this submit.
    buffered.length = 0;
  };
  const handler = (event: Event) => {
    const detail = (event as CustomEvent<Detail>).detail;
    if (routedTo === undefined) return;
    if (bound) advance(detail);
    else buffered.push(detail);
  };
  window.addEventListener(AGENT_CHAT_SUBMIT_TARGET_EVENT, targetHandler);
  window.addEventListener("agentNative.chatRunning", handler);
  return {
    /** False when the chat never reported where it routed the submit. */
    bind() {
      if (routedTo === undefined) return false;
      bound = true;
      for (const detail of buffered.splice(0)) advance(detail);
      return true;
    },
    dispose,
  };
}

export async function runApplyPendingVisualStylesWithAgent({
  applyHintDismissedRef,
  setApplyHintDismissed,
  cancelPendingStructureVerification,
  id,
  overviewScreens,
  pendingAgentHandoffBusyRef,
  pendingLiveNonStyleEdits,
  stagedHandoffStartTimerRef,
  stagedSourceHandoffRef,
  stagedHandoffStartedRef,
  pendingStructureVerificationRevisionRef,
  pendingStructureVerificationSessionRef,
  pendingLiveNonStyleEditsRef,
  pendingVisualStyleEditsRef,
  pendingStructureVerificationSnapshotsRef,
  pendingStructureVerificationStatus,
  pendingVisualStyleEdits,
  pendingVisualStylePrompt,
  hasPendingTweakChanges = false,
  includedVisualEditIds,
  finalizeIncludedHistory,
  hasStandalonePrompt,
  setActiveLeftPanel,
  setApplyingViaHost,
  setPendingAgentHandoffBusy,
  setPendingLiveNonStyleEdits,
  setPendingVisualStyleEdits,
  setPendingStructureAckRequest,
  setPendingStructureVerificationStatus,
  setPendingVisualStyleBaselineResetRequest,
  setPendingVisualStyleRevertRequest,
  setRuntimeStructureVerificationRequest,
  t,
}: ApplyPendingVisualStylesWithAgentArgs) {
  if (
    pendingVisualStyleEdits.length === 0 &&
    pendingLiveNonStyleEdits.length === 0 &&
    !hasPendingTweakChanges &&
    !hasStandalonePrompt
  ) {
    return;
  }
  if (
    applyHintDismissedRef.current ||
    stagedSourceHandoffRef.current !== "idle" ||
    pendingAgentHandoffBusyRef.current ||
    pendingStructureVerificationStatus === "checking-source" ||
    pendingStructureVerificationStatus === "awaiting-source" ||
    pendingStructureVerificationStatus === "awaiting-runtime"
  ) {
    return;
  }
  pendingAgentHandoffBusyRef.current = true;
  setPendingAgentHandoffBusy(true);
  try {
    const preservePreviewPatches = pendingVisualStyleEdits
      .map((edit) => ({
        screenId: edit.screenId,
        selector: edit.selector,
        sourceId: edit.sourceId,
        styles: edit.styles,
        ...(edit.interactionState
          ? { interactionState: edit.interactionState }
          : {}),
      }))
      .filter((patch) => Object.keys(patch.styles).length > 0);
    const structureEdits = pendingLiveNonStyleEdits.filter(
      (edit): edit is PendingLiveStructureEdit => edit.kind === "structure",
    );
    const finalizeWithoutStructureVerification = () => {
      finalizeIncludedHistory(includedVisualEditIds);
      const includedIds = new Set(includedVisualEditIds);
      const styles = pendingVisualStyleEditsRef.current.filter(
        (edit) =>
          !includedIds.has(
            `style:${edit.screenId}:${edit.selector}:${edit.updatedAt}`,
          ),
      );
      const nonStyles = pendingLiveNonStyleEditsRef.current.filter(
        (edit) =>
          !includedIds.has(
            `live:${edit.kind}:${edit.screenId}:${edit.selector}:${edit.updatedAt}`,
          ),
      );
      pendingVisualStyleEditsRef.current = styles;
      pendingLiveNonStyleEditsRef.current = nonStyles;
      setPendingVisualStyleEdits(styles);
      setPendingLiveNonStyleEdits(nonStyles);
      const previewRequestId = Date.now() + Math.random();
      window.setTimeout(() => {
        if (preservePreviewPatches.length > 0) {
          setPendingVisualStyleRevertRequest({
            requestId: previewRequestId,
            patches: preservePreviewPatches,
          });
        }
        setPendingVisualStyleBaselineResetRequest(previewRequestId);
      }, 50);
    };

    if (structureEdits.length === 0) {
      const finalizeIncluded = () => {
        if (includedVisualEditIds.length > 0)
          finalizeWithoutStructureVerification();
      };
      // Stage the turn before sending: the host or local chat can report it
      // starting or finishing before the delivery promise resolves.
      let accepted = false;
      let startedBeforeAcceptance = false;
      stagedSourceHandoffRef.current = "awaiting-start";
      stagedHandoffStartedRef.current = () => {
        if (accepted) finalizeIncluded();
        else startedBeforeAcceptance = true;
      };
      setApplyingViaHost(true);
      const submitMessageId = `design-apply-${globalThis.crypto.randomUUID()}`;
      const localTurn = observeLocalChatTurns({
        submitMessageId,
        stagedSourceHandoffRef,
        stagedHandoffStartTimerRef,
        onComplete: () => {
          setApplyingViaHost(false);
          setApplyHintDismissed(true);
        },
      });
      const releaseStage = () => {
        localTurn.dispose();
        stagedSourceHandoffRef.current = "idle";
        stagedHandoffStartedRef.current = undefined;
        setApplyingViaHost(false);
      };
      let delivery:
        | Awaited<ReturnType<typeof sendDesignSourceHandoffAndConfirm>>
        | undefined;
      try {
        delivery = await sendDesignSourceHandoffAndConfirm(
          {
            message: t("designEditor.pendingVisualStyles.agentMessage"),
            context: pendingVisualStylePrompt,
            submit: true,
            openSidebar: true,
          },
          { timeoutMs: 10_000, submitMessageId },
        );
      } finally {
        if (!delivery?.delivered) {
          releaseStage();
          // A turn that finished while delivery was unconfirmed is not ours.
          setApplyHintDismissed(false);
        }
      }
      if (!delivery.delivered) {
        if (await writeClipboardText(pendingVisualStylePrompt)) {
          toast.add({
            type: "success",
            title: t("designEditor.pendingVisualStyles.copiedToast"),
            description: t(
              "designEditor.pendingVisualStyles.copiedToastDescription",
            ),
          });
        } else {
          toast.add({
            type: "error",
            title: t("designEditor.toasts.clipboardBlocked"),
          });
        }
        return;
      }
      accepted = true;
      const localTurnObserved = delivery.target === "local" && localTurn.bind();
      if (!delivery.awaitingHostTurn && !localTurnObserved) {
        // Nothing observable to wait for: the accepted prompt is the submission.
        releaseStage();
        setApplyHintDismissed(true);
      } else {
        if (localTurnObserved) {
          stagedHandoffStartedRef.current = undefined;
        } else {
          localTurn.dispose();
          if (startedBeforeAcceptance) finalizeIncluded();
        }
        if (stagedSourceHandoffRef.current === "awaiting-start") {
          stagedHandoffStartTimerRef.current = window.setTimeout(() => {
            stagedHandoffStartTimerRef.current = undefined;
            if (stagedSourceHandoffRef.current !== "awaiting-start") return;
            localTurn.dispose();
            releaseStage();
            toast.add({
              type: "error",
              title: t(
                "designEditor.pendingVisualStyles.agentHandoffFailedToast",
              ),
            });
          }, HOST_TURN_START_TIMEOUT_MS);
        }
      }
      if (!delivery.awaitingHostTurn) finalizeIncluded();
      if (delivery.target === "local") setActiveLeftPanel("agent");
      toast.add({
        type: "success",
        title: t("designEditor.pendingVisualStyles.sentToast"),
      });
      return;
    }

    if (!id) return;
    pendingStructureVerificationRevisionRef.current += 1;
    const requestId = pendingStructureVerificationRevisionRef.current;
    const session: PendingStructureVerificationSession = {
      requestId,
      cancelled: false,
      abortController: new AbortController(),
      edits: structureEdits,
      sources: [],
    };
    pendingStructureVerificationSessionRef.current = session;
    pendingStructureVerificationSnapshotsRef.current.set(requestId, {});
    setPendingStructureVerificationStatus("checking-source");

    const sourceTargets = new Map<
      string,
      { connectionId: string; path: string }
    >();
    for (const edit of structureEdits) {
      const connectionId = overviewScreens.find(
        (screen) => screen.id === edit.screenId,
      )?.connectionId;
      const paths = pendingStructureEditSourcePaths(edit);
      if (!connectionId || !paths) {
        cancelPendingStructureVerification("conflict");
        toast.add({
          type: "error",
          title: t("designEditor.toasts.reactSourceAnchorsLoading"),
        });
        return;
      }
      for (const path of paths) {
        sourceTargets.set(`${connectionId}:${path}`, {
          connectionId,
          path,
        });
      }
    }

    const hardDeadline = Date.now() + PENDING_STRUCTURE_HARD_TIMEOUT_MS;
    let lastRuntimeFailure: RuntimeStructureVerificationFailure | undefined;
    const reportStructureConflict = () => {
      console.error("[DesignEditor] pending structure verification conflict", {
        failure: lastRuntimeFailure,
      });
      toast.add({
        type: "error",
        title: t("designEditor.pendingVisualStyles.conflictToast"),
      });
    };
    const sourceReadDeadline = Symbol("source-read-deadline");
    const readWithHardDeadline = async <T>(read: Promise<T>) => {
      let timeoutId: number | undefined;
      return Promise.race([
        read,
        new Promise<typeof sourceReadDeadline>((resolve) => {
          timeoutId = window.setTimeout(
            () => resolve(sourceReadDeadline),
            Math.max(0, hardDeadline - Date.now()),
          );
        }),
      ]).finally(() => {
        if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      });
    };

    try {
      const initialSources = await readWithHardDeadline(
        Promise.all(
          Array.from(sourceTargets.values()).map(async (source) => {
            const result = (await callAction(
              "read-local-file",
              {
                designId: id,
                connectionId: source.connectionId,
                path: source.path,
              },
              { method: "GET", signal: session.abortController.signal },
            )) as { versionHash?: string } | undefined;
            if (!result?.versionHash) {
              throw new Error(`Missing version hash for ${source.path}`);
            }
            return {
              ...source,
              baselineVersionHash: result.versionHash,
            };
          }),
        ),
      );
      if (initialSources === sourceReadDeadline) {
        cancelPendingStructureVerification("conflict");
        reportStructureConflict();
        return;
      }
      session.sources = initialSources;
      if (session.cancelled) return;

      const delivery = await sendDesignSourceHandoffAndConfirm(
        {
          message: t("designEditor.pendingVisualStyles.agentMessage"),
          context: pendingVisualStylePrompt,
          submit: true,
          openSidebar: true,
        },
        { timeoutMs: 10_000 },
      );
      if (session.cancelled) return;
      if (Date.now() >= hardDeadline) {
        cancelPendingStructureVerification("conflict");
        reportStructureConflict();
        return;
      }
      if (!delivery.delivered) {
        cancelPendingStructureVerification();
        toast.add({
          type: "error",
          title: t("designEditor.pendingVisualStyles.agentHandoffFailedToast"),
        });
        return;
      }

      const screenIds = Array.from(
        new Set(structureEdits.map((edit) => edit.screenId)),
      );
      setPendingStructureVerificationStatus("awaiting-source");
      if (delivery.target === "local") setActiveLeftPanel("agent");
      toast.add({
        type: "success",
        title: t("designEditor.pendingVisualStyles.sentToast"),
      });

      let nextSourcePollAt = 0;
      let verificationRuntimeMounted = false;
      let observedVersionHashes = session.sources.map(
        (source) => source.baselineVersionHash,
      );
      while (!session.cancelled && Date.now() < hardDeadline) {
        const runtimeRequestId = session.requestId;
        const runtimeSnapshots =
          pendingStructureVerificationSnapshotsRef.current.get(
            runtimeRequestId,
          ) ?? {};
        if (verificationRuntimeMounted && session.edits.length > 0) {
          const runtimeResult = partitionPendingStructuresRuntime(
            runtimeSnapshots,
            session.edits,
          );
          if (!runtimeResult.verified.length) {
            const verification = session.edits
              .map((edit) => {
                const snapshot = runtimeSnapshots[edit.screenId];
                return snapshot
                  ? verifyPendingStructuresRuntime(
                      { [edit.screenId]: snapshot },
                      pendingLiveStructureEditsFromEdit(edit),
                    )
                  : undefined;
              })
              .find((result) => result && !result.ok);
            lastRuntimeFailure = verification?.failure;
          }
          if (runtimeResult.verified.length > 0) {
            session.edits = runtimeResult.remaining;
            const verifiedSet = new Set(runtimeResult.verified);
            pendingLiveNonStyleEditsRef.current =
              pendingLiveNonStyleEditsRef.current.filter(
                (edit) => edit.kind !== "structure" || !verifiedSet.has(edit),
              );
            setPendingLiveNonStyleEdits((current) =>
              current.filter(
                (edit) => edit.kind !== "structure" || !verifiedSet.has(edit),
              ),
            );
            const structureAcks = runtimeResult.verified.flatMap((edit) =>
              pendingLiveStructureEditsFromEdit(edit)
                .filter((member) => Boolean(member.requestId))
                .map((member) => ({
                  screenId: member.screenId,
                  requestId: member.requestId!,
                  applied: true,
                })),
            );
            if (structureAcks.length > 0) {
              setPendingStructureAckRequest({
                requestId: Date.now() + Math.random(),
                acks: structureAcks,
              });
            }
          }
          if (session.edits.length === 0) {
            if (includedVisualEditIds.length > 0) {
              finalizeWithoutStructureVerification();
            }
            toast.add({
              type: "success",
              title: t("designEditor.pendingVisualStyles.verifiedToast"),
            });
            return;
          }
        }

        if (Date.now() >= nextSourcePollAt) {
          nextSourcePollAt = Date.now() + PENDING_STRUCTURE_SOURCE_POLL_MS;
          try {
            const currentVersions = await readWithHardDeadline(
              Promise.all(
                session.sources.map(async (source) => {
                  const result = (await callAction(
                    "read-local-file",
                    {
                      designId: id,
                      connectionId: source.connectionId,
                      path: source.path,
                    },
                    { method: "GET", signal: session.abortController.signal },
                  )) as { versionHash?: string } | undefined;
                  return result?.versionHash;
                }),
              ),
            );
            if (currentVersions === sourceReadDeadline) break;
            if (session.cancelled) return;
            const versionChanged = currentVersions.some(
              (versionHash, index) =>
                Boolean(versionHash) &&
                versionHash !== observedVersionHashes[index],
            );
            if (versionChanged) {
              observedVersionHashes = currentVersions.map(
                (versionHash, index) =>
                  versionHash ?? observedVersionHashes[index]!,
              );
              if (!verificationRuntimeMounted) {
                verificationRuntimeMounted = true;
              }
              pendingStructureVerificationSnapshotsRef.current.delete(
                session.requestId,
              );
              pendingStructureVerificationRevisionRef.current += 1;
              session.requestId =
                pendingStructureVerificationRevisionRef.current;
              pendingStructureVerificationSnapshotsRef.current.set(
                session.requestId,
                {},
              );
              setRuntimeStructureVerificationRequest({
                requestId: session.requestId,
                screenIds,
              });
              setPendingStructureVerificationStatus("awaiting-runtime");
            }
            // coercion-ok: moved verbatim; a failed optional probe here is indistinguishable from "not applicable" by design.
          } catch {
            if (session.cancelled) return;
            // A transient bridge read must not discard the still-undoable
            // preview. Keep polling until the bounded deadline.
          }
        }
        await new Promise((resolve) =>
          window.setTimeout(resolve, PENDING_STRUCTURE_RUNTIME_POLL_MS),
        );
      }
      if (session.cancelled) return;
      cancelPendingStructureVerification("conflict");
      reportStructureConflict();
    } catch (error) {
      if (session.cancelled) return;
      console.error(
        "[DesignEditor] pending structure verification failed:",
        error,
      );
      cancelPendingStructureVerification("conflict");
      toast.add({
        type: "error",
        title: t("designEditor.pendingVisualStyles.sourceCheckFailedToast"),
        description: actionErrorDetail(error),
      });
    }
  } finally {
    pendingAgentHandoffBusyRef.current = false;
    setPendingAgentHandoffBusy(false);
  }
}
