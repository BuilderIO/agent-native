// @vitest-environment happy-dom

import type { PendingChange } from "@shared/pending-changes";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BuildMenu } from "./BuildMenu";

const mocks = vi.hoisted(() => ({ toastError: vi.fn(), mutate: vi.fn() }));
const toastError = mocks.toastError;
vi.mock("sonner", () => ({
  toast: { error: mocks.toastError, success: vi.fn() },
}));
vi.mock("@agent-native/core/client/hooks", () => ({
  useActionMutation: () => ({ mutate: mocks.mutate, isPending: false }),
}));
vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

const change: PendingChange = {
  frameId: "f1",
  nodeId: "a",
  anchor: { file: "src/Card.tsx", line: 4, column: 6 },
  property: "color",
  before: "red",
  after: "blue",
  scope: "all-copies",
};

async function openMenu(dismiss: (change: PendingChange) => boolean) {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <BuildMenu
        designId="d1"
        pending={{
          changes: [change],
          countsByFrame: { [change.frameId]: 1 },
          status: "ready",
          truncated: false,
          dismiss,
        }}
      />,
    );
  });
  await act(async () => {
    host
      .querySelector<HTMLElement>('[data-testid="design-build-menu-trigger"]')
      ?.click();
  });
  return async () => {
    await act(async () => root.unmount());
    host.remove();
  };
}

const clickDismiss = () =>
  act(async () => {
    document
      .querySelector<HTMLElement>('[aria-label="designEditor.build.dismiss"]')
      ?.click();
  });

describe("BuildMenu", () => {
  afterEach(() => toastError.mockClear());

  it("shows each change with its before and after, and dismisses one", async () => {
    const dismiss = vi.fn(() => true);
    const close = await openMenu(dismiss);
    expect(document.body.textContent).toContain("red");
    expect(document.body.textContent).toContain("blue");
    await clickDismiss();
    expect(dismiss).toHaveBeenCalledWith(change);
    expect(toastError).not.toHaveBeenCalled();
    await close();
  });

  it("builds the design's changes from the menu", async () => {
    const close = await openMenu(() => true);
    await act(async () => {
      Array.from(document.querySelectorAll("button"))
        .find((button) => button.textContent === "designEditor.build.run")
        ?.click();
    });
    expect(mocks.mutate).toHaveBeenCalledWith(
      { designId: "d1" },
      expect.any(Object),
    );
    await close();
  });

  it("says so when a change can't be dismissed", async () => {
    const close = await openMenu(() => false);
    await clickDismiss();
    expect(toastError).toHaveBeenCalledWith("designEditor.build.cannotDismiss");
    await close();
  });
});
