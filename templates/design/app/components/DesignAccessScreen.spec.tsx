// @vitest-environment happy-dom
// oracle-change(templates/design/app/components/DesignAccessState.spec.tsx): Design's own access screen is gone; these tests cover the shared screen that replaces it.
// oracle-change(templates/design/actions/request-design-access.test.ts): Design's own request action is gone; requests go through the framework's request-resource-access, covered by Core's tests.
// oracle-change(templates/design/actions/get-design-access-status.test.ts): Design's own status action is gone; the framework's get-resource-access-status answers instead, covered by Core's tests.

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import enUS from "../i18n/en-US";

const mocks = vi.hoisted(() => ({
  gateStatus: undefined as
    | undefined
    | {
        state: string;
        role?: string;
        canRequest?: boolean;
        request?: { state: "pending"; requestedAt: string };
      },
  gateError: false,
  onAccessGranted: undefined as undefined | (() => void),
  gateRefetch: vi.fn(),
  requestAccess: vi.fn(),
  gateTargets: [] as string[],
  sessionStatus: "authenticated",
  embedAuth: false,
  navigate: vi.fn((_href: string, _reason?: string) => true),
}));

const sessionRead = vi.hoisted(() => () => ({
  session:
    mocks.sessionStatus === "authenticated"
      ? { email: "viewer@example.com" }
      : null,
  isLoading: mocks.sessionStatus === "loading",
  status: mocks.sessionStatus,
  error: null,
  retry: () => {},
}));

vi.mock("@agent-native/core/client/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/i18n")>()),
  // Keys outside Design's catalog come back as the key. Their values are
  // appended so a test can see the email; a defaultValue call is the toolkit's
  // own copy, which the tests match by key.
  useT: () => (key: string, values?: Record<string, string>) => {
    const text = key
      .split(".")
      .reduce<unknown>(
        (node, part) => (node as Record<string, unknown> | undefined)?.[part],
        enUS,
      );
    if (typeof text === "string") return text;
    if (values && !("defaultValue" in values)) {
      return `${key} ${Object.values(values).join(" ")}`;
    }
    return key;
  },
}));

vi.mock("@agent-native/core/client/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/hooks")>()),
  useSession: sessionRead,
  signOut: vi.fn(),
}));

vi.mock("@agent-native/core/client/use-session", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/use-session")
  >()),
  useSession: sessionRead,
  navigateForSession: mocks.navigate,
}));

vi.mock("@agent-native/core/client/host", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/host")>()),
  isEmbedAuthActive: () => mocks.embedAuth,
}));

vi.mock("@/components/design/editor/DesignOrgAutoSwitch", () => ({
  DesignOrgAutoSwitch: () => null,
}));

vi.mock("@agent-native/core/client/sharing", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/sharing")
  >()),
  useResourceAccessGate: (options: {
    resourceType: string;
    resourceId: string;
    onAccessGranted?: () => void;
  }) => {
    mocks.gateTargets.push(`${options.resourceType}:${options.resourceId}`);
    mocks.onAccessGranted = options.onAccessGranted;
    return {
      status: mocks.gateStatus,
      isLoading: !mocks.gateStatus && !mocks.gateError,
      isError: mocks.gateError,
      refetch: mocks.gateRefetch,
      requestAccess: mocks.requestAccess,
      isRequesting: false,
      requestError: null,
    };
  },
}));

import { signOut } from "@agent-native/core/client/hooks";
import { decodeContinuation } from "@agent-native/core/shared/sign-in-journey";

import { DesignAccessScreen } from "./DesignAccessScreen";

const DESIGN_LINK = "/design/design-1?view=overview&zoom=80#node=a";

