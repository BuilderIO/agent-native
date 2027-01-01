// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RequirePermission } from "./RequirePermission.js";

const mocks = vi.hoisted(() => ({
  capabilities: {
    appId: "forms",
    canAccess: true,
    roles: ["editor"],
    permissions: ["forms.edit"],
    hasCatalogEntry: true,
    can: (p: string) => p === "forms.edit",
    isLoading: false,
    error: null as Error | null,
  },
  access: {
    appId: "forms",
    permissions: {},
    roles: [],
    can: () => false,
    isLoading: false,
    error: null as Error | null,
  },
}));

vi.mock("@agent-native/core/client/org", () => ({
  useAppCapabilities: () => mocks.capabilities,
  useAppPermissions: () => mocks.access,
}));

describe("RequirePermission", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.capabilities = {
      appId: "forms",
      canAccess: true,
      roles: ["editor"],
      permissions: ["forms.edit"],
      hasCatalogEntry: true,
      can: (p: string) => p === "forms.edit",
      isLoading: false,
      error: null,
    };
    mocks.access = {
      appId: "forms",
      permissions: {},
      roles: [],
      can: () => false,
      isLoading: false,
      error: null,
    };
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it("renders null while loading by default, loadingFallback when provided, and fallback on error or denial", () => {
    mocks.capabilities = { ...mocks.capabilities, isLoading: true };
    act(() => {
      root.render(
        <RequirePermission
          appId="forms"
          permission="forms.edit"
          fallback={<span>Denied</span>}
        >
          <span>Allowed</span>
        </RequirePermission>,
      );
    });
    expect(container.textContent).toBe("");

    act(() => {
      root.render(
        <RequirePermission
          appId="forms"
          permission="forms.edit"
          fallback={<span>Denied</span>}
          loadingFallback={<span>Loading</span>}
        >
          <span>Allowed</span>
        </RequirePermission>,
      );
    });
    expect(container.textContent).toBe("Loading");

    mocks.capabilities = {
      ...mocks.capabilities,
      isLoading: false,
      error: new Error("boom"),
    };
    act(() => {
      root.render(
        <RequirePermission
          appId="forms"
          permission="forms.edit"
          fallback={<span>Denied</span>}
        >
          <span>Allowed</span>
        </RequirePermission>,
      );
    });
    expect(container.textContent).toBe("Denied");

    mocks.capabilities = { ...mocks.capabilities, error: null };
    act(() => {
      root.render(
        <RequirePermission
          appId="forms"
          permission="forms.edit"
          fallback={<span>Denied</span>}
        >
          <span>Allowed</span>
        </RequirePermission>,
      );
    });
    expect(container.textContent).toBe("Allowed");
  });
});
