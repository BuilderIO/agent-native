// @vitest-environment happy-dom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CreateAppFlow, describeNewAppAccess } from "./create-app-popover";

const sendToAgentChatMock = vi.hoisted(() => vi.fn());
const devState = vi.hoisted(() => ({ isDevMode: false }));
const frameState = vi.hoisted(() => ({ inBuilderFrame: false }));
const builderConnectFlowState = vi.hoisted(() => ({
  connecting: false,
  agentNativeProvisioningEnabled: true,
  start: vi.fn(),
}));
const startWorkspaceAppCreationResponse = vi.hoisted<{ result: unknown }>(
  () => ({
    result: {
      mode: "builder",
      appId: "qa-dashboard",
      url: "https://branch.example.test",
    },
  }),
);

vi.mock("@agent-native/core/client/agent-chat", () => ({
  sendToAgentChat: sendToAgentChatMock,
  useDevMode: () => ({ isDevMode: devState.isDevMode }),
}));

vi.mock("@agent-native/core/client/host", () => ({
  isInBuilderFrame: () => frameState.inBuilderFrame,
}));

vi.mock("@agent-native/toolkit/app/settings/useBuilderStatus", () => ({
  useBuilderConnectFlow: () => ({
    configured: false,
    connecting: builderConnectFlowState.connecting,
    error: null,
    statusResolved: true,
    agentNativeProvisioningEnabled:
      builderConnectFlowState.agentNativeProvisioningEnabled,
    start: builderConnectFlowState.start,
  }),
}));

vi.mock("@agent-native/toolkit/app/settings", async () => {
  const { BuilderConnectPopover } =
    await import("../../../toolkit/src/app/settings/BuilderConnectPopover.js");
  return { BuilderConnectPopover };
});

vi.mock("@agent-native/toolkit/app/chat/composer/index", async () => {
  const ReactModule = await import("react");
  return {
    PromptComposer: ({
      onSubmit,
      placeholder,
      disabled,
    }: {
      onSubmit: (text: string, files: File[], references: unknown[]) => void;
      placeholder?: string;
      disabled?: boolean;
    }) => {
      const [value, setValue] = ReactModule.useState("");
      return ReactModule.createElement(
        "div",
        null,
        ReactModule.createElement("textarea", {
          "aria-label": "Prompt",
          placeholder,
          value,
          onChange: (event: React.ChangeEvent<HTMLTextAreaElement>) =>
            setValue(event.target.value),
        }),
        ReactModule.createElement(
          "button",
          {
            disabled: disabled || !value.trim(),
            onClick: () => onSubmit(value, [], []),
            type: "button",
          },
          "Create app",
        ),
      );
    },
  };
});

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function findButton(container: HTMLElement, text: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll("button")).find(
    (candidate) => candidate.textContent?.includes(text),
  );
  if (!button) throw new Error(`Button not found: ${text}`);
  return button as HTMLButtonElement;
}

