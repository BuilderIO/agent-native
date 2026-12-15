import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { chromium } from "playwright";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import {
  Input,
  InputSlot,
} from "../../../design-system-react/dist/ui/base-ui/input.js";
import { ThemeProvider } from "../../../design-system-react/dist/ui/base-ui/theme-provider.js";
import {
  auditInterface,
  measureInterface,
} from "../../../design-system-react/tools/audit.ts";

const css = readFileSync(
  new URL(import.meta.resolve("@agent-native/design-system/editor.css")),
  "utf8",
);
const browser = await chromium.launch();
try {
  for (const appearance of ["light", "dark"] as const) {
    const page = await browser.newPage({ colorScheme: appearance });
    const markup = renderToStaticMarkup(
      h(
        ThemeProvider,
        { appearance, style: { width: 320 } },
        h(
          Input,
          { "aria-label": "Width", defaultValue: "32" },
          h(
            InputSlot,
            { side: "left" },
            h(
              "svg",
              { "aria-hidden": true, viewBox: "0 0 16 16" },
              h("circle", { cx: 8, cy: 8, r: 6 }),
            ),
          ),
          h(InputSlot, { side: "right" }, "px"),
        ),
        h(
          Input,
          { "aria-label": "Fill", defaultValue: "Accent" },
          h(
            InputSlot,
            { side: "right", style: { width: 90 } },
            h(Input, {
              variant: "ghost",
              "aria-label": "Opacity",
              defaultValue: "80%",
            }),
          ),
        ),
        h(
          "div",
          { "data-design-content": "" },
          h(Input, { "aria-label": "Artwork", tabIndex: -1 }),
        ),
        h(
          "div",
          { style: { visibility: "hidden" } },
          h(Input, { "aria-label": "Hidden" }),
        ),
      ),
    );
    await page.setContent(markup);
    await page.addStyleTag({ content: css });
    const read = () => page.evaluate(measureInterface);
    const clean = async () => {
      const measurements = await read();
      assert.equal(measurements.length, 2);
      assert.deepEqual(auditInterface(measurements), []);
      for (const field of measurements) {
        assert(field.start > 0);
        assert(Math.abs(field.start - field.end) <= 1);
      }
      return measurements;
    };
    const exercise = async (
      rule: string,
      expected: string[],
      field: number,
    ) => {
      const override = await page.addStyleTag({ content: rule });
      const issues = auditInterface(await read());
      assert.deepEqual(
        issues.map((issue) => [issue.code, issue.field]),
        expected.map((code) => [code, field]),
        JSON.stringify(issues),
      );
      await override.evaluate((node) => node.parentNode?.removeChild(node));
      await clean();
    };
    await clean();
    await page.keyboard.press("Tab");
    assert.equal(
      await page.locator(":focus").getAttribute("aria-label"),
      "Width",
    );
    assert.equal((await clean())[0]?.rings, 1);
    await exercise(
      '.input-slot[data-side="left"] {padding-inline-start:24px !important}',
      ["input-insets"],
      0,
    );
    await exercise(
      ".input-slot > svg {transform:translateY(5px)}",
      ["slot-alignment"],
      0,
    );
    await exercise(
      ".input:focus-within {outline:none !important}",
      ["missing-outline"],
      0,
    );
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    assert.equal(
      await page.locator(":focus").getAttribute("aria-label"),
      "Opacity",
    );
    const focused = (await clean())[1];
    assert.equal(focused.focused, true);
    assert.equal(focused.rings, 1);
    await exercise(
      '.input[data-variant="ghost"]:focus-within {outline:2px solid currentColor !important}',
      ["double-outline"],
      1,
    );
    await page.close();
    console.log(
      appearance +
        " editor fields passed alignment, keyboard focus, fault detection and repair checks.",
    );
  }
} finally {
  await browser.close();
}
