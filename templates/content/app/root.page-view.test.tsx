// @vitest-environment happy-dom

import { configureTracking } from "@agent-native/core/client/analytics";
import {
  agentNativeApiDisabledReason,
  setAgentNativeApiDisabled,
} from "@agent-native/core/client/host";
import { act } from "react";
import { createRoot, type Root as ReactRoot } from "react-dom/client";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { messagesByLocale } from "./i18n-data";
import Root from "./root";

const PAGE_VIEW_API_OFF = "page view with no session";

const { requests } = vi.hoisted(() => {
  const requests: string[] = [];
  window.history.replaceState(null, "", "/view/page");
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    requests.push(input instanceof Request ? input.url : String(input));
    return new Response("{}");
  });
  return { requests };
});

vi.mock("@agent-native/core/client/analytics", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/analytics")
  >()),
  configureTracking: vi.fn(),
}));

// The app's providers bring the session, consent, runtime notices and WebMCP.
// Standing in for them shows where they mount without starting any of it.
vi.mock("@agent-native/toolkit/app/providers", async () => {
  const { createElement } = await import("react");
  return {
    AppProviders: () => createElement("div", { "data-app-providers": "" }),
  };
});

const LOADED = {
  locale: "en-US",
  preference: { locale: "system" },
  dir: "ltr",
  messages: messagesByLocale["en-US"],
};

function Seen({ name }: { name: string }) {
  return <p data-route={name} />;
}

let container: HTMLDivElement;
let reactRoot: ReactRoot | null = null;

async function open(path: string) {
  const router = createMemoryRouter(
    [
      {
        id: "root",
        path: "/",
        Component: Root,
        loader: () => LOADED,
        children: [
          { path: "view/:id", element: <Seen name="view" /> },
          { path: "page/:id", element: <Seen name="page" /> },
          { path: "*", element: <Seen name="other" /> },
        ],
      },
    ],
    { initialEntries: [path], hydrationData: { loaderData: { root: LOADED } } },
  );
  reactRoot = createRoot(container);
  await act(async () => reactRoot?.render(<RouterProvider router={router} />));
  return {
    go: (to: string) =>
      act(async () => {
        await router.navigate(to);
      }),
  };
}

const appProviders = () => container.querySelector("[data-app-providers]");
const route = () =>
  container.querySelector("[data-route]")?.getAttribute("data-route");

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
});

afterEach(async () => {
  await act(async () => reactRoot?.unmount());
  reactRoot = null;
  container.remove();
  setAgentNativeApiDisabled(null);
});

describe("a page shown in a chat", () => {
  it("loads with the app's API and analytics off, before anything asks for a session", () => {
    expect(agentNativeApiDisabledReason()).toBe(PAGE_VIEW_API_OFF);
    expect(configureTracking).not.toHaveBeenCalled();
    expect(requests).toEqual([]);
  });

  it("draws without the app's providers or a request", async () => {
    await open("/view/page");
    expect(route()).toBe("view");
    expect(appProviders()).toBeNull();
    expect(agentNativeApiDisabledReason()).toBe(PAGE_VIEW_API_OFF);
    expect(configureTracking).not.toHaveBeenCalled();
    expect(requests).toEqual([]);
  });

  it("turns the API and analytics on when the window moves to the app, and the API off when it comes back", async () => {
    const { go } = await open("/view/page");

    await go("/page/page-1");
    expect(appProviders()).not.toBeNull();
    expect(agentNativeApiDisabledReason()).toBeNull();
    expect(configureTracking).toHaveBeenCalledTimes(1);

    await go("/view/page");
    expect(route()).toBe("view");
    expect(appProviders()).toBeNull();
    expect(agentNativeApiDisabledReason()).toBe(PAGE_VIEW_API_OFF);

    await go("/page/page-1");
    expect(agentNativeApiDisabledReason()).toBeNull();
    expect(configureTracking).toHaveBeenCalledTimes(1);
  });

  it.each(["/p/page-1", "/page/page-1", "/views", "/"])(
    "leaves the API on at %s",
    async (path) => {
      await open(path);
      expect(appProviders()).not.toBeNull();
      expect(agentNativeApiDisabledReason()).toBeNull();
    },
  );

  it("leaves the API off when something else turned it off", async () => {
    setAgentNativeApiDisabled("signed out");
    await open("/page/page-1");
    expect(agentNativeApiDisabledReason()).toBe("signed out");
  });

  it("keeps the reason something else gave first, on a page view and after it", async () => {
    setAgentNativeApiDisabled("signed out");
    const { go } = await open("/view/page");
    expect(route()).toBe("view");
    expect(agentNativeApiDisabledReason()).toBe("signed out");

    await go("/page/page-1");
    expect(agentNativeApiDisabledReason()).toBe("signed out");
  });
});