function changeValue(
  element: HTMLInputElement | HTMLTextAreaElement,
  value: string,
) {
  const setter = Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(element),
    "value",
  )?.set;
  act(() => {
    setter?.call(element, value);
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

describe("CreateAppFlow", () => {
  let container: HTMLDivElement;
  let root: Root;
  let fetchSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    devState.isDevMode = false;
    frameState.inBuilderFrame = false;
    builderConnectFlowState.connecting = false;
    builderConnectFlowState.agentNativeProvisioningEnabled = true;
    builderConnectFlowState.start.mockReset();
    startWorkspaceAppCreationResponse.result = {
      mode: "builder",
      appId: "qa-dashboard",
      url: "https://branch.example.test",
    };
    sendToAgentChatMock.mockReset();
    fetchSpy = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("get-vault-access-settings")) {
        return jsonResponse({ mode: "all-apps" });
      }
      if (url.includes("list-vault-secret-options")) {
        return jsonResponse([]);
      }
      if (url.includes("list-workspace-resource-options")) {
        return jsonResponse([]);
      }
      if (url.includes("start-workspace-app-creation")) {
        return jsonResponse(startWorkspaceAppCreationResponse.result);
      }
      return jsonResponse({ error: `Unexpected URL: ${url}` }, 404);
    });
    vi.stubGlobal("fetch", fetchSpy);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function renderAndSubmit(
    prompt: string,
    props: { onClose?: () => void; onCreated?: () => void } = {},
  ) {
    await act(async () => {
      root.render(React.createElement(CreateAppFlow, props));
    });

    changeValue(
      container.querySelector('textarea[aria-label="Prompt"]')!,
      prompt,
    );

    await act(async () => {
      findButton(container, "Create app").click();
    });
  }

  it("renders a Use Builder.io control when Builder is not connected", async () => {
    const openBuilder = vi.spyOn(window, "open");
    startWorkspaceAppCreationResponse.result = {
      mode: "builder-unavailable",
      reason: "builder-not-connected",
      message: "Use Builder.io for this user",
      appId: "quality",
    };
    await renderAndSubmit("Build a quality dashboard");

    await act(async () => {
      await vi.waitFor(() =>
        expect(container.textContent).toContain("Use Builder.io for this user"),
      );
    });

    const connectButton = findButton(container, "Use Builder.io");
    act(() => {
      connectButton.click();
    });
    expect(document.body.textContent).toContain("Create and activate");
    expect(builderConnectFlowState.start).not.toHaveBeenCalled();
    act(() => {
      findButton(document.body, "Create and activate").click();
    });
    expect(builderConnectFlowState.start).toHaveBeenCalledExactlyOnceWith({
      provisionAccount: true,
    });
    expect(openBuilder).not.toHaveBeenCalled();
    const localLink = container.querySelector<HTMLAnchorElement>(
      "[data-create-app-local-link]",
    );
    expect(localLink?.textContent).toContain("Create locally");
    expect(localLink?.href).toBe(
      "https://www.agent-native.com/docs/multi-app-workspace#adding-a-new-app",
    );
  });

  it("sends the shared scaffold prompt to Builder when already in Builder", async () => {
    frameState.inBuilderFrame = true;
    await renderAndSubmit("Build a quality dashboard");

    expect(sendToAgentChatMock).toHaveBeenCalledTimes(1);
    expect(sendToAgentChatMock).toHaveBeenCalledWith(
      expect.objectContaining({ submit: true, type: "code" }),
    );
    expect(
      fetchSpy.mock.calls.some(([input]) =>
        String(input).includes("start-workspace-app-creation"),
      ),
    ).toBe(false);
  });

  it("reuses an empty local chat for direct dev-mode app creation", async () => {
    devState.isDevMode = true;

    await renderAndSubmit("Build a quality dashboard");

    expect(sendToAgentChatMock).toHaveBeenCalledWith(
      expect.objectContaining({
        submit: true,
        type: "code",
        newTab: true,
        reuseEmptyTab: true,
      }),
    );
    expect(
      fetchSpy.mock.calls.some(([input]) =>
        String(input).includes("start-workspace-app-creation"),
      ),
    ).toBe(false);
  });

  it("opens a fresh local chat when the server hands off app creation", async () => {
    startWorkspaceAppCreationResponse.result = {
      mode: "local-agent",
      appId: "quality-dashboard",
      prompt: "Create the quality dashboard in the new workspace app.",
      message: "Starting the local coding chat.",
    };
    const onClose = vi.fn();

    await renderAndSubmit("Build a quality dashboard", { onClose });

    expect(sendToAgentChatMock).toHaveBeenCalledWith({
      message: "Create the quality dashboard in the new workspace app.",
      submit: true,
      type: "code",
      newTab: true,
      reuseEmptyTab: true,
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("notifies the parent after Builder accepts app creation", async () => {
    const onCreated = vi.fn();

    await renderAndSubmit("Build a quality dashboard", { onCreated });

    expect(onCreated).toHaveBeenCalledTimes(1);
  });

  it("renders the error affordance and a Try again control for builder-error, without a Builder setup control", async () => {
    startWorkspaceAppCreationResponse.result = {
      mode: "builder-unavailable",
      reason: "builder-error",
      message: "Builder rejected the request.",
      appId: "quality",
      detail: "500 from Builder",
      projectId: "proj_1",
    };
    await renderAndSubmit("Build a quality dashboard");

    await act(async () => {
      await vi.waitFor(() =>
        expect(container.textContent).toContain(
          "Builder rejected the request.",
        ),
      );
    });

    const matchingDivs = Array.from(container.querySelectorAll("div")).filter(
      (el) => el.textContent?.includes("Builder rejected the request."),
    );
    expect(
      matchingDivs.some((el) => el.className.includes("border-destructive")),
    ).toBe(true);

    expect(() => findButton(container, "Use Builder.io")).toThrow();
    expect(findButton(container, "Try again")).toBeTruthy();
  });

  it("shows a Builder rejection as an error with no Try again control", async () => {
    const message =
      "Builder refused to start the app branch: A signed-in caller can only run the agent as themselves. Retrying will not help; ask a workspace admin to check the workspace's Builder connection and space membership.";
    startWorkspaceAppCreationResponse.result = {
      mode: "builder-unavailable",
      reason: "builder-rejected",
      message,
      appId: "release-notes-tracker",
      projectId: "proj_1",
    };
    await renderAndSubmit("Build a release notes tracker");

    await act(async () => {
      await vi.waitFor(() => expect(container.textContent).toContain(message));
    });
    expect(container.textContent).not.toContain("usually temporary");
    expect(
      Array.from(container.querySelectorAll("div")).some(
        (el) =>
          el.textContent.includes(message) &&
          el.className.includes("border-destructive"),
      ),
    ).toBe(true);
    expect(() => findButton(container, "Try again")).toThrow();
  });

  it("asks Builder for a short app id from a long sentence prompt", async () => {
    await renderAndSubmit(
      "Build a release notes tracker where team members can draft, review, and publish release notes",
    );

    const call = fetchSpy.mock.calls.find(([input]) =>
      String(input).includes("start-workspace-app-creation"),
    );
    expect(JSON.parse(String(call?.[1]?.body))).toMatchObject({
      appId: "release-notes-tracker",
    });
  });

  it("renders coming-soon messages neutrally with no Builder setup control", async () => {
    startWorkspaceAppCreationResponse.result = {
      mode: "coming-soon",
      message: "This template is coming soon.",
      appId: "quality",
    };
    await renderAndSubmit("Build a quality dashboard");

    await act(async () => {
      await vi.waitFor(() =>
        expect(container.textContent).toContain(
          "This template is coming soon.",
        ),
      );
    });

    const matchingDivs = Array.from(container.querySelectorAll("div")).filter(
      (el) => el.textContent?.includes("This template is coming soon."),
    );
    expect(
      matchingDivs.some((el) => el.className.includes("border-destructive")),
    ).toBe(false);
    expect(() => findButton(container, "Use Builder.io")).toThrow();
    expect(() => findButton(container, "Try again")).toThrow();
  });

  it("replaces the composer with Builder branch progress and success states", async () => {
    let resolveBuilderRequest: ((response: Response) => void) | undefined;
    fetchSpy.mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("get-vault-access-settings")) {
        return jsonResponse({ mode: "all-apps" });
      }
      if (
        url.includes("list-vault-secret-options") ||
        url.includes("list-workspace-resource-options")
      ) {
        return jsonResponse([]);
      }
      if (url.includes("start-workspace-app-creation")) {
        return new Promise<Response>((resolve) => {
          resolveBuilderRequest = resolve;
        });
      }
      return jsonResponse({ error: `Unexpected URL: ${url}` }, 404);
    });

    await renderAndSubmit("Build a quality dashboard");

    await act(async () => {
      await vi.waitFor(() => {
        expect(container.textContent).toContain("Creating your Builder branch");
      });
    });
    expect(container.textContent).not.toContain("Dispatch keys");

    await act(async () => {
      resolveBuilderRequest?.(
        jsonResponse({
          mode: "builder",
          appId: "quality-dashboard",
          url: "https://branch.example.test",
        }),
      );
    });

    await act(async () => {
      await vi.waitFor(() => {
        expect(container.textContent).toContain("Your Builder branch is ready");
      });
    });
    const branchLink = Array.from(container.querySelectorAll("a")).find(
      (candidate) => candidate.textContent?.includes("Open in Builder"),
    );
    expect(branchLink?.getAttribute("href")).toBe(
      "https://branch.example.test",
    );
  });
});

describe("describeNewAppAccess", () => {
  it("names what a new app may use in plain words", () => {
    expect(
      describeNewAppAccess({
        vaultAccessMode: "all-apps",
        keyCount: 0,
        resourceCount: 0,
      }),
    ).toBe("All saved keys");
    expect(
      describeNewAppAccess({
        vaultAccessMode: "all-apps",
        keyCount: 0,
        resourceCount: 1,
      }),
    ).toBe("All saved keys and 1 resource pack");
    expect(
      describeNewAppAccess({
        vaultAccessMode: "manual",
        keyCount: 2,
        resourceCount: 3,
      }),
    ).toBe("2 keys and 3 resource packs");
  });

  it("asks for a choice instead of listing what is missing", () => {
    expect(
      describeNewAppAccess({
        vaultAccessMode: "manual",
        keyCount: 0,
        resourceCount: 0,
      }),
    ).toBe("Choose keys and resources");
  });
});
