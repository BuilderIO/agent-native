// @vitest-environment happy-dom

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { ElementInfo } from "../types";
import { mixedElementFromSelection } from "./selection-helpers";
import { addBorderPatch, StrokeProperties } from "./stroke-properties";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("./panel-primitives", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./panel-primitives")>();
  return {
    ...actual,
    ColorInput: (props: {
      value: string;
      supportedPaintTypes?: string[];
      supportsLayeredFills?: boolean;
      singlePaint?: boolean;
    }) =>
      createElement("div", {
        "data-testid": "vector-stroke-paint",
        "data-value": props.value,
        "data-supported-paint-types": props.supportedPaintTypes?.join(","),
        "data-supports-layered-fills": String(
          props.supportsLayeredFills ?? false,
        ),
        "data-single-paint": String(props.singlePaint ?? false),
      }),
  };
});

describe("vector stroke gradient inspector", () => {
  it("exposes linear and radial paints for a selected vector", () => {
    const markup = renderToStaticMarkup(
      createElement(StrokeProperties, {
        element: {
          tagName: "svg",
          primitiveKind: "path",
          classes: [],
          computedStyles: {
            stroke: "url(#pen-1-stroke-gradient)",
            strokeWidth: "2px",
          },
          inlineStyles: {
            "--an-vector-stroke-gradient":
              "linear-gradient(90deg, #ff0000 0%, #0000ff 100%)",
          },
          boundingRect: { x: 0, y: 0, width: 80, height: 60 },
          isFlexChild: false,
          isFlexContainer: false,
          childElementCount: 1,
          sourceId: "pen-1",
        } as ElementInfo,
        onStyleChange: vi.fn(),
      }),
    );

    expect(markup).toContain('data-testid="vector-stroke-paint"');
    expect(markup).toContain(
      'data-supported-paint-types="solid,linear,radial"',
    );
    expect(markup).toContain('data-supports-layered-fills="true"');
    expect(markup).toContain('data-single-paint="true"');
    expect(markup).toContain(
      'data-value="linear-gradient(90deg, #ff0000 0%, #0000ff 100%)"',
    );
  });

  it.each(["inlineStyles", "computedStyles"] as const)(
    "shows the mixed-content state when selected vectors have differing gradient metadata in %s",
    (gradientSource) => {
      const gradientProperty = "--an-vector-stroke-gradient";
      const makeVector = (
        tagName: "path" | "rect",
        primitiveKind: "path" | "rect",
        gradient: string,
        x: number,
      ) =>
        ({
          tagName,
          primitiveKind,
          classes: [],
          computedStyles: {
            stroke: "#111827",
            strokeWidth: "2px",
            ...(gradientSource === "computedStyles"
              ? { [gradientProperty]: gradient }
              : {}),
          },
          ...(gradientSource === "inlineStyles"
            ? { inlineStyles: { [gradientProperty]: gradient } }
            : {}),
          boundingRect: { x, y: 0, width: 80, height: 60 },
          isFlexChild: false,
          isFlexContainer: false,
        }) as ElementInfo;
      const selected = mixedElementFromSelection([
        makeVector(
          "path",
          "path",
          "linear-gradient(90deg, #ff0000 0%, #0000ff 100%)",
          0,
        ),
        makeVector(
          "rect",
          "rect",
          "linear-gradient(90deg, #00ff00 0%, #0000ff 100%)",
          100,
        ),
      ]);
      const selectedGradient =
        gradientSource === "inlineStyles"
          ? selected?.inlineStyles?.[gradientProperty]
          : selected?.computedStyles[gradientProperty];
      const markup = renderToStaticMarkup(
        createElement(StrokeProperties, {
          element: selected!,
          onStyleChange: vi.fn(),
        }),
      );

      expect(selected?.computedStyles.stroke).toBe("#111827");
      expect(selected?.computedStyles.strokeWidth).toBe("2px");
      expect(selectedGradient).toBe("Mixed");
      expect(markup).toContain("Click + to replace mixed content");
      expect(markup).not.toContain('data-testid="vector-stroke-paint"');
    },
  );

  it("uses shared inline stroke gradients when computed metadata differs", () => {
    const gradientProperty = "--an-vector-stroke-gradient";
    const inlineGradient = "linear-gradient(90deg, #ff0000 0%, #0000ff 100%)";
    const makeVector = (
      tagName: "path" | "rect",
      primitiveKind: "path" | "rect",
      computedGradient: string,
      x: number,
    ) =>
      ({
        tagName,
        primitiveKind,
        classes: [],
        computedStyles: {
          stroke: "#111827",
          strokeWidth: "2px",
          [gradientProperty]: computedGradient,
        },
        inlineStyles: { [gradientProperty]: inlineGradient },
        boundingRect: { x, y: 0, width: 80, height: 60 },
        isFlexChild: false,
        isFlexContainer: false,
      }) as ElementInfo;
    const selected = mixedElementFromSelection([
      makeVector("path", "path", "linear-gradient(90deg, #111, #222)", 0),
      makeVector("rect", "rect", "linear-gradient(90deg, #333, #444)", 100),
    ]);
    const markup = renderToStaticMarkup(
      createElement(StrokeProperties, {
        element: selected!,
        onStyleChange: vi.fn(),
      }),
    );

    expect(selected?.inlineStyles?.[gradientProperty]).toBe(inlineGradient);
    expect(selected?.computedStyles[gradientProperty]).toBe("Mixed");
    expect(markup).toContain(`data-value="${inlineGradient}"`);
    expect(markup).not.toContain("Click + to replace mixed content");
  });

  it("adds SVG stroke styles to a mixed selection of vector shape tags", async () => {
    const selected = mixedElementFromSelection([
      {
        tagName: "path",
        primitiveKind: "path",
        classes: [],
        computedStyles: { stroke: "none", strokeWidth: "0px" },
        boundingRect: { x: 0, y: 0, width: 80, height: 60 },
        isFlexChild: false,
        isFlexContainer: false,
      } as ElementInfo,
      {
        tagName: "rect",
        primitiveKind: "rect",
        classes: [],
        computedStyles: { strokeWidth: "0px" },
        boundingRect: { x: 100, y: 0, width: 80, height: 60 },
        isFlexChild: false,
        isFlexContainer: false,
      } as ElementInfo,
    ]);
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const onStyleChange = vi.fn();
    const onStylesChange = vi.fn();

    await act(async () => {
      root.render(
        createElement(StrokeProperties, {
          element: selected!,
          onStyleChange,
          onStylesChange,
        }),
      );
    });
    const addStroke = host.querySelector<HTMLButtonElement>(
      'button[aria-label="editPanel.labels.addStroke"]',
    );
    await act(async () => addStroke?.click());

    expect(onStylesChange).toHaveBeenCalledWith(
      { stroke: "#000000", strokeWidth: "1px" },
      undefined,
    );
    expect(onStyleChange).not.toHaveBeenCalled();

    await act(async () => root.unmount());
    host.remove();
  });

  it("keeps a mixed HTML and SVG selection on CSS border strokes", async () => {
    const selected = mixedElementFromSelection([
      {
        tagName: "div",
        classes: [],
        computedStyles: {
          borderWidth: "0px",
          borderStyle: "none",
          stroke: "#111827",
          strokeWidth: "2px",
        },
        boundingRect: { x: 0, y: 0, width: 80, height: 60 },
        isFlexChild: false,
        isFlexContainer: false,
      } as ElementInfo,
      {
        tagName: "path",
        primitiveKind: "path",
        classes: [],
        computedStyles: {
          borderWidth: "0px",
          borderStyle: "none",
          stroke: "#111827",
          strokeWidth: "2px",
        },
        inlineStyles: {
          "--an-vector-stroke-gradient":
            "linear-gradient(90deg, #ff0000 0%, #0000ff 100%)",
        },
        boundingRect: { x: 100, y: 0, width: 80, height: 60 },
        isFlexChild: false,
        isFlexContainer: false,
      } as ElementInfo,
    ]);
    expect(selected?.inlineStyles?.["--an-vector-stroke-gradient"]).toBe(
      "Mixed",
    );
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const onStyleChange = vi.fn();
    const onStylesChange = vi.fn();

    await act(async () => {
      root.render(
        createElement(StrokeProperties, {
          element: selected!,
          onStyleChange,
          onStylesChange,
        }),
      );
    });
    const addStroke = host.querySelector<HTMLButtonElement>(
      'button[aria-label="editPanel.labels.addBorder"]',
    );
    await act(async () => addStroke?.click());

    expect(onStylesChange).toHaveBeenCalledWith(
      {
        borderWidth: "1px",
        borderStyle: "solid",
        borderColor: "#000000",
      },
      undefined,
    );
    expect(onStyleChange).not.toHaveBeenCalled();

    await act(async () => root.unmount());
    host.remove();
  });

  it("shows Border and Outline as separate sections without a position select", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(
        createElement(StrokeProperties, {
          element: {
            tagName: "div",
            classes: [],
            computedStyles: {
              borderWidth: "1px",
              borderStyle: "solid",
              borderColor: "rgb(0, 0, 255)",
              outlineWidth: "1px",
              outlineStyle: "solid",
              outlineColor: "rgb(255, 0, 0)",
              outlineOffset: "-2px",
            },
            boundingRect: { x: 0, y: 0, width: 80, height: 60 },
            isFlexChild: false,
            isFlexContainer: false,
          } as ElementInfo,
          onStyleChange: vi.fn(),
          onStylesChange: vi.fn(),
        }),
      );
    });

    const text = host.textContent ?? "";
    expect(text).toContain("editPanel.sections.border");
    expect(text).toContain("editPanel.sections.outline");
    expect(text).not.toContain("editPanel.sections.stroke");
    expect(
      host.querySelectorAll('[aria-label="editPanel.labels.position"]'),
    ).toHaveLength(0);
    expect(
      host.querySelectorAll('[aria-label="editPanel.labels.offset"]').length,
    ).toBeGreaterThan(0);

    await act(async () => root.unmount());
    host.remove();
  });

  it("adds an outline without touching the border or box sizing", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const onStylesChange = vi.fn();
    await act(async () => {
      root.render(
        createElement(StrokeProperties, {
          element: {
            tagName: "div",
            classes: [],
            computedStyles: {
              borderWidth: "1px",
              borderStyle: "solid",
              borderColor: "rgb(0, 0, 255)",
              boxSizing: "content-box",
            },
            boundingRect: { x: 0, y: 0, width: 80, height: 60 },
            isFlexChild: false,
            isFlexContainer: false,
          } as ElementInfo,
          onStyleChange: vi.fn(),
          onStylesChange,
        }),
      );
    });
    const add = host.querySelector<HTMLButtonElement>(
      'button[aria-label="editPanel.labels.addOutline"]',
    );
    await act(async () => add?.click());

    const [patch] = onStylesChange.mock.calls[0] as [Record<string, string>];
    expect(Object.keys(patch).sort()).toEqual([
      "outlineColor",
      "outlineOffset",
      "outlineStyle",
      "outlineWidth",
    ]);
    expect(patch.outlineWidth).toBe("1px");

    await act(async () => root.unmount());
    host.remove();
  });

  it("keeps the author's box-sizing when adding a border", () => {
    expect(
      addBorderPatch({ boxSizing: "content-box", color: "rgb(0, 0, 0)" }),
    ).not.toHaveProperty("boxSizing");
  });

  it("gives SVG geometry Stroke and no Border or Outline", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(
        createElement(StrokeProperties, {
          element: {
            tagName: "svg",
            primitiveKind: "path",
            classes: [],
            computedStyles: { stroke: "rgb(0, 0, 0)", strokeWidth: "2px" },
            boundingRect: { x: 0, y: 0, width: 80, height: 60 },
            isFlexChild: false,
            isFlexContainer: false,
          } as ElementInfo,
          onStyleChange: vi.fn(),
          onStylesChange: vi.fn(),
        }),
      );
    });
    const text = host.textContent ?? "";
    expect(text).toContain("editPanel.sections.stroke");
    expect(text).not.toContain("editPanel.sections.border");
    expect(text).not.toContain("editPanel.sections.outline");

    await act(async () => root.unmount());
    host.remove();
  });

  it("offers linear paints for an inline square HTML rectangle border", () => {
    const markup = renderToStaticMarkup(
      createElement(StrokeProperties, {
        element: {
          tagName: "div",
          primitiveKind: "rectangle",
          classes: [],
          computedStyles: {
            borderWidth: "2px",
            borderStyle: "solid",
            borderColor: "#111827",
            borderTopWidth: "2px",
            borderRightWidth: "2px",
            borderBottomWidth: "2px",
            borderLeftWidth: "2px",
            borderTopStyle: "solid",
            borderRightStyle: "solid",
            borderBottomStyle: "solid",
            borderLeftStyle: "solid",
            borderTopColor: "#111827",
            borderRightColor: "#111827",
            borderBottomColor: "#111827",
            borderLeftColor: "#111827",
            outlineWidth: "0px",
            outlineStyle: "none",
          },
          inlineStyles: {
            borderWidth: "2px",
            borderStyle: "solid",
            borderColor: "transparent",
            "--an-css-border-gradient":
              "linear-gradient(90deg, #f00 0%, #00f 100%)",
            "--an-css-border-solid-color": "#111827",
          },
          boundingRect: { x: 0, y: 0, width: 80, height: 60 },
          isFlexChild: false,
          isFlexContainer: false,
          childElementCount: 0,
          sourceId: "css-rect-1",
        } as ElementInfo,
        onStyleChange: vi.fn(),
      }),
    );

    expect(markup).toContain(
      'data-value="linear-gradient(90deg, #f00 0%, #00f 100%)"',
    );
    expect(markup).toContain('data-supported-paint-types="solid,linear"');
    expect(markup).toContain('data-supports-layered-fills="true"');
    expect(markup).toContain('data-single-paint="true"');
  });

  it("keeps CSS border gradients unavailable on rounded rectangles", () => {
    const markup = renderToStaticMarkup(
      createElement(StrokeProperties, {
        element: {
          tagName: "div",
          primitiveKind: "rectangle",
          classes: [],
          computedStyles: {
            borderWidth: "2px",
            borderStyle: "solid",
            borderColor: "#111827",
            borderTopWidth: "2px",
            borderRightWidth: "2px",
            borderBottomWidth: "2px",
            borderLeftWidth: "2px",
            borderTopStyle: "solid",
            borderRightStyle: "solid",
            borderBottomStyle: "solid",
            borderLeftStyle: "solid",
            borderTopLeftRadius: "8px",
            outlineWidth: "0px",
            outlineStyle: "none",
          },
          inlineStyles: {
            borderWidth: "2px",
            borderStyle: "solid",
            borderColor: "#111827",
          },
          boundingRect: { x: 0, y: 0, width: 80, height: 60 },
          isFlexChild: false,
          isFlexContainer: false,
          childElementCount: 0,
          sourceId: "css-rect-rounded",
        } as ElementInfo,
        onStyleChange: vi.fn(),
      }),
    );
    expect(markup).toContain('data-supported-paint-types="solid"');
  });

  it("keeps CSS border gradients unavailable with authored per-side borders", () => {
    const markup = renderToStaticMarkup(
      createElement(StrokeProperties, {
        element: {
          tagName: "div",
          primitiveKind: "rectangle",
          classes: [],
          computedStyles: {
            borderWidth: "2px",
            borderStyle: "solid",
            borderColor: "#111827",
            borderTopWidth: "2px",
            borderRightWidth: "2px",
            borderBottomWidth: "2px",
            borderLeftWidth: "2px",
            borderTopStyle: "solid",
            borderRightStyle: "solid",
            borderBottomStyle: "solid",
            borderLeftStyle: "solid",
            borderTopColor: "#111827",
            borderRightColor: "#111827",
            borderBottomColor: "#111827",
            borderLeftColor: "#111827",
            outlineWidth: "0px",
            outlineStyle: "none",
          },
          inlineStyles: {
            borderTopWidth: "2px",
            borderRightWidth: "2px",
            borderBottomWidth: "2px",
            borderLeftWidth: "2px",
            borderTopStyle: "solid",
            borderRightStyle: "solid",
            borderBottomStyle: "solid",
            borderLeftStyle: "solid",
            borderTopColor: "#111827",
            borderRightColor: "#111827",
            borderBottomColor: "#111827",
            borderLeftColor: "#111827",
          },
          boundingRect: { x: 0, y: 0, width: 80, height: 60 },
          isFlexChild: false,
          isFlexContainer: false,
          childElementCount: 0,
          sourceId: "css-rect-per-side",
        } as ElementInfo,
        onStyleChange: vi.fn(),
      }),
    );

    expect(markup).toContain('data-supported-paint-types="solid"');
    expect(markup).toContain('data-supports-layered-fills="false"');
  });

  it("offers start and end points on lines and open paths, not closed paths", async () => {
    const open = async (
      primitiveKind: string,
      vectorStrokeCanAlign: boolean,
    ) => {
      const host = document.createElement("div");
      document.body.appendChild(host);
      const root = createRoot(host);
      await act(async () => {
        root.render(
          createElement(StrokeProperties, {
            element: {
              tagName: "svg",
              primitiveKind,
              vectorStrokeCanAlign,
              classes: [],
              computedStyles: { stroke: "rgb(0, 0, 0)", strokeWidth: "2px" },
              boundingRect: { x: 0, y: 0, width: 80, height: 60 },
              isFlexChild: false,
              isFlexContainer: false,
            } as ElementInfo,
            onStyleChange: vi.fn(),
            onStylesChange: vi.fn(),
          }),
        );
      });
      const trigger = host.querySelector<HTMLButtonElement>(
        'button[aria-label="editPanel.strokeSettings.settings"]',
      );
      await act(async () => trigger?.click());
      const found =
        document.querySelectorAll(
          '[role="combobox"][aria-label="designEditor.vectorEndpoints.startPoint"]',
        ).length > 0;
      await act(async () => root.unmount());
      host.remove();
      return found;
    };
    expect(await open("line", false)).toBe(true);
    expect(await open("arrow", false)).toBe(true);
    expect(await open("path", false)).toBe(true);
    expect(await open("path", true)).toBe(false);
  });
});
