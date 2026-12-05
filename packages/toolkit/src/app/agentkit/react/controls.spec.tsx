import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@assistant-ui/react", () => ({
  ComposerPrimitive: {
    Root: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
      <div {...props}>{children}</div>
    ),
  },
}));

const sonner = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: sonner }));

import { AgentComposerFrame } from "../../../composer/AgentComposerFrame.js";
import { setAgentKitControlsRoute } from "../../../design-system/agentkit-controls-route.js";
import { defineDesignSystem } from "../../../design-system/definition.js";
import { ToolkitProvider } from "../../../provider.js";
import { toast as baseUiToast } from "../../../ui/base-ui/toast.js";
import { Skeleton as LegacySkeleton } from "../../../ui/skeleton.js";
import { Spinner as LegacySpinner } from "../../../ui/spinner.js";
import { Skeleton, Spinner, toast } from "./controls.js";

const baseUi = defineDesignSystem({ agentKit: { controls: "base-ui" } });

afterEach(() => {
  setAgentKitControlsRoute(undefined);
  vi.restoreAllMocks();
  sonner.success.mockReset();
  sonner.error.mockReset();
});

describe("AgentKit controls, default mode", () => {
  it("renders the legacy Skeleton and Spinner markup", () => {
    expect(
      renderToStaticMarkup(<Skeleton className="h-4 w-3/5" data-x="1" />),
    ).toBe(
      renderToStaticMarkup(<LegacySkeleton className="h-4 w-3/5" data-x="1" />),
    );
    expect(
      renderToStaticMarkup(<Spinner className="size-3" aria-hidden="true" />),
    ).toBe(
      renderToStaticMarkup(
        <LegacySpinner className="size-3" aria-hidden="true" />,
      ),
    );
  });

  it("leaves the composer root unmarked", () => {
    const html = renderToStaticMarkup(
      <AgentComposerFrame>
        <span>Composer</span>
      </AgentComposerFrame>,
    );
    expect(html).not.toContain("data-agentkit-controls");
  });

  it("sends toasts to sonner", () => {
    toast.error("Saving failed");
    toast.success("Copied", { description: "Done", duration: 1800 });
    expect(sonner.error).toHaveBeenCalledWith("Saving failed");
    expect(sonner.success).toHaveBeenCalledWith("Copied", {
      description: "Done",
      duration: 1800,
    });
  });
});

describe("AgentKit controls, base-ui mode", () => {
  it("marks the composer root and draws Base UI parts", () => {
    const html = renderToStaticMarkup(
      <ToolkitProvider designSystem={baseUi}>
        <AgentComposerFrame>
          <Skeleton className="h-4" />
          <Spinner aria-label="Working" />
        </AgentComposerFrame>
      </ToolkitProvider>,
    );
    expect(html).toContain('data-agentkit-controls="base-ui"');
    expect(html).toContain('class="h-4 skeleton"');
    expect(html).toContain('class="spinner"');
    expect(html).not.toContain("skeleton-shimmer");
  });

  it("raises toasts through the Base UI toast", () => {
    setAgentKitControlsRoute("base-ui");
    const add = vi.spyOn(baseUiToast, "add").mockReturnValue("id");
    toast.error("Saving failed", { id: "save" });
    expect(add).toHaveBeenCalledWith({
      type: "error",
      title: "Saving failed",
      id: "save",
    });
    expect(sonner.error).not.toHaveBeenCalled();
  });
});
