import { afterEach, describe, expect, it, vi } from "vitest";

import { chatMedia } from "./chat-media";

const api = vi.hoisted(() => ({ base: "" }));
vi.mock("@agent-native/core/client/api-path", () => ({
  appApiPath: (path: string) => `${api.base}${path}`,
}));

const PAGE = "https://sandbox.example.test/view/page";
const CONTENT = "https://content.example.test";
const ID = "0b7d8f1e-2c3a-4d5b-8e6f-7a8b9c0d1e2f";
const OTHER_ID = "1c8e9f2a-3d4b-4e6c-9f7a-8b9c0d1e2f3a";
const IMAGE = `/api/private-media/${ID}`;
const NOW = Date.parse("2026-12-14T12:00:00.000Z");
const LIVE = "2026-12-14T13:00:00.000Z";
const LAPSED = "2026-12-14T11:59:59.000Z";

function rules(
  options: {
    appOrigin?: string;
    links?: { src: string; url: string }[];
    expiresAt?: string | undefined;
  } = {},
) {
  api.base = options.appOrigin ?? "";
  return chatMedia({
    links: options.links ?? [],
    expiresAt: "expiresAt" in options ? options.expiresAt : LIVE,
    pageUrl: PAGE,
    now: () => NOW,
  });
}

afterEach(() => {
  api.base = "";
});

describe("a chat view's media rules", () => {
  it("loads a private image only by its own unexpired link, read by that link alone", () => {
    const media = rules({
      appOrigin: CONTENT,
      links: [
        {
          src: IMAGE,
          url: `${CONTENT}${IMAGE}?agent_access=abc.def&bytes=0&x=1`,
        },
      ],
    });

    expect(media.src(IMAGE)).toBe(
      `${CONTENT}${IMAGE}?agent_access=abc.def&bytes=1&link_only=1`,
    );
  });

  it.each([
    ["no link", []],
    [
      "a link on another site",
      [{ src: IMAGE, url: `https://elsewhere.test${IMAGE}?agent_access=t` }],
    ],
    [
      "a link to another image",
      [
        {
          src: IMAGE,
          url: `${CONTENT}/api/private-media/${OTHER_ID}?agent_access=t`,
        },
      ],
    ],
    ["a link with no token", [{ src: IMAGE, url: `${CONTENT}${IMAGE}` }]],
    ["a link that isn't a URL", [{ src: IMAGE, url: "not a url" }]],
  ])("shows a private image with %s as missing", (_name, links) => {
    expect(rules({ appOrigin: CONTENT, links }).src(IMAGE)).toBeNull();
  });

  it.each([
    ["expired", LAPSED],
    ["with no expiry", undefined],
  ])("shows a private image whose links are %s as missing", (_name, when) => {
    const links = [{ src: IMAGE, url: `${CONTENT}${IMAGE}?agent_access=t` }];
    expect(
      rules({ appOrigin: CONTENT, links, expiresAt: when }).src(IMAGE),
    ).toBeNull();
  });

  it("loads media from other sites as stored, and nothing from Content's or the chat's own origin", () => {
    const media = rules({
      appOrigin: CONTENT,
      links: [
        { src: "/floor-plan.png", url: "https://elsewhere.test/x.png" },
        {
          src: "https://pictures.example.test/a.png",
          url: "https://elsewhere.test/x.png",
        },
      ],
    });

    expect(media.src("https://pictures.example.test/a.png")).toBe(
      "https://pictures.example.test/a.png",
    );
    expect(media.src("http://pictures.example.test/b.png")).toBe(
      "http://pictures.example.test/b.png",
    );
    const loaded = [
      "/floor-plan.png",
      "floor-plan.png",
      `${CONTENT}${IMAGE}`,
      `${CONTENT}/api/private-icons/icon-1`,
      "https://sandbox.example.test/api/uploads/a.png",
      "data:image/png;base64,AAAA",
      "javascript:alert(1)",
      "blob:https://pictures.example.test/1",
    ].filter((refused) => media.src(refused) !== null);
    expect(loaded).toEqual([]);
  });

  it("treats the chat's own origin as Content's when the view is served by Content", () => {
    const media = rules({
      links: [
        {
          src: IMAGE,
          url: `https://sandbox.example.test${IMAGE}?agent_access=t`,
        },
      ],
    });

    expect(media.src(IMAGE)).toBe(
      `https://sandbox.example.test${IMAGE}?agent_access=t&bytes=1&link_only=1`,
    );
    expect(media.src("https://sandbox.example.test/a.png")).toBeNull();
  });

  it("leaves out private icons and icons on Content's own origin", () => {
    const media = rules({ appOrigin: CONTENT });
    const icon = (authority: string, assetId: string) =>
      media.iconUrl({ version: 1, kind: "image", authority, assetId });

    expect(icon("url", "https://icons.example.test/a.png")).toBe(
      "https://icons.example.test/a.png",
    );
    expect(icon("notion", "https://icons.example.test/b.png")).toBe(
      "https://icons.example.test/b.png",
    );
    expect(icon("private-icon", "icon-1")).toBeUndefined();
    expect(icon("url", `${CONTENT}/api/private-icons/icon-1`)).toBeUndefined();
    expect(icon("url", "https://sandbox.example.test/a.png")).toBeUndefined();
    expect(icon("url", "/a.png")).toBeUndefined();
    expect(icon("other", "https://icons.example.test/c.png")).toBeUndefined();
  });
});
