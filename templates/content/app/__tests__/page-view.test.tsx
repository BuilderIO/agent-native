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
import { syncPageViewApi } from "../lib/page-view-api";
import PageViewRoute, * as route from "../routes/view.page";

const IMAGE = "/api/private-media/0b7d8f1e-2c3a-4d5b-8e6f-7a8b9c0d1e2f";
// The view runs on Content's origin here, as it does framed by Content itself.
const imageLink = () => `${window.location.origin}${IMAGE}?agent_access=token`;
const imageLoad = () => `${imageLink()}&bytes=1&link_only=1`;
const LIVE = "2999-01-01T00:00:00.000Z";
const LAPSED = "2020-01-01T00:00:00.000Z";
const PICTURE = "https://pictures.example.test/floor-plan.png";
const SOUND = "https://media.example.test/talk.mp3";
const FILM = "https://media.example.test/demo.mp4";
const iconOf = (authority: string, assetId: string) =>
  JSON.stringify({ version: 1, kind: "image", authority, assetId });
const callout = (icon: string) =>
  `<callout icon="${icon.replace(/"/g, "&quot;")}">\n\tHeads up\n</callout>`;
const REST = "This is the start of the page. The rest is in Content.";
const OPEN_TO_READ = "Open this page in Content to read it.";
const FORM_TOKEN = "7lOaJGZs4hsYDuOMNjAYfh97PhpROTntF1LCJBPgwY0";

