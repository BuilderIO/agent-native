// @vitest-environment happy-dom

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";

import { AgentSidebar, type AgentSidebarProps } from "./AgentSidebar.js";

const panel = vi.hoisted(() =>
  vi.fn((_props: Pick<AgentSidebarProps, "historyLimits">) => null),
);
vi.mock("./AgentSidebarPanel.js", () => ({ AgentSidebarPanel: panel }));
vi.mock("./agent-sidebar-url-sync.js", () => ({
  ScreenRefreshBoundary: ({ children }: { children: React.ReactNode }) =>
    children,
  SettingsReturnPathRecorder: () => null,
  URLSync: () => null,
}));
vi.mock("@agent-native/core/client/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/hooks")>()),
  useActionQuery: () => ({ data: undefined }),
  usePerAppChatState: () => ({ hosted: false, open: false }),
  useScreenRefreshKey: () => 0,
}));
vi.mock("@agent-native/core/client/onboarding", () => ({
  isFirstRunOnboardingEnabled: () => false,
  useFirstRunOnboardingGateOwnsSurface: () => false,
  useOnboardingPreviewMode: () => false,
}));
vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

it("updates and clears the active panel's history limits on the same sidebar", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const root = createRoot(document.createElement("div"));
  const render = async (historyLimits?: AgentSidebarProps["historyLimits"]) => {
    panel.mockClear();
    await act(async () => {
      root.render(
        <MemoryRouter>
          <AgentSidebar defaultOpen historyLimits={historyLimits}>
            <div />
          </AgentSidebar>
        </MemoryRouter>,
      );
    });
    expect(panel).toHaveBeenCalled();
    expect(panel.mock.calls.at(-1)?.[0].historyLimits).toBe(historyLimits);
  };
  try {
    await render({ maxToolCalls: 8, maxBytes: 4096, maxValueBytes: 512 });
    await render({ maxToolCalls: 8, maxBytes: 4096, maxValueBytes: 256 });
    await render();
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
