// @vitest-environment happy-dom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const launcherState = vi.hoisted(() => ({
  value: {
    apps: [
      { id: "plan", name: "Plan" },
      { id: "mail", name: "Mail" },
    ],
    workspaceApps: [
      {
        id: "plan",
        name: "Plan",
        description: "Structured project plans",
        path: "/plan",
      },
      {
        id: "mail",
        name: "Mail",
        description: "Email and inbox",
        path: "/mail",
      },
    ],
    workspaceAppsStatus: "ready" as "loading" | "error" | "ready",
    error: undefined as unknown,
    errorQueryName: undefined as
      | "list-workspace-apps"
      | "list-connected-agents"
      | undefined,
    openApp: vi.fn(),
    retry: vi.fn(),
  },
}));
const appLayoutState = vi.hoisted(() => ({
  value: { pinnedIds: ["mail"], orderedIds: ["mail", "plan"] },
  togglePinned: vi.fn(),
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, values?: { name?: string }) =>
    ({
      "dispatch.pages.chatFirstDefaultDescriptionCalendar":
        "Localized Calendar description",
      "mvpHome.appsHeading": "Apps",
      "mvpHome.groupPinned": "Pinned",
      "mvpHome.groupWorkspace": "Workspace",
      "mvpHome.groupHosted": "Agent-Native",
      "mvpHome.manageApps": "Manage apps",
      "mvpHome.pinApp": "Pin {{name}}",
      "mvpHome.unpinApp": "Unpin {{name}}",
    })[key]?.replace("{{name}}", values?.name ?? "") ?? key,
}));

vi.mock("@agent-native/core/client/org", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/org")>()),
  useOrgRole: () => ({
    org: { orgId: "org-1" },
    canManageOrg: true,
    isLoading: false,
  }),
}));

vi.mock("./layout/Layout", () => ({
  dispatchNavLinkTarget: (path: string) => path,
  useDispatchWorkspaceAppLauncher: () => launcherState.value,
}));

vi.mock("../lib/workspace-app-layout", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../lib/workspace-app-layout")>();
  return {
    ...actual,
    useWorkspaceAppLayout: () => ({
      layout: appLayoutState.value,
      togglePinned: appLayoutState.togglePinned,
    }),
  };
});

import { DispatchChatHomeApps } from "./chat-home-apps";

function renderChatHome(root: Root) {
  root.render(
    <MemoryRouter initialEntries={["/chat"]}>
      <DispatchChatHomeApps />
    </MemoryRouter>,
  );
}

function groupByLabel(container: HTMLElement, label: string) {
  return [...container.querySelectorAll<HTMLElement>("[role='group']")].find(
    (node) =>
      container.querySelector(`#${node.getAttribute("aria-labelledby")}`)
        ?.textContent === label,
  );
}

function groupNames(container: HTMLElement, label: string) {
  return [
    ...(groupByLabel(container, label)?.querySelectorAll(
      ".dispatch-home-app__name",
    ) ?? []),
  ].map((node) => node.textContent);
}

