// @vitest-environment jsdom
import { setAgentNativeApiDisabled } from "@agent-native/core/client/host";
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { designScreenBlockRaw } from "@shared/design-screen-block";
import type { PageView } from "@shared/page-view";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";

import {
  MCP_RESULT_VIEW_NONCE_PARAM,
  type McpResultViewState,
} from "../../../../packages/core/src/shared/mcp-result-view.js";
import { messagesByLocale } from "../i18n-data";
import { turnOffApiOnPageView } from "../lib/page-view-api";
import PageViewRoute, * as route from "../routes/view.page";

const IMAGE = "/api/private-media/0b7d8f1e-2c3a-4d5b-8e6f-7a8b9c0d1e2f";
const IMAGE_LINK = `https://content.example.test${IMAGE}?agent_access=token`;
const REST = "This is the start of the page. The rest is in Content.";
const OPEN_TO_READ = "Open this page in Content to read it.";
const FORM_TOKEN = "7lOaJGZs4hsYDuOMNjAYfh97PhpROTntF1LCJBPgwY0";

const page = (over: Partial<PageView> = {}): PageView => ({
  id: "page-1",
  title: "Plan",
  icon: null,
  content: "## Goals\n\nShip the first version.",
  ...over,
});

const view = (
  <MemoryRouter initialEntries={["/view/page"]}>
    <AgentNativeI18nProvider
      initialLocale="en-US"
      persistPreference={false}
      catalog={{ sourceLocale: "en-US", messages: messagesByLocale["en-US"] }}
    >
      <TooltipProvider>
        <QueryClientProvider client={new QueryClient()}>
          <PageViewRoute />
        </QueryClientProvider>
      </TooltipProvider>
    </AgentNativeI18nProvider>
  </MemoryRouter>
);

