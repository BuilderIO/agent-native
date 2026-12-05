import {
  callAction,
  useActionMutation,
  useChangeVersion,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { Button, IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { Input } from "@agent-native/toolkit/ui/base-ui/input";
import {
  Popover,
  PopoverPopup,
} from "@agent-native/toolkit/ui/base-ui/popover";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import {
  Tooltip,
  TooltipPopup,
  TooltipProvider,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import {
  isNodeRewriteProposal,
  type NodeHtmlPreviewBridgeMessage,
  type NodeRewriteProposal,
  type NodeRewriteTarget,
} from "@shared/node-rewrite";
import {
  SOURCE_EQUIVALENT_SELECTOR_PREFIX,
  resolveSourceEquivalentSelector,
} from "@shared/source-equivalent-selector";
import {
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconRefresh,
  IconX,
} from "@tabler/icons-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { sendToDesignAgentChatAndConfirm } from "@/lib/agent-chat";
import {
  formatNodeRepromptSubmission,
  NODE_REPROMPT_PREVIEW_FAILED_EVENT,
  NODE_REPROMPT_PRESENTED_EVENT,
  NODE_REPROMPT_RESOLVED_EVENT,
} from "@/lib/node-reprompt";

import type {
  IframeNodeHtmlPreviewAppliedPayload,
  IframeNodeHtmlPreviewFailedPayload,
} from "../design/design-canvas/iframe-events";

interface NodeRewriteProposalProps {
  designId: string;
  fileId: string;
  canvasSelector: string;
  active?: boolean;
  proposalSnapshot?: NodeRewriteProposal | null;
}

function escapeSelectorValue(value: string): string {
  const escape = globalThis.CSS?.escape;
  return escape ? escape(value) : value.replace(/[^a-zA-Z0-9_-]/g, "\\$&");
}

function findProposalElement(
  iframe: HTMLIFrameElement,
  proposalId: string,
  target: NodeRewriteTarget,
): Element | null {
  try {
    const document = iframe.contentDocument;
    if (!document) return null;
    const marked = document.querySelector(
      `[data-agent-native-node-rewrite-proposal="${escapeSelectorValue(proposalId)}"]`,
    );
    if (marked) return marked;
    let nodeMatches: Element[] = [];
    if (target.nodeId) {
      const id = escapeSelectorValue(target.nodeId);
      nodeMatches = Array.from(
        document.querySelectorAll(
          `[data-agent-native-node-id="${id}"],[data-code-layer-id="${id}"],[data-layer-id="${id}"],[data-builder-id="${id}"],[data-loc="${id}"],#${id}`,
        ),
      );
      if (nodeMatches.length === 1) return nodeMatches[0] ?? null;
    }
    if (
      nodeMatches.length > 1 &&
      target.selector?.startsWith(SOURCE_EQUIVALENT_SELECTOR_PREFIX)
    ) {
      const bySourceSelector = resolveSourceEquivalentSelector(
        document,
        target.selector,
      );
      return bySourceSelector && nodeMatches.includes(bySourceSelector)
        ? bySourceSelector
        : null;
    }
    if (nodeMatches.length > 1 && target.selector) {
      const matchingTargets = Array.from(
        document.querySelectorAll(target.selector),
      ).filter((element) => nodeMatches.includes(element));
      return matchingTargets.length === 1 ? (matchingTargets[0] ?? null) : null;
    }
    if (target.selector?.startsWith(SOURCE_EQUIVALENT_SELECTOR_PREFIX)) {
      return resolveSourceEquivalentSelector(document, target.selector);
    }
    if (target.selector) {
      return resolveSourceEquivalentSelector(document, target.selector);
    }
    return null;
  } catch {
    return null;
  }
}

interface ProposalAnchor {
  centerX: number;
  top: number;
  bottom: number;
}

const PROPOSAL_POPOVER_GAP = 8;
const PROPOSAL_POPOVER_MARGIN = 12;
const PROPOSAL_POPOVER_WIDTH = 320;

export function proposalAnchor(
  canvas: HTMLElement,
  proposal: NodeRewriteProposal,
): ProposalAnchor | null {
  const iframe = canvas.querySelector<HTMLIFrameElement>(
    "iframe[data-design-preview-iframe]",
  );
  if (!iframe) return null;
  const iframeRect = iframe.getBoundingClientRect();
  const element = findProposalElement(
    iframe,
    proposal.proposalId,
    proposal.resolvedTarget,
  );
  if (!element) {
    return {
      centerX: iframeRect.left + iframeRect.width / 2,
      top: iframeRect.top + 16,
      bottom: iframeRect.top + 16,
    };
  }
  const rect = element.getBoundingClientRect();
  const scaleX = iframeRect.width / Math.max(1, iframe.clientWidth);
  const scaleY = iframeRect.height / Math.max(1, iframe.clientHeight);
  return {
    centerX: iframeRect.left + (rect.left + rect.width / 2) * scaleX,
    top: iframeRect.top + rect.top * scaleY,
    bottom: iframeRect.top + (rect.top + rect.height) * scaleY,
  };
}

export function NodeRewriteProposal({
  designId,
  fileId,
  canvasSelector,
  active = true,
  proposalSnapshot,
}: NodeRewriteProposalProps) {
  const t = useT();
  const appStateVersion = useChangeVersion("app-state");
  const resolveMutation = useActionMutation("resolve-node-rewrite");
  const [proposal, setProposal] = useState<NodeRewriteProposal | null>(null);
  const proposalRef = useRef(proposal);
  proposalRef.current = proposal;
  const [chosenIndex, setChosenIndex] = useState(0);
  const [previewReadyProposalId, setPreviewReadyProposalId] = useState<
    string | null
  >(null);
  const [previewFailedProposalId, setPreviewFailedProposalId] = useState<
    string | null
  >(null);
  const [refinement, setRefinement] = useState("");
  const [refining, setRefining] = useState(false);
  const [layoutTick, setLayoutTick] = useState(0);
  const getCanvas = useCallback(
    () => document.querySelector<HTMLElement>(canvasSelector), // i18n-ignore DOM query
    [canvasSelector],
  );

  const postToPreview = useCallback(
    (message: NodeHtmlPreviewBridgeMessage) => {
      const iframe = getCanvas()?.querySelector<HTMLIFrameElement>(
        "iframe[data-design-preview-iframe]",
      );
      if (!iframe?.contentWindow) return false;
      iframe.contentWindow.postMessage(message, "*");
      return true;
    },
    [getCanvas],
  );

  const restorePreview = useCallback(
    (current: NodeRewriteProposal) => {
      postToPreview({
        type: "node-html-preview",
        proposalId: current.proposalId,
        target: current.target,
        operation: "restore",
      });
    },
    [postToPreview],
  );

  const syncProposal = useCallback(
    (value: unknown) => {
      if (
        isNodeRewriteProposal(value) &&
        value.designId === designId &&
        value.fileId === fileId
      ) {
        const previous = proposalRef.current;
        if (previous?.proposalId !== value.proposalId) {
          setPreviewReadyProposalId(null);
          setPreviewFailedProposalId(null);
        }
        if (
          previous?.proposalId === value.proposalId &&
          previous.chosenIndex === value.chosenIndex &&
          previous.variants[value.chosenIndex]?.html ===
            value.variants[value.chosenIndex]?.html
        ) {
          return;
        }
        setProposal(value);
        setChosenIndex(
          Math.min(value.variants.length - 1, Math.max(0, value.chosenIndex)),
        );
        return;
      }
      const previous = proposalRef.current;
      if (previous) {
        restorePreview(previous);
        window.dispatchEvent(
          new CustomEvent(NODE_REPROMPT_RESOLVED_EVENT, {
            detail: { repromptId: previous.repromptId, fileId },
          }),
        );
      }
      setProposal(null);
    },
    [designId, fileId, restorePreview],
  );

  useEffect(() => {
    if (!active) return;
    if (proposalSnapshot !== undefined) {
      syncProposal(proposalSnapshot);
    }
  }, [active, appStateVersion, proposalSnapshot, syncProposal]);

  useEffect(() => {
    if (!active || !proposal) return;
    const canvas = getCanvas();
    const iframe = canvas?.querySelector<HTMLIFrameElement>(
      "iframe[data-design-preview-iframe]",
    );
    if (!iframe?.contentWindow) return;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as
        | IframeNodeHtmlPreviewAppliedPayload
        | IframeNodeHtmlPreviewFailedPayload
        | undefined;
      if (
        event.source !== iframe.contentWindow ||
        (data?.type !== "agent-native:node-html-preview-applied" &&
          data?.type !== "agent-native:node-html-preview-failed") ||
        data.proposalId !== proposal.proposalId
      ) {
        return;
      }
      if (data.type === "agent-native:node-html-preview-failed") {
        const reason =
          data.reason === "target-unresolved" ||
          data.reason === "preview-invalid" ||
          data.reason === "preview-replacement-failed"
            ? data.reason
            : "unknown";
        setPreviewFailedProposalId(proposal.proposalId);
        window.dispatchEvent(
          new CustomEvent(NODE_REPROMPT_PREVIEW_FAILED_EVENT, {
            detail: {
              repromptId: proposal.repromptId,
              fileId,
              reason,
            },
          }),
        );
        return;
      }
      setPreviewReadyProposalId(proposal.proposalId);
      setPreviewFailedProposalId(null);
      setLayoutTick((value) => value + 1);
      window.dispatchEvent(
        new CustomEvent(NODE_REPROMPT_PRESENTED_EVENT, {
          detail: { repromptId: proposal.repromptId, fileId },
        }),
      );
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [active, fileId, getCanvas, proposal]);

  useEffect(() => {
    if (!active || !proposal) return;
    const variant = proposal.variants[chosenIndex];
    if (!variant) return;
    let cancelled = false;
    let retryFrame: number | null = null;
    let retryCount = 0;
    const sendPreview = () => {
      if (cancelled) return;
      const sent = postToPreview({
        type: "node-html-preview",
        proposalId: proposal.proposalId,
        target: proposal.target,
        html: variant.html,
        operation: "preview",
      });
      if (!sent && retryCount < 120) {
        retryCount += 1;
        retryFrame = window.requestAnimationFrame(sendPreview);
      }
    };
    sendPreview();
    const frame = window.requestAnimationFrame(() =>
      setLayoutTick((value) => value + 1),
    );
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
      if (retryFrame !== null) window.cancelAnimationFrame(retryFrame);
    };
  }, [active, chosenIndex, postToPreview, proposal]);

  useEffect(() => {
    if (!active || !proposal) return;
    const canvas = getCanvas();
    if (!canvas) return;
    const bump = () => setLayoutTick((value) => value + 1);
    const observer = new ResizeObserver(bump);
    observer.observe(canvas);
    const iframe = canvas.querySelector<HTMLIFrameElement>(
      "iframe[data-design-preview-iframe]",
    );
    if (iframe) observer.observe(iframe);
    window.addEventListener("resize", bump);
    window.addEventListener("scroll", bump, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", bump);
      window.removeEventListener("scroll", bump, true);
    };
  }, [active, getCanvas, proposal]);

  const chooseVariant = useCallback(
    (index: number) => {
      if (!proposal || index === chosenIndex) return;
      setChosenIndex(index);
    },
    [chosenIndex, proposal],
  );

  const resolve = useCallback(
    async (resolution: "accept" | "reject") => {
      if (!proposal || refining || resolveMutation.isPending) return;
      if (resolution === "reject") restorePreview(proposal);
      try {
        await resolveMutation.mutateAsync({
          proposalId: proposal.proposalId,
          resolution,
          ...(resolution === "accept" ? { variantIndex: chosenIndex } : {}),
        });
        window.dispatchEvent(
          new CustomEvent(NODE_REPROMPT_RESOLVED_EVENT, {
            detail: { repromptId: proposal.repromptId, fileId },
          }),
        );
        setProposal(null);
      } catch (error) {
        if (resolution === "reject") {
          const variant = proposal.variants[chosenIndex];
          if (variant) {
            postToPreview({
              type: "node-html-preview",
              proposalId: proposal.proposalId,
              target: proposal.target,
              html: variant.html,
              operation: "preview",
            });
          }
        }
        toast.add({
          type: "error",
          title:
            error instanceof Error && error.message
              ? error.message
              : t("designEditor.nodeRewrite.resolveFailed"),
        });
      }
    },
    [
      chosenIndex,
      fileId,
      postToPreview,
      proposal,
      refining,
      resolveMutation,
      restorePreview,
      t,
    ],
  );

  const submitRefinement = useCallback(async () => {
    const instruction = refinement;
    if (
      !proposal ||
      !instruction.trim() ||
      refining ||
      resolveMutation.isPending
    )
      return;
    const repromptId = crypto.randomUUID();
    const pending = {
      repromptId,
      designId,
      fileId,
      target: proposal.target,
      baseVersionHash: proposal.baseVersionHash,
      instruction,
      createdAt: new Date().toISOString(),
      priorProposalId: proposal.proposalId,
      priorRepromptId: proposal.repromptId,
    };
    setRefining(true);
    try {
      await callAction("begin-node-rewrite-request", pending);
      const submission = formatNodeRepromptSubmission({
        ...pending,
        priorProposalId: proposal.proposalId,
        subtreeHtml: proposal.variants[chosenIndex]?.html,
      });
      const delivery = await sendToDesignAgentChatAndConfirm(
        {
          ...submission,
          submit: true,
          openSidebar: true,
        },
        { timeoutMs: 10_000 },
      );
      if (!delivery.delivered) {
        throw new Error(delivery.reason ?? "Reprompt was not delivered.");
      }
      setRefinement("");
      toast.add({
        type: "success",
        title: t("designEditor.nodeRewrite.refinementSent"),
      });
    } catch (error) {
      await callAction("cancel-node-rewrite-request", {
        designId,
        fileId,
        repromptId,
      }).catch(() => {});
      toast.add({
        type: "error",
        title:
          error instanceof Error && error.message
            ? error.message
            : t("designEditor.nodeRewrite.refinementFailed"),
      });
    } finally {
      setRefining(false);
    }
  }, [
    chosenIndex,
    designId,
    fileId,
    proposal,
    refinement,
    refining,
    resolveMutation.isPending,
    t,
  ]);

  if (!active || !proposal) {
    return null;
  }
  void layoutTick;
  const rewriteAnchor = {
    getBoundingClientRect: () => {
      const canvas = getCanvas();
      const anchor = canvas ? proposalAnchor(canvas, proposal) : null;
      if (!anchor) {
        return new DOMRect(window.innerWidth / 2, window.innerHeight / 2, 0, 0);
      }
      return new DOMRect(
        anchor.centerX,
        anchor.top,
        0,
        Math.max(0, anchor.bottom - anchor.top),
      );
    },
  };
  const busy = resolveMutation.isPending || refining;
  const previewUnavailable = previewFailedProposalId === proposal.proposalId;

  return (
    <Popover open>
      <PopoverPopup
        anchor={rewriteAnchor}
        side="bottom"
        align="center"
        sideOffset={PROPOSAL_POPOVER_GAP}
        collisionPadding={PROPOSAL_POPOVER_MARGIN}
        width={PROPOSAL_POPOVER_WIDTH}
        initialFocus={false}
        finalFocus={false}
        data-node-rewrite-proposal={proposal.proposalId}
      >
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <Text as="p" textStyle="label-strong">
              {t("designEditor.nodeRewrite.previewTitle")}
            </Text>
            <Text
              as="p"
              textStyle="caption"
              color="gray"
              className="line-clamp-2"
            >
              {proposal.variants[chosenIndex]?.summary}
            </Text>
          </div>
          {proposal.variants.length > 1 ? (
            <TooltipProvider delay={300}>
              <div
                className="flex shrink-0 items-center gap-0.5"
                aria-label={t("designEditor.nodeRewrite.variants")}
              >
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <IconButton
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={busy || chosenIndex === 0}
                        onClick={() => chooseVariant(chosenIndex - 1)}
                        aria-label={t(
                          "designEditor.nodeRewrite.previousCandidate",
                        )}
                        color="gray"
                      />
                    }
                  >
                    <IconChevronLeft className="rtl:rotate-180" />
                  </TooltipTrigger>
                  <TooltipPopup side="top">
                    {t("designEditor.nodeRewrite.previousCandidate")}
                  </TooltipPopup>
                </Tooltip>
                <Text
                  textStyle="label-small"
                  color="gray"
                  align="center"
                  className="min-w-12 tabular-nums"
                >
                  {t("designEditor.nodeRewrite.candidatePosition", {
                    current: chosenIndex + 1,
                    total: proposal.variants.length,
                  })}
                </Text>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <IconButton
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={
                          busy || chosenIndex === proposal.variants.length - 1
                        }
                        onClick={() => chooseVariant(chosenIndex + 1)}
                        aria-label={t("designEditor.nodeRewrite.nextCandidate")}
                        color="gray"
                      />
                    }
                  >
                    <IconChevronRight className="rtl:rotate-180" />
                  </TooltipTrigger>
                  <TooltipPopup side="top">
                    {t("designEditor.nodeRewrite.nextCandidate")}
                  </TooltipPopup>
                </Tooltip>
              </div>
            </TooltipProvider>
          ) : null}
        </div>

        <div className="mt-3 flex items-center gap-1.5">
          <Input
            size="sm"
            value={refinement}
            onChange={(event) => setRefinement(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && refinement.trim()) {
                event.preventDefault();
                void submitRefinement();
              }
            }}
            disabled={busy || previewUnavailable}
            placeholder={t("designEditor.nodeRewrite.refinePlaceholder")}
            className="min-w-0 flex-1"
          />
          <IconButton
            type="button"
            variant="outline"
            className="shrink-0"
            loading={refining}
            disabled={!refinement.trim() || busy || previewUnavailable}
            onClick={() => void submitRefinement()}
            aria-label={t("designEditor.nodeRewrite.refine")}
            color="gray"
          >
            <IconRefresh />
          </IconButton>
        </div>

        <div className="mt-2.5 flex items-center justify-end gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => void resolve("reject")}
            color="gray"
          >
            <IconX />
            {t("designEditor.nodeRewrite.reject")}
          </Button>
          <Button
            type="button"
            size="sm"
            loading={resolveMutation.isPending}
            disabled={busy || previewUnavailable}
            onClick={() => void resolve("accept")}
          >
            <IconCheck />
            {t("designEditor.nodeRewrite.accept")}
          </Button>
        </div>
      </PopoverPopup>
    </Popover>
  );
}