describe("DesignAccessScreen", () => {
  let container: HTMLDivElement;
  let root: Root;
  let onReload: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.gateStatus = undefined;
    mocks.gateError = false;
    mocks.onAccessGranted = undefined;
    mocks.gateRefetch.mockReset();
    mocks.requestAccess.mockReset();
    mocks.gateTargets = [];
    mocks.sessionStatus = "authenticated";
    mocks.embedAuth = false;
    mocks.navigate.mockClear();
    vi.mocked(signOut).mockClear();
    window.history.replaceState(null, "", DESIGN_LINK);
    onReload = vi.fn<() => void>();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  function mount(props: { reloading?: boolean; landmark?: boolean } = {}) {
    act(() =>
      root.render(
        <MemoryRouter>
          <DesignAccessScreen
            designId="design-1"
            onReload={onReload}
            loading={<p data-testid="loading">loading</p>}
            {...props}
          />
        </MemoryRouter>,
      ),
    );
  }

  function screen() {
    return {
      state:
        container
          .querySelector("[data-access-state]")
          ?.getAttribute("data-access-state") ?? null,
      heading: container.querySelector("h1")?.textContent ?? null,
      buttons: [...container.querySelectorAll("button")].map(
        (button) => button.textContent,
      ),
      links: [...container.querySelectorAll("a")].map((link) => ({
        text: link.textContent,
        href: link.getAttribute("href"),
      })),
      loading: container.querySelector("[data-testid=loading]") !== null,
      main: container.querySelectorAll("main").length,
    };
  }

  it("waits for the access status before saying anything", () => {
    mount();
    expect(screen()).toMatchObject({ state: null, loading: true });
    expect(mocks.gateTargets).toContain("design:design-1");
  });

  function signInReturn() {
    expect(mocks.navigate).toHaveBeenCalledTimes(1);
    const [href, reason] = mocks.navigate.mock.lastCall ?? [];
    const url = new URL(href ?? "", window.location.origin);
    expect(url.pathname).toBe("/sign-in");
    expect(reason).toBe("signed_out");
    return decodeContinuation(url.searchParams.get("c"));
  }

  it("sends a signed-out visitor to sign-in, which returns to the whole link", () => {
    mocks.sessionStatus = "unauthenticated";
    mocks.gateStatus = { state: "signed-out" };
    mount();
    expect(signInReturn()).toBe(DESIGN_LINK);
    expect(screen()).toMatchObject({ state: null, loading: true });
  });

  it("returns to the design itself when the link is too long to carry", () => {
    window.history.replaceState(
      null,
      "",
      `/design/design-1?note=${"x".repeat(600)}`,
    );
    mocks.sessionStatus = "unauthenticated";
    mocks.gateStatus = { state: "signed-out" };
    mount();
    expect(signInReturn()).toBe("/design/design-1");
  });

  it("waits for the access status before leaving for sign-in", () => {
    mocks.sessionStatus = "unauthenticated";
    mount();
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(screen().loading).toBe(true);
  });

  it("waits for the session before leaving for sign-in", () => {
    mocks.sessionStatus = "loading";
    mocks.gateStatus = { state: "signed-out" };
    mount();
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(screen()).toMatchObject({ state: null, loading: true });
  });

  it("stays put with a Sign in button when the session says signed in", () => {
    mocks.gateStatus = { state: "signed-out" };
    mount({ landmark: true });
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(screen()).toMatchObject({
      state: "signed-out",
      main: 1,
      buttons: ["agentChat.accessGate.signIn"],
    });
  });

  it("stays put when the session can't be read", () => {
    mocks.sessionStatus = "unavailable";
    mocks.gateStatus = { state: "signed-out" };
    mount();
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(screen().buttons).toContain("Retry connection");
  });

  it.each(["denied", "missing", "allowed"])(
    "stays put when the session is gone but access says %s",
    (state) => {
      mocks.sessionStatus = "unauthenticated";
      mocks.gateStatus = { state };
      mount();
      expect(mocks.navigate).not.toHaveBeenCalled();
    },
  );

  it("offers a Sign in button inside a frame instead of redirecting", () => {
    vi.stubGlobal("top", {});
    mocks.sessionStatus = "unauthenticated";
    mocks.gateStatus = { state: "signed-out" };
    mount();
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(screen()).toMatchObject({
      state: "signed-out",
      buttons: ["agentChat.accessGate.signIn"],
    });
  });

  it("offers a Sign in button to a tab holding an embed credential, such as a board built signed out", () => {
    mocks.embedAuth = true;
    mocks.sessionStatus = "unauthenticated";
    mocks.gateStatus = { state: "signed-out" };
    mount();
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(screen()).toMatchObject({ state: "signed-out", main: 0 });
  });

  it("offers Request access to a signed-in viewer without access", () => {
    mocks.gateStatus = { state: "denied", canRequest: true };
    mount();
    expect(screen()).toMatchObject({
      state: "denied",
      heading: enUS.designEditor.noAccessTitle,
    });
    expect(screen().buttons).toContain("agentChat.accessGate.requestAccess");
    expect(container.textContent).toContain("agentChat.accessGate.signedInAs");
  });

  it("sends people back to their designs when they can't ask again yet", () => {
    mocks.gateStatus = { state: "denied", canRequest: false };
    mount();
    expect(container.textContent).toContain(
      "agentChat.accessGate.deniedDescription",
    );
    expect(screen().buttons).not.toContain(
      "agentChat.accessGate.requestAccess",
    );
    expect(screen().links).toContainEqual({
      text: enUS.designEditor.backToDesigns,
      href: "/home",
    });
  });

  it("says a missing design doesn't exist", () => {
    mocks.gateStatus = { state: "missing" };
    mount();
    expect(screen()).toMatchObject({
      state: "missing",
      heading: enUS.designEditor.notFound,
    });
    expect(container.textContent).toContain(
      enUS.designEditor.designNotFoundDescription,
    );
  });

  it("reads the design again once access arrives, then offers a retry if it still can't load", () => {
    mocks.gateStatus = { state: "denied", canRequest: true };
    mount();

    mocks.gateStatus = { state: "allowed", role: "viewer" };
    act(() => mocks.onAccessGranted?.());
    expect(onReload).toHaveBeenCalledTimes(1);

    mount({ reloading: true });
    expect(screen()).toMatchObject({ state: null, loading: true });

    mount({ reloading: false });
    expect(screen()).toMatchObject({
      heading: enUS.common.genericError,
      loading: false,
    });
    expect(container.textContent).toContain(enUS.designEditor.designLoadFailed);
    act(() => {
      [...container.querySelectorAll("button")]
        .find(
          (button) => button.textContent === enUS.designEditor.retryAccessCheck,
        )
        ?.click();
    });
    expect(onReload).toHaveBeenCalledTimes(2);
  });

  it("doesn't read the design again on its own when it comes back after a failed reload", () => {
    mocks.gateStatus = { state: "denied", canRequest: true };
    mount();
    mocks.gateStatus = { state: "allowed", role: "viewer" };
    act(() => mocks.onAccessGranted?.());
    expect(onReload).toHaveBeenCalledTimes(1);

    act(() => root.render(<p>editor skeleton</p>));
    mount();
    act(() => mocks.onAccessGranted?.());

    expect(onReload).toHaveBeenCalledTimes(1);
    expect(screen()).toMatchObject({
      heading: enUS.common.genericError,
      loading: false,
    });
    expect(container.textContent).toContain(enUS.designEditor.designLoadFailed);
  });

  it("keeps Present's main landmark and focus on the error screen", () => {
    mocks.gateError = true;
    mount({ landmark: true });
    expect(screen()).toMatchObject({
      heading: enUS.common.genericError,
      main: 1,
    });
    expect(document.activeElement?.tagName).toBe("H1");
  });

  it("offers a retry when the access check fails", () => {
    mocks.gateError = true;
    mount();
    expect(container.textContent).toContain(
      enUS.designEditor.accessCheckFailed,
    );
    act(() => {
      [...container.querySelectorAll("button")]
        .find(
          (button) => button.textContent === enUS.designEditor.retryAccessCheck,
        )
        ?.click();
    });
    expect(mocks.gateRefetch).toHaveBeenCalledTimes(1);
  });

  function findButton(label: string): HTMLButtonElement | undefined {
    // The request dialog is portaled to the body, outside the container.
    return [...document.body.querySelectorAll("button")].find(
      (button) => button.textContent === label,
    );
  }

  function clickButton(label: string) {
    act(() => {
      findButton(label)?.click();
    });
  }

  function setFieldValue(field: HTMLTextAreaElement, value: string) {
    // React tracks the value it last set, so the input event has to go
    // through the native setter for onChange to see the new text.
    const setValue = Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      "value",
    )?.set;
    if (!setValue) throw new Error("textarea value setter is missing");
    act(() => {
      setValue.call(field, value);
      field.dispatchEvent(new Event("input", { bubbles: true }));
      field.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }

  it("lays out the request, back link, email and switch account in that order", () => {
    mocks.gateStatus = { state: "denied", canRequest: true };
    mount();

    const text = container.textContent;
    const positions = [
      enUS.designEditor.requestAccessDescription,
      "agentChat.accessGate.requestAccess",
      enUS.designEditor.backToDesigns,
      "viewer@example.com",
      "agentChat.accessGate.switchAccount",
    ].map((fragment) => text.indexOf(fragment));
    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it("says the request was sent, without offering to send another", () => {
    mocks.gateStatus = {
      state: "denied",
      canRequest: false,
      request: { state: "pending", requestedAt: "2026-12-30T12:00:00.000Z" },
    };
    mount();

    expect(container.querySelector("[role=status]")?.textContent).toBe(
      "agentChat.accessGate.requestSent",
    );
    expect(screen().buttons).not.toContain(
      "agentChat.accessGate.requestAccess",
    );
    expect(screen().links).toContainEqual({
      text: enUS.designEditor.backToDesigns,
      href: "/home",
    });
  });

  it("signs the viewer out when they switch account", () => {
    mocks.gateStatus = { state: "denied", canRequest: true };
    mount();

    clickButton("agentChat.accessGate.switchAccount");

    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it("sends the request with its note, then returns focus to the heading", async () => {
    mocks.gateStatus = { state: "denied", canRequest: true };
    mount();
    clickButton("agentChat.accessGate.requestAccess");
    const note = document.body.querySelector("textarea");
    if (!note) throw new Error("request note field is missing");

    setFieldValue(note, "Please let me in");
    await act(async () => {
      findButton("agentChat.accessGate.sendRequest")?.click();
    });

    expect(mocks.requestAccess).toHaveBeenCalledWith("Please let me in");
    expect(document.body.querySelector("textarea")).toBeNull();
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(container.querySelector("h1"));
    });
  });
});
