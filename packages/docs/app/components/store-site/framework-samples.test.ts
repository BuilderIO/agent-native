import { codeToHtml } from "shiki";
import { expect, it } from "vitest";

import { frameworkSamples } from "./framework-samples";

// The page serves this file, so its code is colored without sending Shiki to
// the browser.
it("keeps the colored code in step with the samples", async () => {
  const html: Record<string, string> = {};
  for (const [name, { code, lang }] of Object.entries(frameworkSamples)) {
    html[name] = await codeToHtml(code, {
      lang,
      themes: { light: "github-light-default", dark: "github-dark-default" },
      defaultColor: false,
    });
  }
  await expect(JSON.stringify(html, null, 2) + "\n").toMatchFileSnapshot(
    "./framework-samples.generated.json",
  );
});
