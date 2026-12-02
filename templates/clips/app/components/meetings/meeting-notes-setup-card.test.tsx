// @vitest-environment happy-dom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  useBuilderConnectFlow: vi.fn(),
  connectOptions: [] as Array<{ onConnected?: () => void }>,
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@agent-native/toolkit/app/settings", () => ({
  useBuilderConnectFlow: (options: { onConnected?: () => void }) => {
    mocks.connectOptions.push(options);
    return mocks.useBuilderConnectFlow(options);
  },
  BuilderConnectPopover: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

import {
  isNotesSetupError,
  MeetingNotesSetupCard,
} from "./meeting-notes-setup-card";

function flowState(overrides: Record<string, unknown> = {}) {
  return {
    configured: false,
    statusResolved: true,
    statusUnavailable: false,
    connecting: false,
    error: null,
    ...overrides,
  };
}

describe("isNotesSetupError", () => {
  it("matches a missing AI connection", () => {
    expect(isNotesSetupError({ errorCode: "feature_not_configured" })).toBe(
      true,
    );
    expect(isNotesSetupError({ errorCode: "llm_provider_missing" })).toBe(true);
  });

  it("leaves every other failure to the generic message", () => {
    expect(isNotesSetupError({ errorCode: "forbidden" })).toBe(false);
    expect(isNotesSetupError(new Error("boom"))).toBe(false);
    expect(isNotesSetupError(null)).toBe(false);
  });
});

describe("MeetingNotesSetupCard", () => {
  let root: Root;
  let host: HTMLDivElement;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.useBuilderConnectFlow.mockReset().mockReturnValue(flowState());
    mocks.connectOptions = [];
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  });

  const render = (onRetry: () => void = () => {}) =>
    act(async () => {
      root.render(<MeetingNotesSetupCard onRetry={onRetry} />);
    });

  const button = (name: string) =>
    [...host.querySelectorAll("button")].find((b) =>
      b.textContent?.includes(name),
    );

  it("asks to connect Builder.io when it isn't connected", async () => {
    await render();
    expect(host.textContent).toContain("meetingDetail.notesSetupTitle");
    expect(host.textContent).toContain("meetingDetail.notesSetupDescription");
    expect(button("settings.connectBuilder")?.disabled).toBe(false);
    expect(button("meetingDetail.retry")).toBeUndefined();
  });

  it("writes the notes once Builder.io connects", async () => {
    const onRetry = vi.fn();
    await render(onRetry);
    expect(onRetry).not.toHaveBeenCalled();

    const latest = mocks.connectOptions[mocks.connectOptions.length - 1];
    await act(async () => latest?.onConnected?.());
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("offers a retry instead when Builder.io is already connected", async () => {
    mocks.useBuilderConnectFlow.mockReturnValue(
      flowState({ configured: true }),
    );
    const onRetry = vi.fn();
    await render(onRetry);
    expect(host.textContent).toContain("meetingDetail.notesBuilderFailed");
    expect(host.textContent).not.toContain("meetingDetail.notesSetupTitle");
    expect(button("settings.connectBuilder")).toBeUndefined();

    await act(async () => button("meetingDetail.retry")?.click());
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("holds the connect button until the connection status is known", async () => {
    mocks.useBuilderConnectFlow.mockReturnValue(
      flowState({ statusResolved: false }),
    );
    await render();
    expect(button("settings.connectBuilder")?.disabled).toBe(true);
  });

  it("still lets you connect when the status can't be read", async () => {
    mocks.useBuilderConnectFlow.mockReturnValue(
      flowState({ statusResolved: false, statusUnavailable: true }),
    );
    await render();
    expect(host.textContent).toContain("meetingDetail.notesSetupTitle");
    expect(button("settings.connectBuilder")?.disabled).toBe(false);
  });

  it("shows a connect error", async () => {
    mocks.useBuilderConnectFlow.mockReturnValue(
      flowState({ error: "The Builder.io window was closed." }),
    );
    await render();
    expect(host.textContent).toContain("The Builder.io window was closed.");
  });
});
