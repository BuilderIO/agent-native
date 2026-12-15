import { afterEach, describe, expect, it } from "vitest";

import {
  buildCodeLayerProjection,
  clearCodeLayerProjectionCache,
  resolveCodeLayerTarget,
  pinCodeLayerDocuments,
  releaseCodeLayerEditor,
  type CodeLayerSource,
} from "./code-layer";

afterEach(() => clearCodeLayerProjectionCache());

const SOURCE: CodeLayerSource = {
  kind: "design-file",
  designId: "design-1",
  fileId: "screen-1",
  filename: "dashboard.html",
};

const SCREEN = `<!DOCTYPE html>
<html><body>
  <main>
    <header class="top"><h1 class="title">Revenue</h1></header>
    <section id="stats"><p class="stat">42</p><p class="stat">7</p></section>
  </main>
</body></html>`;

// A rebuilt file object carries an equal string, not the same one.
const sameText = (html: string) => (" " + html).slice(1);

describe("code layer projection cache", () => {
  it("reuses a screen's projection when its file is rebuilt with the same content", () => {
    const first = buildCodeLayerProjection(SCREEN, { source: SOURCE });

    expect(buildCodeLayerProjection(sameText(SCREEN), { source: SOURCE })).toBe(
      first,
    );
    expect(
      resolveCodeLayerTarget(
        sameText(SCREEN),
        { selector: "h1" },
        {
          source: SOURCE,
        },
      ).projection,
    ).toBe(first);
  });

  it("releases the final editor's projection after teardown", async () => {
    pinCodeLayerDocuments("last", [{ html: SCREEN }]);
    const first = buildCodeLayerProjection(SCREEN);
    releaseCodeLayerEditor("last");
    await Promise.resolve();
    const reopened = buildCodeLayerProjection(SCREEN);
    expect(reopened).not.toBe(first);
    expect(reopened).toEqual(first);
  });

  it("keeps projections across pin changes, peer editors and synchronous remounts", async () => {
    const first = buildCodeLayerProjection(SCREEN);
    pinCodeLayerDocuments("current", [{ html: SCREEN }]);
    pinCodeLayerDocuments("current", [{ html: SCREEN + " " }]);
    pinCodeLayerDocuments("peer", [{ html: SCREEN }]);
    releaseCodeLayerEditor("current");
    await Promise.resolve();
    expect(buildCodeLayerProjection(SCREEN)).toBe(first);
    releaseCodeLayerEditor("peer");
    pinCodeLayerDocuments("next", [{ html: SCREEN }]);
    await Promise.resolve();
    expect(buildCodeLayerProjection(SCREEN)).toBe(first);
    releaseCodeLayerEditor("next");
    pinCodeLayerDocuments("next", [{ html: SCREEN }]);
    await Promise.resolve();
    expect(buildCodeLayerProjection(SCREEN)).toBe(first);
  });

  it("projects a new version of the screen afresh", () => {
    const first = buildCodeLayerProjection(SCREEN, { source: SOURCE });
    const edited = SCREEN.replace("Revenue", "Bookings");

    const next = buildCodeLayerProjection(edited, { source: SOURCE });

    expect(next).not.toBe(first);
    expect(next.nodes.find((node) => node.tag === "h1")?.textSnippet).toBe(
      "Bookings",
    );
  });

  it("reuses later layers when an edit preserves their source offsets", () => {
    const previous = buildCodeLayerProjection(SCREEN, { source: SOURCE });
    const edited = SCREEN.replace("Revenue", "Balance");
    const next = buildCodeLayerProjection(edited, { source: SOURCE });
    const last = previous.nodes.find((node) => node.textSnippet === "7");

    expect(last).toBeDefined();
    expect(next.nodes[next.nodes.length - 1]).toBe(last);
    clearCodeLayerProjectionCache();
    expect(next).toEqual(buildCodeLayerProjection(edited, { source: SOURCE }));
  });

  it("resolves the same layer for a selector on every lookup", () => {
    const lookups = [
      "h1",
      "main > header > h1",
      "body > main > header > h1.title",
      "#stats > p:nth-of-type(2)",
      "header .title",
    ];
    const resolveIds = () =>
      lookups.map((selector) => {
        const { resolution } = resolveCodeLayerTarget(
          SCREEN,
          { selector },
          { source: SOURCE },
        );
        return resolution.status === "resolved"
          ? `${resolution.node?.tag}:${resolution.node?.id}`
          : resolution.status;
      });

    const first = resolveIds();

    expect(first.slice(0, 3).every((id) => id.startsWith("h1:"))).toBe(true);
    expect(first[3]).toMatch(/^p:/);
    expect(resolveIds()).toEqual(first);
  });
});
