// @vitest-environment happy-dom

import { applyVisualEdit } from "@shared/code-layer";
import { readNodeSizing } from "@shared/layout-model";
import {
  closePenPath,
  createCornerNode,
  parsePenNodes,
  serializePenPath,
  type PenPath,
} from "@shared/pen-path";
import {
  VECTOR_END_ENDPOINT_PROPERTY,
  VECTOR_START_ENDPOINT_PROPERTY,
  isVectorEndpointPrimitiveKind,
  vectorEndpointMarkerId,
} from "@shared/vector-endpoints";
import { describe, expect, it } from "vitest";

import type { CanvasPrimitiveInsert } from "@/components/design/multi-screen/types";

import {
  appendCanvasPrimitiveToHtml,
  blankScreenHtml,
  canvasPrimitiveInsertionHostNodeId,
  extractCanvasPrimitiveHtml,
  nextDuplicatedFilename,
  updateCanvasPolygonSvgGeometry,
} from "./canvas-primitive-insert";
import { writeBackVectorEditedPenPath } from "./clone-and-pen-edit";
import { cssStyleAliases, parseInlineStyleAttribute } from "./code-layer-state";
import { destinationBackgroundLightness } from "./cross-screen-text-color";

describe("blankScreenHtml", () => {
  const html = blankScreenHtml("Screen 1");

  it("is a free canvas: no centering grid and no <main> wrapper", () => {
    expect(html).not.toMatch(/display:\s*grid/);
    expect(html).not.toMatch(/place-items:\s*center/);
    expect(html).not.toContain("<main");
  });

  it("clips the screen by default so content past its edge stays out of frame", () => {
    expect(html).toMatch(/body\s*\{[^}]*overflow:\s*hidden/);
  });

  it("marks its viewport floor so explicit Hug can clear only the generated rule", () => {
    expect(html).toContain(
      "<style data-agent-native-screen-default-height>body { min-height: 100vh; }</style>",
    );
    expect(
      html.replace(
        /<style data-agent-native-screen-default-height>[\s\S]*?<\/style>/,
        "",
      ),
    ).not.toContain("min-height: 100vh");
  });

  it("names the screen root and escapes the title", () => {
    expect(blankScreenHtml("A & B")).toContain(
      'data-agent-native-layer-name="A &amp; B"',
    );
    expect(blankScreenHtml("A & B")).toContain("<title>A &amp; B</title>");
  });

  it("loads the Inter family used by new screens", () => {
    expect(blankScreenHtml("Screen 1")).toMatch(
      /fonts\.googleapis\.com[^"]*family=Inter/,
    );
  });
});

describe("appendCanvasPrimitiveToHtml on a URL-backed live screen", () => {
  const rect: CanvasPrimitiveInsert = {
    kind: "rectangle",
    nodeId: "rect-1",
    geometry: { x: 10, y: 20, width: 100, height: 50 },
  };

  it("refuses a bridge URL instead of writing a document over it", () => {
    expect(appendCanvasPrimitiveToHtml("http://localhost:8210/", rect)).toBe(
      null,
    );
    expect(
      appendCanvasPrimitiveToHtml("  https://app.example.com/dash  ", rect),
    ).toBe(null);
  });

  it("still inserts into a real stored document", () => {
    const inserted = appendCanvasPrimitiveToHtml(
      blankScreenHtml("Screen 1"),
      rect,
    );
    expect(inserted).toContain('data-agent-native-node-id="rect-1"');
  });

  const textAt = (bodyStyle: string) =>
    appendCanvasPrimitiveToHtml(
      `<!doctype html><html><head><title>S</title></head><body style="${bodyStyle}"></body></html>`,
      {
        kind: "text",
        nodeId: "t-1",
        geometry: { x: 0, y: 0, width: 80, height: 24 },
        text: "Hello",
      },
    );

  it("gives drawn text a light fill on a dark screen, not currentColor", () => {
    expect(textAt("background:#0b0f19")).toContain("color: #ffffff");
  });

  it("chooses the higher-contrast text color instead of a luminance cutoff", () => {
    expect(textAt("background:#777777")).toContain("color: #000000");
    expect(textAt("background:#8c8c8c")).toContain("color: #000000");
  });

  it("makes click-created text intrinsic instead of shrinking to the screen remainder", () => {
    const html = appendCanvasPrimitiveToHtml(
      "<!doctype html><html><head></head><body></body></html>",
      {
        kind: "text",
        nodeId: "auto-width",
        geometry: { x: 500, y: 120, width: 1, height: 24 },
        text: "A long responsive card title",
        autoSize: true,
      },
    );
    const element = new DOMParser()
      .parseFromString(html ?? "", "text/html")
      .querySelector<HTMLElement>('[data-agent-native-node-id="auto-width"]');

    expect(element?.style.width).toBe("max-content");
    expect(element?.style.height).toBe("auto");
  });

  it("keeps a dragged text box's drawn size as a floor so its height can follow the content", () => {
    const html = appendCanvasPrimitiveToHtml(
      "<!doctype html><html><head></head><body></body></html>",
      {
        kind: "text",
        nodeId: "drawn",
        geometry: { x: 20, y: 20, width: 180, height: 42 },
        text: "Testing",
      },
    );
    const element = new DOMParser()
      .parseFromString(html ?? "", "text/html")
      .querySelector<HTMLElement>('[data-agent-native-node-id="drawn"]');

    expect(element?.style.width).toBe("180px");
    expect(element?.style.height).toBe("auto");
    expect(element?.style.minHeight).toBe("42px");
  });

  // oracle-change: drag-drawn text now hugs its content like click-created text
  it("hugs drag-drawn text instead of fixing the dragged width", () => {
    const html = appendCanvasPrimitiveToHtml(
      "<!doctype html><html><head></head><body></body></html>",
      {
        kind: "text",
        nodeId: "drawn",
        geometry: { x: 40, y: 40, width: 180, height: 18 },
        text: "Testing",
        autoSize: true,
      },
    );
    const element = new DOMParser()
      .parseFromString(html ?? "", "text/html")
      .querySelector<HTMLElement>('[data-agent-native-node-id="drawn"]');

    expect(element?.style.left).toBe("40px");
    expect(element?.style.width).toBe("max-content");
    expect(element?.style.height).toBe("auto");
  });

  it("reports Hug on both axes for text created by click", () => {
    for (const autoSize of [true]) {
      const html = appendCanvasPrimitiveToHtml(
        "<!doctype html><html><head></head><body></body></html>",
        {
          kind: "text",
          nodeId: "t",
          geometry: { x: 0, y: 0, width: 120, height: 40 },
          text: "Testing",
          autoSize,
        },
      );
      const element = new DOMParser()
        .parseFromString(html ?? "", "text/html")
        .querySelector<HTMLElement>('[data-agent-native-node-id="t"]');
      expect(element).not.toBeNull();
      const node: Parameters<typeof readNodeSizing>[0] = {
        id: "t",
        styles: { position: "absolute" },
        declaredSize: {
          ...(element?.style.width ? { width: element.style.width } : {}),
          ...(element?.style.height ? { height: element.style.height } : {}),
        },
      };
      expect(readNodeSizing(node, null, "horizontal")).toBe("hug");
      expect(readNodeSizing(node, null, "vertical")).toBe("hug");
    }
  });

  it("loads Inter when new text is added to an existing screen", () => {
    const html = appendCanvasPrimitiveToHtml(
      "<!doctype html><html><head></head><body></body></html>",
      {
        kind: "text",
        nodeId: "inter-text",
        geometry: { x: 0, y: 0, width: 80, height: 24 },
        text: "Hello",
      },
    );

    expect(html).toMatch(/fonts\.googleapis\.com[^"]*family=Inter/);
  });

  const withContainer = (kind: "frame" | "rectangle") =>
    appendCanvasPrimitiveToHtml(
      appendCanvasPrimitiveToHtml(blankScreenHtml("S"), {
        kind,
        nodeId: "box",
        geometry: { x: 20, y: 150, width: 280, height: 300 },
      }) ?? "",
      {
        kind: "text",
        nodeId: "inner",
        geometry: { x: 60, y: 260, width: 100, height: 20 },
        text: "Inside",
      },
    ) ?? "";

  it("nests a primitive drawn inside a frame's bounds into that frame", () => {
    const html = withContainer("frame");
    const frameAt = html.indexOf('data-an-primitive="frame"');
    expect(html.indexOf('nodeId="inner"') === -1).toBe(true);
    expect(html.indexOf('data-agent-native-node-id="inner"')).toBeGreaterThan(
      frameAt,
    );
    expect(html.indexOf('data-agent-native-node-id="inner"')).toBeLessThan(
      html.indexOf("</div>", frameAt) + "</div>".length,
    );
  });

  it("nests an SVG primitive into a containing frame, like div primitives", () => {
    const withFrame =
      appendCanvasPrimitiveToHtml(blankScreenHtml("S"), {
        kind: "frame",
        nodeId: "outer",
        geometry: { x: 20, y: 150, width: 280, height: 300 },
      }) ?? "";
    const html =
      appendCanvasPrimitiveToHtml(withFrame, {
        kind: "line",
        nodeId: "seg",
        geometry: { x: 60, y: 200, width: 100, height: 40 },
        points: [
          { x: 60, y: 200 },
          { x: 160, y: 240 },
        ],
      }) ?? "";
    const frameAt = html.indexOf('data-an-primitive="frame"');
    const segAt = html.indexOf('data-agent-native-node-id="seg"');
    expect(segAt).toBeGreaterThan(frameAt);
    expect(segAt).toBeLessThan(html.indexOf("</div>", frameAt));
  });

  it("wraps the absolutely placed layers a drawn frame fully encloses, keeping them in place", () => {
    const content = `<!doctype html><html><body>
      <div data-agent-native-node-id="inside" style="position:absolute;left:80px;top:80px;width:340px"></div>
      <div data-agent-native-node-id="straddles" style="position:absolute;left:400px;top:80px;width:100px;height:40px"></div>
    </body></html>`;
    const html =
      appendCanvasPrimitiveToHtml(
        content,
        {
          kind: "frame",
          nodeId: "wrap",
          geometry: { x: 60, y: 60, width: 380, height: 120 },
        },
        {
          liveLayerSizes: new Map([
            ["inside", { width: 340, height: 80 }],
            ["straddles", { width: 100, height: 40 }],
          ]),
        },
      ) ?? "";
    const doc = new DOMParser().parseFromString(html, "text/html");
    const inside = doc.querySelector<HTMLElement>(
      '[data-agent-native-node-id="inside"]',
    )!;
    const straddles = doc.querySelector<HTMLElement>(
      '[data-agent-native-node-id="straddles"]',
    )!;
    expect(
      inside.parentElement?.getAttribute("data-agent-native-node-id"),
    ).toBe("wrap");
    expect([inside.style.left, inside.style.top]).toEqual(["20px", "20px"]);
    expect(straddles.parentElement).toBe(doc.body);
    expect([straddles.style.left, straddles.style.top]).toEqual([
      "400px",
      "80px",
    ]);
  });

  it("keeps adopted layers on whole pixels inside the drawn frame", () => {
    const content = `<!doctype html><html><body>
      <div data-agent-native-node-id="inside" style="position:absolute;left:80.6px;top:80.4px;width:40px;height:20px"></div>
    </body></html>`;
    const html =
      appendCanvasPrimitiveToHtml(
        content,
        {
          kind: "frame",
          nodeId: "wrap",
          geometry: { x: 60, y: 60, width: 380, height: 120 },
        },
        { liveLayerSizes: new Map([["inside", { width: 40, height: 20 }]]) },
      ) ?? "";
    const inside = new DOMParser()
      .parseFromString(html, "text/html")
      .querySelector<HTMLElement>('[data-agent-native-node-id="inside"]')!;
    expect(
      inside.parentElement?.getAttribute("data-agent-native-node-id"),
    ).toBe("wrap");
    expect([inside.style.left, inside.style.top]).toEqual(["21px", "20px"]);
  });

  it("resolves a nested frame against document coordinates", () => {
    const outer =
      appendCanvasPrimitiveToHtml(blankScreenHtml("S"), {
        kind: "frame",
        nodeId: "outer",
        geometry: { x: 100, y: 100, width: 400, height: 400 },
      }) ?? "";
    const nested =
      appendCanvasPrimitiveToHtml(outer, {
        kind: "frame",
        nodeId: "inner",
        geometry: { x: 150, y: 150, width: 200, height: 200 },
      }) ?? "";
    const html =
      appendCanvasPrimitiveToHtml(nested, {
        kind: "rectangle",
        nodeId: "deep",
        geometry: { x: 180, y: 180, width: 40, height: 40 },
      }) ?? "";
    const innerAt = html.indexOf('data-agent-native-node-id="inner"');
    const deepAt = html.indexOf('data-agent-native-node-id="deep"');
    expect(
      deepAt,
      "the rect must nest into the innermost containing frame",
    ).toBeGreaterThan(innerAt);
  });

  it("positions a pen path nested in a frame in that frame's coordinates", () => {
    const withFrame =
      appendCanvasPrimitiveToHtml(blankScreenHtml("S"), {
        kind: "frame",
        nodeId: "frame",
        geometry: { x: 40, y: 120, width: 600, height: 400 },
      }) ?? "";
    const html =
      appendCanvasPrimitiveToHtml(withFrame, {
        kind: "path",
        nodeId: "vector",
        geometry: { x: 100, y: 240, width: 200, height: 130 },
        pathData: "M 100 340 L 200 240 L 300 370",
      }) ?? "";
    const vectorAt = html.indexOf('data-agent-native-node-id="vector"');
    const style = html.slice(vectorAt, html.indexOf(">", vectorAt));
    expect(style).toContain("left:60px");
    expect(style).toContain("top:120px");
  });

  it("gives text in a dark frame a light fill even on a light page", () => {
    const withDarkFrame =
      appendCanvasPrimitiveToHtml(
        `<!doctype html><html><head><title>S</title></head><body style="background:#ffffff"></body></html>`,
        {
          kind: "frame",
          nodeId: "dark",
          geometry: { x: 20, y: 20, width: 300, height: 300 },
          fill: "#0b0f19",
        },
      ) ?? "";
    const html =
      appendCanvasPrimitiveToHtml(withDarkFrame, {
        kind: "text",
        nodeId: "label",
        geometry: { x: 60, y: 60, width: 100, height: 20 },
        text: "Inside",
      }) ?? "";
    expect(html).toContain("color: #ffffff");
  });

  it("never nests into a rectangle — it is a shape, not a container", () => {
    const html = withContainer("rectangle");
    const rectCloses =
      html.indexOf("</div>", html.indexOf('data-an-primitive="rectangle"')) +
      "</div>".length;
    expect(html.indexOf('data-agent-native-node-id="inner"')).toBeGreaterThan(
      rectCloses,
    );
  });
});

describe("extractCanvasPrimitiveHtml", () => {
  it.each([
    ["rectangle", "div"],
    ["ellipse", "div"],
    ["frame", "div"],
    ["text", "div"],
    ["line", "svg"],
    ["arrow", "svg"],
    ["polygon", "svg"],
    ["star", "svg"],
    ["path", "svg"],
  ] as const)(
    "serializes a %s as one bridge-insertable %s root",
    (kind, expectedTag) => {
      const nodeId = `new-${kind}`;
      const content = appendCanvasPrimitiveToHtml(
        blankScreenHtml("Temporary live insert"),
        {
          kind,
          nodeId,
          geometry: { x: 12, y: 24, width: 96, height: 48 },
          ...(kind === "line" || kind === "arrow" || kind === "path"
            ? {
                points: [
                  { x: 12, y: 24 },
                  { x: 108, y: 72 },
                ],
              }
            : {}),
        },
      );

      expect(content).not.toBeNull();
      const html = extractCanvasPrimitiveHtml(content!, nodeId);
      expect(html).toMatch(new RegExp(`^<${expectedTag}\\b`));
      expect(html).toContain(`data-agent-native-node-id="${nodeId}"`);
      expect(html).not.toContain("<!DOCTYPE");
      expect(html).not.toContain("<body");
    },
  );

  it("returns null when the requested primitive is absent", () => {
    expect(
      extractCanvasPrimitiveHtml(blankScreenHtml("Empty"), "missing"),
    ).toBeNull();
  });
});

describe("a freshly drawn frame is visible", () => {
  const drawFrame = (isBoardTarget: boolean, fill?: string): string =>
    appendCanvasPrimitiveToHtml(
      blankScreenHtml("S"),
      {
        kind: "frame",
        nodeId: "f-1",
        geometry: { x: 40, y: 40, width: 300, height: 200 },
        ...(fill ? { fill } : {}),
      },
      { isBoardTarget },
    ) ?? "";

  const frameStyle = (html: string) =>
    /data-agent-native-node-id="f-1"[^>]*style="([^"]*)"/i.exec(html)?.[1] ??
    "";

  it("carries a background on a light destination", () => {
    expect(frameStyle(drawFrame(false))).toMatch(
      /background(-color)?:\s*#fff/i,
    );
  });

  it("keeps its default white fill on a dark board", () => {
    expect(frameStyle(drawFrame(true))).toMatch(/background(-color)?:\s*#fff/i);
  });

  it("still lets an explicit fill win", () => {
    expect(frameStyle(drawFrame(false, "#ff0000"))).toContain("#ff0000");
  });
});

describe("a primitive nested into a frame is positioned frame-relative", () => {
  const frameAt = (x: number, y: number) =>
    appendCanvasPrimitiveToHtml(blankScreenHtml("S"), {
      kind: "frame",
      nodeId: "host",
      geometry: { x, y, width: 400, height: 400 },
    }) ?? "";

  const styleOf = (html: string, nodeId: string) =>
    new RegExp(
      `data-agent-native-node-id="${nodeId}"[^>]*style="([^"]*)"`,
      "i",
    ).exec(html)?.[1] ?? "";

  const px = (style: string, prop: string) =>
    Number(
      new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*(-?[\\d.]+)px`, "i").exec(
        style,
      )?.[1] ?? NaN,
    );

  it("resolves inside a bordered frame's padding box, not its border box", () => {
    const bordered =
      appendCanvasPrimitiveToHtml(blankScreenHtml("S"), {
        kind: "frame",
        nodeId: "host",
        geometry: { x: 100, y: 100, width: 400, height: 400 },
        strokeWidth: 5,
        stroke: "#000000",
      }) ?? "";
    const withRect =
      appendCanvasPrimitiveToHtml(bordered, {
        kind: "rectangle",
        nodeId: "r",
        geometry: { x: 150, y: 150, width: 50, height: 50 },
      }) ?? "";
    const style = styleOf(withRect, "r");
    expect(px(style, "left")).toBe(45);
    expect(px(style, "top")).toBe(45);
  });

  it("gives a line the same frame-relative origin a rectangle gets", () => {
    const base = frameAt(100, 100);
    const withRect =
      appendCanvasPrimitiveToHtml(base, {
        kind: "rectangle",
        nodeId: "r",
        geometry: { x: 160, y: 180, width: 80, height: 40 },
      }) ?? "";
    const withLine =
      appendCanvasPrimitiveToHtml(base, {
        kind: "line",
        nodeId: "l",
        geometry: { x: 160, y: 180, width: 80, height: 40 },
        points: [
          { x: 160, y: 180 },
          { x: 240, y: 220 },
        ],
      }) ?? "";

    const rect = styleOf(withRect, "r");
    const line = styleOf(withLine, "l");
    expect(px(rect, "left")).toBe(60);
    expect(px(rect, "top")).toBe(80);
    expect(px(line, "left")).toBe(px(rect, "left"));
    expect(px(line, "top")).toBe(px(rect, "top"));
  });
});

describe("every primitive kind shares one coordinate space", () => {
  const KINDS = [
    "rectangle",
    "ellipse",
    "frame",
    "text",
    "line",
    "arrow",
    "path",
    "polygon",
    "star",
  ] as const;

  const build = (kind: (typeof KINDS)[number]) => {
    const geometry = { x: 160, y: 180, width: 80, height: 40 };
    const base = { kind, nodeId: "p", geometry } as Record<string, unknown>;
    if (kind === "line" || kind === "arrow" || kind === "path") {
      base.points = [
        { x: 160, y: 180 },
        { x: 240, y: 220 },
      ];
    }
    if (kind === "text") base.text = "Hi";
    return base as never;
  };

  it.each(KINDS)(
    "%s drawn inside a frame is positioned relative to that frame",
    (kind) => {
      const base =
        appendCanvasPrimitiveToHtml(blankScreenHtml("S"), {
          kind: "frame",
          nodeId: "host",
          geometry: { x: 100, y: 100, width: 400, height: 400 },
        }) ?? "";
      const html = appendCanvasPrimitiveToHtml(base, build(kind)) ?? "";
      const style =
        /data-agent-native-node-id="p"[^>]*style="([^"]*)"/i.exec(html)?.[1] ??
        "";
      expect(style, `${kind} produced no positioned element`).not.toBe("");
      const left = Number(
        /(?:^|;)\s*left\s*:\s*(-?[\d.]+)px/i.exec(style)?.[1] ?? NaN,
      );
      const top = Number(
        /(?:^|;)\s*top\s*:\s*(-?[\d.]+)px/i.exec(style)?.[1] ?? NaN,
      );
      expect(left, `${kind} left`).toBe(60);
      expect(top, `${kind} top`).toBe(80);
    },
  );

  it.each(["polygon", "star"] as const)(
    "%s opts out of SVG aspect-ratio letterboxing when resized",
    (kind) => {
      const html = appendCanvasPrimitiveToHtml(blankScreenHtml("S"), {
        kind,
        nodeId: `${kind}-resize-proof`,
        geometry: { x: 10, y: 20, width: 160, height: 60 },
      });
      const svg = new DOMParser()
        .parseFromString(html ?? "", "text/html")
        .querySelector<SVGSVGElement>(
          `[data-agent-native-node-id="${kind}-resize-proof"]`,
        );
      expect(svg?.getAttribute("preserveAspectRatio")).toBe("none");
      expect(svg?.getAttribute("viewBox")).toBe("0 0 160 60");
    },
  );
});

describe("text takes its colour from what it lands on", () => {
  const styleOf = (html: string, id: string) =>
    new RegExp(
      `data-agent-native-node-id="${id}"[^>]*style="([^"]*)"`,
      "i",
    ).exec(html)?.[1] ?? "";

  const textColorOnBoard = (
    paints: string[],
    boardBackground: string,
  ): string => {
    const content = `<!doctype html><html><body>${paints
      .map(
        (background, index) =>
          `<div data-surface="${index}" style="background:${background}"></div>`,
      )
      .join("")}</body></html>`;
    const liveDocument = new DOMParser().parseFromString(content, "text/html");
    const surfaces = Array.from(
      liveDocument.querySelectorAll<HTMLElement>("[data-surface]"),
    );
    Object.defineProperty(liveDocument, "elementsFromPoint", {
      value: () => surfaces,
    });

    const html = appendCanvasPrimitiveToHtml(
      content,
      {
        kind: "text",
        nodeId: "t",
        geometry: { x: 10, y: 10, width: 120, height: 24 },
        text: "on the board",
      },
      { isBoardTarget: true, boardBackground, liveDocument },
    );
    return styleOf(html ?? "", "t");
  };

  const textColorOnSvgPaint = (shape: string, underlay = ""): string => {
    const content = `<!doctype html><html><body>${underlay}<svg xmlns="http://www.w3.org/2000/svg">${shape}</svg></body></html>`;
    const liveDocument = new DOMParser().parseFromString(content, "text/html");
    const svgPaint = liveDocument.querySelector("[data-svg-paint]");
    if (!svgPaint) throw new Error("SVG paint fixture is missing its target");
    Object.defineProperty(liveDocument, "elementsFromPoint", {
      value: () => [
        svgPaint,
        ...Array.from(liveDocument.querySelectorAll("[data-underlay]")),
      ],
    });

    const html = appendCanvasPrimitiveToHtml(
      content,
      {
        kind: "text",
        nodeId: "t",
        geometry: { x: 10, y: 10, width: 120, height: 24 },
        text: "on the board",
      },
      { isBoardTarget: true, boardBackground: "#111111", liveDocument },
    );
    return styleOf(html ?? "", "t");
  };

  const textColorOnMediaHit = (tagName: "img" | "video" | "canvas") => {
    const media =
      tagName === "img"
        ? '<img data-agent-native-node-id="media" data-media-hit style="position:absolute;left:0;top:0;width:100px;height:100px;background:#ffffff">'
        : `<${tagName} data-agent-native-node-id="media" data-media-hit style="position:absolute;left:0;top:0;width:100px;height:100px;background:#ffffff"></${tagName}>`;
    const content = `<!doctype html><html><body>${media}</body></html>`;
    const liveDocument = new DOMParser().parseFromString(content, "text/html");
    const mediaHit = liveDocument.querySelector("[data-media-hit]");
    if (!mediaHit) throw new Error("Media fixture is missing its hit target");
    Object.defineProperty(liveDocument, "elementsFromPoint", {
      value: () => [mediaHit],
    });
    const html = appendCanvasPrimitiveToHtml(
      content,
      {
        kind: "text",
        nodeId: "t",
        geometry: { x: 10, y: 10, width: 120, height: 24 },
        text: "on the board",
      },
      { isBoardTarget: true, boardBackground: "#111111", liveDocument },
    );
    return styleOf(html ?? "", "t");
  };

  it("is not white when dropped into a white frame on the board", () => {
    const withFrame =
      appendCanvasPrimitiveToHtml(
        blankScreenHtml("S"),
        {
          kind: "frame",
          nodeId: "host",
          geometry: { x: 100, y: 100, width: 400, height: 400 },
        },
        { isBoardTarget: true },
      ) ?? "";
    const html =
      appendCanvasPrimitiveToHtml(
        withFrame,
        {
          kind: "text",
          nodeId: "t",
          geometry: { x: 160, y: 180, width: 120, height: 24 },
          text: "safasdsaf",
        },
        { isBoardTarget: true },
      ) ?? "";
    expect(styleOf(html, "t")).not.toMatch(/color:\s*#fff/i);
  });

  it("ignores a background on the board body, which is never painted", () => {
    const whiteBody =
      "<!doctype html><html><head><title>S</title></head>" +
      '<body style="background-color: #ffffff"></body></html>';
    const html =
      appendCanvasPrimitiveToHtml(
        whiteBody,
        {
          kind: "text",
          nodeId: "t",
          geometry: { x: 10, y: 10, width: 120, height: 24 },
          text: "sfasfsadfsa",
        },
        { isBoardTarget: true, boardBackground: "hsl(0 0% 10%)" },
      ) ?? "";
    expect(styleOf(html, "t")).toMatch(/color:\s*#ffffff/i);
  });

  it("is still white when dropped straight onto the dark board", () => {
    const html =
      appendCanvasPrimitiveToHtml(
        blankScreenHtml("S"),
        {
          kind: "text",
          nodeId: "t",
          geometry: { x: 10, y: 10, width: 120, height: 24 },
          text: "on the board",
        },
        { isBoardTarget: true, boardBackground: "hsl(0 0% 10%)" },
      ) ?? "";
    expect(styleOf(html, "t")).toMatch(/color:\s*#ffffff/i);
  });

  const textOverBox = (bodyBackground: string, boxBackground: string) =>
    appendCanvasPrimitiveToHtml(
      "<!doctype html><html><head><title>S</title></head>" +
        `<body style="background:${bodyBackground}">` +
        `<div data-agent-native-node-id="box" style="position:absolute;left:20px;top:150px;width:280px;height:300px;background:${boxBackground}"></div>` +
        "</body></html>",
      {
        kind: "text",
        nodeId: "t",
        geometry: { x: 60, y: 260, width: 120, height: 24 },
        text: "Not a child",
      },
    ) ?? "";

  it("avoids white text when it lands on a light rectangle over a dark screen", () => {
    const html = textOverBox("#0f1115", "#D9D9D9");
    expect(styleOf(html, "t")).not.toMatch(/color:\s*#ffffff/i);
    expect(html).toMatch(
      /<body[^>]*>\s*<div data-agent-native-node-id="box"[^>]*><\/div>\s*<div data-agent-native-node-id="t"/,
    );
  });

  it("is white over a dark rectangle on a light screen", () => {
    expect(styleOf(textOverBox("#ffffff", "#111111"), "t")).toMatch(
      /color:\s*#ffffff/i,
    );
  });

  it("uses the flow host color instead of the click point's child surface", () => {
    const content = `<!doctype html><html><head><title>S</title></head><body>
      <div data-agent-native-node-id="host" data-an-primitive="frame" style="position:absolute;left:100px;top:100px;width:300px;height:200px;background:#111111">
        <div style="position:absolute;left:20px;top:20px;width:100px;height:80px;background:#ffffff"></div>
      </div>
    </body></html>`;
    const html =
      appendCanvasPrimitiveToHtml(
        content,
        {
          kind: "text",
          nodeId: "t",
          geometry: { x: 130, y: 130, width: 120, height: 24 },
          text: "append to the host",
        },
        { positioning: "flow" },
      ) ?? "";
    const doc = new DOMParser().parseFromString(html, "text/html");
    const text = doc.querySelector<HTMLElement>(
      '[data-agent-native-node-id="t"]',
    );

    expect(styleOf(html, "t")).toMatch(/color:\s*#ffffff/i);
    expect(text?.parentElement?.getAttribute("data-agent-native-node-id")).toBe(
      "host",
    );
    expect(text?.style.position).toBe("relative");
  });

  it("keeps inherited text color when a positioned child can cover appended flow text", () => {
    const content = `<!doctype html><html><body>
      <div data-agent-native-node-id="host" data-an-primitive="frame" style="position:absolute;left:100px;top:100px;width:300px;height:200px;background:#111111">
        <div class="overlay" style="position:absolute;inset:0;width:300px;height:200px;background:#ffffff"></div>
      </div>
    </body></html>`;
    const liveDocument = new DOMParser().parseFromString(content, "text/html");
    const liveHost = liveDocument.querySelector<HTMLElement>(
      '[data-agent-native-node-id="host"]',
    )!;
    const overlay = liveDocument.querySelector<HTMLElement>(".overlay")!;
    const coveredRect = {
      left: 100,
      top: 100,
      right: 400,
      bottom: 300,
      width: 300,
      height: 200,
    };
    Object.defineProperty(liveHost, "getBoundingClientRect", {
      value: () => coveredRect,
    });
    Object.defineProperty(overlay, "getBoundingClientRect", {
      value: () => coveredRect,
    });

    const html =
      appendCanvasPrimitiveToHtml(
        content,
        {
          kind: "text",
          nodeId: "t",
          geometry: { x: 130, y: 130, width: 120, height: 24 },
          text: "append to the host",
        },
        { positioning: "flow", liveDocument },
      ) ?? "";

    expect(styleOf(html, "t")).toMatch(/color:\s*currentcolor/i);
  });

  it("keeps the flow host stylesheet paint separate from the cursor child", () => {
    const content = `<!doctype html><html><head><title>S</title></head><body>
      <div data-agent-native-node-id="host" data-an-primitive="frame" class="host" style="position:absolute;left:100px;top:100px;width:300px;height:200px">
        <div class="dark-child" style="position:absolute;left:20px;top:20px;width:100px;height:80px"></div>
      </div>
    </body></html>`;
    const liveDocument = new DOMParser().parseFromString(
      `<!doctype html><html><head><style>
        .host { background: #ffffff; }
        .dark-child { background: #111111; }
      </style></head><body>
        <div data-agent-native-node-id="host" data-an-primitive="frame" class="host">
          <div class="dark-child"></div>
        </div>
      </body></html>`,
      "text/html",
    );
    expect(
      liveDocument.defaultView?.getComputedStyle(
        liveDocument.querySelector('[data-agent-native-node-id="host"]')!,
      ).backgroundColor,
    ).toBe("#ffffff");
    expect(
      liveDocument.defaultView?.getComputedStyle(
        liveDocument.querySelector(".dark-child")!,
      ).backgroundColor,
    ).toBe("#111111");
    const sourceDocument = new DOMParser().parseFromString(
      content,
      "text/html",
    );
    expect(
      destinationBackgroundLightness(
        sourceDocument.querySelector('[data-agent-native-node-id="host"]')!,
        liveDocument,
      ),
    ).toBe(true);
    const html =
      appendCanvasPrimitiveToHtml(
        content,
        {
          kind: "text",
          nodeId: "t",
          geometry: { x: 130, y: 130, width: 120, height: 24 },
          text: "append to the host",
        },
        {
          positioning: "flow",
          isBoardTarget: true,
          boardBackground: "#111111",
          liveDocument,
        },
      ) ?? "";
    const doc = new DOMParser().parseFromString(html, "text/html");
    const text = doc.querySelector<HTMLElement>(
      '[data-agent-native-node-id="t"]',
    );

    expect(styleOf(html, "t")).toMatch(/color:\s*#000000/i);
    expect(text?.parentElement?.getAttribute("data-agent-native-node-id")).toBe(
      "host",
    );
  });

  it("uses class-based dark surfaces when live computed paint is unavailable", () => {
    const content =
      "<!doctype html><html><head><title>S</title></head>" +
      '<body style="background:#ffffff">' +
      '<div class="bg-slate-900" style="position:absolute;left:20px;top:150px;width:280px;height:300px"></div>' +
      "</body></html>";
    const html =
      appendCanvasPrimitiveToHtml(content, {
        kind: "text",
        nodeId: "t",
        geometry: { x: 60, y: 260, width: 120, height: 24 },
        text: "on a class-painted dark surface",
      }) ?? "";

    expect(styleOf(html, "t")).toMatch(/color:\s*#ffffff/i);
  });

  it("uses class-based light surfaces over a dark board without a live preview", () => {
    const content = `<!doctype html><html><body>
      <div class="p-4 bg-white" style="position:absolute;left:20px;top:150px;width:280px;height:300px"></div>
    </body></html>`;
    const parsed = new DOMParser().parseFromString(content, "text/html");
    expect(
      destinationBackgroundLightness(parsed.querySelector(".bg-white")!),
    ).toBe(true);
    const html =
      appendCanvasPrimitiveToHtml(
        content,
        {
          kind: "text",
          nodeId: "t",
          geometry: { x: 60, y: 260, width: 120, height: 24 },
          text: "on a class-painted light surface",
        },
        { isBoardTarget: true, boardBackground: "#111111" },
      ) ?? "";

    expect(styleOf(html, "t")).toMatch(/color:\s*#000000/i);
  });

  it.each([
    ["bg-slate-900/80", "#ffffff", "#ffffff"],
    ["bg-white/90", "#111111", "#000000"],
    ["bg-slate-900/[.85]", "#ffffff", "#ffffff"],
    ["bg-white/[0.9]", "#111111", "#000000"],
    ["bg-slate-900!", "#ffffff", "#ffffff"],
    ["bg-white!", "#111111", "#000000"],
  ])(
    "chooses readable text over %s when live background styles are unavailable",
    (className, ancestorBackground, expectedColor) => {
      const content = `<!doctype html><html><body style="background:${ancestorBackground}">
        <div class="${className}" style="position:absolute;left:20px;top:150px;width:280px;height:300px"></div>
      </body></html>`;
      const html =
        appendCanvasPrimitiveToHtml(content, {
          kind: "text",
          nodeId: "t",
          geometry: { x: 60, y: 260, width: 120, height: 24 },
          text: "on a class-painted surface",
        }) ?? "";

      expect(styleOf(html, "t")).toMatch(
        new RegExp(`color:\\s*${expectedColor}`, "i"),
      );
    },
  );

  it.each(["bg-white/10", "bg-white/[.1]"])(
    "does not treat translucent white background utility %s as opaque in fallback sampling",
    (className) => {
      const content = `<!doctype html><html><body>
      <div class="bg-slate-900" style="position:absolute;left:20px;top:150px;width:280px;height:300px">
        <div class="${className}" style="position:absolute;left:0;top:0;width:280px;height:300px"></div>
      </div>
    </body></html>`;
      const parsed = new DOMParser().parseFromString(content, "text/html");
      const translucentWhite = parsed.querySelector(`[class="${className}"]`);

      expect(destinationBackgroundLightness(translucentWhite!)).toBe(false);

      const html =
        appendCanvasPrimitiveToHtml(
          content,
          {
            kind: "text",
            nodeId: "t",
            geometry: { x: 60, y: 260, width: 120, height: 24 },
            text: "over a translucent white overlay",
          },
          { isBoardTarget: true },
        ) ?? "";

      expect(styleOf(html, "t")).toMatch(/color:\s*#ffffff/i);
    },
  );

  it.each([
    ["p-4 bg-white", true],
    ["p-4 bg-slate-900", false],
  ])(
    "recognizes a class background utility after earlier class tokens (%s)",
    (className, isLight) => {
      const parsed = new DOMParser().parseFromString(
        `<div class="${className}"></div>`,
        "text/html",
      );

      expect(destinationBackgroundLightness(parsed.querySelector("div")!)).toBe(
        isLight,
      );
    },
  );

  it("uses a dark fill for translucent dark-class paint when no board is measured", () => {
    const content = `<!doctype html><html><body>
      <div class="bg-slate-900" style="position:absolute;left:20px;top:150px;width:280px;height:300px;opacity:0.5"></div>
    </body></html>`;
    const html =
      appendCanvasPrimitiveToHtml(
        content,
        {
          kind: "text",
          nodeId: "t",
          geometry: { x: 60, y: 260, width: 120, height: 24 },
          text: "on a translucent dark surface",
        },
        { isBoardTarget: true },
      ) ?? "";

    expect(styleOf(html, "t")).toMatch(/color:\s*#ffffff/i);
  });

  it("does not treat the fallback color as measured stylesheet paint", () => {
    const content = `<!doctype html><html><head><style>
      .dark-surface { background: #111111; color: #ffffff; }
    </style></head><body>
      <div class="dark-surface" style="position:absolute;left:20px;top:150px;width:280px;height:300px"></div>
    </body></html>`;
    const html =
      appendCanvasPrimitiveToHtml(content, {
        kind: "text",
        nodeId: "t",
        geometry: { x: 60, y: 260, width: 120, height: 24 },
        text: "on a stylesheet-painted dark surface",
      }) ?? "";

    expect(styleOf(html, "t")).toMatch(/color:\s*currentcolor/i);
  });

  it("composites a translucent surface over the surface below it", () => {
    expect(textColorOnBoard(["rgba(255, 255, 255, 0.4)"], "#111111")).toMatch(
      /color:\s*#ffffff/i,
    );
  });

  it("composites multiple translucent surfaces before choosing text color", () => {
    expect(
      textColorOnBoard(
        ["rgba(255, 255, 255, 0.3)", "rgba(255, 255, 255, 0.3)"],
        "#111111",
      ),
    ).toMatch(/color:\s*#000000/i);
  });

  it("preserves inherited text color when translucent paint has no known base", () => {
    expect(
      textColorOnBoard(["rgba(255, 255, 255, 0.4)"], "transparent"),
    ).toMatch(/color:\s*currentcolor/i);
  });

  it("uses the dark-board fallback when a surface has a background image", () => {
    expect(
      textColorOnBoard(["linear-gradient(90deg, #ffffff, #111111)"], "#111111"),
    ).toMatch(/color:\s*#ffffff/i);
  });

  it("samples a supported SVG fill when choosing text color", () => {
    expect(
      textColorOnSvgPaint(
        '<rect data-svg-paint="" fill="#ffffff" width="100" height="100"/>',
      ),
    ).toMatch(/color:\s*#000000/i);
  });

  it("resolves inherited currentColor for an SVG fill", () => {
    expect(
      textColorOnSvgPaint(
        '<g style="color:#ffffff"><rect data-svg-paint="" fill="currentColor" width="100" height="100"/></g>',
      ),
    ).toMatch(/color:\s*#000000/i);
  });

  it("composites SVG fill opacity over the board", () => {
    expect(
      textColorOnSvgPaint(
        '<rect data-svg-paint="" fill="#ffffff" fill-opacity=".5" width="100" height="100"/>',
      ),
    ).toMatch(/color:\s*#000000/i);
  });

  it("samples a supported SVG stroke when choosing text color", () => {
    expect(
      textColorOnSvgPaint(
        '<line data-svg-paint="" fill="none" stroke="#ffffff" stroke-width="12" x1="0" y1="0" x2="100" y2="100"/>',
      ),
    ).toMatch(/color:\s*#000000/i);
  });

  it("samples an SVG line stroke without treating its default fill as paint", () => {
    expect(
      textColorOnSvgPaint(
        '<line data-svg-paint="" stroke="#ffffff" stroke-width="12" x1="0" y1="0" x2="100" y2="100"/>',
      ),
    ).toMatch(/color:\s*#000000/i);
  });

  it("uses the board fallback for an unsupported SVG paint server", () => {
    expect(
      textColorOnSvgPaint(
        '<rect data-svg-paint="" fill="url(#wash)" width="100" height="100"/>',
        '<div data-underlay="" style="background:#ffffff;width:100px;height:100px"></div>',
      ),
    ).toMatch(/color:\s*#ffffff/i);
  });

  it.each(["img", "video", "canvas"] as const)(
    "uses the dark-board fallback when an HTML <%s> hit contains raster paint",
    (tagName) => {
      expect(textColorOnMediaHit(tagName)).toMatch(/color:\s*#ffffff/i);
    },
  );

  it("ignores an unmeasured SVG image behind an opaque SVG surface", () => {
    expect(
      textColorOnSvgPaint(
        '<rect data-svg-paint="" fill="#ffffff" width="100" height="100"/>',
        '<image data-underlay="" width="100" height="100"/>',
      ),
    ).toMatch(/color:\s*#000000/i);
  });

  it("skips a zero-opacity hit and its descendants before sampling below", () => {
    const content = `<!doctype html><html><body>
      <div class="light-board" style="background:#ffffff;width:100px;height:100px"></div>
      <div class="transparent" style="position:absolute;left:0;top:0;width:100px;height:100px;background:#111111;opacity:0">
        <div class="hidden-child" style="background:#000000;width:100px;height:100px"></div>
      </div>
    </body></html>`;
    const liveDocument = new DOMParser().parseFromString(content, "text/html");
    const board = liveDocument.querySelector<HTMLElement>(".light-board")!;
    const transparent =
      liveDocument.querySelector<HTMLElement>(".transparent")!;
    const child = liveDocument.querySelector<HTMLElement>(".hidden-child")!;
    Object.defineProperty(liveDocument, "elementsFromPoint", {
      value: () => [child, transparent, board],
    });

    const html = appendCanvasPrimitiveToHtml(
      content,
      {
        kind: "text",
        nodeId: "t",
        geometry: { x: 10, y: 10, width: 120, height: 24 },
        text: "on the visible board",
      },
      {
        isBoardTarget: true,
        boardBackground: "#111111",
        liveDocument,
      },
    );

    expect(styleOf(html ?? "", "t")).toMatch(/color:\s*#000000/i);
  });

  it("keeps inherited text color when a surface is translucent", () => {
    expect(textColorOnBoard(["#ffffff;opacity:0.5"], "#111111")).toMatch(
      /color:\s*currentColor/i,
    );
  });

  it("uses the higher-contrast text color on a light canvas", () => {
    const html =
      appendCanvasPrimitiveToHtml(
        blankScreenHtml("S"),
        {
          kind: "text",
          nodeId: "t",
          geometry: { x: 10, y: 10, width: 120, height: 24 },
          text: "on a light canvas",
        },
        { isBoardTarget: true, boardBackground: "rgb(235, 235, 235)" },
      ) ?? "";
    expect(styleOf(html, "t")).toMatch(/color:\s*#000000/i);
  });

  it("uses class fills and rendered stacking order for overlapping surfaces", () => {
    const content = `<!doctype html><html><head><style>
      .upper { position: absolute; left: 0; top: 0; width: 100px; height: 100px; background: #ffffff; z-index: 2; }
      .lower { position: absolute; left: 0; top: 0; width: 100px; height: 100px; background: #111111; z-index: 1; }
    </style></head><body><div class="upper"></div><div class="lower"></div></body></html>`;
    const liveDocument = new DOMParser().parseFromString(content, "text/html");
    const upper = liveDocument.querySelector<HTMLElement>(".upper");
    const lower = liveDocument.querySelector<HTMLElement>(".lower");
    expect(upper).not.toBeNull();
    expect(lower).not.toBeNull();
    Object.defineProperty(liveDocument, "elementsFromPoint", {
      value: () => [upper!, lower!],
    });

    const html = appendCanvasPrimitiveToHtml(
      content,
      {
        kind: "text",
        nodeId: "t",
        geometry: { x: 10, y: 10, width: 120, height: 24 },
        text: "on the upper surface",
      },
      {
        isBoardTarget: true,
        boardBackground: "hsl(0 0% 10%)",
        liveDocument,
      },
    );

    expect(styleOf(html ?? "", "t")).toMatch(/color:\s*#000000/i);
  });

  it("does not sample an opaque ancestor outside its box for an overflowing child", () => {
    const content = `<!doctype html><html><body>
      <div class="card" style="position:absolute;left:0;top:0;width:20px;height:20px;background:#ffffff">
        <div class="overflow" style="position:absolute;left:30px;top:30px;width:20px;height:20px"></div>
      </div>
    </body></html>`;
    const liveDocument = new DOMParser().parseFromString(content, "text/html");
    const card = liveDocument.querySelector<HTMLElement>(".card")!;
    const overflow = liveDocument.querySelector<HTMLElement>(".overflow")!;
    Object.defineProperty(card, "getBoundingClientRect", {
      value: () => ({
        left: 0,
        top: 0,
        right: 20,
        bottom: 20,
        width: 20,
        height: 20,
      }),
    });
    Object.defineProperty(liveDocument, "elementsFromPoint", {
      value: () => [overflow],
    });

    const html = appendCanvasPrimitiveToHtml(
      content,
      {
        kind: "text",
        nodeId: "t",
        geometry: { x: 30, y: 30, width: 120, height: 24 },
        text: "on the board outside the card",
      },
      {
        isBoardTarget: true,
        boardBackground: "#111111",
        liveDocument,
      },
    );

    expect(styleOf(html ?? "", "t")).toMatch(/color:\s*#ffffff/i);
  });

  it("treats a pointer-transparent painted overlay as an unknown surface", () => {
    const content = `<!doctype html><html><body>
      <div class="light-board" style="background:#ffffff"></div>
      <div class="dark-overlay" style="position:absolute;left:0;top:0;width:100px;height:100px;pointer-events:none;background-image:linear-gradient(#111111,#111111)"></div>
    </body></html>`;
    const liveDocument = new DOMParser().parseFromString(content, "text/html");
    const board = liveDocument.querySelector<HTMLElement>(".light-board")!;
    const overlay = liveDocument.querySelector<HTMLElement>(".dark-overlay")!;
    const originalOverlayStyle = overlay.getAttribute("style");
    Object.defineProperty(overlay, "getBoundingClientRect", {
      value: () => ({
        left: 0,
        top: 0,
        right: 100,
        bottom: 100,
        width: 100,
        height: 100,
      }),
    });
    Object.defineProperty(liveDocument, "elementsFromPoint", {
      value: () =>
        [overlay, board].filter(
          (element) =>
            liveDocument.defaultView?.getComputedStyle(element)
              .pointerEvents !== "none",
        ),
    });

    const html = appendCanvasPrimitiveToHtml(
      content,
      {
        kind: "text",
        nodeId: "t",
        geometry: { x: 10, y: 10, width: 120, height: 24 },
        text: "on a painted overlay",
      },
      {
        isBoardTarget: true,
        boardBackground: "#ffffff",
        liveDocument,
      },
    );

    expect(styleOf(html ?? "", "t")).toMatch(/color:\s*currentcolor/i);
    expect(overlay.getAttribute("style")).toBe(originalOverlayStyle);
  });

  it("ignores unknown paint beneath an opaque foreground surface", () => {
    const content = `<!doctype html><html><body>
      <div class="image-board" style="background-image:linear-gradient(#111111,#111111)"></div>
      <div class="white-card" style="background:#ffffff"></div>
    </body></html>`;
    const liveDocument = new DOMParser().parseFromString(content, "text/html");
    const card = liveDocument.querySelector<HTMLElement>(".white-card")!;
    const board = liveDocument.querySelector<HTMLElement>(".image-board")!;
    Object.defineProperty(liveDocument, "elementsFromPoint", {
      value: () => [card, board],
    });

    const html = appendCanvasPrimitiveToHtml(
      content,
      {
        kind: "text",
        nodeId: "t",
        geometry: { x: 10, y: 10, width: 120, height: 24 },
        text: "on the card",
      },
      {
        isBoardTarget: true,
        boardBackground: "#111111",
        liveDocument,
      },
    );

    expect(styleOf(html ?? "", "t")).toMatch(/color:\s*#000000/i);
  });

  it("checks lower painted siblings before a nested hit's painted ancestor", () => {
    const content = `<!doctype html><html><head><style>
      .parent { position: relative; width: 100px; height: 100px; background: #ffffff; }
      .nested { position: absolute; inset: 0; z-index: 2; background: transparent; }
      .lower { position: absolute; left: 0; top: 0; width: 100px; height: 100px; background: #111111; z-index: 1; }
    </style></head><body><div class="parent"><div class="nested"></div></div><div class="lower"></div></body></html>`;
    const liveDocument = new DOMParser().parseFromString(content, "text/html");
    const parent = liveDocument.querySelector<HTMLElement>(".parent");
    const nested = liveDocument.querySelector<HTMLElement>(".nested");
    const lower = liveDocument.querySelector<HTMLElement>(".lower");
    expect(parent).not.toBeNull();
    expect(nested).not.toBeNull();
    expect(lower).not.toBeNull();
    Object.defineProperty(liveDocument, "elementsFromPoint", {
      value: () => [nested!, lower!, parent!],
    });

    const html = appendCanvasPrimitiveToHtml(
      content,
      {
        kind: "text",
        nodeId: "t",
        geometry: { x: 10, y: 10, width: 120, height: 24 },
        text: "on the lower surface",
      },
      {
        isBoardTarget: true,
        boardBackground: "hsl(0 0% 10%)",
        liveDocument,
      },
    );

    expect(styleOf(html ?? "", "t")).toMatch(/color:\s*#ffffff/i);
  });
});

describe("nesting follows where you started, not whether the box fits", () => {
  it("nests a primitive whose box overflows the frame's edge", () => {
    const base =
      appendCanvasPrimitiveToHtml(blankScreenHtml("S"), {
        kind: "frame",
        nodeId: "host",
        geometry: { x: 100, y: 100, width: 115, height: 71 },
      }) ?? "";
    const html =
      appendCanvasPrimitiveToHtml(base, {
        kind: "text",
        nodeId: "t",
        geometry: { x: 140, y: 120, width: 200, height: 24 },
        text: "overflows",
      }) ?? "";
    const hostAt = html.indexOf('data-agent-native-node-id="host"');
    const textAt = html.indexOf('data-agent-native-node-id="t"');
    expect(textAt).toBeGreaterThan(hostAt);
    expect(textAt).toBeLessThan(html.indexOf("</div>", hostAt));
  });

  it("does not nest a primitive whose origin is outside the frame", () => {
    const base =
      appendCanvasPrimitiveToHtml(blankScreenHtml("S"), {
        kind: "frame",
        nodeId: "host",
        geometry: { x: 100, y: 100, width: 115, height: 71 },
      }) ?? "";
    const html =
      appendCanvasPrimitiveToHtml(base, {
        kind: "rectangle",
        nodeId: "r",
        geometry: { x: 400, y: 400, width: 40, height: 40 },
      }) ?? "";
    const hostAt = html.indexOf('data-agent-native-node-id="host"');
    expect(html.indexOf('data-agent-native-node-id="r"')).toBeGreaterThan(
      html.indexOf("</div>", hostAt),
    );
  });
});

describe("pen path paint defaults", () => {
  const penPath = (pathData: string): CanvasPrimitiveInsert => ({
    kind: "path",
    nodeId: "pen-1",
    geometry: { x: 10, y: 10, width: 80, height: 60 },
    pathData,
  });

  const committedPath = (primitive: CanvasPrimitiveInsert) => {
    const html = appendCanvasPrimitiveToHtml(
      blankScreenHtml("Screen 1"),
      primitive,
    );
    const path = new DOMParser()
      .parseFromString(html ?? "", "text/html")
      .querySelector("path");
    if (!path) throw new Error("no <path> committed");
    return path;
  };

  it("commits a closed pen path as stroke-only", () => {
    const path = committedPath(penPath("M 10 10 L 90 10 L 50 70 Z"));
    expect(path.getAttribute("fill")).toBe("none");
    expect(path.getAttribute("stroke")).toBe("#000000");
  });

  it("keeps a pen path's box on its bounds when it starts past the screen edge", () => {
    const html = appendCanvasPrimitiveToHtml(blankScreenHtml("Screen 1"), {
      kind: "path",
      nodeId: "pen-1",
      geometry: { x: -40.5, y: -20, width: 140.25, height: 90 },
      pathData: "M -40.5 -20 L 99.75 70",
    });
    const svg = new DOMParser()
      .parseFromString(html ?? "", "text/html")
      .querySelector<SVGSVGElement>("svg");
    expect(svg?.getAttribute("viewBox")).toBe("-40.5 -20 140.25 90");
    expect(svg?.style.left).toBe("-40.5px");
    expect(svg?.style.top).toBe("-20px");
    expect(svg?.style.width).toBe("140.25px");
    expect(svg?.style.height).toBe("90px");
  });

  it("keeps the stroke on an open pen path, which is only its stroke", () => {
    const path = committedPath(penPath("M 10 10 L 90 10 L 50 70"));
    expect(path.getAttribute("fill")).toBe("none");
    expect(path.getAttribute("stroke")).toBe("#000000");
    expect(path.getAttribute("fill-opacity")).toBeNull();
    expect(path.style.getPropertyValue("fill-opacity")).toBe("0");
    expect(path.style.getPropertyPriority("fill-opacity")).toBe("important");
    expect(
      committedPath(penPath("M 10 10 L 90 10 L 50 70 Z")).getAttribute(
        "fill-opacity",
      ),
    ).toBeNull();
  });

  it("restores fresh open-path opacity on its first close", () => {
    const openPath: PenPath = {
      closed: false,
      nodes: [
        createCornerNode({ x: 10, y: 10 }),
        createCornerNode({ x: 90, y: 10 }),
        createCornerNode({ x: 50, y: 70 }),
      ],
    };
    const html = appendCanvasPrimitiveToHtml(blankScreenHtml("Screen 1"), {
      ...penPath(serializePenPath(openPath)),
    });
    if (!html) throw new Error("open pen path did not commit");
    const openElement = new DOMParser()
      .parseFromString(html, "text/html")
      .querySelector("path")!;
    expect(openElement.style.getPropertyValue("fill-opacity")).toBe("0");
    expect(openElement.hasAttribute("data-an-open-fill-opacity")).toBe(true);

    const closed = writeBackVectorEditedPenPath(
      html,
      "pen-1",
      closePenPath(openPath),
    );
    if (!closed) throw new Error("first close did not commit");
    const closedElement = new DOMParser()
      .parseFromString(closed, "text/html")
      .querySelector("path")!;
    expect(closedElement.getAttribute("fill-opacity")).toBeNull();
    expect(closedElement.style.getPropertyValue("fill-opacity")).toBe("");
    expect(closedElement.hasAttribute("data-an-open-fill-opacity")).toBe(false);
  });

  it("still honours an explicitly chosen fill and stroke", () => {
    const path = committedPath({
      ...penPath("M 10 10 L 90 10 L 50 70 Z"),
      fill: "#ff0000",
      stroke: "#00ff00",
      strokeWidth: 4,
    });
    expect(path.getAttribute("fill")).toBe("#ff0000");
    expect(path.getAttribute("stroke")).toBe("#00ff00");
    expect(path.getAttribute("stroke-width")).toBe("4");
  });

  it("gives a polygon the same unstroked shape paint", () => {
    const html = appendCanvasPrimitiveToHtml(blankScreenHtml("Screen 1"), {
      kind: "polygon",
      nodeId: "poly-1",
      geometry: { x: 0, y: 0, width: 40, height: 40 },
    });
    const svg = new DOMParser()
      .parseFromString(html ?? "", "text/html")
      .querySelector<SVGSVGElement>("svg[data-an-primitive='polygon']");
    const path = svg?.querySelector<SVGPathElement>(":scope > path");
    expect(path?.getAttribute("fill")).toBe("rgb(217 217 217)");
    expect(path?.getAttribute("stroke")).toBe("none");
    const penPath = parsePenNodes(svg?.getAttribute("data-an-pen-nodes") ?? "");
    expect(penPath?.closed).toBe(true);
    expect(penPath?.nodes).toHaveLength(3);
    expect(penPath?.nodes[0]?.point).toEqual({ x: 20, y: 0 });
  });

  it.each(["polygon", "star"] as const)(
    "%s stores editable closed-path geometry that corner radius can round and restore",
    (kind) => {
      const inserted = appendCanvasPrimitiveToHtml(
        blankScreenHtml("Screen 1"),
        {
          kind,
          nodeId: `${kind}-radius`,
          geometry: { x: 0, y: 0, width: 100, height: 100 },
        },
      )!;
      const originalSvg = new DOMParser()
        .parseFromString(inserted, "text/html")
        .querySelector<SVGSVGElement>(`svg[data-an-primitive='${kind}']`);
      const originalPath =
        originalSvg?.querySelector<SVGPathElement>(":scope > path");
      expect(originalPath).not.toBeNull();
      const originalD = originalPath!.getAttribute("d");
      expect(
        parsePenNodes(originalSvg!.getAttribute("data-an-pen-nodes")!),
      ).toMatchObject({ closed: true });

      const rounded = applyVisualEdit(inserted, {
        kind: "style",
        target: { nodeId: `${kind}-radius` },
        property: "border-radius",
        value: "8px",
      });
      expect(rounded.result.status).toBe("applied");
      expect(rounded.content).toContain('data-an-corner-radius="8"');
      expect(rounded.content).toContain(" A 8 8 ");

      const restored = applyVisualEdit(rounded.content, {
        kind: "style",
        target: { nodeId: `${kind}-radius` },
        property: "border-radius",
        value: "0px",
      });
      expect(restored.result.status).toBe("applied");
      expect(restored.content).toContain(`d="${originalD}"`);
    },
  );

  it.each(["polygon", "star"] as const)(
    "updates %s draft polygon points when the preview is resized",
    (kind) => {
      const svg = new DOMParser()
        .parseFromString(
          '<svg xmlns="http://www.w3.org/2000/svg"><polygon points="0,0" /></svg>',
          "image/svg+xml",
        )
        .querySelector<SVGSVGElement>("svg")!;

      updateCanvasPolygonSvgGeometry(svg, kind, 100, 100);
      const initialPoints = svg
        .querySelector(":scope > polygon")!
        .getAttribute("points");
      updateCanvasPolygonSvgGeometry(svg, kind, 160, 60);

      expect(svg.getAttribute("viewBox")).toBe("0 0 160 60");
      const resizedPoints = svg
        .querySelector(":scope > polygon")!
        .getAttribute("points");
      expect(resizedPoints).not.toBe(initialPoints);
      expect(resizedPoints?.split(" ")[0]).toBe("80,0");
    },
  );

  it.each(["polygon", "star"] as const)(
    "updates %s path data and editable points when an inserted path is resized",
    (kind) => {
      const svg = new DOMParser()
        .parseFromString(
          '<svg xmlns="http://www.w3.org/2000/svg"><path /></svg>',
          "image/svg+xml",
        )
        .querySelector<SVGSVGElement>("svg")!;

      updateCanvasPolygonSvgGeometry(svg, kind, 100, 100);
      const initialPath = svg.querySelector(":scope > path")!.getAttribute("d");
      updateCanvasPolygonSvgGeometry(svg, kind, 160, 60);

      expect(svg.getAttribute("viewBox")).toBe("0 0 160 60");
      expect(svg.querySelector(":scope > path")!.getAttribute("d")).not.toBe(
        initialPath,
      );
      const resized = parsePenNodes(svg.getAttribute("data-an-pen-nodes")!);
      expect(resized?.closed).toBe(true);
      expect(resized?.nodes).toHaveLength(kind === "polygon" ? 3 : 10);
      expect(resized?.nodes[0]?.point).toEqual({ x: 80, y: 0 });
    },
  );
});

describe("reopening and reclosing a pen path", () => {
  const svgHtml = (fill: string, stroke: string, extra = "") =>
    `<!doctype html><html><body><svg data-agent-native-node-id="pen-1" ` +
    `data-an-primitive="path" viewBox="0 0 10 10" ` +
    `style="position:absolute;left:0px;top:0px;width:10px;height:10px" ${extra}>` +
    `<path d="M 0 0 L 10 0 L 5 10 Z" fill="${fill}" stroke="${stroke}"/></svg></body></html>`;

  const openPath: PenPath = {
    closed: false,
    nodes: [
      createCornerNode({ x: 0, y: 0 }),
      createCornerNode({ x: 10, y: 0 }),
      createCornerNode({ x: 5, y: 10 }),
    ],
  };
  const closedPath: PenPath = { ...openPath, closed: true };
  const extendedClosedPath: PenPath = {
    closed: true,
    nodes: [
      createCornerNode({ x: -20, y: -15 }),
      createCornerNode({ x: 40, y: -15 }),
      createCornerNode({ x: 10, y: 35 }),
    ],
  };

  const alignOutside = (content: string) => {
    const result = applyVisualEdit(content, {
      kind: "style",
      target: { nodeId: "pen-1" },
      property: "--an-vector-stroke-position",
      value: "outside",
    });
    expect(result.result.status).toBe("applied");
    return result.content;
  };

  const pathAttributes = (html: string) => {
    const path = new DOMParser()
      .parseFromString(html, "text/html")
      .querySelector("path");
    if (!path) throw new Error("no <path>");
    return {
      fill: path.getAttribute("fill"),
      stroke: path.getAttribute("stroke"),
    };
  };

  it("drops the stroke it added for visibility when the path closes again", () => {
    const reopened = writeBackVectorEditedPenPath(
      svgHtml("rgb(218 218 218)", "none"),
      "pen-1",
      openPath,
    );
    if (!reopened) throw new Error("pen path reopen did not commit");
    expect(pathAttributes(reopened)).toEqual({
      fill: "rgb(218 218 218)",
      stroke: "#000000",
    });
    const reopenedPath = new DOMParser()
      .parseFromString(reopened, "text/html")
      .querySelector("path")!;
    expect(reopenedPath.getAttribute("fill-opacity")).toBeNull();
    expect(reopenedPath.style.getPropertyValue("fill-opacity")).toBe("0");
    expect(reopenedPath.style.getPropertyPriority("fill-opacity")).toBe(
      "important",
    );

    const reclosed = writeBackVectorEditedPenPath(
      reopened,
      "pen-1",
      closedPath,
    );
    if (!reclosed) throw new Error("pen path reclose did not commit");
    expect(pathAttributes(reclosed)).toEqual({
      fill: "rgb(218 218 218)",
      stroke: "none",
    });
  });

  it("paints a kept fill only while the path is closed", () => {
    const reopened = writeBackVectorEditedPenPath(
      svgHtml("none", "#000000").replace(
        "<path ",
        '<path style="fill: #ff0000" ',
      ),
      "pen-1",
      openPath,
    );
    if (!reopened) throw new Error("reopen did not commit");
    const openEl = new DOMParser()
      .parseFromString(reopened, "text/html")
      .querySelector("path")!;
    expect(openEl.getAttribute("fill-opacity")).toBeNull();
    expect(openEl.style.getPropertyValue("fill-opacity")).toBe("0");
    expect(openEl.style.getPropertyPriority("fill-opacity")).toBe("important");
    expect(openEl.style.fill).toBe("#ff0000");
    const reclosed = writeBackVectorEditedPenPath(
      reopened,
      "pen-1",
      closedPath,
    );
    if (!reclosed) throw new Error("reclose did not commit");
    const closedEl = new DOMParser()
      .parseFromString(reclosed, "text/html")
      .querySelector("path")!;
    expect(closedEl.getAttribute("fill-opacity")).toBeNull();
  });

  it("keeps a stroke-only pen path unfilled when it closes", () => {
    const content = svgHtml("none", "#000000").replace(
      'd="M 0 0 L 10 0 L 5 10 Z"',
      'd="M 0 0 L 10 0 L 5 10"',
    );
    const closed = writeBackVectorEditedPenPath(content, "pen-1", closedPath);
    if (!closed) throw new Error("pen path close did not commit");
    expect(pathAttributes(closed)).toEqual({ fill: "none", stroke: "#000000" });
  });

  it("keeps a stroke the user chose when the path closes", () => {
    const reclosed = writeBackVectorEditedPenPath(
      svgHtml("none", "#ff0000"),
      "pen-1",
      closedPath,
    );
    if (!reclosed) throw new Error("pen path reclose did not commit");
    expect(pathAttributes(reclosed).stroke).toBe("#ff0000");
  });

  it("restores SVG overflow when reopening an outside-aligned path", () => {
    const content = svgHtml(
      "rgb(218 218 218)",
      "none",
      'data-an-vector-stroke-position="outside" data-an-vector-stroke-original-overflow="hidden" data-an-vector-stroke-original-overflow-priority="important"',
    ).replace(
      "</svg>",
      '<defs data-an-vector-stroke-defs></defs><use data-an-vector-stroke-overlay data-an-vector-logical-width="4" style="stroke:#ff0000;stroke-width:8px"></use></svg>',
    );

    const reopened = writeBackVectorEditedPenPath(content, "pen-1", openPath);
    if (!reopened)
      throw new Error("outside-aligned path reopen did not commit");
    const svg = new DOMParser()
      .parseFromString(reopened, "text/html")
      .querySelector("svg");

    expect(svg?.style.getPropertyValue("overflow")).toBe("hidden");
    expect(svg?.style.getPropertyPriority("overflow")).toBe("important");
    expect(svg?.hasAttribute("data-an-vector-stroke-original-overflow")).toBe(
      false,
    );
    expect(
      svg?.hasAttribute("data-an-vector-stroke-original-overflow-priority"),
    ).toBe(false);
    expect(
      svg?.querySelector(
        ":scope > defs[data-an-vector-stroke-defs], :scope > use[data-an-vector-stroke-overlay]",
      ),
    ).toBeNull();
  });

  it("keeps hidden overflow visible while a closed outside stroke is mounted", () => {
    const source = new DOMParser().parseFromString(
      svgHtml("rgb(218 218 218)", "#ff0000"),
      "text/html",
    );
    const sourceSvg = source.querySelector("svg");
    if (!sourceSvg) throw new Error("pen SVG fixture did not parse");
    sourceSvg.style.setProperty("overflow", "hidden", "important");
    expect(sourceSvg.style.getPropertyValue("overflow")).toBe("hidden");
    expect(sourceSvg.style.getPropertyPriority("overflow")).toBe("important");

    const content = alignOutside(
      `<!DOCTYPE html>\n${source.documentElement.outerHTML}`,
    );

    const edited = writeBackVectorEditedPenPath(content, "pen-1", closedPath);
    if (!edited) throw new Error("outside-aligned path edit did not commit");
    const svg = new DOMParser()
      .parseFromString(edited, "text/html")
      .querySelector("svg");

    expect(svg?.style.getPropertyValue("overflow")).toBe("visible");
    expect(svg?.getAttribute("data-an-vector-stroke-original-overflow")).toBe(
      "hidden",
    );
    expect(
      svg?.getAttribute("data-an-vector-stroke-original-overflow-priority"),
    ).toBe("important");
    expect(
      svg?.querySelectorAll(":scope > use[data-an-vector-stroke-overlay]"),
    ).toHaveLength(1);
  });

  it("rebuilds outside mask bounds after a closed edit extends the path", () => {
    const content = alignOutside(svgHtml("rgb(218 218 218)", "#ff0000"));

    const edited = writeBackVectorEditedPenPath(
      content,
      "pen-1",
      extendedClosedPath,
    );
    if (!edited) throw new Error("extended outside path edit did not commit");
    const doc = new DOMParser().parseFromString(edited, "text/html");
    const svg = doc.querySelector("svg");
    const mask = svg?.querySelector("mask");
    const viewBox = svg?.getAttribute("viewBox")?.split(/[ ,]+/).map(Number);
    if (!mask || !viewBox || viewBox.length !== 4) {
      throw new Error("outside stroke mask or updated viewBox missing");
    }
    const [viewX, viewY, viewWidth, viewHeight] = viewBox;
    const maskX = Number(mask.getAttribute("x"));
    const maskY = Number(mask.getAttribute("y"));
    const maskWidth = Number(mask.getAttribute("width"));
    const maskHeight = Number(mask.getAttribute("height"));

    expect(maskX + (maskWidth - viewWidth!) / 2).toBeCloseTo(viewX!);
    expect(maskY + (maskHeight - viewHeight!) / 2).toBeCloseTo(viewY!);
    expect(
      svg?.querySelectorAll(":scope > defs[data-an-vector-stroke-defs]"),
    ).toHaveLength(1);
    expect(
      svg?.querySelectorAll(":scope > use[data-an-vector-stroke-overlay]"),
    ).toHaveLength(1);
  });

  it("removes every direct generated pair when reopening and keeps overlay paint", () => {
    const content = svgHtml(
      "rgb(218 218 218)",
      "#ff0000",
      'data-an-vector-stroke-position="outside"',
    ).replace(
      "</svg>",
      '<defs data-an-vector-stroke-defs></defs><use data-an-vector-stroke-overlay data-an-vector-logical-width="4" style="stroke:#00ff00;stroke-width:8px;stroke-dashoffset:3px;stroke-miterlimit:7"></use><defs data-an-vector-stroke-defs></defs><use data-an-vector-stroke-overlay data-an-vector-logical-width="4" style="stroke:#0000ff;stroke-width:8px;stroke-dashoffset:5px;stroke-miterlimit:9"></use></svg>',
    );

    const reopened = writeBackVectorEditedPenPath(content, "pen-1", openPath);
    if (!reopened) throw new Error("duplicate overlay cleanup did not commit");
    const doc = new DOMParser().parseFromString(reopened, "text/html");
    const svg = doc.querySelector("svg");
    const path = svg?.querySelector("path");

    expect(path?.style.getPropertyValue("stroke")).toBe("#00ff00");
    expect(path?.style.getPropertyValue("stroke-dashoffset")).toBe("3px");
    expect(path?.style.getPropertyValue("stroke-miterlimit")).toBe("7");
    expect(
      svg?.querySelectorAll(
        ":scope > defs[data-an-vector-stroke-defs], :scope > use[data-an-vector-stroke-overlay]",
      ),
    ).toHaveLength(0);
  });
});

describe("arrow paint target", () => {
  it("is the shaft, not the arrowhead buried in <defs>", () => {
    const html = appendCanvasPrimitiveToHtml(blankScreenHtml("Screen 1"), {
      kind: "arrow",
      nodeId: "arrow-1",
      geometry: { x: 0, y: 0, width: 100, height: 40 },
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 40 },
      ],
    });
    const svg = new DOMParser()
      .parseFromString(html ?? "", "text/html")
      .querySelector("svg[data-an-primitive='arrow']");
    if (!svg) throw new Error("no arrow svg");

    const shaft = svg.querySelector(
      ":scope > path, :scope > polygon, :scope > ellipse, :scope > rect, :scope > line, :scope > polyline",
    );
    expect(shaft?.getAttribute("marker-end")).toBe(
      "url(#arrow-1-vector-marker-end)",
    );
    expect(svg.querySelector("defs path")).not.toBe(shaft);
  });

  it("renders independent endpoint markers and keeps their style values on the wrapper", () => {
    const html = appendCanvasPrimitiveToHtml(blankScreenHtml("Screen 1"), {
      kind: "line",
      nodeId: "line-1",
      geometry: { x: 0, y: 0, width: 100, height: 40 },
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 40 },
      ],
      startPoint: "diamond",
      endPoint: "circle",
      stroke: "#12ab34",
      strokeWidth: 3,
    });
    const doc = new DOMParser().parseFromString(html ?? "", "text/html");
    const svg = doc.querySelector("svg[data-agent-native-node-id='line-1']");
    const path = svg?.querySelector(":scope > path");
    expect(
      (svg as SVGSVGElement).style.getPropertyValue(
        VECTOR_START_ENDPOINT_PROPERTY,
      ),
    ).toBe("diamond");
    expect(
      (svg as SVGSVGElement).style.getPropertyValue(
        VECTOR_END_ENDPOINT_PROPERTY,
      ),
    ).toBe("circle");
    expect(path?.getAttribute("marker-start")).toBe(
      "url(#line-1-vector-marker-start)",
    );
    expect(path?.getAttribute("marker-end")).toBe(
      "url(#line-1-vector-marker-end)",
    );
    expect(
      svg
        ?.querySelector("marker[data-an-vector-endpoint-marker='start'] path")
        ?.getAttribute("stroke"),
    ).toBe("context-stroke");
    expect(
      svg
        ?.querySelector("marker[data-an-vector-endpoint-marker='end'] circle")
        ?.getAttribute("stroke"),
    ).toBe("context-stroke");
    expect(
      svg
        ?.querySelector("marker[data-an-vector-endpoint-marker='start']")
        ?.getAttribute("orient"),
    ).toBe("auto-start-reverse");
    expect(
      svg
        ?.querySelector("marker[data-an-vector-endpoint-marker='start']")
        ?.getAttribute("refX"),
    ).toBe("8");
    expect(
      svg
        ?.querySelector("marker[data-an-vector-endpoint-marker='end']")
        ?.getAttribute("orient"),
    ).toBe("auto");
    expect(
      svg
        ?.querySelector("marker[data-an-vector-endpoint-marker='end']")
        ?.getAttribute("refX"),
    ).toBe("8");
  });

  it("anchors reversed triangles at their tip in source markup", () => {
    const html = appendCanvasPrimitiveToHtml(blankScreenHtml("Screen 1"), {
      kind: "line",
      nodeId: "line-reversed",
      geometry: { x: 0, y: 0, width: 100, height: 40 },
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 40 },
      ],
      startPoint: "reversed-triangle",
      endPoint: "reversed-triangle",
    });
    const svg = new DOMParser()
      .parseFromString(html ?? "", "text/html")
      .querySelector("svg");
    expect(
      svg
        ?.querySelector("marker[data-an-vector-endpoint-marker='start']")
        ?.getAttribute("refX"),
    ).toBe("0");
    expect(
      svg
        ?.querySelector("marker[data-an-vector-endpoint-marker='end']")
        ?.getAttribute("refX"),
    ).toBe("0");
  });

  it.each([
    "none",
    "round",
    "square",
    "line",
    "triangle",
    "reversed-triangle",
    "circle",
    "diamond",
  ] as const)("renders the %s endpoint style", (endpoint) => {
    const html = appendCanvasPrimitiveToHtml(blankScreenHtml("Screen 1"), {
      kind: "line",
      nodeId: `line-${endpoint}`,
      geometry: { x: 0, y: 0, width: 100, height: 40 },
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 40 },
      ],
      startPoint: endpoint,
      endPoint: endpoint,
    });
    const svg = new DOMParser()
      .parseFromString(html ?? "", "text/html")
      .querySelector("svg");
    const path = svg?.querySelector(":scope > path");
    if (endpoint === "none") {
      expect(path?.hasAttribute("marker-start")).toBe(false);
      expect(path?.hasAttribute("marker-end")).toBe(false);
      return;
    }
    expect(svg?.querySelectorAll("marker")).toHaveLength(2);
    expect(path?.getAttribute("marker-start")).toContain("vector-marker-start");
    expect(path?.getAttribute("marker-end")).toContain("vector-marker-end");
  });

  it("reassigns node IDs and marker URL references together on duplication", async () => {
    const { reassignDuplicatedNodeIds } =
      await import("./canvas-primitive-insert");
    const copied = reassignDuplicatedNodeIds(
      '<svg data-agent-native-node-id="line-1"><defs><marker id="line-1-vector-marker-end"/></defs><path marker-end="url(#line-1-vector-marker-end)"/></svg>',
    );
    const nextId = /data-agent-native-node-id="([^"]+)"/.exec(copied)?.[1];
    expect(nextId).toBeTruthy();
    expect(copied).toContain(`id="${nextId}-vector-marker-end"`);
    expect(copied).toContain(`url(#${nextId}-vector-marker-end)`);
  });

  it("rekeys sanitized marker IDs when duplicating a punctuated node ID", async () => {
    const { reassignDuplicatedNodeIds } =
      await import("./canvas-primitive-insert");
    const copied = reassignDuplicatedNodeIds(
      '<svg data-agent-native-node-id="line.1"><defs><marker id="line-1-vector-marker-end"/></defs><path marker-end="url(#line-1-vector-marker-end)"/></svg>',
    );
    const nextId = /data-agent-native-node-id="([^"]+)"/.exec(copied)?.[1];
    expect(nextId).toBeTruthy();
    expect(copied).not.toContain('id="line-1-vector-marker-end"');
    expect(copied).toContain(`id="${nextId}-vector-marker-end"`);
    expect(copied).toContain(`url(#${nextId}-vector-marker-end)`);
  });

  it("keeps marker IDs distinct when node IDs sanitize to the same value", () => {
    expect(vectorEndpointMarkerId("a.b", "end")).not.toBe(
      vectorEndpointMarkerId("a-b", "end"),
    );
  });

  it.each(["path", "line", "arrow"] as const)(
    "recognizes %s as a live endpoint primitive",
    (kind) => {
      expect(isVectorEndpointPrimitiveKind(kind)).toBe(true);
    },
  );

  it.each(["polygon", "star", "rect", "ellipse", "circle", "boolean"])(
    "keeps %s out of live endpoint primitives",
    (kind) => {
      expect(isVectorEndpointPrimitiveKind(kind)).toBe(false);
    },
  );
});

describe("appendCanvasPrimitiveToHtml fill survives a source-based computedStyles refresh", () => {
  it("an ellipse's background survives cssStyleAliases as backgroundColor", () => {
    const html = appendCanvasPrimitiveToHtml(blankScreenHtml("S"), {
      kind: "ellipse",
      nodeId: "lens",
      geometry: { x: 0, y: 0, width: 16, height: 16 },
    });
    const el = new DOMParser()
      .parseFromString(html ?? "", "text/html")
      .querySelector('[data-an-primitive="ellipse"]');
    if (!el) throw new Error("no ellipse element");
    const rawStyles = parseInlineStyleAttribute(el.getAttribute("style"));
    const aliased = cssStyleAliases(rawStyles);
    expect(aliased.backgroundColor).toBeTruthy();
  });

  it("a rectangle's background survives cssStyleAliases as backgroundColor", () => {
    const html = appendCanvasPrimitiveToHtml(blankScreenHtml("S"), {
      kind: "rectangle",
      nodeId: "box",
      geometry: { x: 0, y: 0, width: 100, height: 100 },
    });
    const el = new DOMParser()
      .parseFromString(html ?? "", "text/html")
      .querySelector('[data-an-primitive="rectangle"]');
    if (!el) throw new Error("no rectangle element");
    const rawStyles = parseInlineStyleAttribute(el.getAttribute("style"));
    const aliased = cssStyleAliases(rawStyles);
    expect(aliased.backgroundColor).toBeTruthy();
  });
});

describe("cssStyleAliases border and outline shorthands", () => {
  it("expands an authored border into the longhands the Stroke section reads", () => {
    const aliased = cssStyleAliases({ border: "1px solid #f08989" });
    expect(aliased.borderWidth).toBe("1px");
    expect(aliased.borderStyle).toBe("solid");
    expect(aliased.borderColor).toBeTruthy();
  });

  it("keeps an outline with style none unpainted", () => {
    const aliased = cssStyleAliases({ outline: "#ff6666 none 9px" });
    expect(aliased.outlineStyle).toBe("none");
  });
});

describe("drawing on an authored container nests into it", () => {
  const authored = `<!doctype html><html><body data-agent-native-node-id="body">
<main data-agent-native-node-id="main" style="padding:40px">
  <div data-agent-native-node-id="card" style="width:400px;height:260px;padding:24px;background:#1E1E2A;border-radius:12px">
    <h2 data-agent-native-node-id="title" style="color:#fff">Card title</h2>
  </div>
  <div data-agent-native-node-id="row" style="display:flex;gap:12px;padding:16px;width:600px;height:140px">
    <div data-agent-native-node-id="red" style="width:80px;height:80px">A</div>
    <div data-agent-native-node-id="green" style="width:80px;height:80px">B</div>
  </div>
  <div data-agent-native-node-id="locked" data-agent-native-locked="true" style="width:300px;height:100px"><span data-agent-native-node-id="locked-child">x</span></div>
</main>
</body></html>`;
  const boxes: Record<string, [number, number, number, number]> = {
    main: [0, 0, 1200, 640],
    card: [40, 40, 400, 260],
    title: [64, 64, 352, 30],
    row: [40, 300, 600, 140],
    red: [56, 316, 80, 80],
    green: [148, 316, 80, 80],
    locked: [40, 440, 300, 100],
    "locked-child": [40, 440, 10, 20],
  };
  // The rendered screen: the same markup, measured where the browser laid it out.
  const liveDocumentFor = (content: string) => {
    const live = new DOMParser().parseFromString(content, "text/html");
    for (const [id, [x, y, width, height]] of Object.entries(boxes)) {
      const element = live.querySelector(`[data-agent-native-node-id="${id}"]`);
      if (!element) continue;
      Object.defineProperty(element, "getBoundingClientRect", {
        value: () => ({
          x,
          y,
          left: x,
          top: y,
          width,
          height,
          right: x + width,
          bottom: y + height,
        }),
      });
    }
    return live;
  };
  const draw = (
    primitive: CanvasPrimitiveInsert,
    positioning: "absolute" | "flow" = "absolute",
  ) => {
    const html =
      appendCanvasPrimitiveToHtml(authored, primitive, {
        positioning,
        liveDocument: liveDocumentFor(authored),
      }) ?? "";
    const doc = new DOMParser().parseFromString(html, "text/html");
    const created = doc.querySelector<HTMLElement>(
      `[data-agent-native-node-id="${primitive.nodeId}"]`,
    );
    if (!created) throw new Error("the drawn layer was not inserted");
    return { html, doc, created };
  };

  it("nests a rectangle drawn on an authored card, at the drawn spot in whole pixels", () => {
    const { created } = draw({
      kind: "rectangle",
      nodeId: "r",
      geometry: { x: 200.4, y: 150.6, width: 100, height: 70 },
    });
    expect(
      created.parentElement?.getAttribute("data-agent-native-node-id"),
    ).toBe("card");
    expect([created.style.left, created.style.top]).toEqual(["160px", "111px"]);
  });

  it("gives a static card a containing block without rewriting its authored style", () => {
    const { doc } = draw({
      kind: "ellipse",
      nodeId: "o",
      geometry: { x: 200, y: 150, width: 60, height: 60 },
    });
    expect(
      doc
        .querySelector('[data-agent-native-node-id="card"]')
        ?.getAttribute("style"),
    ).toBe(
      "width:400px;height:260px;padding:24px;background:#1E1E2A;border-radius:12px;position: relative",
    );
  });

  it("nests click-created text on a card's heading into the card, not the text leaf", () => {
    const { created } = draw({
      kind: "text",
      nodeId: "t",
      geometry: { x: 100, y: 70, width: 80, height: 20 },
      text: "Hi",
    });
    expect(
      created.parentElement?.getAttribute("data-agent-native-node-id"),
    ).toBe("card");
  });

  it("joins an auto layout row at the drop position", () => {
    const { created } = draw(
      {
        kind: "rectangle",
        nodeId: "r",
        geometry: { x: 140, y: 330, width: 40, height: 40 },
      },
      "flow",
    );
    expect(
      created.parentElement?.getAttribute("data-agent-native-node-id"),
    ).toBe("row");
    expect(
      Array.from(created.parentElement!.children).map((child) =>
        child.getAttribute("data-agent-native-node-id"),
      ),
    ).toEqual(["red", "r", "green"]);
  });

  it("does not nest into a locked layer", () => {
    const { created } = draw({
      kind: "rectangle",
      nodeId: "r",
      geometry: { x: 100, y: 470, width: 40, height: 40 },
    });
    expect(
      created.parentElement?.getAttribute("data-agent-native-node-id"),
    ).toBe("main");
  });

  it("reports the authored card as the host the creation layout is read from", () => {
    expect(
      canvasPrimitiveInsertionHostNodeId(
        authored,
        {
          kind: "rectangle",
          nodeId: "r",
          geometry: { x: 200, y: 150, width: 100, height: 70 },
        },
        false,
        liveDocumentFor(authored),
      ),
    ).toEqual({ kind: "frame", nodeId: "card" });
  });
});

describe("nextDuplicatedFilename", () => {
  it("names a copy after its source and skips copy names already taken", () => {
    const file = (filename: string) =>
      ({ id: filename, filename, fileType: "html", content: "" }) as never;
    expect(nextDuplicatedFilename([file("home.html")], "home.html")).toBe(
      "home-copy.html",
    );
    expect(
      nextDuplicatedFilename(
        [file("home.html"), file("home-copy.html"), file("home-copy-2.html")],
        "home.html",
      ),
    ).toBe("home-copy-3.html");
  });
});
