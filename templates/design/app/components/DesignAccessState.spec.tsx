// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import enUS from "../i18n/en-US";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) =>
    key
      .split(".")
      .reduce<unknown>(
        (node, part) => (node as Record<string, unknown> | undefined)?.[part],
        enUS,
      ),
}));

import { DesignAccessState } from "./DesignAccessState";

type Status = Parameters<typeof DesignAccessState>[0]["accessStatus"];

const signedOut: Status = {
  exists: false,
  hasAccess: false,
  signedIn: false,
  viewerEmail: null,
  viewerName: null,
  role: null,
  visibility: null,
};

const signedInNoAccess: Status = {
  exists: true,
  hasAccess: false,
  signedIn: true,
  viewerEmail: "viewer@example.com",
  viewerName: null,
  role: null,
  visibility: "private",
};

describe("DesignAccessState", () => {
  let container: HTMLDivElement;
  let root: Root;

  function mount(props: Partial<Parameters<typeof DesignAccessState>[0]> = {}) {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() =>
      root.render(
        <MemoryRouter>
          <DesignAccessState
            accessStatus={signedOut}
            signInHref="/sign-in"
            onRequestAccess={vi.fn()}
            onRetryAccessCheck={vi.fn()}
            {...props}
          />
        </MemoryRouter>,
      ),
    );
  }

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it("asks a signed-out visitor to sign up or in, through the sign-in form alone", () => {
    mount();
    expect(container.querySelector("h1")?.textContent).toBe(
      "Sign up or sign in to view this design",
    );
    expect(container.querySelector('input[type="email"]')).not.toBeNull();
    const buttons = [...container.querySelectorAll("button")].map(
      (button) => button.textContent,
    );
    expect(buttons).toEqual(["Continue with email", "Continue with Google"]);
    expect(container.querySelector('a[href="/home"]')).toBeNull();
    expect(
      container
        .querySelector<HTMLAnchorElement>(".sign-in-form-footer a")
        ?.getAttribute("href"),
    ).toBe("/sign-in");
  });

  it("leads with the primary request and keeps Back to designs beneath it", () => {
    mount({ accessStatus: signedInNoAccess });
    expect(container.querySelector("h1")?.textContent).toBe(
      "You don't have access to this design",
    );
    const request = container.querySelector("button");
    const back = container.querySelector<HTMLAnchorElement>('a[href="/home"]');
    expect(request?.textContent).toBe("Request access");
    expect(request?.getAttribute("data-variant")).toBe("solid");
    expect(back?.getAttribute("data-variant")).toBe("ghost");
    const position = back ? (request?.compareDocumentPosition(back) ?? 0) : 0;
    expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(container.querySelector("p")?.textContent).toBe(
      "Request access from the owner.",
    );
    expect(request?.getAttribute("data-size")).toBe("lg");
    expect(container.querySelector('input[type="email"]')).toBeNull();
  });

  it("confirms a sent request with only Back to designs left", () => {
    mount({ accessStatus: signedInNoAccess, accessRequestSent: true });
    expect(container.querySelector("h1")?.textContent).toBe("Request sent");
    expect(container.querySelectorAll("button")).toHaveLength(0);
    expect(container.querySelector('a[href="/home"]')).not.toBeNull();
  });

  it("retries a failed access check as the primary action", () => {
    const onRetry = vi.fn();
    mount({ accessStatusError: true, onRetryAccessCheck: onRetry });
    const retry = container.querySelector("button");
    expect(retry?.textContent).toBe("Try again");
    expect(retry?.getAttribute("data-variant")).toBe("solid");
    act(() => retry?.click());
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("explains a design that does not exist to a signed-in visitor", () => {
    mount({
      accessStatus: { ...signedInNoAccess, exists: false },
    });
    expect(container.querySelector("h1")?.textContent).toBe("Design not found");
    expect(container.querySelector("button")).toBeNull();
  });
});
