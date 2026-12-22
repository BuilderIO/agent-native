// @vitest-environment happy-dom

import { getOnboardingAppProfileForId } from "@agent-native/core/onboarding/app-profile-data";
import { WORKSPACE_SERVICES } from "@agent-native/core/onboarding/workspace-services";
import { TooltipProvider } from "@agent-native/toolkit/ui/tooltip";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT:
    () => (_key: string, options?: { defaultValue?: string; count?: number }) =>
      (options?.defaultValue ?? _key).replace(
        "{{count}}",
        String(options?.count ?? ""),
      ),
}));

import { BuilderConnectPopover } from "./BuilderConnectPopover.js";
import { getBuilderIncludedBenefitCapabilities } from "./BuilderIncludedBenefitsDisclosure.js";
import { DeferredBuilderConnectPopover } from "./deferred-builder-connect-popover.js";

const appIdentity = vi.hoisted(() => ({ templateId: null as string | null }));

vi.mock("./shell/app-identity.js", () => ({
  currentTemplateId: () => appIdentity.templateId,
}));

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  appIdentity.templateId = null;
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

it("shows all nine included services when an app profile omits design intelligence", () => {
  const clipsCapabilities = [
    ...WORKSPACE_SERVICES.filter((service) => service.everyApp).map(
      (service) => ({ ...service.capability, service: service.id }),
    ),
    {
      id: "system-one",
      label: "Decision model (Jev)",
      required: false,
      suggested: true,
      builderIncluded: true,
      keySummary: "Jev decision model key",
      why: "Uses Builder-managed access when available.",
    },
  ];
  const included = getBuilderIncludedBenefitCapabilities(clipsCapabilities);

  expect(included.map((capability) => capability.id)).toContain(
    "design-system-intelligence",
  );
  expect(
    included.filter(
      (capability) => capability.id !== "llm" && capability.service !== "model",
    ),
  ).toHaveLength(9);
});

function connectButton(): HTMLButtonElement {
  const button = container.querySelector<HTMLButtonElement>(
    "[data-testid='connect-builder']",
  );
  if (!button) throw new Error("connect trigger not rendered");
  return button;
}

function click(element: HTMLElement) {
  act(() => {
    element.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true }),
    );
  });
}

function render(node: React.ReactElement) {
  act(() => root.render(React.createElement(TooltipProvider, null, node)));
}

function trigger() {
  return React.createElement("button", {
    type: "button",
    "data-testid": "connect-builder",
  });
}

