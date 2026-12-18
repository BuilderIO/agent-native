// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";

import { buildCodeLayerProjection } from "../../../shared/code-layer";
import {
  parseInlineStyleAttribute,
  refreshElementInfoFromContent,
  refreshSelectedLayerIdsFromContent,
  remapLegacyCodeLayerNodeId,
  renameFilenamePreservingExtension,
  replaceDataScreenReferences,
  resolveCodeLayerNodeFromElementInfo,
} from "./code-layer-state";

function must<T>(value: T | null | undefined): T {
  if (value == null) throw new Error("expected a value");
  return value;
}

describe("DesignEditor element canonicalization", () => {
  it("remaps a legacy selection id only into the requested Screen namespace", () => {
    const html = `<main><button data-agent-native-node-id="shared" style="width: 100px">Action</button></main>`;
    const legacyProjection = buildCodeLayerProjection(html);
    const screenAProjection = buildCodeLayerProjection(html, {
      source: { kind: "design-file", fileId: "screen-a" },
    });
    const screenBProjection = buildCodeLayerProjection(html, {
      source: { kind: "design-file", fileId: "screen-b" },
    });
    const legacyNode = legacyProjection.nodes.find(
      (node) => node.dataAttributes["data-agent-native-node-id"] === "shared",
    );
    const screenANode = screenAProjection.nodes.find(
      (node) => node.dataAttributes["data-agent-native-node-id"] === "shared",
    );
    const screenBNode = screenBProjection.nodes.find(
      (node) => node.dataAttributes["data-agent-native-node-id"] === "shared",
    );

    expect(legacyNode).toBeDefined();
    expect(screenANode).toBeDefined();
    expect(screenBNode).toBeDefined();
    expect(must(screenANode).id).not.toBe(must(screenBNode).id);
    expect(
      remapLegacyCodeLayerNodeId(
        legacyProjection,
        screenAProjection,
        must(legacyNode).id,
      ),
    ).toBe(must(screenANode).id);
    expect(
      remapLegacyCodeLayerNodeId(
        legacyProjection,
        screenBProjection,
        must(legacyNode).id,
      ),
    ).toBe(must(screenBNode).id);
  });

  it("refreshes a selected layer in its Screen namespace only", () => {
    const source = { kind: "design-file" as const, fileId: "screen-a" };
    const before = `<main><button data-agent-native-node-id="shared" style="width: 100px">Action</button></main>`;
    const after = `<main><button data-agent-native-node-id="shared" style="width: 140px">Action</button></main>`;
    const projection = buildCodeLayerProjection(before, { source });
    const node = projection.nodes.find(
      (candidate) =>
        candidate.dataAttributes["data-agent-native-node-id"] === "shared",
    );
    expect(node).toBeDefined();

    const previous = {
      tagName: "button",
      selector: must(node).selector,
      sourceId: "shared",
      id: must(node).id,
      sourceLayerIdentity: { screenId: "screen-a", nodeId: must(node).id },
      classes: [],
      computedStyles: { width: "100px" },
      inlineStyles: { width: "100px" },
      boundingRect: { x: 0, y: 0, width: 100, height: 48 },
      textContent: "Action",
      isFlexChild: false,
      isFlexContainer: false,
    };

    const refreshed = refreshElementInfoFromContent(after, previous, source);
    expect(refreshed?.sourceLayerIdentity).toEqual(
      previous.sourceLayerIdentity,
    );
    expect(refreshed?.computedStyles.width).toBe("140px");
    expect(
      refreshElementInfoFromContent(after, previous, {
        kind: "design-file",
        fileId: "screen-b",
      }),
    ).toBe(previous);
  });

  it("resolves stale runtime positional selectors by source-backed element details", () => {
    const projection = buildCodeLayerProjection(
      `<main><div class="tile">Alpha</div><div class="tile">Beta</div></main>`,
    );

    const node = resolveCodeLayerNodeFromElementInfo(projection, {
      tagName: "div",
      selector:
        'body[data-agent-native-node-id="an-runtime"] > div:nth-of-type(6)',
      classes: ["tile"],
      computedStyles: {},
      boundingRect: { x: 0, y: 0, width: 10, height: 10 },
      textContent: "Beta",
      isFlexChild: false,
      isFlexContainer: false,
    });

    expect(node?.textSnippet).toBe("Beta");
  });

  it("uses element details instead of treating weak selectors as exact matches", () => {
    const projection = buildCodeLayerProjection(
      `<main><div class="tile">Alpha</div><div class="tile">Beta</div></main>`,
    );

    const node = resolveCodeLayerNodeFromElementInfo(projection, {
      tagName: "div",
      selector: "div",
      classes: ["tile"],
      computedStyles: {},
      boundingRect: { x: 0, y: 0, width: 10, height: 10 },
      textContent: "Beta",
      isFlexChild: false,
      isFlexContainer: false,
    });

    expect(node?.textSnippet).toBe("Beta");
  });

  it("does not guess when stale runtime element details are ambiguous", () => {
    const projection = buildCodeLayerProjection(
      `<main><div class="tile">Same</div><div class="tile">Same</div></main>`,
    );

    const node = resolveCodeLayerNodeFromElementInfo(projection, {
      tagName: "div",
      selector: 'body[data-agent-native-node-id="an-runtime"] > div',
      classes: ["tile"],
      computedStyles: {},
      boundingRect: { x: 0, y: 0, width: 10, height: 10 },
      textContent: "Same",
      isFlexChild: false,
      isFlexContainer: false,
    });

    expect(node).toBeNull();
  });

  it("does not resolve a runtime-only chrome element that has no source signal", () => {
    const projection = buildCodeLayerProjection(
      `<main><section class="hero"><div class="copy">Headline</div></section></main>`,
    );

    const node = resolveCodeLayerNodeFromElementInfo(projection, {
      tagName: "div",
      selector:
        'body[data-agent-native-node-id="an-wonwkk"] > div:nth-of-type(6)',
      classes: [],
      computedStyles: {},
      boundingRect: { x: 0, y: 0, width: 10, height: 10 },
      textContent: "",
      isFlexChild: false,
      isFlexContainer: false,
    });

    expect(node).toBeNull();
  });

  it("refreshes selected element styles from current source content", () => {
    const previous = {
      tagName: "section",
      selector: '[data-agent-native-node-id="hero"]',
      sourceId: "hero",
      classes: [],
      computedStyles: {
        color: "red",
        width: "100px",
        backgroundColor: "yellow",
      },
      inlineStyles: {
        color: "red",
        width: "100px",
        backgroundColor: "yellow",
        borderRadius: "4px",
      },
      boundingRect: { x: 7, y: 9, width: 100, height: 12 },
      runtimeSelector: "body > section[data-agent-native-node-id=hero]",
      runtimeSourceId: "bridge-hero",
      textContent: "Hero",
      isFlexChild: false,
      isFlexContainer: false,
    };

    const refreshed = refreshElementInfoFromContent(
      `<main><section data-agent-native-node-id="hero" style="color: blue; width: 140px">Hero</section></main>`,
      previous,
    );

    expect(refreshed?.computedStyles.color).toBe("blue");
    expect(refreshed?.inlineStyles).toEqual({
      color: "blue",
      width: "140px",
    });
    expect(refreshed?.boundingRect).toEqual({
      x: 7,
      y: 9,
      width: 140,
      height: 12,
    });
    expect(refreshed?.runtimeSelector).toBe(previous.runtimeSelector);
    expect(refreshed?.runtimeSourceId).toBe(previous.runtimeSourceId);
  });

  it("refreshes authored inline styles through the DOM fallback", () => {
    const previous = {
      tagName: "script",
      selector: "#script-target",
      classes: [],
      computedStyles: { color: "red", width: "100px" },
      inlineStyles: { color: "red", width: "100px", opacity: "0.5" },
      boundingRect: { x: 3, y: 5, width: 100, height: 10 },
      isFlexChild: false,
      isFlexContainer: false,
    };

    const refreshed = refreshElementInfoFromContent(
      `<script id="script-target" style="color: blue; width: 140px"></script>`,
      previous,
    );

    expect(refreshed?.inlineStyles).toEqual({
      color: "blue",
      width: "140px",
    });
    expect(refreshed?.boundingRect).toEqual({
      x: 3,
      y: 5,
      width: 140,
      height: 10,
    });
  });

  it("does not retain stale computed styles after the source style is removed", () => {
    const previous = {
      tagName: "section",
      selector: '[data-agent-native-node-id="hero"]',
      sourceId: "hero",
      classes: [],
      computedStyles: { color: "red" },
      boundingRect: { x: 0, y: 0, width: 10, height: 10 },
      textContent: "Hero",
      isFlexChild: false,
      isFlexContainer: false,
    };

    const refreshed = refreshElementInfoFromContent(
      `<main><section data-agent-native-node-id="hero">Hero</section></main>`,
      previous,
    );

    expect(refreshed?.computedStyles.color).toBeUndefined();
  });

  it("preserves live computed styles for class-backed source nodes", () => {
    const previous = {
      tagName: "section",
      selector: '[data-agent-native-node-id="hero"]',
      sourceId: "hero",
      classes: ["hero"],
      computedStyles: { color: "rgb(10, 20, 30)", fontSize: "32px" },
      boundingRect: { x: 0, y: 0, width: 10, height: 10 },
      textContent: "Hero",
      isFlexChild: false,
      isFlexContainer: false,
    };

    const refreshed = refreshElementInfoFromContent(
      `<main><section class="hero" data-agent-native-node-id="hero">Hero</section></main>`,
      previous,
    );

    expect(refreshed?.computedStyles.color).toBe("rgb(10, 20, 30)");
    expect(refreshed?.computedStyles.fontSize).toBe("32px");
  });

  it("refreshes source-backed child counts and class-derived flex layout", () => {
    const previous = {
      tagName: "section",
      selector: '[data-agent-native-node-id="hero"]',
      sourceId: "hero",
      classes: [],
      computedStyles: {},
      boundingRect: { x: 0, y: 0, width: 10, height: 10 },
      isFlexChild: false,
      isFlexContainer: false,
    };

    const refreshed = refreshElementInfoFromContent(
      `<main><section class="flex" data-agent-native-node-id="hero"><div>Child</div></section></main>`,
      previous,
    );

    expect(refreshed?.childElementCount).toBe(1);
    expect(refreshed?.isFlexContainer).toBe(true);
  });

  it("drops stale class-backed computed styles when the source class is removed", () => {
    const previous = {
      tagName: "section",
      selector: '[data-agent-native-node-id="hero"]',
      sourceId: "hero",
      classes: ["hero"],
      computedStyles: { color: "rgb(10, 20, 30)", fontSize: "32px" },
      boundingRect: { x: 0, y: 0, width: 10, height: 10 },
      textContent: "Hero",
      isFlexChild: false,
      isFlexContainer: false,
    };

    const refreshed = refreshElementInfoFromContent(
      `<main><section data-agent-native-node-id="hero">Hero</section></main>`,
      previous,
    );

    expect(refreshed?.classes).toEqual([]);
    expect(refreshed?.computedStyles.color).toBeUndefined();
    expect(refreshed?.computedStyles.fontSize).toBeUndefined();
  });

  it("parses inline style declarations without carrying stale properties", () => {
    expect(parseInlineStyleAttribute(" color : red ; width: 20px; ")).toEqual({
      color: "red",
      width: "20px",
    });
    expect(parseInlineStyleAttribute("")).toEqual({});
  });
});