function defined<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("Missing value");
  return value;
}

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
    syncPageViewApi(true);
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

  it("loads a private image by its link alone, and shows it as missing once the link fails", async () => {
    await draw(
      page({
        content: `![Floor plan](${IMAGE})`,
        privateMediaLinks: {
          expiresAt: LIVE,
          links: [{ src: IMAGE, url: imageLink() }],
        },
      }),
    );
    const image = container.querySelector("img");
    expect(image?.getAttribute("src")).toBe(imageLoad());

    await act(async () => {
      image?.dispatchEvent(new Event("error"));
    });
    await settle();
    const placeholder = container.querySelector('[role="img"]');
    expect(placeholder?.getAttribute("aria-label")).toBe("Floor plan");
    expect(container.textContent).toContain("Image could not be loaded");
    expect(container.querySelector("img")).toBeNull();
  });

  it("shows a private image whose link has expired as missing, with nothing to enlarge", async () => {
    await draw(
      page({
        content: `![Floor plan](${IMAGE})`,
        privateMediaLinks: {
          expiresAt: LAPSED,
          links: [{ src: IMAGE, url: imageLink() }],
        },
      }),
    );

    expect(container.querySelector("img")).toBeNull();
    expect(
      container.querySelector('[role="img"]')?.getAttribute("aria-label"),
    ).toBe("Floor plan");
    expect(container.textContent).toContain("Image could not be loaded");
    expect(container.querySelector('[aria-label="Expand image"]')).toBeNull();
  });

  it("loads nothing from Content's own origin and shows each refused piece as missing", async () => {
    const own = window.location.origin;
    const elsewhere = `https://elsewhere.test${IMAGE}?agent_access=token`;
    await draw(
      page({
        icon: iconOf("url", `${own}/api/private-icons/icon-1`),
        content: [
          "![Floor plan](/floor-plan.png)",
          `![Elsewhere](${elsewhere})`,
          `<audio src="${IMAGE}"></audio>`,
          `<video src="${own}/api/uploads/demo.mp4"></video>`,
          callout(iconOf("private-icon", "icon-1")),
          callout(iconOf("url", `${own}/api/private-icons/icon-2`)),
        ].join("\n\n"),
        privateMediaLinks: {
          expiresAt: LIVE,
          links: [{ src: "/floor-plan.png", url: imageLink() }],
        },
      }),
    );

    const loads = [...container.querySelectorAll("[src]")].map((element) =>
      element.getAttribute("src"),
    );
    expect(loads).toEqual([elsewhere]);
    expect(container.textContent).toContain("Image could not be loaded");
    expect(container.textContent).toContain("Audio could not be loaded");
    expect(container.textContent).toContain("Video could not be loaded");
    expect(
      container.querySelectorAll("[data-notion-callout-icon] button"),
    ).toHaveLength(0);
    expect(requests).toEqual([]);
  });

  it("loads audio, video and icons from other sites as stored", async () => {
    await draw(
      page({
        icon: iconOf("url", "https://icons.example.test/title.png"),
        content: [
          `<audio src="${SOUND}"></audio>`,
          `<video src="${FILM}"></video>`,
          callout(iconOf("notion", "https://icons.example.test/callout.png")),
        ].join("\n\n"),
      }),
    );

    expect(container.querySelector("audio")?.getAttribute("src")).toBe(SOUND);
    expect(container.querySelector("video")?.getAttribute("src")).toBe(FILM);
    expect(
      [...container.querySelectorAll("img")].map((image) =>
        image.getAttribute("src"),
      ),
    ).toEqual([
      "https://icons.example.test/title.png",
      "https://icons.example.test/callout.png",
    ]);

    await act(async () => {
      container.querySelector("video")?.dispatchEvent(new Event("error"));
    });
    expect(container.querySelector("video")).toBeNull();
    expect(container.textContent).toContain("Video could not be loaded");
  });

  it("enlarges a picture, audio and video but offers no download, which a chat's frame blocks", async () => {
    await draw(
      page({
        content: [
          `![Floor plan](${PICTURE})`,
          `<audio src="${SOUND}"></audio>`,
          `<video src="${FILM}"></video>`,
        ].join("\n\n"),
      }),
    );
    const downloads = () =>
      document.querySelectorAll('[aria-label^="Download"], a[download]');

    expect(downloads()).toHaveLength(0);
    const expand = container.querySelector<HTMLButtonElement>(
      '[aria-label="Expand image"]',
    );
    await act(async () => expand?.click());
    expect(document.querySelector('[role="dialog"] img')).not.toBeNull();
    expect(downloads()).toHaveLength(0);
    // Closing returns focus to the picture, scrolling it into view.
    Object.defineProperty(Element.prototype, "scrollIntoView", {
      configurable: true,
      value: () => {},
    });
    await act(async () => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    for (const media of ["audio", "video"]) {
      await act(async () => {
        container
          .querySelector(`.media-block ${media}`)
          ?.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
      });
      expect(document.querySelector(`[role="dialog"] ${media}`)).not.toBeNull();
      expect(downloads()).toHaveLength(0);
    }
  });

  it("shows a page block's web link as an ordinary link and opens nothing itself", async () => {
    const open = vi.fn();
    vi.stubGlobal("open", open);
    await draw(
      page({
        content: [
          '<page url="https://elsewhere.test/notes">Notes</page>',
          '<page url="javascript:alert(1)">Trap</page>',
        ].join("\n\n"),
      }),
    );
    const references = [
      ...container.querySelectorAll<HTMLElement>(
        ".content-page-reference__button",
      ),
    ];
    expect(references).toHaveLength(2);
    const notes = defined(references[0]);
    const trap = defined(references[1]);

    expect(notes).toBeInstanceOf(HTMLAnchorElement);
    expect(notes.getAttribute("href")).toBe("https://elsewhere.test/notes");
    expect(notes.getAttribute("target")).toBe("_blank");
    expect(notes.getAttribute("rel")).toBe("noopener noreferrer");
    expect(notes.hasAttribute("download")).toBe(false);
    expect(trap.tagName).toBe("SPAN");
    expect(trap.textContent).toBe("Trap");
    expect(trap.querySelector("a, button")).toBeNull();

    // The view takes the click for the chat app, so the frame never follows
    // the link, and Content opens nothing of its own.
    for (const reference of [notes, trap]) {
      const click = new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
      });
      await act(async () => reference.dispatchEvent(click));
      expect(click.defaultPrevented).toBe(reference === notes);
    }
    expect(open).not.toHaveBeenCalled();
    expect(document.querySelector("a[download]")).toBeNull();
  });

  it("shows an interactive HTML block as its source, with nothing to run or load", async () => {
    const script = '<script src="https://cdn.example.test/app.js"></script>';
    await draw(
      page({
        content: ["```html interactive", "<p>Hi</p>", script, "```"].join("\n"),
      }),
    );

    expect(container.querySelector("pre")?.textContent).toContain(script);
    expect(
      container.querySelector("[data-interactive-html-control]"),
    ).toBeNull();
    expect(container.textContent).not.toContain("Run");
    expect(container.querySelector("iframe")).toBeNull();
    expect(requests).toEqual([]);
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
        privateMediaLinks: {
          expiresAt: LIVE,
          links: [{ src: IMAGE, url: imageLink() }],
        },
      }),
    );
    // The blocks are lazy chunks; a cold CI lane can need longer than settle().
    await vi.waitFor(
      async () => {
        await act(async () => {});
        expect(container.textContent).not.toContain("Loading");
      },
      { timeout: 5000 },
    );

    // The editor can mount its nodes before the saved block data reaches them.
    await vi.waitFor(async () => {
      await act(async () => {});
      expect(container.textContent).toContain("clips.example.test/r/launch");
      expect(container.textContent).toContain("Welcome");
      expect(container.textContent).toContain("Clip");
      expect(container.textContent).toContain("Form");
      expect(container.querySelector("img")?.getAttribute("src")).toBe(
        imageLoad(),
      );
    });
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