describe("DispatchChatHomeApps", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    launcherState.value.workspaceApps = [
      {
        id: "plan",
        name: "Plan",
        description: "Structured project plans",
        path: "/plan",
      },
      {
        id: "mail",
        name: "Mail",
        description: "Email and inbox",
        path: "/mail",
      },
    ];
    launcherState.value.openApp.mockReset();
    appLayoutState.togglePinned.mockReset();
    appLayoutState.value = {
      pinnedIds: ["mail"],
      orderedIds: ["mail", "plan"],
    };
    launcherState.value.retry.mockReset();
    launcherState.value.workspaceAppsStatus = "ready";
    launcherState.value.error = undefined;
    launcherState.value.errorQueryName = undefined;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  // oracle-change: the home grid now offers search while tiles still open apps directly.
  it("draws the Apps heading, group labels and one tile per app", async () => {
    await act(async () => {
      renderChatHome(root);
    });

    expect(
      container.querySelector("#dispatch-home-apps-heading")?.textContent,
    ).toBe("Apps");
    expect(groupNames(container, "Pinned")).toEqual(["Mail"]);
    expect(groupNames(container, "Workspace")).toEqual(["Plan"]);
    expect(container.textContent).toContain("Structured project plans");
    expect(
      container.querySelectorAll(".dispatch-app-mark[data-size='lg']"),
    ).toHaveLength(2);
    const search = container.querySelector<HTMLInputElement>(
      '[role="search"] input',
    );
    expect(search).not.toBeNull();
    expect(container.textContent).not.toContain("New app");

    const pinnedGroup = groupByLabel(container, "Pinned");
    const workspaceGroup = groupByLabel(container, "Workspace");
    expect(
      pinnedGroup?.querySelector("a[aria-label='Manage apps']"),
    ).toBeNull();
    expect(
      workspaceGroup
        ?.querySelector<HTMLAnchorElement>("a[aria-label='Manage apps']")
        ?.getAttribute("href"),
    ).toBe("/apps");
    const setValue = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )?.set;
    const filter = async (text: string) => {
      await act(async () => {
        setValue?.call(search, text);
        search?.dispatchEvent(new Event("input", { bubbles: true }));
      });
    };
    await filter("  STRUCTURED ");
    expect(groupNames(container, "Workspace")).toEqual(["Plan"]);
    expect(groupByLabel(container, "Pinned")).toBeFalsy();
    await filter("");
    expect(groupNames(container, "Pinned")).toEqual(["Mail"]);
  });

  it("opens the app when its tile is chosen", async () => {
    await act(async () => {
      renderChatHome(root);
    });

    const tile = [
      ...container.querySelectorAll<HTMLButtonElement>(
        ".dispatch-home-app__open",
      ),
    ].find((button) => button.textContent.includes("Mail"));
    await act(async () => tile?.click());
    expect(launcherState.value.openApp).toHaveBeenCalledWith(
      expect.objectContaining({ id: "mail", name: "Mail" }),
    );
  });

  it("localizes the default description for a built-in app", async () => {
    launcherState.value.workspaceApps = [
      {
        id: "calendar",
        name: "Calendar",
        description: "Default English text",
        defaultDescriptionKey:
          "dispatch.pages.chatFirstDefaultDescriptionCalendar",
        path: "/calendar",
      },
    ];

    await act(async () => {
      renderChatHome(root);
    });

    expect(container.textContent).toContain("Localized Calendar description");
    expect(container.textContent).not.toContain("Default English text");
  });

  it("groups pinned, workspace and hosted apps with a pin on each tile", async () => {
    launcherState.value.workspaceApps = [
      { id: "zeta", name: "Zeta", path: "/zeta" },
      { id: "mail", name: "Mail", source: "builtin", url: "https://m.test" },
      { id: "alpha", name: "Alpha", path: "/alpha" },
      { id: "plan", name: "Plan", path: "/plan" },
      { id: "clips", name: "Clips", source: "builtin", url: "https://c.test" },
    ] as typeof launcherState.value.workspaceApps;
    appLayoutState.value = { pinnedIds: ["plan", "mail"], orderedIds: [] };

    await act(async () => renderChatHome(root));

    expect(groupNames(container, "Pinned")).toEqual(["Plan", "Mail"]);
    expect(groupNames(container, "Workspace")).toEqual(["Alpha", "Zeta"]);
    expect(groupNames(container, "Agent-Native")).toEqual(["Clips"]);

    const unpinMail = container.querySelector<HTMLButtonElement>(
      "button[aria-label='Unpin Mail']",
    );
    expect(unpinMail?.getAttribute("aria-pressed")).toBe("true");
    const pinClips = container.querySelector<HTMLButtonElement>(
      "button[aria-label='Pin Clips']",
    );
    expect(pinClips?.getAttribute("aria-pressed")).toBe("false");
    await act(async () => pinClips?.click());
    expect(appLayoutState.togglePinned).toHaveBeenCalledWith("clips");
    expect(launcherState.value.openApp).not.toHaveBeenCalled();
  });

  it("says why a group is empty", async () => {
    launcherState.value.workspaceApps = [
      { id: "mail", name: "Mail", source: "builtin", url: "https://m.test" },
    ] as typeof launcherState.value.workspaceApps;
    appLayoutState.value = { pinnedIds: ["mail"], orderedIds: [] };

    await act(async () => renderChatHome(root));

    expect(groupByLabel(container, "Workspace")?.textContent).toContain(
      "mvpHome.emptyNoApps",
    );
    expect(groupByLabel(container, "Agent-Native")?.textContent).toContain(
      "mvpHome.emptyAllPinned",
    );
  });

  it("does not claim there are no apps while workspace apps load", async () => {
    launcherState.value.workspaceApps = [];
    launcherState.value.workspaceAppsStatus = "loading";

    await act(async () => renderChatHome(root));

    expect(container.textContent).not.toContain("mvpHome.emptyNoApps");
    expect(container.querySelector(".dispatch-home-apps__grid")).not.toBeNull();
  });

  it.each([
    ["list-workspace-apps", "Workspace apps failed"],
    ["list-connected-agents", "Connected agents failed"],
  ] as const)("identifies the failed %s query", async (queryName, message) => {
    launcherState.value.workspaceApps = [];
    launcherState.value.error = Object.assign(new Error(message), {
      statusCode: 503,
      errorCode: "workspace_gateway_unavailable",
    });
    launcherState.value.errorQueryName = queryName;

    await act(async () => {
      renderChatHome(root);
    });

    expect(container.textContent).toContain(
      `${queryName} · HTTP 503 · workspace_gateway_unavailable`,
    );
    expect(container.textContent).not.toContain(message);
  });
});
