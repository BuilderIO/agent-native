// @vitest-environment happy-dom

import type { NodeRewriteProposal as NodeRewriteProposalState } from "@shared/node-rewrite";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { NODE_REPROMPT_PREVIEW_FAILED_EVENT } from "@/lib/node-reprompt";

const mocks = vi.hoisted(() => ({
  callAction: vi.fn().mockResolvedValue({ cancelled: true }),
  setClientAppState: vi.fn().mockResolvedValue(undefined),
  sendToAgent: vi.fn(),
}));

vi.mock("@agent-native/core/client/hooks", () => ({
  callAction: mocks.callAction,
  setClientAppState: mocks.setClientAppState,
  useActionMutation: () => ({
    isPending: false,
    mutateAsync: vi.fn().mockResolvedValue(undefined),
  }),
  useChangeVersion: () => 0,
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, values?: Record<string, number>) =>
    key === "designEditor.nodeRewrite.candidatePosition"
      ? `${values?.current} of ${values?.total}`
      : key,
}));

vi.mock("@/lib/agent-chat", () => ({
  sendToDesignAgentChatAndConfirm: mocks.sendToAgent,
}));

import { NodeRewriteProposal, proposalAnchor } from "./NodeRewriteProposal";

class ResizeObserverMock {
  observe() {}
  disconnect() {}
}

function rect(
  left: number,
  top: number,
  width: number,
  height: number,
): DOMRect {
  return {
    x: left,
    y: top,
    left,
    top,
    right: left + width,
    bottom: top + height,
    width,
    height,
    toJSON: () => ({}),
  } as DOMRect;
}