async function finishLazyLoad() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe("BuilderConnectPopover", () => {
  it("offers one connect action when provisioning is unavailable", async () => {
    const onConnect = vi.fn();
    const flow = {
      connecting: false,
      start: vi.fn(),
      statusResolved: true,
      agentNativeProvisioningEnabled: false,
    };

    render(
      React.createElement(
        DeferredBuilderConnectPopover,
        {
          flow,
          onConnect,
          contentTestId: "consent",
          primaryTestId: "connect",
        },
        trigger(),
      ),
    );
    click(connectButton());
    expect(flow.start).not.toHaveBeenCalled();
    expect(onConnect).not.toHaveBeenCalled();

    await finishLazyLoad();

    let consent = document.querySelector("[data-testid='consent']");
    expect(consent).not.toBeNull();
    const connect = consent?.querySelector<HTMLButtonElement>(
      "[data-testid='connect']",
    );
    expect(connect?.disabled).toBe(false);
    expect(consent?.querySelector("[data-testid='sign-in']")).toBeNull();
    expect(consent?.textContent).toContain(
      "Create a Builder.io account or sign in to connect.",
    );
    expect(connect?.textContent).toContain("Connect Builder.io");

    click(connect!);
    expect(onConnect).toHaveBeenLastCalledWith(false);
    expect(flow.start).not.toHaveBeenCalled();
  });

  it("opens immediately while Builder status is unresolved", () => {
    const onConnect = vi.fn();
    const retry = vi.fn(() => true);
    const flow = {
      connecting: false,
      start: vi.fn(),
      retry,
      statusResolved: false,
      agentNativeProvisioningEnabled: false,
    };

    render(
      React.createElement(
        BuilderConnectPopover,
        {
          flow,
          onConnect,
          contentTestId: "consent",
          primaryTestId: "connect",
        },
        trigger(),
      ),
    );
    click(connectButton());

    expect(document.querySelector("[data-testid='consent']")).not.toBeNull();
    expect(
      document.querySelector<HTMLButtonElement>("[data-testid='connect']")
        ?.disabled,
    ).toBe(false);
    expect(document.querySelector("[data-testid='sign-in']")).toBeNull();
    click(document.querySelector("[data-testid='connect']") as HTMLElement);
    expect(onConnect).toHaveBeenCalledExactlyOnceWith(false);
    expect(retry).not.toHaveBeenCalled();
    expect(flow.start).not.toHaveBeenCalled();
  });

  it("shows a resolved state when status checks are disabled", async () => {
    const flow = {
      connecting: false,
      statusCheckEnabled: false,
      statusResolved: false,
      agentNativeProvisioningEnabled: false,
      start: vi.fn(),
    };

    render(
      React.createElement(
        DeferredBuilderConnectPopover,
        {
          flow,
          contentTestId: "consent",
          primaryTestId: "connect",
        },
        trigger(),
      ),
    );
    click(connectButton());
    await finishLazyLoad();

    const consent = document.querySelector("[data-testid='consent']");
    expect(consent?.textContent).toContain(
      "Create a Builder.io account or sign in to connect.",
    );
    expect(consent?.textContent).not.toContain("Checking whether");
    expect(
      consent?.querySelector<HTMLButtonElement>("[data-testid='connect']")
        ?.disabled,
    ).toBe(false);
    expect(consent?.querySelector("[data-testid='sign-in']")).toBeNull();
  });

  it("keeps one connect action available after a Builder status read fails", () => {
    const retry = vi.fn(() => true);
    const onConnect = vi.fn();
    const flow = {
      connecting: false,
      start: vi.fn(),
      retry,
      statusResolved: true,
      statusReadSettledCount: 2,
      errorKind: "status-read",
      agentNativeProvisioningEnabled: false,
      error: "Couldn't reach Builder to check your account. Retrying.",
    };

    render(
      React.createElement(
        BuilderConnectPopover,
        {
          flow,
          onConnect,
          contentTestId: "consent",
          primaryTestId: "connect",
        },
        trigger(),
      ),
    );
    click(connectButton());

    const consent = document.querySelector("[data-testid='consent']");
    expect(consent?.textContent).toContain(
      "Couldn't read the Builder.io connections.",
    );
    expect(consent?.textContent).not.toContain("Retrying.");
    expect(consent?.querySelector("[data-testid='sign-in']")).toBeNull();
    const connect = consent?.querySelector<HTMLButtonElement>(
      "[data-testid='connect']",
    );
    expect(connect?.textContent).toContain("Connect Builder.io");
    expect(connect?.disabled).toBe(false);
    click(
      [...(consent?.querySelectorAll("button") ?? [])].find(
        (button) => button.textContent === "Retry",
      ) as HTMLElement,
    );
    expect(retry).toHaveBeenCalledOnce();
    click(connect!);
    expect(onConnect).toHaveBeenCalledExactlyOnceWith(false);
    expect(flow.start).not.toHaveBeenCalled();
  });

  it("shows a connection error after an earlier status read failure", () => {
    const flow = {
      connecting: false,
      start: vi.fn(),
      retry: vi.fn(() => true),
      statusResolved: false,
      statusReadSettledCount: 1,
      errorKind: "connection" as const,
      agentNativeProvisioningEnabled: true,
      error: "Couldn't create your Builder account. Try again.",
    };

    render(
      React.createElement(
        BuilderConnectPopover,
        {
          flow,
          contentTestId: "consent",
          primaryTestId: "create",
          secondaryTestId: "sign-in",
        },
        trigger(),
      ),
    );
    click(connectButton());

    const consent = document.querySelector("[data-testid='consent']");
    expect(consent?.textContent).toContain(
      "Couldn't create your Builder account. Try again.",
    );
    expect(consent?.textContent).not.toContain(
      "Couldn't read the Builder.io connections.",
    );
    expect(
      [...(consent?.querySelectorAll("button") ?? [])].some(
        (button) => button.textContent === "Retry",
      ),
    ).toBe(false);
  });

  it("allows an explicit one-click handler for a custom flow", () => {
    const onConnect = vi.fn();
    const flow = {
      connecting: false,
      start: vi.fn(),
    };

    render(
      React.createElement(
        BuilderConnectPopover,
        {
          flow,
          onConnect,
          canProvisionAccount: true,
          contentTestId: "consent",
          primaryTestId: "create",
        },
        trigger(),
      ),
    );
    click(connectButton());

    const create = document.querySelector<HTMLButtonElement>(
      "[data-testid='create']",
    );
    expect(create?.disabled).toBe(false);
    click(create!);
    expect(onConnect).toHaveBeenCalledExactlyOnceWith(true);
    expect(flow.start).not.toHaveBeenCalled();
  });

  it("opens beside the trigger unless the caller places it", () => {
    const flow = { connecting: false, start: vi.fn() };
    const chooser = () =>
      document.querySelector<HTMLElement>(
        "[aria-labelledby='builder-connect-popover-title']",
      );

    render(React.createElement(BuilderConnectPopover, { flow }, trigger()));
    click(connectButton());
    expect(chooser()?.dataset.side).toBe("right");
    expect(chooser()?.dataset.align).toBe("center");

    act(() => root.unmount());
    root = createRoot(container);
    render(
      React.createElement(
        BuilderConnectPopover,
        { flow, side: "bottom", align: "end" },
        trigger(),
      ),
    );
    click(connectButton());
    expect(chooser()?.dataset.side).toBe("bottom");
    expect(chooser()?.dataset.align).toBe("end");
  });

  it("opens the chooser first and sends Create and activate to provisioning", async () => {
    const open = vi.spyOn(window, "open");
    const flow = {
      connecting: false,
      statusResolved: true,
      agentNativeProvisioningEnabled: true,
      start: vi.fn(),
    };

    render(
      React.createElement(
        DeferredBuilderConnectPopover,
        {
          flow,
          contentTestId: "consent",
          primaryTestId: "create",
          secondaryTestId: "sign-in",
        },
        trigger(),
      ),
    );
    click(connectButton());
    await finishLazyLoad();

    expect(document.body.textContent).toContain("Create and activate");
    expect(document.body.textContent).toContain("I have a Builder.io account");
    expect(flow.start).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();

    click(document.querySelector("[data-testid='create']") as HTMLElement);

    expect(flow.start).toHaveBeenCalledExactlyOnceWith({
      provisionAccount: true,
    });
    expect(open).not.toHaveBeenCalled();
  });

  it("keeps the chooser busy during activation and closes after it succeeds", () => {
    const onConnect = vi.fn();
    const flow = {
      connecting: false,
      configured: false,
      error: null,
      start: vi.fn(),
      statusResolved: true,
      agentNativeProvisioningEnabled: true,
      accountExists: false,
    };
    const renderPopover = () =>
      render(
        React.createElement(
          BuilderConnectPopover,
          {
            flow,
            onConnect,
            contentTestId: "consent",
            primaryTestId: "create",
            secondaryTestId: "sign-in",
          },
          trigger(),
        ),
      );

    renderPopover();
    click(connectButton());

    const consent = document.querySelector("[data-testid='consent']");
    expect(consent?.textContent).toContain(
      "Create a new account to activate free credits, or continue with an existing account.",
    );
    expect(consent?.textContent).not.toContain(
      "You already have a Builder.io account",
    );
    expect(consent?.querySelector("[data-testid='create']")?.textContent).toBe(
      "Create and activate",
    );
    expect(consent?.querySelector("[data-testid='sign-in']")?.textContent).toBe(
      "I have a Builder.io account",
    );
    expect(consent?.textContent).toContain("Activate free credits");
    expect(consent?.textContent).toContain("Terms of Service");
    expect(consent?.textContent).toContain("Privacy Policy");

    click(consent?.querySelector("[data-testid='create']") as HTMLElement);
    expect(onConnect).toHaveBeenLastCalledWith(true);
    flow.connecting = true;
    renderPopover();
    expect(document.body.querySelector('[role="status"]')).not.toBeNull();
    expect(
      document.querySelector<HTMLButtonElement>("[data-testid='sign-in']")
        ?.disabled,
    ).toBe(true);

    flow.connecting = false;
    flow.configured = true;
    renderPopover();
    expect(document.querySelector("[data-testid='consent']")).toBeNull();
  });

  it("offers only sign-in after activation finds an existing account", () => {
    const flow = {
      connecting: false,
      start: vi.fn(),
      statusResolved: true,
      agentNativeProvisioningEnabled: true,
      accountExists: false,
    };
    const props = {
      flow,
      contentTestId: "consent",
      primaryTestId: "create",
      secondaryTestId: "sign-in",
    };

    render(React.createElement(BuilderConnectPopover, props, trigger()));
    click(connectButton());
    click(
      document.querySelector(
        "[data-testid='consent'] [data-testid='create']",
      ) as HTMLElement,
    );
    expect(flow.start).toHaveBeenCalledWith({ provisionAccount: true });

    render(
      React.createElement(
        BuilderConnectPopover,
        { ...props, flow: { ...flow, accountExists: true } },
        trigger(),
      ),
    );

    const consent = document.querySelector("[data-testid='consent']");
    const existingAccount = consent?.querySelector<HTMLButtonElement>(
      "[data-testid='create']",
    );
    expect(existingAccount?.textContent).toBe("I have a Builder.io account");
    expect(consent?.textContent).not.toContain("Create and activate");
    expect(consent?.querySelector("[data-testid='sign-in']")).toBeNull();
    expect(existingAccount?.getAttribute("aria-describedby")).toBe(
      "builder-connect-popover-account-exists",
    );
    expect(
      document.getElementById("builder-connect-popover-description"),
    ).toBeNull();
    click(existingAccount!);
    expect(flow.start).toHaveBeenLastCalledWith({ provisionAccount: false });
  });

  it("shows included services collapsed and stacks both choices above the terms", () => {
    const flow = {
      connecting: false,
      start: vi.fn(),
      statusResolved: true,
      agentNativeProvisioningEnabled: true,
    };
    const props = {
      flow,
      onConnect: vi.fn(),
      appId: "calendar",
      contentTestId: "consent",
      primaryTestId: "create",
      secondaryTestId: "sign-in",
    };

    render(React.createElement(BuilderConnectPopover, props, trigger()));
    click(connectButton());

    const consent = document.querySelector("[data-testid='consent']");
    const create = consent?.querySelector("[data-testid='create']");
    const signIn = consent?.querySelector("[data-testid='sign-in']");
    const terms = Array.from(consent?.querySelectorAll("p") ?? []).find((p) =>
      p.querySelector("a"),
    );
    expect(create && signIn && terms).toBeTruthy();
    expect(consent?.textContent).toContain("Included free");
    expect(consent?.textContent).toContain(
      "15 free credits a day, up to 60 a month",
    );
    expect(signIn?.parentElement).toBe(create?.parentElement);
    expect(create!.compareDocumentPosition(signIn!)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(signIn!.compareDocumentPosition(terms!)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(signIn!.className).toContain("bg-secondary");

    const services = consent?.querySelector<HTMLElement>(
      "[data-testid='builder-included-services']",
    );
    const servicesToggle = services?.querySelector<HTMLButtonElement>(
      "button[aria-expanded]",
    );
    expect(servicesToggle?.getAttribute("aria-expanded")).toBe("false");
    expect(
      Array.from(
        servicesToggle?.querySelectorAll(":scope > span > span") ?? [],
      ).map((line) => line.textContent),
    ).toEqual([
      "Included free",
      "15 free credits a day, up to 60 a month",
      "LLM credits + 9 more services",
    ]);
    click(servicesToggle!);
    expect(servicesToggle?.getAttribute("aria-expanded")).toBe("true");
  });

  it("offers account creation without credit copy where commercial surfaces are hidden", () => {
    vi.stubGlobal("__AGENT_NATIVE_APP_CONFIG__", {
      billing: { commercialSurfaces: "hide" },
    });
    const flow = {
      connecting: false,
      start: vi.fn(),
      statusResolved: true,
      agentNativeProvisioningEnabled: true,
      accountExists: false,
    };
    const props = {
      flow,
      onConnect: vi.fn(),
      appId: "calendar",
      contentTestId: "consent",
      primaryTestId: "create",
      secondaryTestId: "sign-in",
    };

    render(React.createElement(BuilderConnectPopover, props, trigger()));
    click(connectButton());

    const consent = document.querySelector("[data-testid='consent']");
    expect(consent?.querySelector("h2")?.textContent).toBe(
      "Connect Builder.io",
    );
    expect(consent?.textContent).not.toMatch(/credit|included free/i);
    expect(
      consent?.querySelector("[data-testid='builder-included-services']"),
    ).toBeNull();
    const create = consent?.querySelector("[data-testid='create']");
    expect(create?.textContent).toBe("Create and activate");
    expect(create?.hasAttribute("aria-describedby")).toBe(false);
    expect(consent?.querySelector("[data-testid='sign-in']")).not.toBeNull();

    render(
      React.createElement(
        BuilderConnectPopover,
        { ...props, flow: { ...flow, connecting: true } },
        trigger(),
      ),
    );
    const connecting = document.querySelector("[data-testid='consent']");
    expect(connecting?.textContent).not.toMatch(/credit/i);
    const status = connecting?.querySelector('[role="status"]');
    expect(status?.getAttribute("aria-live")).toBe("polite");
    expect(status?.textContent).toBe("Setting up Builder.io…");
  });

  it("prefers the assigned workspace profile over the template profile", () => {
    appIdentity.templateId = "calendar";
    vi.stubGlobal("__AGENT_NATIVE_APP_ID__", "assets");
    const flow = {
      connecting: false,
      start: vi.fn(),
      statusResolved: true,
      agentNativeProvisioningEnabled: true,
    };

    render(React.createElement(BuilderConnectPopover, { flow }, trigger()));
    click(connectButton());

    const expectedMoreCount = getBuilderIncludedBenefitCapabilities(
      getOnboardingAppProfileForId("assets").capabilities,
    ).filter(
      (capability) => capability.id !== "llm" && capability.service !== "model",
    ).length;
    const servicesToggle = document.querySelector<HTMLButtonElement>(
      "[data-testid='builder-included-services'] button[aria-expanded]",
    );
    expect(servicesToggle?.textContent?.replace(/\s+/g, " ").trim()).toContain(
      `+ ${expectedMoreCount} more services`,
    );
  });
});

it("shows a cancel action while the Builder connection is waiting", () => {
  const cancel = vi.fn();
  render(
    React.createElement(
      BuilderConnectPopover,
      {
        flow: {
          connecting: true,
          start: vi.fn(),
          cancel,
          statusResolved: true,
          agentNativeProvisioningEnabled: false,
        },
      },
      trigger(),
    ),
  );

  const buttons = container.querySelectorAll("button");
  expect(buttons).toHaveLength(2);
  expect(buttons[1]?.textContent).toBe("common.cancel");
  click(buttons[1]!);
  expect(cancel).toHaveBeenCalledTimes(1);
});
