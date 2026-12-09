import { describe, expect, it } from "vitest";

import {
  createElementReviewAnchor,
  parseReviewAnchor,
  resolveReviewAnchor,
} from "./review-anchor";

describe("review anchors", () => {
  const point = { xPct: 24, yPct: 68 };

  it("keeps the run a pin was placed after even when it has no code location", () => {
    expect(parseReviewAnchor({ point, captureRunId: "run-1" })).toEqual({
      point,
      captureRunId: "run-1",
    });
  });

  it("uses the node position when the node id resolves", () => {
    expect(
      resolveReviewAnchor({ nodeId: "hero-title", point }, (nodeId) =>
        nodeId === "hero-title" ? { xPct: 40, yPct: 12 } : null,
      ),
    ).toMatchObject({
      source: "node",
      point: { xPct: 40, yPct: 12 },
    });
  });

  it("falls back to the stored point when the node is gone", () => {
    expect(
      resolveReviewAnchor({ nodeId: "deleted", point }, () => null),
    ).toMatchObject({ source: "point", point });
  });

  it("uses a structural selector when the clicked layer has no node id", () => {
    expect(
      resolveReviewAnchor(
        { selector: "body > main > section", point },
        () => null,
        (selector) =>
          selector === "body > main > section"
            ? { status: "matched", point: { xPct: 55, yPct: 35 } }
            : { status: "not-found" },
      ),
    ).toMatchObject({
      source: "selector",
      anchor: { selector: "body > main > section" },
      point: { xPct: 55, yPct: 35 },
    });
  });

  it("falls back to the stored point when node resolution leaves the canvas", () => {
    expect(
      resolveReviewAnchor({ nodeId: "oversized-section", point }, () => ({
        xPct: 42,
        yPct: 399,
      })),
    ).toMatchObject({ source: "point", point });
  });

  it("keeps malformed anchors panel-only", () => {
    expect(parseReviewAnchor({ nodeId: "missing-point" })).toBeNull();
    expect(
      resolveReviewAnchor({ point: { xPct: "nope", yPct: 20 } }, () => null),
    ).toBeNull();
  });

  it("anchors a selected layer at its visible center", () => {
    expect(
      createElementReviewAnchor({
        nodeId: "hero-title",
        rect: { x: 100, y: 80, width: 200, height: 40 },
        viewportWidth: 1_000,
        viewportHeight: 500,
      }),
    ).toEqual({
      nodeId: "hero-title",
      point: { xPct: 20, yPct: 20 },
    });
  });

  it("keeps a node anchor when viewport geometry is unavailable", () => {
    expect(createElementReviewAnchor({ nodeId: "hero-title" })).toEqual({
      nodeId: "hero-title",
      point: { xPct: 50, yPct: 50 },
    });
    expect(createElementReviewAnchor({})).toBeNull();
  });

  it("keeps a selector anchor when a stable node id is unavailable", () => {
    expect(
      createElementReviewAnchor({ selector: "body > main > section" }),
    ).toEqual({
      selector: "body > main > section",
      point: { xPct: 50, yPct: 50 },
    });
  });

  it("ignores zero-sized synthetic bounds when creating a fallback point", () => {
    const syntheticBounds = { x: 0, y: 0, width: 0, height: 0 };
    expect(
      createElementReviewAnchor({
        nodeId: "hero-title",
        rect: syntheticBounds,
        viewportWidth: 1_000,
        viewportHeight: 500,
      }),
    ).toEqual({
      nodeId: "hero-title",
      point: { xPct: 50, yPct: 50 },
    });
    expect(
      createElementReviewAnchor({
        rect: syntheticBounds,
        viewportWidth: 1_000,
        viewportHeight: 500,
      }),
    ).toBeNull();
  });

  it("parses stable board-world point and region coordinates", () => {
    expect(
      parseReviewAnchor({
        point,
        worldPoint: { x: 240, y: 360 },
        worldRegion: { x: 100, y: 120, width: 280, height: 160 },
      }),
    ).toMatchObject({
      worldPoint: { x: 240, y: 360 },
      worldRegion: { x: 100, y: 120, width: 280, height: 160 },
    });
  });

  it("parses a source-relative point only with its stable screen identity", () => {
    expect(
      parseReviewAnchor({
        point,
        screenId: "screen-1",
        screenPoint: { xPct: 61, yPct: 39 },
      }),
    ).toEqual({
      point,
      screenId: "screen-1",
      screenPoint: { xPct: 61, yPct: 39 },
    });
    expect(
      parseReviewAnchor({
        point,
        screenId: "screen-1",
        screenPoint: { xPct: "bad", yPct: 39 },
      }),
    ).toEqual({ point });
  });

  it("resolves the source-relative fallback for the matching screen", () => {
    const anchor = {
      point,
      screenId: "screen-1",
      screenPoint: { xPct: 61, yPct: 39 },
    };
    expect(
      resolveReviewAnchor(
        anchor,
        () => null,
        () => ({ status: "not-found" }),
        "screen-1",
      ),
    ).toMatchObject({ source: "point", point: anchor.screenPoint });
    expect(
      resolveReviewAnchor(
        anchor,
        () => null,
        () => ({ status: "not-found" }),
        "screen-2",
      ),
    ).toMatchObject({ source: "point", point });
  });

  it("keeps selector failures distinct while falling back to the stored point", () => {
    const anchor = { selector: "[", point };
    const invalid = resolveReviewAnchor(
      anchor,
      () => null,
      () => ({
        status: "invalid-selector",
      }),
    );
    const missing = resolveReviewAnchor(
      anchor,
      () => null,
      () => ({
        status: "not-found",
      }),
    );

    expect(invalid).toMatchObject({
      source: "point",
      point,
      selectorResolution: "invalid-selector",
    });
    expect(missing).toMatchObject({
      source: "point",
      point,
      selectorResolution: "not-found",
    });
  });
});

describe("node-attached anchors", () => {
  it("keeps the screen id of an anchor that names a node and no screen point", () => {
    expect(
      parseReviewAnchor({
        nodeId: "hero",
        screenId: "screen-1",
        point: { xPct: 90, yPct: 10 },
      }),
    ).toEqual({
      nodeId: "hero",
      screenId: "screen-1",
      point: { xPct: 90, yPct: 10 },
    });
  });
});
