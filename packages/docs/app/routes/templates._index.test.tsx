// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import enUS from "../i18n/en-US";

const useActionQuery = vi.hoisted(() => vi.fn());
const useLoaderData = vi.hoisted(() => vi.fn());
const loadCommunityAppCatalog = vi.hoisted(() => vi.fn());
const seedApps = vi.hoisted(() => [
  { slug: "seed", name: "Seed app", description: "Built with the docs." },
]);
const communityAppsVisible = vi.hoisted(() => ({ value: false }));

vi.mock("@agent-native/core/client/analytics", () => ({
  trackEvent: vi.fn(),
}));
vi.mock("@agent-native/core/client/hooks", () => ({ useActionQuery }));
vi.mock("../../server/lib/community-apps.server", () => ({
  loadCommunityAppCatalog,
}));
vi.mock("../components/community-apps", () => ({
  communityApps: seedApps,
  get SHOW_COMMUNITY_APPS() {
    return communityAppsVisible.value;
  },
}));
vi.mock("@agent-native/core/client/i18n", async (importOriginal) => ({
  ...(await importOriginal()),
  useLocale: () => ({ locale: "en-US" }),
  useT: () => (key: string) => {
    if (!key.startsWith("templatesPage.launchApps.")) return key;
    const slug = key.split(
      ".",
    )[2] as keyof typeof enUS.templatesPage.launchApps;
    return enUS.templatesPage.launchApps[slug][
      key.endsWith(".name") ? "name" : "description"
    ];
  },
}));
vi.mock("react-router", () => ({
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => (
    <a href={to}>{children}</a>
  ),
  useLoaderData,
  useMatch: (path: string) => path === window.location.pathname,
  useSearchParams: () => [new URLSearchParams(window.location.search)],
}));
vi.mock("../components/BuilderWaitlistPopover", () => ({
  BuildOnlinePopover: ({ trigger }: { trigger: React.ReactNode }) => trigger,
}));
vi.mock("../components/CommunityAppCard", () => ({
  CommunityAppCard: ({ app }: { app: { name: string } }) => (
    <output>{app.name}</output>
  ),
}));
vi.mock("../components/CommunityAppSubmissionDialog", () => ({
  CommunityAppSubmissionDialog: () => null,
}));
vi.mock("../components/website-redesign/ds/button", () => ({
  Button: ({ children, href }: { children: React.ReactNode; href?: string }) =>
    href ? <a href={href}>{children}</a> : <button>{children}</button>,
}));
vi.mock("../components/website-redesign/page-grid", () => ({
  GridInner: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  PageSection: ({ children }: { children: React.ReactNode }) => (
    <main>{children}</main>
  ),
}));

import TemplatesPage, { loader, meta } from "./templates._index";

describe("templates index", () => {
  afterEach(() => {
    cleanup();
    window.history.replaceState({}, "", "/");
  });

  beforeEach(() => {
    communityAppsVisible.value = false;
    useLoaderData.mockReturnValue({ apps: seedApps });
    useActionQuery.mockReturnValue({ data: undefined });
    loadCommunityAppCatalog.mockReturnValue(new Promise(() => {}));
  });

  it("hides the community catalog and disables its fetch", async () => {
    await expect(loader()).resolves.toEqual({ apps: expect.any(Array) });
    expect(loadCommunityAppCatalog).not.toHaveBeenCalled();

    render(<TemplatesPage />);
    expect(screen.queryByText("Seed app")).toBeNull();
    expect(screen.queryByText("templatesPage.communityTitle")).toBeNull();
    expect(
      screen.queryByText("templatesPage.communitySubmissionTitle"),
    ).toBeNull();
    expect(useActionQuery).toHaveBeenCalledWith(
      "list-community-apps",
      {},
      expect.objectContaining({ enabled: false }),
    );
  });

  it("renders and refreshes the community catalog when enabled", async () => {
    communityAppsVisible.value = true;
    await expect(loader()).resolves.toEqual({ apps: expect.any(Array) });
    expect(loadCommunityAppCatalog).not.toHaveBeenCalled();

    const view = render(<TemplatesPage />);
    expect(screen.getByText("Seed app")).toBeTruthy();
    expect(useActionQuery).toHaveBeenCalledWith(
      "list-community-apps",
      {},
      expect.objectContaining({ enabled: true }),
    );

    useActionQuery.mockReturnValue({
      data: {
        apps: [
          {
            slug: "published",
            name: "Published app",
            description: "Refreshed from the public catalog.",
          },
        ],
      },
    });
    view.rerender(<TemplatesPage />);

    expect(screen.getByText("Published app")).toBeTruthy();
    expect(screen.queryByText("Seed app")).toBeNull();
  });

  it("leads with the desktop download and shows no legacy apps with the cutover off", () => {
    render(<TemplatesPage />);

    expect(
      screen
        .getByRole("link", { name: "templatesPage.downloadDesktopApp" })
        .getAttribute("href"),
    ).toBe("/download/");
    expect(screen.queryByText("templatesPage.legacyApps")).toBeNull();
    expect(screen.getByRole("heading", { name: /^Slides/ })).toBeTruthy();
  });

  it("shows only the launch apps and links to the legacy view", () => {
    window.history.replaceState({}, "", "/apps?appsCutover=1");
    render(<TemplatesPage />);

    expect(
      screen
        .getByRole("link", { name: "templatesPage.downloadDesktopApp" })
        .getAttribute("href"),
    ).toBe("/download/");
    expect(
      within(screen.getByRole("main"))
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.firstChild?.textContent),
    ).toEqual(["Mail", "Calendar", "Docs", "Team Chat", "Design", "Clips"]);
    const legacyLink = screen.getByRole("link", {
      name: "templatesPage.legacyApps",
    });
    expect(legacyLink.getAttribute("href")).toBe("/apps/legacy/?appsCutover=1");
    const lastApp = screen.getByRole("heading", { name: "Clips" });
    expect(
      lastApp.compareDocumentPosition(legacyLink) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("shows the previous app collection in the legacy view", () => {
    window.history.replaceState({}, "", "/apps/legacy/?appsCutover=1");
    render(<TemplatesPage />);

    expect(screen.getByRole("heading", { name: /^Slides/ })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Chat" })).toBeNull();
    expect(
      screen
        .getByRole("link", { name: "homepage.footer.apps" })
        .getAttribute("href"),
    ).toBe("/apps/?appsCutover=1");
  });

  it("gives the apps index its own title and description", () => {
    const descriptors = meta();

    expect(descriptors).toContainEqual({
      title: "Agent-Native Apps - Open-source agentic apps you own",
    });
    expect(descriptors).toContainEqual({
      name: "description",
      content:
        "Start from a working app and let the agent evolve it. You can customize everything.",
    });
  });
});
