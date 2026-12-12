import { describe, expect, it } from "vitest";

import { parseCssColor } from "../color-utils";
import { contrastRatio } from "../wcag-contrast";
import { getStyle, listStyles } from "./styles";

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
        const foreground = parseCssColor(tokens["--color-" + ink] ?? "");
        const background = parseCssColor(tokens["--color-" + paper] ?? "");
        if (!foreground || !background)
          throw new Error(`Invalid ${palette} color pair: ${ink}/${paper}`);
        expect(
          contrastRatio(foreground, background),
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
