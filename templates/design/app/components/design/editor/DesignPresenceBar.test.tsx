// @vitest-environment happy-dom
import type { CollabUser } from "@agent-native/toolkit/collab-ui";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DesignPresenceBar } from "./DesignPresenceBar";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, options?: Record<string, unknown>) =>
    options ? `${key}:${JSON.stringify(options)}` : key,
  useLocale: () => ({ locale: "en-US" }),
}));

const user = (name: string): CollabUser => ({
  name,
  email: `${name.toLowerCase()}@example.com`,
  color: "#336699",
});

let host: HTMLElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

const render = (props: Partial<Parameters<typeof DesignPresenceBar>[0]>) =>
  act(async () =>
    root.render(
      <MemoryRouter>
        <DesignPresenceBar
          activeUsers={[]}
          currentUserEmail="me@example.com"
          {...props}
        />
      </MemoryRouter>,
    ),
  );

const trigger = () =>
  host.querySelector<HTMLElement>('button[aria-label^="presence.trigger"]');
const open = async () => act(async () => trigger()?.click());
const popup = () =>
  document.querySelector<HTMLElement>("[data-slot=popover-content]");
const followButtons = () => [
  ...document.querySelectorAll<HTMLElement>(
    "button[data-presence-nav][aria-label^='presence.follow']",
  ),
];

describe("DesignPresenceBar", () => {
  it("renders nothing when nobody is here", async () => {
    await render({ activeUsers: [] });
    expect(host.innerHTML).toBe("");
  });

  it("is one trigger button with a counted name, even when alone", async () => {
    await render({ activeUsers: [user("Me")] });
    expect(host.querySelectorAll("button")).toHaveLength(1);
    expect(trigger()?.getAttribute("aria-label")).toBe(
      'presence.trigger:{"count":1}',
    );
    await open();
    expect(popup()?.textContent).toContain("presence.alone");
    expect(popup()?.textContent).toContain("presence.you");
  });

  it("follows a collaborator from the list, never the current user", async () => {
    const onAvatarClick = vi.fn();
    await render({
      activeUsers: [user("Me"), user("Ada")],
      onAvatarClick,
    });
    await open();
    const buttons = followButtons().filter((b) => b.tagName === "BUTTON");
    expect(buttons).toHaveLength(1);
    await act(async () => buttons[0]?.click());
    expect(onAvatarClick).toHaveBeenCalledWith(
      expect.objectContaining({ email: "ada@example.com" }),
    );
  });

  it("shows who is followed in the bar and stops from there", async () => {
    const onAvatarClick = vi.fn();
    await render({
      activeUsers: [user("Me"), user("Ada")],
      followingEmail: "ada@example.com",
      onAvatarClick,
    });
    const chip = host.querySelector<HTMLElement>(
      'button[aria-label^="presence.stopFollowingName"]',
    );
    expect(chip?.textContent).toContain("presence.followingName");
    await act(async () => chip?.click());
    expect(onAvatarClick).toHaveBeenCalledWith(
      expect.objectContaining({ email: "ada@example.com" }),
    );
  });

  it("stacks three avatars and a +N bubble for the rest", async () => {
    await render({
      activeUsers: [
        user("Me"),
        user("Ada"),
        user("Bo"),
        user("Cy"),
        user("Di"),
      ],
      currentUserEmail: "me@example.com",
    });
    expect(trigger()?.textContent).toContain("+2");
    expect(trigger()?.getAttribute("aria-label")).toBe(
      'presence.trigger:{"count":5}',
    );
  });

  it("filters the list by the search", async () => {
    await render({
      activeUsers: [user("Me"), user("Ada"), user("Bo")],
      onAvatarClick: () => {},
    });
    await open();
    const input = document.querySelector<HTMLInputElement>("input");
    await act(async () => {
      const set = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )?.set;
      set?.call(input, "bo");
      input?.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(popup()?.textContent).toContain("Bo");
    expect(popup()?.textContent).not.toContain("Ada");
  });

  it("lists the agent without a follow action when asked", async () => {
    await render({
      agentPresent: true,
      disableAgentClick: true,
      onAvatarClick: () => {},
    });
    await open();
    expect(popup()?.textContent).toContain("presence.agent");
    expect(followButtons().filter((b) => b.tagName === "BUTTON")).toHaveLength(
      0,
    );
  });

  it("shows where each person is, who viewed before, and the account link", async () => {
    await render({
      activeUsers: [user("Me"), user("Ada")],
      viewingByEmail: { "ada@example.com": "Home" },
      previousViewers: [
        {
          email: "bo@example.com",
          name: "Bo",
          avatarUrl: null,
          color: null,
          lastViewedAt: new Date(Date.now() - 4 * 3_600_000).toISOString(),
        },
        {
          email: "ada@example.com",
          name: "Ada",
          avatarUrl: null,
          color: null,
          lastViewedAt: new Date().toISOString(),
        },
      ],
    });
    await open();
    const text = popup()?.textContent ?? "";
    expect(text).toContain('presence.viewing:{"page":"Home"}');
    expect(text).toContain("presence.previouslyViewed");
    expect(text).toContain("4 hours ago");
    expect(text.match(/Ada/g)).toHaveLength(1);
    expect(popup()?.querySelector("a")?.getAttribute("href")).toBe(
      "/settings/organization",
    );
  });

  it("offers Spotlight me, Stop spotlight, or a takeover request by state", async () => {
    const handlers = {
      onSpotlightMe: vi.fn(),
      onStop: vi.fn(),
      onRequestTakeover: vi.fn(),
    };
    const press = async (label: string) => {
      const button = [...document.querySelectorAll("button")].find((b) =>
        b.textContent.includes(label),
      );
      await act(async () => button?.click());
    };
    await render({ activeUsers: [user("Me")] });
    await open();
    expect(popup()?.textContent).not.toContain("presence.spotlightMe");
    for (const [state, label] of [
      ["idle", "presence.spotlightMe"],
      ["mine", "designEditor.spotlight.stopSpotlight"],
      ["other", "presence.spotlightMe"],
    ] as const) {
      await act(async () => root.unmount());
      root = createRoot(host);
      await render({
        activeUsers: [user("Me")],
        spotlight: { state, requested: false, otherName: "Ana", ...handlers },
      });
      await open();
      await press(label);
    }
    expect(handlers.onSpotlightMe).toHaveBeenCalledOnce();
    expect(handlers.onStop).toHaveBeenCalledOnce();
    expect(handlers.onRequestTakeover).toHaveBeenCalledOnce();
  });

  it("disables the takeover button while the request waits", async () => {
    await render({
      activeUsers: [user("Me")],
      spotlight: {
        state: "other",
        requested: true,
        onSpotlightMe: vi.fn(),
        onStop: vi.fn(),
        onRequestTakeover: vi.fn(),
      },
    });
    await open();
    const button = [...document.querySelectorAll("button")].find((b) =>
      b.textContent.includes("presence.spotlightMe"),
    );
    expect(button?.disabled).toBe(true);
  });
});