// oracle-change(templates/design/app/components/visual-editor/NodeRewriteProposal.spec.tsx): placeNodeRewritePopover is deleted; Base UI Popover owns flipping and edge clamping.
describe("NodeRewriteProposal overview positioning", () => {
  let transformedCanvas: HTMLDivElement;
  let componentRoot: HTMLDivElement;
  let iframe: HTMLIFrameElement;
  let root: Root;
  let proposalSnapshot: NodeRewriteProposalState;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("ResizeObserver", ResizeObserverMock);
    mocks.callAction.mockClear();
    mocks.setClientAppState.mockClear();
    mocks.sendToAgent.mockReset();
    proposalSnapshot = {
      proposalId: "proposal-1",
      repromptId: "reprompt-1",
      designId: "design-1",
      fileId: "screen-1",
      filename: "screen-1.html",
      baseVersionHash: "hash-1",
      target: { nodeId: "hero" },
      resolvedTarget: { nodeId: "hero", selector: "[data-hero]" },
      variants: [
        { html: "<section>First hero</section>", summary: "First hero" },
        { html: "<section>Second hero</section>", summary: "Second hero" },
        { html: "<section>Third hero</section>", summary: "Third hero" },
      ],
      chosenIndex: 0,
      createdAt: "2026-07-16T00:00:00.000Z",
    };

    transformedCanvas = document.createElement("div");
    transformedCanvas.className = "proposal-test-canvas";
    transformedCanvas.style.transform = "scale(0.2152)";
    transformedCanvas.style.overflow = "hidden";
    transformedCanvas.getBoundingClientRect = () => rect(40, 50, 600, 400);

    iframe = document.createElement("iframe");
    iframe.setAttribute("data-design-preview-iframe", "");
    iframe.getBoundingClientRect = () => rect(80, 90, 500, 300);
    transformedCanvas.appendChild(iframe);
    document.body.appendChild(transformedCanvas);
    const proposalElement = iframe.contentDocument!.createElement("section");
    proposalElement.setAttribute(
      "data-agent-native-node-rewrite-proposal",
      "proposal-1",
    );
    proposalElement.getBoundingClientRect = () => rect(20, 30, 200, 100);
    iframe.contentDocument!.body.appendChild(proposalElement);

    componentRoot = document.createElement("div");
    transformedCanvas.appendChild(componentRoot);
    root = createRoot(componentRoot);
  });

  afterEach(() => {
    if (root) act(() => root.unmount());
    transformedCanvas.remove();
    vi.unstubAllGlobals();
  });

  it("portals proposal chrome outside the transformed and clipped overview canvas", async () => {
    await act(async () => {
      root.render(
        <NodeRewriteProposal
          designId="design-1"
          fileId="screen-1"
          canvasSelector=".proposal-test-canvas"
          proposalSnapshot={proposalSnapshot}
        />,
      );
    });

    const proposalBeforePreview = document.querySelector<HTMLElement>(
      '[data-node-rewrite-proposal="proposal-1"]',
    );
    expect(proposalBeforePreview).not.toBeNull();

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent("message", {
          source: iframe.contentWindow,
          data: {
            type: "agent-native:node-html-preview-applied",
            proposalId: "proposal-1",
          },
        }),
      );
    });

    const proposal = document.querySelector<HTMLElement>(
      '[data-node-rewrite-proposal="proposal-1"]',
    );
    expect(proposal).not.toBeNull();
    // oracle-change: the Popover portals into a positioner, not straight into body.
    expect(document.body.contains(proposal)).toBe(true);
    expect(transformedCanvas.contains(proposal)).toBe(false);
    expect(proposal?.textContent).toContain("1 of 3");

    const next = proposal?.querySelector<HTMLButtonElement>(
      '[aria-label="designEditor.nodeRewrite.nextCandidate"]',
    );
    await act(async () => next?.click());
    expect(proposal?.textContent).toContain("2 of 3");
    expect(proposal?.textContent).toContain("Second hero");
    expect(mocks.setClientAppState).not.toHaveBeenCalled();
  });

  it("relays a matching preview failure and disables accepting an unapplied proposal", async () => {
    const onPreviewFailed = vi.fn();
    window.addEventListener(
      NODE_REPROMPT_PREVIEW_FAILED_EVENT,
      onPreviewFailed,
    );

    try {
      await act(async () => {
        root.render(
          <NodeRewriteProposal
            designId="design-1"
            fileId="screen-1"
            canvasSelector=".proposal-test-canvas"
            proposalSnapshot={proposalSnapshot}
          />,
        );
      });

      for (const [source, proposalId] of [
        [window, "proposal-1"],
        [iframe.contentWindow, "another-proposal"],
      ] as const) {
        await act(async () => {
          window.dispatchEvent(
            new MessageEvent("message", {
              source,
              data: {
                type: "agent-native:node-html-preview-failed",
                proposalId,
                reason: "target-unresolved",
              },
            }),
          );
        });
      }
      expect(onPreviewFailed).not.toHaveBeenCalled();

      await act(async () => {
        window.dispatchEvent(
          new MessageEvent("message", {
            source: iframe.contentWindow,
            data: {
              type: "agent-native:node-html-preview-failed",
              proposalId: "proposal-1",
              reason: "target-unresolved",
            },
          }),
        );
      });

      expect(onPreviewFailed).toHaveBeenCalledTimes(1);
      expect(onPreviewFailed.mock.calls[0]?.[0]).toMatchObject({
        detail: {
          repromptId: "reprompt-1",
          fileId: "screen-1",
          reason: "target-unresolved",
        },
      });
      await act(async () => {
        window.dispatchEvent(
          new MessageEvent("message", {
            source: iframe.contentWindow,
            data: {
              type: "agent-native:node-html-preview-failed",
              proposalId: "proposal-1",
              reason: "future-bridge-reason",
            },
          }),
        );
      });
      expect(onPreviewFailed.mock.calls[1]?.[0]).toMatchObject({
        detail: {
          repromptId: "reprompt-1",
          fileId: "screen-1",
          reason: "unknown",
        },
      });
      const buttons = Array.from(document.querySelectorAll("button"));
      expect(
        buttons.find((button) =>
          button.textContent?.includes("designEditor.nodeRewrite.accept"),
        )?.disabled,
      ).toBe(true);
      expect(
        buttons.find((button) =>
          button.textContent?.includes("designEditor.nodeRewrite.reject"),
        )?.disabled,
      ).toBe(false);
    } finally {
      window.removeEventListener(
        NODE_REPROMPT_PREVIEW_FAILED_EVENT,
        onPreviewFailed,
      );
    }
  });

  it("uses the saved instance selector for preview and restore messages", async () => {
    const target = {
      nodeId: "hero-code-layer",
      selector:
        "source-equivalent:v1:body > main:nth-of-type(1) > section:nth-of-type(2)",
    };
    proposalSnapshot = {
      ...proposalSnapshot,
      target,
      resolvedTarget: {
        nodeId: "hero-code-layer",
        selector: '[data-loc="shared-hero"]',
      },
    };
    const postMessage = vi
      .spyOn(iframe.contentWindow!, "postMessage")
      .mockImplementation(() => {});

    await act(async () => {
      root.render(
        <NodeRewriteProposal
          designId="design-1"
          fileId="screen-1"
          canvasSelector=".proposal-test-canvas"
          proposalSnapshot={proposalSnapshot}
        />,
      );
    });

    expect(postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "node-html-preview",
        operation: "preview",
        target,
      }),
      "*",
    );

    await act(async () => {
      root.render(
        <NodeRewriteProposal
          designId="design-1"
          fileId="screen-1"
          canvasSelector=".proposal-test-canvas"
          proposalSnapshot={null}
        />,
      );
    });

    expect(postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "node-html-preview",
        operation: "restore",
        target,
      }),
      "*",
    );
  });

  it("positions the proposal from a data-loc target when the preview marker is absent", async () => {
    iframe
      .contentDocument!.querySelector(
        '[data-agent-native-node-rewrite-proposal="proposal-1"]',
      )
      ?.remove();
    Object.defineProperty(iframe, "clientWidth", { value: 500 });
    Object.defineProperty(iframe, "clientHeight", { value: 300 });
    const target = iframe.contentDocument!.createElement("section");
    target.setAttribute("data-loc", "hero");
    target.getBoundingClientRect = () => rect(20, 30, 100, 40);
    iframe.contentDocument!.body.appendChild(target);
    proposalSnapshot = {
      ...proposalSnapshot,
      target: { nodeId: "hero" },
      resolvedTarget: { nodeId: "hero", selector: "[data-absent]" },
    };

    await act(async () => {
      root.render(
        <NodeRewriteProposal
          designId="design-1"
          fileId="screen-1"
          canvasSelector=".proposal-test-canvas"
          proposalSnapshot={proposalSnapshot}
        />,
      );
    });

    const proposal = document.querySelector<HTMLElement>(
      '[data-node-rewrite-proposal="proposal-1"]',
    );
    expect(proposal).not.toBeNull();
    // oracle-change: Base UI places the popover now; the test pins the anchor it is given.
    expect(proposalAnchor(transformedCanvas, proposalSnapshot)).toEqual({
      centerX: 150,
      top: 120,
      bottom: 160,
    });
  });

  it("uses a unique node ID when its saved source selector shifted to a sibling", async () => {
    iframe
      .contentDocument!.querySelector(
        '[data-agent-native-node-rewrite-proposal="proposal-1"]',
      )
      ?.remove();
    Object.defineProperty(iframe, "clientWidth", { value: 500 });
    Object.defineProperty(iframe, "clientHeight", { value: 300 });
    const main = iframe.contentDocument!.createElement("main");
    const target = iframe.contentDocument!.createElement("section");
    target.setAttribute("data-loc", "hero");
    target.getBoundingClientRect = () => rect(20, 30, 100, 40);
    const shiftedSibling = iframe.contentDocument!.createElement("section");
    shiftedSibling.getBoundingClientRect = () => rect(300, 150, 100, 50);
    main.append(target, shiftedSibling);
    iframe.contentDocument!.body.appendChild(main);
    proposalSnapshot = {
      ...proposalSnapshot,
      target: { nodeId: "hero" },
      resolvedTarget: {
        nodeId: "hero",
        selector:
          "source-equivalent:v1:body > main:nth-of-type(1) > section:nth-of-type(2)",
      },
    };

    await act(async () => {
      root.render(
        <NodeRewriteProposal
          designId="design-1"
          fileId="screen-1"
          canvasSelector=".proposal-test-canvas"
          proposalSnapshot={proposalSnapshot}
        />,
      );
    });

    const proposal = document.querySelector<HTMLElement>(
      '[data-node-rewrite-proposal="proposal-1"]',
    );
    expect(proposal).not.toBeNull();
    // oracle-change: Base UI places the popover now; the test pins the anchor it is given.
    expect(proposalAnchor(transformedCanvas, proposalSnapshot)).toEqual({
      centerX: 150,
      top: 120,
      bottom: 160,
    });
  });

  it("does not anchor to the first match when a data-loc target is ambiguous", async () => {
    iframe
      .contentDocument!.querySelector(
        '[data-agent-native-node-rewrite-proposal="proposal-1"]',
      )
      ?.remove();
    Object.defineProperty(iframe, "clientWidth", { value: 500 });
    Object.defineProperty(iframe, "clientHeight", { value: 300 });
    for (const [left, top] of [
      [20, 30],
      [300, 150],
    ] as const) {
      const target = iframe.contentDocument!.createElement("section");
      target.setAttribute("data-loc", "hero");
      target.getBoundingClientRect = () => rect(left, top, 100, 40);
      iframe.contentDocument!.body.appendChild(target);
    }
    proposalSnapshot = {
      ...proposalSnapshot,
      target: { nodeId: "hero" },
      resolvedTarget: { nodeId: "hero", selector: '[data-loc="hero"]' },
    };

    await act(async () => {
      root.render(
        <NodeRewriteProposal
          designId="design-1"
          fileId="screen-1"
          canvasSelector=".proposal-test-canvas"
          proposalSnapshot={proposalSnapshot}
        />,
      );
    });

    const proposal = document.querySelector<HTMLElement>(
      '[data-node-rewrite-proposal="proposal-1"]',
    );
    expect(proposal).not.toBeNull();
    // oracle-change: Base UI places the popover now; the test pins the anchor it is given.
    expect(proposalAnchor(transformedCanvas, proposalSnapshot)).toEqual({
      centerX: 330,
      top: 106,
      bottom: 106,
    });
  });

  it("does not erase a newer pending refinement when delivery fails", async () => {
    mocks.sendToAgent.mockResolvedValue({
      delivered: false,
      reason: "offline",
    });
    await act(async () => {
      root.render(
        <NodeRewriteProposal
          designId="design-1"
          fileId="screen-1"
          canvasSelector=".proposal-test-canvas"
          proposalSnapshot={proposalSnapshot}
        />,
      );
    });

    const input = document.querySelector<HTMLInputElement>(
      'input[placeholder="designEditor.nodeRewrite.refinePlaceholder"]',
    );
    await act(async () => {
      if (!input) return;
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )?.set?.call(input, "Make it warmer");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const refine = document.querySelector<HTMLButtonElement>(
      '[aria-label="designEditor.nodeRewrite.refine"]',
    );
    await act(async () => {
      refine?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mocks.callAction).toHaveBeenCalledWith(
      "begin-node-rewrite-request",
      expect.objectContaining({ instruction: "Make it warmer" }),
    );
    expect(mocks.callAction).toHaveBeenCalledWith(
      "cancel-node-rewrite-request",
      expect.objectContaining({
        designId: "design-1",
        fileId: "screen-1",
      }),
    );
  });

  it("shows review controls in the viewport while the target canvas is culled", async () => {
    await act(async () => {
      root.render(
        <NodeRewriteProposal
          designId="design-1"
          fileId="screen-1"
          canvasSelector=".culled-proposal-canvas"
          proposalSnapshot={proposalSnapshot}
        />,
      );
    });

    const proposal = document.querySelector<HTMLElement>(
      '[data-node-rewrite-proposal="proposal-1"]',
    );
    expect(proposal).not.toBeNull();
    // oracle-change: the Popover portals into a positioner, not straight into body.
    expect(document.body.contains(proposal)).toBe(true);
    expect(proposal?.textContent).toContain("1 of 3");
  });
});