describe("U18: undo/redo refreshes stale layer selection", () => {
  const html = `
    <div data-agent-native-node-id="kept">Kept</div>
    <div data-agent-native-node-id="also-kept">Also kept</div>
  `;

  it("drops ids that no longer exist in the new content", () => {
    expect(
      refreshSelectedLayerIdsFromContent(html, ["kept", "removed-by-undo"]),
    ).toEqual(["kept"]);
  });

  it("returns the same array reference when nothing changed", () => {
    const ids = ["kept", "also-kept"];
    expect(refreshSelectedLayerIdsFromContent(html, ids)).toBe(ids);
  });

  it("returns the same (empty) array reference for an empty selection", () => {
    const ids: string[] = [];
    expect(refreshSelectedLayerIdsFromContent(html, ids)).toBe(ids);
  });

  it("matches by projection node id as well as the stamped data attribute", () => {
    const projection = buildCodeLayerProjection(html);
    const keptNode = projection.nodes.find(
      (node) => node.dataAttributes["data-agent-native-node-id"] === "kept",
    );
    expect(keptNode).toBeDefined();
    expect(
      refreshSelectedLayerIdsFromContent(html, [must(keptNode).id]),
    ).toEqual([must(keptNode).id]);
  });

  it("refreshes namespaced layer ids without replacing them with legacy ids", () => {
    const source = { kind: "design-file" as const, fileId: "screen-a" };
    const projection = buildCodeLayerProjection(html, { source });
    const keptNode = projection.nodes.find(
      (node) => node.dataAttributes["data-agent-native-node-id"] === "kept",
    );
    expect(keptNode).toBeDefined();
    const ids = [must(keptNode).id];

    expect(refreshSelectedLayerIdsFromContent(html, ids, source)).toBe(ids);
  });
});

