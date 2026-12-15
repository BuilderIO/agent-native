import { describe, expect, it } from "vitest";

import { rootCssVariableSources } from "./root-css-variable-source.js";

describe("authored root CSS custom-property sources", () => {
  it("locates original UTF-16 spans and preserves priority and nested media order", () => {
    const html =
      '<!doctype html><!-- 🌎 --><style>:ROOT { --ink: #123; }</style>\r\n<style media="screen">@media (max-width: 600px) { @media (orientation: portrait) { :root { --ink: /*keep*/ var(--phone) !IMPORTANT; } } }</style>';
    const result = rootCssVariableSources(html, "--ink");
    expect(result.truncated).toBe(false);
    expect(result.uninspectedSources).toEqual([]);
    expect(
      result.declarations.map((d) => [d.authoredValue, d.important, d.media]),
    ).toEqual([
      [" #123", false, []],
      [
        " /*keep*/ var(--phone) ",
        true,
        ["screen", "(max-width: 600px)", "(orientation: portrait)"],
      ],
    ]);
    for (const d of result.declarations) {
      expect(html.slice(d.valueRange.start, d.valueRange.end)).toBe(
        d.authoredValue,
      );
      expect(html.slice(d.declarationRange.start, d.declarationRange.end)).toBe(
        d.important ? "--ink: /*keep*/ var(--phone) !IMPORTANT" : "--ink: #123",
      );
    }
  });
  it("retains duplicates and distinguishes an authored empty value from absence", () => {
    const html = "<style>:root { --ink:; --ink: #456; --INK: other }</style>";
    expect(
      rootCssVariableSources(html, "--ink").declarations.map(
        (d) => d.authoredValue,
      ),
    ).toEqual(["", " #456"]);
    expect(rootCssVariableSources(html, "--absent").declarations).toEqual([]);
  });
  it("discloses skipped owners without reading links, template contents or script-shaped markup", () => {
    const html =
      '<link rel="preload stylesheet" href="https://example.test/a.css"><template><style>:root{--ink:inert}</style></template><script>const fake="<style>:root{--ink:script}</style>"</script><div style="--ink:local"></div><style>@import url(a); @property --ink { syntax:"<color>";inherits:true;initial-value:red } .label,:root { --ink:mixed } @layer tokens { :root{--ink:layer} } :root{--ink:owned}</style>';
    const result = rootCssVariableSources(html, "--ink");
    expect(result.declarations.map((d) => d.authoredValue)).toEqual(["owned"]);
    expect(result.uninspectedSources).toEqual([
      "css-import",
      "other-rule-context",
      "other-selector",
      "property-registration",
      "style-attribute",
      "stylesheet-link",
    ]);
  });
  it("reports truncation only when a supported declaration is omitted", () => {
    const html = (n: number) =>
      "<style>" +
      Array.from({ length: n }, (_, i) => `:root{--ink:${i}}`).join("") +
      "</style>";
    expect(rootCssVariableSources(html(32), "--ink").truncated).toBe(false);
    const result = rootCssVariableSources(html(33), "--ink");
    expect(result.truncated).toBe(true);
    expect(result.declarations).toHaveLength(32);
    expect(result.declarations[31]?.authoredValue).toBe("31");
  });
  it("fails explicitly when the CSS cannot be inspected or a value exceeds the read limit", () => {
    expect(() =>
      rootCssVariableSources(
        "<style>:root { &*&*; --ink: red }</style>",
        "--ink",
      ),
    ).toThrow(expect.objectContaining({ errorCode: "css_source_unreadable" }));
    expect(() =>
      rootCssVariableSources(
        "<style>:root{--ink:" + "x".repeat(4097) + "}</style>",
        "--ink",
      ),
    ).toThrow(expect.objectContaining({ errorCode: "css_source_too_large" }));
  });
});
