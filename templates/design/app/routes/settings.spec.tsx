// oracle-change: Annotate and the Draw tool were removed from Design, so their assertions are gone
// @vitest-environment happy-dom
// oracle-change: Motion timeline removed from Design; its specs and assertions are deleted with the feature

import { act } from "react";
import type { ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type CapturedTab = {
  id: string;
  label: string;
  href?: string;
  group?: string;
  content: ReactNode;
};

type CapturedProps = {
  extraTabs?: CapturedTab[];
  general?: ReactNode;
  team?: ReactNode;
  labs?: Array<{ key: string; displayName?: string; description?: string }>;
  labsIntro?: string;
  mcpAbout?: string;
  generalSearchEntries?: unknown[];
};

const mocks = vi.hoisted(() => ({
  useOrg: vi.fn(),
  props: null as CapturedProps | null,
  appProjects: false,
}));

vi.mock("@agent-native/core/client/launchdarkly", () => ({
  useLaunchDarklyFlag: () => mocks.appProjects,
}));

vi.mock("@agent-native/core/client/changelog", () => ({
  ChangelogSettingsCard: () => null,
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@agent-native/toolkit/app/observability", () => ({
  ObservabilityDashboard: ({
    routeBasePath,
    showHumanReview,
  }: {
    routeBasePath: string;
    showHumanReview?: boolean;
  }) => (
    <div
      data-testid="observability-dashboard"
      data-route-base-path={routeBasePath}
      data-show-human-review={String(showHumanReview === true)}
    />
  ),
}));

vi.mock("@agent-native/core/client/org", () => ({
  useOrg: mocks.useOrg,
}));

vi.mock("@agent-native/toolkit/app/settings", () => ({
  AccountSettingsCard: () => null,
  SettingsTabsPage: (props: CapturedProps) => {
    mocks.props = props;
    const extraTabs = props.extraTabs ?? [];
    return (
      <main>
        <nav>
          {extraTabs.map((tab) => (
            <a
              key={tab.id}
              data-testid={`settings-tab-${tab.id}`}
              data-group={tab.group}
              href={tab.href}
            >
              {tab.label}
            </a>
          ))}
        </nav>
        <div data-testid="settings-general">{props.general}</div>
        {extraTabs.map((tab) => (
          <section key={tab.id}>{tab.content}</section>
        ))}
      </main>
    );
  },
  useAgentSettingsTabs: () => [],
}));

vi.mock("@agent-native/toolkit/app/org", () => ({
  OrgGeneralPageActionsProvider: ({
    actions,
    children,
  }: {
    actions: React.ReactNode;
    children: React.ReactNode;
  }) => (
    <div data-testid="org-actions-provider">
      <div data-testid="org-actions">{actions}</div>
      {children}
    </div>
  ),
}));

vi.mock("@/components/layout/CreateOrganizationDialog", () => ({
  CreateOrganizationButton: () => <button>create-organization</button>,
}));

vi.mock("@shared/labs", () => ({
  FULL_APP_BUILDING_LAB: { key: "full-app-building" },
}));

import SettingsRoute from "./settings";

// oracle-change: the design review tools lab was removed from Settings
describe("Design settings", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    mocks.useOrg.mockReturnValue({
      data: { orgId: "org-1", role: "member" },
      isLoading: false,
      isError: false,
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    mocks.useOrg.mockReset();
    mocks.props = null;
    vi.unstubAllGlobals();
  });

  function renderSettings() {
    act(() => root.render(<SettingsRoute />));
  }

  it("hands Create organization to the Organization page header", () => {
    renderSettings();

    const provider = container.querySelector(
      '[data-testid="org-actions-provider"]',
    );
    expect(
      provider?.querySelector('[data-testid="org-actions"]')?.textContent,
    ).toBe("create-organization");
    expect(provider?.querySelector("main")).not.toBeNull();
  });

  const observabilityTab = () =>
    container.querySelector<HTMLAnchorElement>(
      '[data-testid="settings-tab-observability"]',
    );
  const dashboard = () =>
    container.querySelector("[data-testid='observability-dashboard']");

  describe("observability", () => {
    it.each(["owner", "admin"] as const)(
      "shows the org observability dashboard to an %s",
      (role) => {
        mocks.useOrg.mockReturnValue({
          data: { orgId: "org-1", role },
          isLoading: false,
          isError: false,
        });

        renderSettings();

        expect(observabilityTab()).not.toBeNull();
        expect(dashboard()?.getAttribute("data-route-base-path")).toBe(
          "/settings/observability",
        );
        expect(dashboard()?.getAttribute("data-show-human-review")).toBe(
          "true",
        );
      },
    );

    it.each([
      ["a non-admin", { data: { orgId: "org-1", role: "member" } }],
      ["while the org is loading", { data: undefined, isLoading: true }],
      [
        "when org loading fails",
        {
          data: { orgId: "org-1", role: "admin" },
          isError: true,
        },
      ],
      ["without an active org", { data: { role: "admin" } }],
    ])("fails closed %s", (_state, orgResult) => {
      mocks.useOrg.mockReturnValue(orgResult);

      renderSettings();

      expect(observabilityTab()).toBeNull();
      expect(dashboard()).toBeNull();
    });
  });

  describe("the Settings shell", () => {
    it("makes observability a page inside Settings, not a link out", () => {
      mocks.useOrg.mockReturnValue({
        data: { orgId: "org-1", role: "admin" },
        isLoading: false,
        isError: false,
      });

      renderSettings();

      expect(observabilityTab()).not.toBeNull();
      expect(observabilityTab()?.hasAttribute("href")).toBe(false);
    });

    it("leaves language to Preferences", () => {
      renderSettings();

      expect(mocks.props?.general).toBeUndefined();
      expect(mocks.props?.generalSearchEntries).toBeUndefined();
      expect(mocks.props?.team).toBeUndefined();
      expect(
        container.querySelector('[data-testid="settings-row-language"]'),
        // oracle-change: Creative context removed from Design; its assertions no longer apply
      ).toBeNull();
    });

    it("passes Design's labs and MCP about line to the shell", () => {
      renderSettings();

      expect(mocks.props?.labs?.map((lab) => lab.key)).toEqual([
        "full-app-building",
      ]);
      expect(
        mocks.props?.labs?.find((lab) => lab.key === "full-app-building"),
      ).toMatchObject({
        displayName: "settings.labFullAppBuilding",
        description: "settings.labFullAppBuildingDescriptionBuilder",
      });
      expect(mocks.props?.labsIntro).toBeUndefined();
      expect(mocks.props?.mcpAbout).toBe("settings.mcpAbout");
    });

    it("uses the neutral lab copy only when an-studio is on", () => {
      mocks.appProjects = true;
      renderSettings();
      expect(
        mocks.props?.labs?.find((lab) => lab.key === "full-app-building"),
      ).toMatchObject({
        description: "settings.labFullAppBuildingDescription",
      });
      mocks.appProjects = false;
    });
  });
});