describe("the page view", () => {
  const { parent } = window;
  let container: HTMLDivElement;
  let root: Root;
  let requests: string[];

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    window.history.replaceState(null, "", "/view/page");
    turnOffApiOnPageView();
    requests = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      requests.push(input instanceof Request ? input.url : String(input));
      return new Response("{}");
    });
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    Object.defineProperty(window, "parent", {
      configurable: true,
      value: parent,
    });
    vi.unstubAllGlobals();
    setAgentNativeApiDisabled(null);
    window.name = "";
  });

  const settle = () =>
    act(() => new Promise<void>((done) => setTimeout(done, 50)));

  async function draw(data: unknown, truncated = false) {
    const ports: MessagePort[] = [];
    Object.defineProperty(window, "parent", {
      configurable: true,
      value: {
        postMessage: (_ready: unknown, _origin: string, sent: MessagePort[]) =>
          ports.push(...sent),
      },
    });
    window.location.hash = `${MCP_RESULT_VIEW_NONCE_PARAM}=test`;
    await act(async () => root.render(view));
    const answer: McpResultViewState = {
      status: "ready",
      data,
      truncated,
      openUrl: "https://content.example.test/page/page-1",
      openLabel: "Open in Content",
    };
    expect(ports).toHaveLength(1);
    ports[0]?.postMessage(answer);
    await settle();
  }

  it("draws the page it is given and asks the server for nothing", async () => {
    await draw(page({ icon: "🪶" }));

    expect(container.querySelector("h1")?.textContent).toBe("Plan");
    expect(container.querySelector("h2")?.textContent).toBe("Goals");
    expect(container.textContent).toContain("🪶");
    expect(container.textContent).toContain("Ship the first version.");
    expect(container.textContent).not.toContain(REST);
    expect(container.querySelector('[contenteditable="true"]')).toBeNull();
    expect(requests).toEqual([]);
  });

  it.each([
    ["the server cut the answer", page(), true],
    [
      "the read tool gave one page of the body",
      page({ contentPage: { nextOffset: 40_000 } }),
      false,
    ],
    [
      "the cut fell inside a table",
      page({
        content:
          "Ship the first version.\n\n<table>\n<tr>\n<td>Owner</td>\n<td>Du",
      }),
      true,
    ],
  ])(
    "shows the start and says the rest is in Content when %s",
    async (_name, data, truncated) => {
      await draw(data, truncated);

      expect(container.textContent).toContain("Ship the first version.");
      expect(container.textContent).toContain(REST);
    },
  );

  it("loads a private image by its link, and shows a placeholder once that expires", async () => {
    await draw(
      page({
        content: `![Floor plan](${IMAGE})`,
        privateMediaLinks: { links: [{ src: IMAGE, url: IMAGE_LINK }] },
      }),
    );
    const image = container.querySelector("img");
    expect(image?.getAttribute("src")).toBe(`${IMAGE_LINK}&bytes=1`);

    await act(async () => {
      image?.dispatchEvent(new Event("error"));
    });
    await settle();
    const placeholder = container.querySelector('[role="img"]');
    expect(placeholder?.getAttribute("aria-label")).toBe("Floor plan");
    expect(container.querySelector("img")).toBeNull();
  });

  it("enlarges a picture but offers no download, which a chat's frame blocks", async () => {
    await draw(page({ content: "![Floor plan](/floor-plan.png)" }));

    const expand = container.querySelector<HTMLButtonElement>(
      '[aria-label="Expand image"]',
    );
    expect(expand).not.toBeNull();
    await act(async () => expand?.click());
    expect(document.querySelector('[role="dialog"] img')).not.toBeNull();
    expect(document.querySelector('[aria-label="Download image"]')).toBeNull();
  });

  it("draws pieces of other apps from what the page saved, with no request", async () => {
    await draw(
      page({
        content: [
          '<LinkCard id="card-1" app="clips" url="https://clips.example.test/r/launch" />',
          designScreenBlockRaw("screen-1", {
            design: {
              id: "design-1",
              title: "Onboarding",
              url: "https://design.example.test/design/design-1",
              visibility: "private",
            },
            screen: {
              id: "screen-1",
              name: "Welcome",
              width: 1280,
              fingerprint: "0123456789ab",
              url: "https://design.example.test/design/design-1?screen=screen-1",
            },
            image: { src: IMAGE, width: 1280, height: 800, alt: "Welcome" },
            capturedAt: "2026-12-14T12:00:00.000Z",
            capturedBy: "Robin",
          }),
          '<ClipEmbed id="clip-1" recordingId="rec_Abc123" origin="link" />',
          `<ContentForm id="form-1" link="${FORM_TOKEN}" />`,
        ].join("\n\n"),
        privateMediaLinks: { links: [{ src: IMAGE, url: IMAGE_LINK }] },
      }),
    );

    expect(container.textContent).toContain("clips.example.test/r/launch");
    expect(container.textContent).toContain("Welcome");
    expect(container.textContent).toContain("Clip");
    expect(container.textContent).toContain("Form");
    expect(container.querySelector("img")?.getAttribute("src")).toBe(
      `${IMAGE_LINK}&bytes=1`,
    );
    expect(container.querySelector("iframe")).toBeNull();
    expect(requests).toEqual([]);
  });

  it("says where to read an answer it does not know", async () => {
    await draw({ documents: [] });

    expect(container.textContent).toContain(OPEN_TO_READ);
    expect(container.querySelector("h1")).toBeNull();
  });

  it("holds no page when it is opened on its own", async () => {
    await act(async () => root.render(view));
    await settle();

    expect(container.textContent).toContain(OPEN_TO_READ);
    expect(requests).toEqual([]);
  });

  it("is rendered by the server with no data and no loader", () => {
    expect(Object.keys(route)).not.toContain("loader");
    expect(Object.keys(route)).not.toContain("clientLoader");
    const html = renderToString(view);
    expect(html).toContain('aria-busy="true"');
    expect(html.replace(/<[^>]*>/gu, "")).toBe("");
  });
});
