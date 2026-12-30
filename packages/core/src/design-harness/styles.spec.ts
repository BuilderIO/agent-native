import { describe, expect, it } from "vitest";

import { getStyle, listStyles } from "./styles.js";

// WCAG 2.x contrast for the #rrggbb values every palette uses.
function luminance(hex: string): number {
  if (!/^#[0-9a-f]{6}$/i.test(hex))
    throw new Error(`Expected #rrggbb, got ${hex}`);
  const channel = (at: number) => {
    const c = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrastRatio(foreground: string, background: string): number {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

describe("design style discovery and resolution", () => {
  it("offers every composition under a unique id and resolves its advertised defaults", () => {
    const styles = listStyles();
    expect(styles).toHaveLength(63);
    expect(new Set(styles.map(({ id }) => id)).size).toBe(styles.length);
    for (const summary of styles) {
      const { defaults, options } = getStyle(summary.id);
      expect(getStyle(summary.id, {})).toMatchObject({
        ...summary,
        params: defaults,
      });
      for (const key of Object.keys(defaults) as (keyof typeof defaults)[]) {
        expect(options[key]).toContain(defaults[key]);
      }
    }
  });

  it("adapts the requested roles without changing the preset for the next request", () => {
    const board = getStyle("signal-board", {});
    const adapted = getStyle("signal-board", {
      palette: "cobalt",
      typography: "editorial",
      depth: "lift",
      corners: "soft",
      imagery: "diagram",
    });
    for (const key of [
      "--color-primary",
      "--font-heading",
      "--radius",
      "--shadow-card",
    ]) {
      expect(adapted.tokens[key]).not.toBe(board.tokens[key]);
    }
    expect(adapted.imagery).not.toBe(board.imagery);
    expect(adapted.composition).toBe(board.composition);
    expect(getStyle("signal-board", { palette: "cobalt" }).params).toEqual({
      ...board.params,
      palette: "cobalt",
    });
    expect(getStyle("signal-board", {})).toEqual(board);
  });

  it("rejects unknown styles, arbitrary CSS values and misspelled roles from external callers", () => {
    expect(() => getStyle("constructor")).toThrow();
    const input = JSON.parse('{"palette":"url(https://example.com)"}');
    expect(() => getStyle("signal-board", input)).toThrow();
    expect(() =>
      getStyle("signal-board", { ...input, palette: "cobalt", palete: "lime" }),
    ).toThrow();
  });

  it("keeps normal text, muted labels, links and action labels legible on all supplied palettes", () => {
    const { palette: palettes } = getStyle("open-grid").options;
    expect(palettes.length).toBeGreaterThan(1);
    for (const palette of palettes) {
      const { tokens } = getStyle("open-grid", { palette });
      const verify = (ink: string, paper: string) => {
        expect(
          contrastRatio(
            tokens["--color-" + ink] ?? "",
            tokens["--color-" + paper] ?? "",
          ),
          `${palette} ${ink}/${paper}`,
        ).toBeGreaterThanOrEqual(4.5);
      };
      for (const surface of ["primary", "surface"]) {
        verify("text", surface);
        verify("text-muted", surface);
        verify("accent-text", surface);
      }
      verify("on-accent", "accent");
    }
  });
});
