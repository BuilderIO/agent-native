import { readdirSync, readFileSync } from "node:fs";

import { expect, it } from "vitest";

it("never switches off the outline that shows keyboard focus", () => {
  const app = new URL("../../../", import.meta.url);
  const files = readdirSync(app, { recursive: true, encoding: "utf8" }).filter(
    (file) => file.endsWith(".tsx") && !file.includes(".test."),
  );
  expect(files).toContain("components/website-redesign/ds/nav-link.tsx");

  // In Tailwind 4, outline-none also removes the outline that focus-visible adds.
  const hidden = files.filter((file) => {
    const source = readFileSync(new URL(file, app), "utf8");
    return (
      /(?<![:\w-])outline-none\b/.test(source) &&
      /focus-visible:outline(?:-\d|-\[|\s|")/.test(source)
    );
  });
  expect(hidden).toEqual([]);
});
