// @vitest-environment happy-dom

import type { PendingChange } from "@shared/pending-changes";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BuildMenu } from "./BuildMenu";

const mocks = vi.hoisted(() => ({
  toastError: vi.fn(),
  mutate: vi.fn(),
  batch: null as unknown,
}));
const toastError = mocks.toastError;
vi.mock("@agent-native/toolkit/ui/base-ui/toast", () => ({
  toast: { add: mocks.toastError },
}));
vi.mock("@agent-native/core/client/hooks", () => ({
  useActionMutation: () => ({ mutate: mocks.mutate, isPending: false }),
  useActionQuery: () => {
    const batch = mocks.batch as {
      changes: { key: string; status: string }[];
    } | null;
    return {
      data: {
        batch,
        statusByKey: Object.fromEntries(
          (batch?.changes ?? []).map((c) => [c.key, c.status]),
        ),
      },
    };
  },
}));
vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
  useFormatters: () => ({ formatDate: String }),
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
  agentBusy = false,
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
        designId="d1"
        agentBusy={agentBusy}
        pending={{
          changes: [row],
          countsByFrame: { [change.frameId]: 1 },
          titleByFrame: { [change.frameId]: "Checkout" },
          status: "ready",
          truncated: false,
          dismiss,
          copiesOf: () => null,
          setJustThisOne: () => true,
          anchorFileOf: () => null,
          anchorOf: () => null,
          designSystemMarks: () => undefined,
          setVariant: () => false,
          dismissAll: () => true,
          elementsByFrame: {},
          captureRunIdByFrame: {},
          capturedAtByFrame: {},
          captureByFrame: {},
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

const clickRun = () =>
  act(async () => {
    Array.from(document.querySelectorAll("button"))
      .find((button) => button.textContent === "designEditor.build.run")
      ?.click();
  });

const clickDismiss = () =>
  act(async () => {
    document
      .querySelector<HTMLElement>('[aria-label="designEditor.build.dismiss"]')
      ?.click();
  });

describe("BuildMenu", () => {
  afterEach(() => {
    toastError.mockClear();
    mocks.mutate.mockClear();
    mocks.batch = null;
  });

  it("shows how the last Build went and says when its files are unknown", async () => {
    mocks.batch = {
      batchId: "b1",
      changedFiles: null,
      changes: [
        {
          frameId: "f1",
          file: "src/Card.tsx",
          property: "color",
          status: "landed",
        },
        {
          frameId: "f1",
          file: "src/Hero.tsx",
          property: "text",
          status: "missed",
        },
      ],
    };
    const close = await openMenu(() => true);
    expect(document.body.textContent).toContain("designEditor.build.result");
    expect(document.body.textContent).toContain("src/Hero.tsx");
    expect(document.body.textContent).toContain(
      "designEditor.build.filesUnknown",
    );
    await close();
  });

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

  it("hides Retry while the agent works and asks to check the app before retrying an unconfirmed change", async () => {
    const unconfirmed = {
      status: "unconfirmed",
      file: "src/Card.tsx",
      property: "color",
      frameId: "f1",
    };
    mocks.batch = { batchId: "b1", changedFiles: null, changes: [unconfirmed] };
    const closeBusy = await openMenu(() => true, change, true);
    expect(document.body.textContent).not.toContain("designEditor.build.retry");
    await closeBusy();

    const close = await openMenu(() => true);
    await act(async () => {
      [...document.querySelectorAll("button")]
        .find((b) => b.textContent === "designEditor.build.retry")
        ?.click();
    });
    expect(document.body.textContent).toContain(
      "designEditor.build.checkAppDescription",
    );
    expect(mocks.mutate).not.toHaveBeenCalled();
    await close();
  });

  it("lists a variant switch with the variant before and after", async () => {
    const close = await openMenu(
      vi.fn(() => true),
      { ...change, property: "variant", before: "solid", after: "ghost" },
    );
    expect(document.body.textContent).toContain("variant");
    expect(document.body.textContent).toContain("solid");
    expect(document.body.textContent).toContain("ghost");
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

  it("builds the frames that are checked, all of them by default", async () => {
    const close = await openMenu(() => true);
    expect(document.body.textContent).toContain("Checkout");
    await clickRun();
    expect(mocks.mutate).toHaveBeenCalledWith(
      { designId: "d1", frameIds: ["f1"] },
      expect.any(Object),
    );
    await close();
  });

  it("leaves out a frame that is unchecked", async () => {
    const close = await openMenu(() => true);
    await act(async () => {
      document.querySelector<HTMLElement>("label")?.click();
    });
    await clickRun();
    expect(mocks.mutate).not.toHaveBeenCalled();
    await close();
  });

  it("says so when a change can't be dismissed", async () => {
    const close = await openMenu(() => false);
    await clickDismiss();
    expect(toastError).toHaveBeenCalledWith({
      type: "error",
      title: "designEditor.build.cannotDismiss",
    });
    await close();
  });
});
