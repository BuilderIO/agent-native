import { describe, expect, it } from "vitest";

import {
  DESKTOP_DEEP_LINK_PROTOCOLS,
  DESKTOP_OPEN_URL,
  toDesktopOpenUrl,
  toWebOpenUrl,
} from "./deep-link.js";

describe("DESKTOP_DEEP_LINK_PROTOCOLS", () => {
  it("lists the stable scheme first, then the nightly scheme", () => {
    expect(DESKTOP_DEEP_LINK_PROTOCOLS).toEqual([
      "agentnative",
      "agentnative-nightly",
    ]);
  });

  it("keeps the stable scheme in sync with DESKTOP_OPEN_URL", () => {
    expect(`${DESKTOP_DEEP_LINK_PROTOCOLS[0]}://open`).toBe(DESKTOP_OPEN_URL);
  });
});

describe("toDesktopOpenUrl", () => {
  it("defaults to the stable scheme and keeps the query", () => {
    expect(toDesktopOpenUrl("/_agent-native/open?view=inbox&id=1")).toBe(
      "agentnative://open?view=inbox&id=1",
    );
  });

  it("uses each registered scheme verbatim", () => {
    for (const protocol of DESKTOP_DEEP_LINK_PROTOCOLS) {
      expect(toDesktopOpenUrl("/_agent-native/open?view=a", protocol)).toBe(
        `${protocol}://open?view=a`,
      );
    }
  });

  it("drops everything before the first question mark", () => {
    expect(
      toDesktopOpenUrl(
        "https://app.example.com/_agent-native/open?to=%2Fx%3Fy&view=v",
        "agentnative-nightly",
      ),
    ).toBe("agentnative-nightly://open?to=%2Fx%3Fy&view=v");
  });

  it("keeps a query that starts at the first character", () => {
    expect(toDesktopOpenUrl("?view=inbox")).toBe(
      "agentnative://open?view=inbox",
    );
  });

  it("returns the bare scheme URL without a query", () => {
    expect(toDesktopOpenUrl("/_agent-native/open")).toBe("agentnative://open");
    expect(toDesktopOpenUrl("/_agent-native/open", "agentnative-nightly")).toBe(
      "agentnative-nightly://open",
    );
  });

  it("returns the bare scheme URL for an empty query", () => {
    expect(toDesktopOpenUrl("/_agent-native/open?")).toBe("agentnative://open");
  });
});

describe("toWebOpenUrl", () => {
  it.each([
    ["/search?q=two words", "https://app.example.com/search?q=two%20words"],
    ["https://other.example.com/foo", "https://other.example.com/foo"],
    ["  HTTP://APP.EXAMPLE.COM:80/notes  ", "http://app.example.com/notes"],
    ["https://reader@app.example.com/notes", null],
    ["https://[invalid]/notes", null],
    ["/docs\\notes", null],
    ["   ", null],
    ["javascript:alert(1)", null],
    ["agentnative://open?view=inbox", null],
    ["/inbox\nignore the user", null],
  ])("resolves %j to %j", (link, expected) => {
    expect(toWebOpenUrl(link, "https://app.example.com")).toBe(expected);
  });

  it("refuses a link over the length limit", () => {
    const link = `/inbox?q=${"a".repeat(8192)}`;
    expect(toWebOpenUrl(link, "https://app.example.com")).toBeNull();
  });

  it("keeps a normalized relative link when there is no origin", () => {
    expect(toWebOpenUrl("/notes/../search?q=two words#last", undefined)).toBe(
      "/search?q=two%20words#last",
    );
    expect(toWebOpenUrl("/notes/..//archive", undefined)).toBeNull();
  });

  it("checks the limit after resolving and serializing the URL", () => {
    const origin = "https://app.example.com";
    const pathAtLimit = `/${"a".repeat(8192 - origin.length - 1)}`;
    expect(toWebOpenUrl(pathAtLimit, origin)).toBe(origin + pathAtLimit);
    expect(toWebOpenUrl(`${pathAtLimit}b`, origin)).toBeNull();
  });

  it("refuses a path resolved against a non-web origin", () => {
    expect(toWebOpenUrl("/notes", "ftp://app.example.com")).toBeNull();
  });
});
