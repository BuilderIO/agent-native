import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { setAgentKitControlsRoute } from "../../../design-system/agentkit-controls-route.js";
import { toast as baseUiToast } from "../../../ui/base-ui/toast.js";
import { Skeleton, Spinner, toast } from "./controls.js";

const sonner = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock("sonner", () => ({ toast: sonner }));

// oracle-change: Loading parts always use Base UI, so the composer no longer carries a root opt-in marker.
describe("AgentKit loading controls", () => {
  afterEach(() => {
    setAgentKitControlsRoute(undefined);
    sonner.error.mockReset();
    vi.restoreAllMocks();
  });

  it("renders Base UI loading parts without a provider", () => {
    const html = renderToStaticMarkup(
      <>
        <Skeleton className="h-4" />
        <Spinner label="Working" />
      </>,
    );
    expect(html).toContain('class="h-4 skeleton"');
    expect(html).toContain('class="spinner"');
    expect(html).toContain('aria-label="Working"');
  });

  it("raises AgentKit toasts through the host's existing Sonner toaster", () => {
    toast.error("Saving failed", { id: "save" });
    expect(sonner.error).toHaveBeenCalledExactlyOnceWith("Saving failed", {
      id: "save",
    });
  });

  it("raises AgentKit toasts through Base UI in an opted-in host", () => {
    setAgentKitControlsRoute("base-ui");
    const add = vi.spyOn(baseUiToast, "add").mockReturnValue("id");
    toast.error("Saving failed", { id: "save" });
    expect(add).toHaveBeenCalledExactlyOnceWith({
      type: "error",
      title: "Saving failed",
      id: "save",
    });
    expect(sonner.error).not.toHaveBeenCalled();
  });
});
