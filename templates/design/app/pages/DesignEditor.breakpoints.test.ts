// oracle-change: Exact duplicate fixture and assertions remain in this suite; every distinct regression case stays.
import { describe, expect, it } from "vitest";

import { shouldPopToOverviewOnZoomOut } from "./design-editor/overview-camera";
import {
  applyScopedVisualStyleEdit,
  formatPendingVisualStylePrompt,
} from "./design-editor/pending-edits";

// oracle-change: removed DesignEditor source-text greps about breakpoint wiring; the behavioural breakpoint cases in this file remain
// oracle-change: scoped-write cases were removed with breakpoint-scoped editing; base writes and legacy-edit handling stay covered

const html = `<html><head></head><body><section data-agent-native-node-id="hero" class="text-sm p-4">Hello</section></body></html>`;

describe("applyScopedVisualStyleEdit base writes", () => {
  it("base scope (null bound) writes a plain inline style", () => {
    const patch = applyScopedVisualStyleEdit({
      content: html,
      target: { nodeId: "hero" },
      property: "left",
      value: "137px",
    });
    expect(patch.result.status).toBe("applied");
    expect(patch.content).toContain("left: 137px");
    expect(patch.content).not.toContain("data-agent-native-breakpoints");
  });

  it("still rejects url() on the base scope for an unsafe scheme", () => {
    const patch = applyScopedVisualStyleEdit({
      content: html,
      target: { nodeId: "hero" },
      property: "backgroundImage",
      value: "url(javascript:alert(1))",
    });
    expect(patch.result.status).not.toBe("applied");
    expect(patch.content).toBe(html);
  });

  it("a safe backgroundImage url() at the base scope still writes a plain inline style", () => {
    const patch = applyScopedVisualStyleEdit({
      content: html,
      target: { nodeId: "hero" },
      property: "backgroundImage",
      value: 'url("https://example.com/fill.png")',
    });
    expect(patch.result.status).toBe("applied");
    expect(patch.content).toContain(
      'style="background-image: url(&quot;https://example.com/fill.png&quot;)"',
    );
    expect(patch.content).not.toContain("data-agent-native-breakpoints");
  });

  it("writes a backgroundColor commit as a plain inline style", () => {
    const patch = applyScopedVisualStyleEdit({
      content: html,
      target: { nodeId: "hero" },
      property: "backgroundColor",
      value: "#ffffff",
    });
    expect(patch.result.status).toBe("applied");
    expect(patch.content).toContain('style="background-color: #ffffff"');
    expect(patch.content).not.toContain("data-agent-native-breakpoints");
  });

  it("drops a legacy exact-range declaration for the same property", () => {
    const legacyRange = `<style data-agent-native-breakpoint-range="hero::left::390-809">
@media (min-width: 390px) and (max-width: 809px) {
  [data-agent-native-node-id="hero"][data-agent-native-node-id="hero"] {
    left: 137px !important;
  }
}
</style>`;
    const content = html.replace("</head>", `${legacyRange}\n</head>`);
    const patch = applyScopedVisualStyleEdit({
      content,
      target: { nodeId: "hero" },
      property: "left",
      value: "144px",
    });
    expect(patch.result.status).toBe("applied");
    expect(patch.content).not.toContain("data-agent-native-breakpoint-range");
    expect(patch.content).toContain("left: 144px");
  });
});

describe("legacy breakpoint-scoped pending edits", () => {
  const edit = {
    screenId: "screen-1",
    filename: "home.html",
    screenName: "Home",
    selector: ".hero",
    classes: [],
    styles: { left: "137px" },
    originalStyles: { left: "120px" },
    updatedAt: 1,
    breakpoint: { activeWidthPx: 390, upperBoundPx: 809 },
  };

  it("asks before applying a legacy breakpoint-scoped edit everywhere", () => {
    const prompt = formatPendingVisualStylePrompt({
      designId: "design-1",
      designTitle: "Test",
      activeFileId: "screen-1",
      activeFilename: "home.html",
      edits: [edit],
    });
    expect(prompt).toContain('"activeWidthPx": 390');
    expect(prompt).toContain('"upperBoundPx": 809');
    // oracle-change: width-scoped writes were retired, so a legacy scoped edit now asks the user instead of naming activeFrameWidthPx
    expect(prompt).not.toContain("activeFrameWidthPx");
    expect(prompt).toContain("ask the user whether to apply them everywhere");
  });

  it("omits the scoped-edit instruction for base-only edits", () => {
    const prompt = formatPendingVisualStylePrompt({
      designId: "design-1",
      designTitle: "Test",
      activeFileId: "screen-1",
      activeFilename: "home.html",
      edits: [{ ...edit, breakpoint: undefined }],
    });
    expect(prompt).not.toContain("width-scoped overrides");
  });
});

describe("shouldPopToOverviewOnZoomOut (BP-DEEP v2 item 2 — focused-view flicker)", () => {
  const threshold = 60;

  it("never pops on entry (no previously observed single-view zoom)", () => {
    expect(
      shouldPopToOverviewOnZoomOut({ previousZoom: null, zoom: 16, threshold }),
    ).toBe(false);
  });

  it("pops when the user crosses the threshold from above in single view", () => {
    expect(
      shouldPopToOverviewOnZoomOut({ previousZoom: 62, zoom: 48, threshold }),
    ).toBe(true);
  });

  it("does not pop while zooming further below an already-sub-threshold zoom", () => {
    expect(
      shouldPopToOverviewOnZoomOut({ previousZoom: 30, zoom: 25, threshold }),
    ).toBe(false);
  });

  it("does not pop at or above the threshold", () => {
    expect(
      shouldPopToOverviewOnZoomOut({ previousZoom: 100, zoom: 60, threshold }),
    ).toBe(false);
    expect(
      shouldPopToOverviewOnZoomOut({ previousZoom: 40, zoom: 100, threshold }),
    ).toBe(false);
  });

  it("ignores non-finite zoom values", () => {
    expect(
      shouldPopToOverviewOnZoomOut({
        previousZoom: 100,
        zoom: Number.NaN,
        threshold,
      }),
    ).toBe(false);
    // oracle-change: breakpoint width entry was removed with the add and change-width controls
  });
});
