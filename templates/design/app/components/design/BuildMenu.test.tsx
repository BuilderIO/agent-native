// @vitest-environment happy-dom

import type { PendingChange } from "@shared/pending-changes";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BuildMenu } from "./BuildMenu";

const toastError = vi.hoisted(() => vi.fn());
vi.mock("sonner", () => ({ toast: { error: toastError } }));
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

async function openMenu(
  dismiss: (change: PendingChange) => boolean,
  row: PendingChange = change,
) {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <BuildMenu
        pending={{
          changes: [row],
          countsByFrame: { [change.frameId]: 1 },
          status: "ready",
          truncated: false,
          dismiss,
          copiesOf: () => null,
          setJustThisOne: () => true,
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

  it("tags a change that applies to one copy only", async () => {
    const tag = "designEditor.build.justThisOne";
    let close = await openMenu(() => true);
    expect(document.body.textContent).not.toContain(tag);
    await close();
    close = await openMenu(() => true, { ...change, scope: { copyIndex: 1 } });
    expect(document.body.textContent).toContain(tag);
    await close();
  });

  it("says so when a change can't be dismissed", async () => {
    const close = await openMenu(() => false);
    await clickDismiss();
    expect(toastError).toHaveBeenCalledWith("designEditor.build.cannotDismiss");
    await close();
  });
});
