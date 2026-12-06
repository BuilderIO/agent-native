import { describe, expect, it } from "vitest";

import {
  buildPendingVisualStyleRevertPatches,
  formatPendingVisualStylePrompt,
  getPendingVisualEditCount,
  mergePendingLiveNonStyleEdits,
  mergePendingVisualStyleEdit,
  mergePendingVisualStyleEdits,
  originalStylesForPendingVisualEdit,
  pendingLiveTextUndoRevertValue,
  pendingVisualStyleUndoRevertStyles,
  resolveOverviewScreenSourceType,
  shouldBlockPendingVisualStyleNavigation,
  shouldPreferRuntimeLayerProjection,
  shouldShowPendingVisualStyleApply,
  shouldUseRuntimeLayerProjection,
} from "./pending-edits";

describe("DesignEditor pending visual style edits", () => {
  it("merges repeated edits for the same screen target", () => {
    const first = {
      screenId: "home",
      filename: "index.html",
      screenName: "Home",
      selector: "[data-agent-native-node-id='hero']",
      sourceId: "hero",
      tagName: "section",
      classes: ["hero"],
      styles: { color: "red" },
      originalStyles: { color: "" },
      updatedAt: 1,
    };
    const second = {
      ...first,
      styles: { backgroundColor: "blue" },
      originalStyles: { color: "red", backgroundColor: "" },
      updatedAt: 2,
    };

    const edits = mergePendingVisualStyleEdit([first], second);

    expect(edits).toHaveLength(1);
    expect(edits[0]?.styles).toEqual({
      color: "red",
      backgroundColor: "blue",
    });
    expect(edits[0]?.originalStyles).toEqual({
      color: "",
      backgroundColor: "",
    });
    expect(getPendingVisualEditCount(edits)).toBe(1);
  });

  it("keeps repeated same-target style undo scoped to the latest gesture", () => {
    const first = {
      screenId: "home",
      filename: "index.html",
      screenName: "Home",
      selector: "[data-agent-native-node-id='hero']",
      sourceId: "hero",
      tagName: "section",
      classes: ["hero"],
      styles: { color: "red" },
      originalStyles: { color: "" },
      updatedAt: 1,
    };
    const second = {
      ...first,
      styles: { color: "blue" },
      originalStyles: { color: "" },
      updatedAt: 2,
    };
    const mergedAfterFirst = mergePendingVisualStyleEdits([first]);

    expect(
      pendingVisualStyleUndoRevertStyles(mergedAfterFirst, second),
    ).toEqual({
      color: "red",
    });
    expect(mergePendingVisualStyleEdits([first, second])).toEqual([
      {
        ...first,
        styles: { color: "blue" },
        originalStyles: { color: "" },
        updatedAt: 2,
      },
    ]);
  });

  it("keeps localhost base and interaction-state edits independent for the same runtime target", () => {
    const base = {
      screenId: "home",
      filename: "index.html",
      screenName: "Home",
      selector: "#cta",
      sourceId: "runtime-cta",
      classes: [],
      styles: { color: "blue" },
      originalStyles: { color: "" },
      updatedAt: 1,
    };
    const hover = {
      ...base,
      interactionState: "hover" as const,
      styles: { color: "red" },
      baseStyles: { color: "blue" },
      updatedAt: 2,
    };
    const focusVisible = {
      ...base,
      interactionState: "focus-visible" as const,
      styles: { outline: "2px solid blue" },
      originalStyles: { outline: "" },
      updatedAt: 3,
    };

    expect(mergePendingVisualStyleEdits([base, hover, focusVisible])).toEqual([
      base,
      hover,
      focusVisible,
    ]);
    expect(buildPendingVisualStyleRevertPatches([hover])).toEqual([
      {
        screenId: "home",
        selector: "#cta",
        sourceId: "runtime-cta",
        styles: { color: "" },
        interactionState: "hover",
      },
    ]);
  });

  it("derives original live-edit values from authored inline styles", () => {
    expect(
      originalStylesForPendingVisualEdit(
        { color: "blue", backgroundColor: "yellow" },
        {
          inlineStyles: { color: "red" },
          computedStyles: {
            color: "rgb(255, 0, 0)",
            backgroundColor: "rgb(255, 255, 255)",
          },
        },
      ),
    ).toEqual({
      color: "red",
      backgroundColor: "",
    });
  });

  it("builds revert patches from pending original styles", () => {
    expect(
      buildPendingVisualStyleRevertPatches([
        {
          screenId: "home",
          filename: "index.html",
          screenName: "Home",
          selector: "#cta",
          sourceId: "cta-node",
          classes: [],
          styles: { color: "blue" },
          originalStyles: { color: "red" },
          updatedAt: 1,
        },
      ]),
    ).toEqual([
      {
        screenId: "home",
        selector: "#cta",
        sourceId: "cta-node",
        styles: { color: "red" },
      },
    ]);
  });

  it("formats a handoff prompt with screen and style details", () => {
    const prompt = formatPendingVisualStylePrompt({
      designId: "design-1",
      designTitle: "Docs homepage",
      activeFileId: "home",
      activeFilename: "index.html",
      edits: [
        {
          screenId: "home",
          filename: "index.html",
          screenName: "Home",
          selector: ".hero",
          sourceId: "hero",
          tagName: "section",
          classes: ["hero"],
          styles: { color: "rgb(37, 99, 235)" },
          originalStyles: { color: "rgb(15, 23, 42)" },
          updatedAt: 1,
        },
      ],
    });

    expect(prompt).toContain(
      'Apply these pending live visual edits to "Docs homepage"',
    );
    expect(prompt).toContain('"screenId": "home"');
    expect(prompt).toContain('"color": "rgb(37, 99, 235)"');
  });

  it("marks localhost interaction-state styles as pseudo-class edits in the guarded source handoff", () => {
    const prompt = formatPendingVisualStylePrompt({
      designId: "design-1",
      edits: [
        {
          screenId: "home",
          filename: "index.html",
          screenName: "Home",
          selector: "#cta",
          sourceId: "runtime-cta",
          classes: [],
          styles: { transform: "scale(0.98)" },
          originalStyles: { transform: "" },
          interactionState: "active",
          updatedAt: 1,
        },
      ],
    });

    expect(prompt).toContain('"interactionState": "active"');
    expect(prompt).toContain("pseudo-class overrides, not base styles");
    expect(prompt).toContain("preserving the element's default styling");
  });

  it("formats pending live text and structure edits in the handoff prompt", () => {
    const prompt = formatPendingVisualStylePrompt({
      designId: "design-1",
      designTitle: "Docs homepage",
      activeFileId: "home",
      activeFilename: "index.html",
      edits: [],
      liveEdits: [
        {
          kind: "text",
          screenId: "home",
          filename: "index.html",
          screenName: "Home",
          selector: "#headline",
          sourceId: "headline",
          classes: [],
          value: "New headline",
          originalValue: "Old headline",
          updatedAt: 1,
        },
        {
          kind: "structure",
          screenId: "home",
          filename: "index.html",
          screenName: "Home",
          selector: "#cta",
          sourceId: "cta",
          anchorSelector: "#hero",
          anchorSourceId: "hero",
          placement: "inside",
          requestId: "move-1",
          updatedAt: 2,
        },
      ],
    });

    expect(prompt).toContain("Pending text/layer-state/structure edits:");
    expect(prompt).toContain('"kind": "text"');
    expect(prompt).toContain('"value": "New headline"');
    expect(prompt).toContain('"kind": "structure"');
    expect(prompt).toContain('"placement": "inside"');
  });

  it("keeps repeated live text undo scoped to the latest gesture", () => {
    const first = {
      kind: "text" as const,
      screenId: "home",
      filename: "index.html",
      screenName: "Home",
      selector: "#headline",
      sourceId: "headline",
      classes: [],
      value: "First headline",
      originalValue: "Original headline",
      updatedAt: 1,
    };
    const second = {
      ...first,
      value: "Second headline",
      originalValue: "Original headline",
      updatedAt: 2,
    };
    const mergedAfterFirst = mergePendingLiveNonStyleEdits([first]);

    expect(pendingLiveTextUndoRevertValue(mergedAfterFirst, second)).toEqual({
      value: "First headline",
      html: undefined,
    });
    expect(mergePendingLiveNonStyleEdits([first, second])).toEqual([
      {
        ...first,
        value: "Second headline",
        originalValue: "Original headline",
        updatedAt: 2,
      },
    ]);
  });

  it("blocks navigation away while pending visual styles exist", () => {
    expect(
      shouldBlockPendingVisualStyleNavigation({
        hasPendingVisualStyleEdits: true,
        currentPathname: "/design/design-1",
        nextPathname: "/",
      }),
    ).toBe(true);
  });

  it("allows same-route updates and clean navigation", () => {
    expect(
      shouldBlockPendingVisualStyleNavigation({
        hasPendingVisualStyleEdits: true,
        currentPathname: "/design/design-1",
        nextPathname: "/design/design-1",
      }),
    ).toBe(false);
    expect(
      shouldBlockPendingVisualStyleNavigation({
        hasPendingVisualStyleEdits: false,
        currentPathname: "/design/design-1",
        nextPathname: "/",
      }),
    ).toBe(false);
  });

  it("shows the apply styles affordance for localhost-backed visual edits", () => {
    expect(
      shouldShowPendingVisualStyleApply({
        edits: [
          {
            screenId: "local-home",
            filename: "localhost-home.html",
            screenName: "Home",
            selector: ".hero",
            classes: [],
            styles: { color: "rgb(37, 99, 235)" },
            originalStyles: { color: "" },
            updatedAt: 1,
          },
        ],
        screenSourceTypes: new Map([["local-home", "localhost"]]),
      }),
    ).toBe(true);
  });

  it("infers localhost source type from bridgeUrl when building apply CTA state", () => {
    expect(
      resolveOverviewScreenSourceType(
        { sourceType: undefined, bridgeUrl: "http://127.0.0.1:7336" },
        "inline",
      ),
    ).toBe("localhost");
    expect(
      shouldShowPendingVisualStyleApply({
        edits: [
          {
            screenId: "local-home",
            filename: "localhost-home.html",
            screenName: "Home",
            selector: ".hero",
            classes: [],
            styles: { color: "rgb(37, 99, 235)" },
            originalStyles: { color: "" },
            updatedAt: 1,
          },
        ],
        screenSourceTypes: new Map([
          [
            "local-home",
            resolveOverviewScreenSourceType(
              { bridgeUrl: "http://127.0.0.1:7336" },
              "inline",
            ),
          ],
        ]),
      }),
    ).toBe(true);
  });

  it("uses runtime layers for URL-backed fusion screens too", () => {
    expect(
      shouldUseRuntimeLayerProjection({
        screen: { sourceType: "fusion" },
        content: "http://localhost:8080/builder-preview/design-1/",
      }),
    ).toBe(true);
  });

  it("uses runtime layers only for URL-backed localhost screens", () => {
    expect(
      shouldUseRuntimeLayerProjection({
        screen: { sourceType: "localhost", bridgeUrl: "http://127.0.0.1:7336" },
        content: "http://127.0.0.1:9210/",
      }),
    ).toBe(true);
    expect(
      shouldUseRuntimeLayerProjection({
        screen: { sourceType: "inline" },
        content:
          '<div x-data="{}"><template x-for="item in items"></template></div>',
      }),
    ).toBe(false);
    expect(
      shouldUseRuntimeLayerProjection({
        screen: { sourceType: "localhost" },
        content:
          '<div x-data="{}">Inline Alpine remains source projected</div>',
      }),
    ).toBe(false);
  });

  it("prefers a valid live runtime tree even when its node count is equal or smaller", () => {
    expect(
      shouldPreferRuntimeLayerProjection({
        eligible: true,
        runtimeNodeCount: 3,
        sourceNodeCount: 3,
      }),
    ).toBe(true);
    expect(
      shouldPreferRuntimeLayerProjection({
        eligible: true,
        runtimeNodeCount: 2,
        sourceNodeCount: 5,
      }),
    ).toBe(true);
    expect(
      shouldPreferRuntimeLayerProjection({
        eligible: false,
        runtimeNodeCount: 8,
        sourceNodeCount: 2,
      }),
    ).toBe(false);
  });

  it("hides the apply styles affordance for inline visual edits", () => {
    const edits = [
      {
        screenId: "generated-home",
        filename: "home.html",
        screenName: "Home",
        selector: ".hero",
        classes: [],
        styles: { color: "rgb(37, 99, 235)" },
        originalStyles: { color: "" },
        updatedAt: 1,
      },
    ];

    expect(
      shouldShowPendingVisualStyleApply({
        edits,
        screenSourceTypes: new Map([["generated-home", "inline"]]),
      }),
    ).toBe(false);
    expect(
      shouldShowPendingVisualStyleApply({
        edits,
        screenSourceTypes: new Map([["generated-home", "fusion"]]),
      }),
    ).toBe(true);
  });
});
