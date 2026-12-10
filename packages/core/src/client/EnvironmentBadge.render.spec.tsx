// @vitest-environment happy-dom

import { act } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const useSessionMock = vi.fn();
const injectedAgentNativeConfigMock = vi.fn();
const injectedAgentNativeAppIdMock = vi.fn();

vi.mock("@agent-native/core/client/use-session", async () => ({
  ...(await import("./use-session.js")),
  useSession: () => useSessionMock(),
}));
vi.mock("@agent-native/core/client/app-config", () => ({
  injectedAgentNativeConfig: () => injectedAgentNativeConfigMock(),
  injectedAgentNativeAppId: () => injectedAgentNativeAppIdMock(),
}));

import { EnvironmentBadge } from "../../../toolkit/src/app/shared/EnvironmentBadge.js";

describe("EnvironmentBadge render", () => {
  let container: HTMLDivElement;
  let root: Root;
  let originalLocation: Location;
  let originalUserAgent: string;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    injectedAgentNativeConfigMock.mockReturnValue({});
    injectedAgentNativeAppIdMock.mockReturnValue(null);
    originalLocation = window.location;
    originalUserAgent = window.navigator.userAgent;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        hostname: "beta.plan.agent-native.com",
        href: "https://beta.plan.agent-native.com/inbox?tab=all#runs",
        replace: vi.fn(),
      },
    });
    window.localStorage?.removeItem("agent-native:beta-opt-out-until");
    window.sessionStorage?.removeItem("agent-native:force-production");
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
    delete window.__agentNativeNavigationStarted;
    Object.defineProperty(window.navigator, "userAgent", {
      configurable: true,
      value: originalUserAgent,
    });
    vi.clearAllMocks();
  });

  it("renders a non-navigating alpha pill for configured local development", () => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        hostname: "localhost",
        href: "http://localhost:3000/dispatch",
        replace: vi.fn(),
      },
    });
    injectedAgentNativeConfigMock.mockReturnValue({
      deployment: { environment: "local" },
    });
    useSessionMock.mockReturnValue({
      session: null,
      status: "unauthenticated",
    });

    act(() => root.render(<EnvironmentBadge />));

    const badge = container.querySelector('[role="status"]');
    expect(badge?.textContent).toBe("alpha");
    expect(badge?.getAttribute("aria-label")).toBe(
      "Local development environment",
    );
    expect(badge?.className).toContain("bottom-3");
    expect(badge?.className).toContain("left-3");
    expect(badge?.className).toContain("pointer-events-none");
    expect(container.querySelector("button")).toBeNull();
    expect(container.querySelector("a")).toBeNull();
  });

  it("supports an inline alpha pill for app-owned brand slots", () => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        hostname: "localhost",
        href: "http://localhost:3000/dispatch",
        replace: vi.fn(),
      },
    });
    injectedAgentNativeConfigMock.mockReturnValue({
      deployment: { environment: "local" },
    });
    useSessionMock.mockReturnValue({
      session: null,
      status: "unauthenticated",
    });

    act(() => root.render(<EnvironmentBadge placement="inline" />));

    const badge = container.querySelector('[role="status"]');
    expect(badge?.textContent).toBe("alpha");
    expect(badge?.className).toContain("inline-flex");
    expect(badge?.className).toContain("h-5");
    expect(badge?.className).not.toContain("fixed");
    expect(badge?.className).not.toContain("bottom-3");
  });

  it("shrinks only alpha labels in collapsed inline slots", () => {
    useSessionMock.mockReturnValue({
      session: null,
      status: "unauthenticated",
    });

    act(() => root.render(<EnvironmentBadge placement="inline" collapsed />));

    expect(container.querySelector("button")?.className).toContain(
      "text-[9px]",
    );

    act(() =>
      root.render(
        <EnvironmentBadge placement="inline" collapsed badgeText="beta" />,
      ),
    );

    const betaBadge = container.querySelector("button");
    expect(betaBadge?.className).toContain("text-[10px]");
    expect(betaBadge?.className).not.toContain("text-[9px]");
  });

  it("defers the alpha pill to a post-mount effect so the first client commit matches SSR's null output", async () => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        hostname: "localhost",
        href: "http://localhost:3000/dispatch",
        replace: vi.fn(),
      },
    });
    injectedAgentNativeConfigMock.mockReturnValue({
      deployment: { environment: "local" },
    });
    useSessionMock.mockReturnValue({
      session: null,
      status: "unauthenticated",
    });

    flushSync(() => root.render(<EnvironmentBadge />));
    expect(container.querySelector('[role="status"]')).toBeNull();

    await act(async () => {});

    expect(container.querySelector('[role="status"]')?.textContent).toBe(
      "alpha",
    );
  });

  it.each([
    ["localhost", "http://localhost:3000/dispatch"],
    ["preview.example.com", "https://preview.example.com/dispatch"],
  ])("hides the badge on unconfigured host %s", (hostname, href) => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { hostname, href, replace: vi.fn() },
    });
    useSessionMock.mockReturnValue({
      session: null,
      status: "unauthenticated",
    });

    act(() => root.render(<EnvironmentBadge />));

    expect(container.innerHTML).toBe("");
  });

  it.each(["clips.agent-native.com", "design.agent-native.com"])(
    "shows signed-out visitors no label on beta app %s",
    (hostname) => {
      Object.defineProperty(window, "location", {
        configurable: true,
        value: { hostname, href: `https://${hostname}/`, replace: vi.fn() },
      });
      injectedAgentNativeAppIdMock.mockReturnValue(hostname.split(".")[0]);
      useSessionMock.mockReturnValue({
        session: null,
        status: "unauthenticated",
      });

      act(() => root.render(<EnvironmentBadge />));

      expect(container.innerHTML).toBe("");
    },
  );

  it("labels apps on a shared workspace host that has no beta lane", () => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        hostname: "apps.agent-native.com",
        href: "https://apps.agent-native.com/dispatch",
        replace: vi.fn(),
      },
    });
    useSessionMock.mockReturnValue({
      session: null,
      status: "unauthenticated",
    });

    act(() => root.render(<EnvironmentBadge appId="dispatch" />));

    expect(container.querySelector('[role="status"]')?.textContent).toBe(
      "alpha",
    );
  });

  it("opens development feedback for signed-out visitors", () => {
    useSessionMock.mockReturnValue({
      session: null,
      status: "unauthenticated",
    });

    act(() => root.render(<EnvironmentBadge />));

    const trigger = container.querySelector("button");
    expect(trigger?.textContent).toBe("alpha");
    expect(trigger?.className).toContain("border-primary/80");
    expect(trigger?.className).toContain("bottom-3");
    expect(trigger?.className).toContain("left-3");

    act(() => {
      trigger?.dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true }),
      );
      trigger?.click();
    });

    const popover = document.body.querySelector('[data-side="top"]');
    expect(popover?.textContent).toContain("Under active development");
    expect(popover?.textContent).toContain(
      "This template is under active development",
    );
    expect(
      popover?.querySelector('button[aria-label="Send feedback"]'),
    ).not.toBeNull();
  });

  it("opens development feedback for non-builder users", () => {
    useSessionMock.mockReturnValue({
      session: { email: "person@example.com" },
      status: "authenticated",
    });

    act(() => root.render(<EnvironmentBadge />));

    const trigger = container.querySelector("button");
    expect(trigger?.textContent).toBe("alpha");

    act(() => {
      trigger?.dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true }),
      );
      trigger?.click();
    });

    expect(document.body.textContent).toContain("Under active development");
    expect(
      document.body.querySelector('button[aria-label="Send feedback"]'),
    ).not.toBeNull();
  });

  it("opens an inline chip menu for @builder.io employees", () => {
    useSessionMock.mockReturnValue({
      session: { email: "shawn@builder.io" },
      status: "authenticated",
    });

    act(() => root.render(<EnvironmentBadge placement="inline" />));

    const trigger = container.querySelector("button");
    expect(trigger?.textContent).toBe("alpha");
    expect(trigger?.className).toContain("shrink-0"); // oracle-change: the inline chip is a Base UI badge that owns its display, so only its layout class is asserted
    expect(trigger?.className).not.toContain("fixed");

    act(() => {
      trigger?.dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true }),
      );
      trigger?.click();
    });

    expect(document.body.querySelector('[data-side="bottom"]')).not.toBeNull();
  });

  it("keeps the chip linked to production for builder visitors", () => {
    useSessionMock.mockReturnValue({
      session: { email: "steve@builder.io" },
      status: "authenticated",
    });

    act(() => root.render(<EnvironmentBadge />));
    const trigger = container.querySelector("button");
    expect(trigger).not.toBeNull();

    act(() => {
      trigger?.dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true }),
      );
      trigger?.click();
    });

    const popover = document.body.querySelector('[data-side="top"]');
    expect(popover?.getAttribute("data-align")).toBe("start");
    expect(popover?.textContent).toContain("You're on Agent-Native Alpha");

    const productionLink = [...document.body.querySelectorAll("a")].find(
      (link) => link.textContent?.includes("Switch to production"),
    );
    const productionHref = productionLink?.getAttribute("href");
    expect(productionHref).toContain(
      "https://plan.agent-native.com/inbox?tab=all&agentNativeBetaOptOut=",
    );
    const expiry = Number(
      new URL(productionHref!).searchParams.get("agentNativeBetaOptOut"),
    );
    expect(expiry).toBeGreaterThan(Date.now());
  });

  it("hides the badge for the current page without persisting the choice", () => {
    useSessionMock.mockReturnValue({
      session: { email: "steve@builder.io" },
      status: "authenticated",
    });

    act(() => root.render(<EnvironmentBadge />));
    const trigger = container.querySelector("button");
    expect(trigger).not.toBeNull();

    act(() => {
      trigger?.dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true }),
      );
      trigger?.click();
    });

    const hideButton = [
      ...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ].find((item) => item.textContent.includes("Hide badge")); // oracle-change: the switcher is now a Base UI menu, so Hide badge is a menu item without the button styling
    expect(hideButton).not.toBeUndefined();

    act(() => hideButton?.click());

    expect(container.innerHTML).toBe("");
    expect(
      window.localStorage?.getItem("agent-native:beta-opt-out-until"),
    ).toBeNull();
  });

  it("supports configurable badgeText prop and config", () => {
    useSessionMock.mockReturnValue({
      session: { email: "steve@builder.io" },
      status: "authenticated",
    });

    act(() => root.render(<EnvironmentBadge badgeText="beta" />));
    expect(container.querySelector("button")?.textContent).toBe("beta");

    injectedAgentNativeConfigMock.mockReturnValue({
      deployment: { badgeText: "custom" },
    });
    act(() => root.render(<EnvironmentBadge key="custom" />));
    expect(container.querySelector("button")?.textContent).toBe("custom");
  });

  it("opens development feedback on production for non-employee sessions", () => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        hostname: "plan.agent-native.com",
        href: "https://plan.agent-native.com/inbox?tab=all#runs",
        replace: vi.fn(),
      },
    });
    useSessionMock.mockReturnValue({
      session: { email: "person@example.com" },
      status: "authenticated",
    });

    act(() => root.render(<EnvironmentBadge />));

    const trigger = container.querySelector("button");
    expect(trigger?.textContent).toBe("alpha");

    act(() => {
      trigger?.dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true }),
      );
      trigger?.click();
    });

    const popover = document.body.querySelector('[data-side="top"]');
    expect(popover?.textContent).toContain("Under active development");
  });

  it("automatically redirects an employee from production to beta", () => {
    const replace = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        hostname: "plan.agent-native.com",
        href: "https://plan.agent-native.com/inbox?tab=all#runs",
        origin: "https://plan.agent-native.com",
        pathname: "/inbox",
        replace,
      },
    });
    useSessionMock.mockReturnValue({
      session: { email: "employee@builder.io" },
      status: "authenticated",
    });

    act(() => root.render(<EnvironmentBadge />));

    expect(replace).toHaveBeenCalledWith(
      "https://beta.plan.agent-native.com/inbox?tab=all#runs",
    );
  });

  it("keeps an employee on production for a forced browser session", () => {
    const replace = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        hostname: "plan.agent-native.com",
        href: "https://plan.agent-native.com/inbox?force=true",
        replace,
      },
    });
    useSessionMock.mockReturnValue({
      session: { email: "employee@builder.io" },
      status: "authenticated",
    });

    act(() => root.render(<EnvironmentBadge />));

    expect(replace).not.toHaveBeenCalled();
    expect(window.sessionStorage.getItem("agent-native:force-production")).toBe(
      "1",
    );
  });

  it("keeps an Electron employee on production after sign-in", () => {
    const replace = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        hostname: "plan.agent-native.com",
        href: "https://plan.agent-native.com/inbox?tab=all#runs",
        replace,
      },
    });
    Object.defineProperty(window.navigator, "userAgent", {
      configurable: true,
      value:
        "Mozilla/5.0 AgentNative/0.1.150-nightly.253 Electron/43.4.0 AgentNativeDesktop/0.1.150-nightly.253",
    });
    useSessionMock.mockReturnValue({
      session: { email: "employee@builder.io" },
      status: "authenticated",
    });

    act(() => root.render(<EnvironmentBadge />));

    expect(replace).not.toHaveBeenCalled();
  });

  it("does not redirect when production carries a valid opt-out", () => {
    const replace = vi.fn();
    const expiry = Date.now() + 60 * 60 * 1000;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        hostname: "plan.agent-native.com",
        href: `https://plan.agent-native.com/inbox?agentNativeBetaOptOut=${expiry}`,
        replace,
      },
    });
    useSessionMock.mockReturnValue({
      session: { email: "employee@builder.io" },
      status: "authenticated",
    });

    act(() => root.render(<EnvironmentBadge />));

    expect(replace).not.toHaveBeenCalled();
    expect(window.history.replaceState).toBeDefined();
  });
});
