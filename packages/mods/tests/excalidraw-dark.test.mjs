import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

// Runs the color rule that Fixed Dark Mode ships in its patch, without fetching Excalidraw.
test("Fixed Dark Mode reads every color form the picker takes", async (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "excalidraw-dark-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const file = readFileSync(
    "../../mods/excalidraw/excalidraw-dark/changes.patch",
    "utf8",
  )
    .split(/^diff --git /m)
    .find((part) => part.startsWith("a/packages/excalidraw/darkModeColor.ts "));
  assert.ok(file, "Missing darkModeColor.ts");
  const source = file
    .split("\n")
    .filter((line) => line.startsWith("+") && !line.startsWith("+++"))
    .map((line) => line.slice(1))
    .join("\n")
    .replace('"./constants"', '"./constants.ts"');
  writeFileSync(join(cwd, "package.json"), '{"type":"module"}');
  writeFileSync(
    join(cwd, "constants.ts"),
    'export const THEME = { LIGHT: "light", DARK: "dark" };\n',
  );
  writeFileSync(join(cwd, "darkModeColor.ts"), source);
  const { fromDisplayedColor, toDisplayedColor } = await import(
    pathToFileURL(join(cwd, "darkModeColor.ts")).href
  );

  // Stands in for the browser canvas, which reads back the colors it knows and
  // ignores any other value. The rgb() read-back stays as written to cover
  // that form too.
  const colors = {
    "#000000": "#000000",
    "#ffffff": "#ffffff",
    black: "#000000",
    white: "#ffffff",
    red: "#ff0000",
    transparent: "rgba(0, 0, 0, 0)",
    "rgb(255, 0, 0)": "rgb(255, 0, 0)",
    "hsl(0, 100%, 50%)": "#ff0000",
    "rgba(255, 0, 0, 0.5)": "rgba(255, 0, 0, 0.5)",
  };
  const previous = globalThis.document;
  t.after(() => (globalThis.document = previous));
  globalThis.document = {
    createElement: () => ({
      getContext: () => {
        let style = "#000000";
        return {
          set fillStyle(value) {
            style = colors[value] ?? style;
          },
          get fillStyle() {
            return style;
          },
        };
      },
    }),
  };

  // Pure red is stored as a light red, which the dark canvas turns back.
  for (const red of ["#f00", "#F00", "red", "#ff0000"])
    assert.equal(fromDisplayedColor(red, "dark"), "#ff9292", red);
  assert.equal(fromDisplayedColor("#f008", "dark"), "#ff929288");
  assert.equal(fromDisplayedColor("#ff000088", "dark"), "#ff929288");
  assert.equal(toDisplayedColor("#fff", "dark"), "#000000");
  assert.equal(toDisplayedColor("#ff9292", "dark"), "#ac3f3f");
  assert.equal(fromDisplayedColor("transparent", "dark"), "transparent");
  // A half-typed code is not a color, so it must not turn into white.
  for (const typed of ["", "#f0", "f"]) {
    assert.equal(fromDisplayedColor(typed, "dark"), typed, typed);
    assert.equal(toDisplayedColor(typed, "dark"), typed, typed);
  }
  assert.equal(fromDisplayedColor("rgb(255, 0, 0)", "dark"), "#ff9292");
  assert.equal(fromDisplayedColor("hsl(0, 100%, 50%)", "dark"), "#ff9292");
  assert.equal(fromDisplayedColor("rgba(255, 0, 0, 0.5)", "dark"), "#ff929280");
  // Black and white are also the values the rule probes the canvas with.
  for (const color of ["#000000", "black"])
    assert.equal(fromDisplayedColor(color, "dark"), "#ffffff", color);
  assert.equal(fromDisplayedColor("white", "dark"), "#000000");
  for (const color of ["#f00", "red", "#f008", "transparent"]) {
    assert.equal(fromDisplayedColor(color, "light"), color);
    assert.equal(toDisplayedColor(color, "light"), color);
  }
});
