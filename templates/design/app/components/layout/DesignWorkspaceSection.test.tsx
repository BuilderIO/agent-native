import { NavigationMenu } from "@agent-native/toolkit/ui/base-ui/navigation-menu";
// @vitest-environment happy-dom
// oracle-change: the workspace section lists Files, Archive and Settings; the Members and Usage rows moved into the settings shell
// oracle-change: the workspace row is static text with only a plan badge link; the section is a separator and list inside the sidebar NavigationMenu, and the invite card moved to the sidebar bottom group
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DesignWorkspaceSection } from "./DesignWorkspaceSection";

const mocks = vi.hoisted(() => ({
  pathname: "/files",
  org: { orgId: "org-1", orgName: "Acme" } as {
    orgId: string | null;
    orgName: string | null;
  } | null,
  tier: {
    isLoading: false,
    data: {
      status: "ok",
      plan: "pro",
      upgradeUrl: "https://builder.example.test/plan",
    },
  } as {
    isLoading: boolean;
    data?: { status: string; plan: string | null; upgradeUrl: string | null };
  },
}));
vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: () => mocks.tier,
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));
vi.mock("@agent-native/core/client/org", () => ({
  useOrg: () => ({ data: mocks.org }),
}));
vi.mock("@agent-native/core/navigation", () => ({
  buildSettingsRoute: (page: string) => `/settings/${page}`,
}));
vi.mock("react-router", () => ({
  Link: ({ to, ...props }: { to: string }) => <a href={to} {...props} />,
  useLocation: () => ({ pathname: mocks.pathname }),
}));

let host: HTMLElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  mocks.org = { orgId: "org-1", orgName: "Acme" };
  mocks.pathname = "/files";
  mocks.tier = {
    isLoading: false,
    data: {
      status: "ok",
      plan: "pro",
      upgradeUrl: "https://builder.example.test/plan",
    },
  };
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

const render = () =>
  act(async () =>
    root.render(
      <NavigationMenu>
        <DesignWorkspaceSection />
      </NavigationMenu>,
    ),
  );
const links = () =>
  [...host.querySelectorAll("a")].map((a) => a.getAttribute("href"));

describe("DesignWorkspaceSection", () => {
  it("lists the workspace as text, then exactly Files, Archive and Settings", async () => {
    await render();
    expect(host.querySelector(".navigation-menu-text")?.textContent).toContain(
      "Acme",
    );
    expect(links()).toEqual([
      "https://builder.example.test/plan",
      "/files",
      "/archive",
      "/settings/org",
    ]);
  });

  it("makes only the plan badge interactive on the workspace row", async () => {
    await render();
    const row = host.querySelector(".navigation-menu-text");
    expect(row?.querySelectorAll("a, button, [tabindex]")).toHaveLength(1);
    expect(row?.querySelector("a")?.getAttribute("aria-label")).toBe(
      "navigation.workspacePlan",
    );
  });

  it.each([
    ["unavailable", { status: "unavailable", plan: null, upgradeUrl: null }],
    [
      "unrecognised",
      { status: "ok", plan: "team", upgradeUrl: "https://x.test" },
    ],
  ])("shows no badge when the plan is %s", async (_name, data) => {
    mocks.tier = { isLoading: false, data };
    await render();
    expect(host.querySelector(".navigation-menu-text a")).toBeNull();
  });

  it("shows a skeleton badge while the plan loads", async () => {
    mocks.tier = { isLoading: true };
    await render();
    expect(host.querySelector(".navigation-menu-text .badge")).toBeTruthy();
    expect(host.querySelector(".navigation-menu-text a")).toBeNull();
  });

  it.each([
    ["/files", "/files"],
    ["/archive", "/archive"],
    ["/settings/members", "/settings/org"],
  ])("marks only the row for %s", async (pathname, href) => {
    mocks.pathname = pathname;
    await render();
    const active = [...host.querySelectorAll("a[data-active]")];
    expect(active.map((a) => a.getAttribute("href"))).toEqual([href]);
    expect(active[0]?.textContent).not.toBe("Acme");
  });

  it("renders nothing without an active organization", async () => {
    mocks.org = { orgId: null, orgName: null };
    await render();
    expect(host.textContent).toBe("");
  });
});
