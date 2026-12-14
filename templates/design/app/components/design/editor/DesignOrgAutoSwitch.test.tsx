// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DesignOrgAutoSwitch } from "./DesignOrgAutoSwitch";

const mocks = vi.hoisted(() => ({
  org: {
    orgId: "org-b",
    orgs: [
      { orgId: "org-a", orgName: "Acme" },
      { orgId: "org-b", orgName: "Beta" },
    ],
  } as { orgId: string; orgs: { orgId: string; orgName: string }[] },
  query: { data: { orgId: "org-a" } } as {
    data: { orgId: string } | null | undefined;
  },
  queryArgs: [] as unknown[][],
  mutateAsync: vi.fn(),
  toast: vi.fn(),
}));

vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: (...args: unknown[]) => {
    mocks.queryArgs.push(args);
    return mocks.query;
  },
}));
vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, values?: { org?: string }) =>
    values?.org ? `${key}:${values.org}` : key,
}));
vi.mock("@agent-native/core/client/org", () => ({
  useOrg: () => ({ data: mocks.org }),
  useSwitchOrg: () => ({ mutateAsync: mocks.mutateAsync }),
}));
vi.mock("@agent-native/toolkit/ui/base-ui/toast", () => ({
  toast: { add: (...args: unknown[]) => mocks.toast(...args) },
}));

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.clearAllMocks();
  mocks.queryArgs.length = 0;
  mocks.org.orgId = "org-b";
  mocks.query = { data: { orgId: "org-a" } };
  mocks.mutateAsync.mockResolvedValue(undefined);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

const render = (designId: string) =>
  act(async () => root.render(<DesignOrgAutoSwitch designId={designId} />));

describe("DesignOrgAutoSwitch", () => {
  it("switches to the design's org and names it in a toast", async () => {
    await render("design_switch");

    expect(mocks.queryArgs[0]?.slice(0, 2)).toEqual([
      "get-design-org-switch",
      { designId: "design_switch" },
    ]);
    expect(mocks.mutateAsync).toHaveBeenCalledWith("org-a");
    expect(mocks.toast).toHaveBeenCalledWith({
      type: "success",
      title: "designEditor.orgAutoSwitch.switched:Acme",
    });
  });

  it("switches only once per design, even after the org moves back", async () => {
    await render("design_once");
    await act(async () => root.unmount());
    root = createRoot(container);
    await render("design_once");

    expect(mocks.mutateAsync).toHaveBeenCalledTimes(1);
  });

  it("retries a failed switch on the next visit, not on re-render", async () => {
    mocks.mutateAsync.mockRejectedValueOnce(new Error("network"));
    await render("design_retry");
    await render("design_retry");
    expect(mocks.mutateAsync).toHaveBeenCalledTimes(1);

    await act(async () => root.unmount());
    root = createRoot(container);
    await render("design_retry");

    expect(mocks.mutateAsync).toHaveBeenCalledTimes(2);
  });

  it("toasts the translated failure title, not the server message", async () => {
    mocks.mutateAsync.mockRejectedValue(
      new Error("You are not a member of that organization"),
    );
    await render("design_fail");

    expect(mocks.toast).toHaveBeenCalledWith({
      type: "error",
      title: "designEditor.orgAutoSwitch.failed",
    });
  });

  it.each([
    ["while loading", undefined, "org-b"],
    ["when the action offers nothing", null, "org-b"],
    ["when the target org is already active", { orgId: "org-a" }, "org-a"],
    [
      "when the target org is not in the user's list",
      { orgId: "org-x" },
      "org-b",
    ],
  ])("does nothing %s", async (_label, data, activeOrgId) => {
    mocks.query = { data };
    mocks.org.orgId = activeOrgId;
    await render(`design_noop_${_label}`);

    expect(mocks.mutateAsync).not.toHaveBeenCalled();
  });
});
