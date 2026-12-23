// @vitest-environment jsdom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../i18n";

vi.mock("../components/BuilderWaitlistPopover", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  BuildOnlinePopover: ({ trigger }: { trigger: React.ReactNode }) => trigger,
}));

const APP_PAGES = {
  analytics: () => import("./templates.analytics"),
  assets: () => import("./templates.assets"),
  calendar: () => import("./templates.calendar"),
  chat: () => import("./templates.chat"),
  clips: () => import("./templates.clips"),
  content: () => import("./templates.content"),
  design: () => import("./templates.design"),
  dispatch: () => import("./templates.dispatch"),
  forms: () => import("./templates.forms"),
  mail: () => import("./templates.mail"),
  plan: () => import("./templates.plan"),
  slides: () => import("./templates.slides"),
};

const HOSTED_APP_HOST = /^(?!www\.|beta\.)[a-z0-9-]+\.agent-native\.com$/;
// Public recordings are shared content, not an app launch.
const SHARED_CLIP = /^https:\/\/clips\.agent-native\.com\/share\//;

beforeEach(() => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("app detail pages", () => {
  it.each(Object.entries(APP_PAGES))(
    "sends %s visitors to the desktop download page, not the hosted app",
    async (_slug, load) => {
      const Page = (await load()).default;
      const { container } = render(
        <MemoryRouter>
          <AgentNativeI18nProvider
            catalog={docsI18nCatalog}
            initialLocale="en-US"
            initialPreference="en-US"
            persistPreference={false}
          >
            <Page />
          </AgentNativeI18nProvider>
        </MemoryRouter>,
      );

      const links = Array.from(container.querySelectorAll("a[href]"));
      const hostedLinks = links
        .map((link) => link.getAttribute("href") ?? "")
        .filter((href) => {
          if (SHARED_CLIP.test(href)) return false;
          try {
            return HOSTED_APP_HOST.test(new URL(href).hostname);
          } catch {
            return false;
          }
        });
      expect(hostedLinks).toEqual([]);

      const downloads = links.filter(
        (link) => link.getAttribute("href") === "/download/",
      );
      expect(downloads.length).toBeGreaterThanOrEqual(1);
      for (const link of downloads) {
        expect(link.textContent).toBe("Download the desktop app");
        expect(link.getAttribute("target")).toBeNull();
      }
    },
  );
});
