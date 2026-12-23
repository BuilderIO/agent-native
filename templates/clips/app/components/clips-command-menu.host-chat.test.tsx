// @vitest-environment happy-dom

import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const hostChat = vi.hoisted(() => ({ value: null as string | null }));

vi.mock("@agent-native/core/client/host-chat", () => ({
  useHostChat: () => hostChat.value,
}));
vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));
vi.mock("@agent-native/core/client/labs", () => ({ useLab: () => false }));
vi.mock("@agent-native/core/client/org", () => ({
  useOrgRole: () => ({ canManageOrg: false }),
}));
vi.mock("@agent-native/toolkit/app/onboarding", () => ({
  useStartupInteractionBlocked: () => false,
}));
vi.mock("@agent-native/toolkit/app/shared", () => {
  const CommandMenu = ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  );
  CommandMenu.Group = ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  );
  CommandMenu.Item = ({ children }: { children: ReactNode }) => (
    <div data-test-command-item>{children}</div>
  );
  CommandMenu.Shortcut = ({ children }: { children: ReactNode }) => (
    <kbd>{children}</kbd>
  );
  CommandMenu.DocsGroup = () => null;
  return { CommandMenu, useCommandMenuShortcut: vi.fn() };
});
vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light", setTheme: vi.fn() }),
}));
vi.mock("@/hooks/use-library", () => ({
  useFolders: () => ({ data: undefined }),
  useOrganizations: () => ({ data: undefined }),
  useRecordingSearch: () => ({ data: undefined }),
  useSpaces: () => ({ data: undefined }),
}));
vi.mock("@/hooks/use-command-search", () => ({
  useDictationCommandSearch: () => ({ data: undefined }),
  useMeetingCommandSearch: () => ({ data: undefined }),
}));
vi.mock("../../CHANGELOG.md?raw", () => ({ default: "" }));

import { ClipsCommandMenu } from "./clips-command-menu";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  hostChat.value = null;
  await act(async () => root.unmount());
  container.remove();
});

async function recordingCommands() {
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={["/r/rec-1"]}>
        <ClipsCommandMenu open onOpenChange={() => {}} />
      </MemoryRouter>,
    ),
  );
  return [...container.querySelectorAll("[data-test-command-item]")].map(
    (item) => item.textContent,
  );
}

describe("Clips command menu agent panel command", () => {
  it("offers the Agent panel for a recording in a browser", async () => {
    expect(await recordingCommands()).toContain("recordingPage.agent");
  });

  it("leaves it out in the Desktop host but keeps the other recording panels", async () => {
    hostChat.value = "desktop";
    const labels = await recordingCommands();

    expect(labels).not.toContain("recordingPage.agent");
    expect(labels).toEqual(
      expect.arrayContaining([
        "sharePage.comments",
        "recordingPage.transcript",
        "recordingPage.settings",
      ]),
    );
  });
});
