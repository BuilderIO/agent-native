// @vitest-environment happy-dom

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Toaster } from "./sonner.js";

// The design system's toast part styles these classes globally; a sonner
// toast carrying one is pinned top and bottom and collapses to its padding.
const DESIGN_SYSTEM_TOAST_CLASSES = [
  "toast",
  "toast-viewport",
  "toast-portal",
  "toast-content",
  "toast-title",
  "toast-description",
  "toast-action",
];

describe("Toaster", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      toast.dismiss();
      root.unmount();
    });
    container.remove();
  });

  it("keeps sonner toasts out of the design-system toast part selectors", async () => {
    await act(async () => {
      root.render(<Toaster />);
    });
    await act(async () => {
      toast.success("Recording saved", {
        description: "Link copied",
        action: { label: "Copy link", onClick: () => {} },
      });
    });

    const nodes = await vi.waitFor(() => {
      const toastNode = document.querySelector("[data-sonner-toast]");
      const toasterNode = document.querySelector("[data-sonner-toaster]");
      if (!toastNode || !toasterNode) throw new Error("toast not rendered");
      return [toastNode, toasterNode];
    });
    for (const node of nodes) {
      for (const className of DESIGN_SYSTEM_TOAST_CLASSES) {
        expect(node.classList.contains(className)).toBe(false);
      }
    }
  });
});
