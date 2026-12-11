// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FileStorageSetupPopover } from "./FileStorageSetupPopover.js";

const setupMocks = vi.hoisted(() => ({
  connectFlow: null as null | {
    connecting: boolean;
    start: (options: { provisionAccount: boolean }) => void;
    cancel?: () => void;
  },
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) =>
    (
      ({
        "onboarding.fileStorage.title": "Connect storage to upload files",
        "onboarding.fileStorage.description":
          "Use Builder.io (free) or configure your own S3-compatible object storage.",
        "onboarding.fileStorage.setUp": "Set up storage",
        "onboarding.fileStorage.statusUnavailable":
          "Storage status unavailable",
        "agentChat.common.retry": "Retry",
        "composer.connectBuilder": "Connect Builder.io",
        "common.cancel": "Cancel",
      }) as Record<string, string>
    )[key] ?? key,
}));

vi.mock("../settings/deferred-builder-connect-popover.js", () => ({
  DeferredBuilderConnectPopover: ({
    children,
    flow,
  }: {
    children: React.ReactNode;
    flow: { cancel?: () => void; connecting: boolean };
  }) => (
    <div>
      {children}
      {flow.connecting ? (
        <button type="button" onClick={flow.cancel}>
          Cancel
        </button>
      ) : null}
    </div>
  ),
}));

vi.mock("../setup-connections/BuilderConnectCard.js", () => ({
  BuilderConnectCard: ({
    render,
  }: {
    render: (context: {
      viewModel: {
        connectFlow: typeof setupMocks.connectFlow;
        pending: false;
        error: null;
      };
    }) => React.ReactNode;
  }) =>
    render({
      viewModel: {
        connectFlow: setupMocks.connectFlow,
        pending: false,
        error: null,
      },
    }),
}));

describe("FileStorageSetupPopover", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    setupMocks.connectFlow = null;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  // oracle-change: The Base UI popover owns its layout and always orders Set up before Connect.
  it("shows storage guidance with both setup choices when storage is missing", () => {
    const onOpenChange = vi.fn();
    act(() => {
      root.render(
        <FileStorageSetupPopover
          open
          onOpenChange={onOpenChange}
          status="missing"
        />,
      );
    });

    const popup = document.querySelector(
      '[aria-label="Connect storage to upload files"]',
    );
    expect(popup?.classList.contains("popover-popup")).toBe(true);
    expect(popup?.querySelector("h2")?.textContent).toBe(
      "Connect storage to upload files",
    );
    expect(popup?.textContent).toContain(
      "Use Builder.io (free) or configure your own S3-compatible object storage.",
    );
    const buttons = [...(popup?.querySelectorAll("button") ?? [])];
    expect(buttons.map((button) => button.textContent)).toEqual([
      "Set up storage",
      "Connect Builder.io",
    ]);
    expect(buttons.every((button) => button.classList.contains("button"))).toBe(
      true,
    );
    expect(buttons[0]?.disabled).toBe(false);
    expect(buttons[1]?.disabled).toBe(true);
    act(() => buttons[0]?.click());
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false, "setup");
  });

  it("retries an unavailable storage status without offering a second setup flow", () => {
    const onRetry = vi.fn();
    act(() => {
      root.render(
        <FileStorageSetupPopover
          open
          onOpenChange={vi.fn()}
          status="unavailable"
          onRetry={onRetry}
        />,
      );
    });
    const popup = document.querySelector(
      '[aria-label="Storage status unavailable"]',
    );
    const buttons = [...(popup?.querySelectorAll("button") ?? [])];
    expect(buttons.map((button) => button.textContent)).toEqual(["Retry"]);
    act(() => buttons[0]?.click());
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("opens beside a small anchor when the host asks for the left side", () => {
    const anchor = document.createElement("button");
    container.appendChild(anchor);

    act(() => {
      root.render(
        <FileStorageSetupPopover
          open
          onOpenChange={vi.fn()}
          anchorRef={{ current: anchor }}
          side="left"
          status="missing"
        />,
      );
    });

    expect(
      document
        .querySelector('[aria-label="Connect storage to upload files"]')
        ?.getAttribute("data-side"),
    ).toBe("left");
  });

  it("closes the storage popover immediately when Builder setup is canceled", () => {
    const cancel = vi.fn();
    setupMocks.connectFlow = {
      connecting: true,
      start: vi.fn(),
      cancel,
    };
    const onOpenChange = vi.fn();

    act(() => {
      root.render(
        <FileStorageSetupPopover
          open
          onOpenChange={onOpenChange}
          status="missing"
        />,
      );
    });

    const cancelButton = [...document.querySelectorAll("button")].find(
      (button) => button.textContent === "Cancel",
    );
    expect(cancelButton).toBeDefined();
    act(() => cancelButton?.click());

    expect(cancel).toHaveBeenCalledOnce();
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false, "dismiss");
  });
});