describe("renameFilenamePreservingExtension", () => {
  it("appends the current extension when the typed name has none", () => {
    expect(renameFilenamePreservingExtension("index.html", "Dashboard")).toBe(
      "Dashboard.html",
    );
  });

  it("respects a typed name that already ends with the current extension", () => {
    expect(
      renameFilenamePreservingExtension("about.html", "contact.html"),
    ).toBe("contact.html");
  });

  it("respects a typed name ending with a different known web extension", () => {
    expect(renameFilenamePreservingExtension("styles.css", "theme.css")).toBe(
      "theme.css",
    );
  });

  it("reverts to the current filename when the typed name is empty/whitespace", () => {
    expect(renameFilenamePreservingExtension("index.html", "   ")).toBe(
      "index.html",
    );
  });

  it("preserves multi-word names with spaces converted by the caller elsewhere", () => {
    expect(
      renameFilenamePreservingExtension("page-pricing.html", "Pricing page"),
    ).toBe("Pricing page.html");
  });

  it("handles a filename with no extension at all", () => {
    expect(renameFilenamePreservingExtension("README", "notes")).toBe("notes");
  });
});

describe("replaceDataScreenReferences", () => {
  it("updates a double-quoted data-screen reference", () => {
    expect(
      replaceDataScreenReferences(
        '<a data-screen="index.html">Home</a>',
        "index.html",
        "dashboard.html",
      ),
    ).toBe('<a data-screen="dashboard.html">Home</a>');
  });

  it("updates a single-quoted data-screen reference", () => {
    expect(
      replaceDataScreenReferences(
        "<a data-screen='index.html'>Home</a>",
        "index.html",
        "dashboard.html",
      ),
    ).toBe("<a data-screen='dashboard.html'>Home</a>");
  });

  it("updates every matching reference in the document", () => {
    const html =
      '<a data-screen="index.html">Home</a><a data-screen="index.html">Also home</a>';
    expect(
      replaceDataScreenReferences(html, "index.html", "dashboard.html"),
    ).toBe(
      '<a data-screen="dashboard.html">Home</a><a data-screen="dashboard.html">Also home</a>',
    );
  });

  it("does not touch a data-screen value that only partially matches", () => {
    const html = '<a data-screen="index-old.html">Home</a>';
    expect(
      replaceDataScreenReferences(html, "index.html", "dashboard.html"),
    ).toBe(html);
  });

  it("is a no-op when old and new filenames are identical", () => {
    const html = '<a data-screen="index.html">Home</a>';
    expect(replaceDataScreenReferences(html, "index.html", "index.html")).toBe(
      html,
    );
  });

  it("escapes regex-special characters in the filename", () => {
    const html = '<a data-screen="a+b.html">Link</a>';
    expect(replaceDataScreenReferences(html, "a+b.html", "c.html")).toBe(
      '<a data-screen="c.html">Link</a>',
    );
  });
});
