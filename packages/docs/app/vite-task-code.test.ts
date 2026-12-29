import highlighted from "virtual:task-code";
// @vitest-environment jsdom
import { expect, it } from "vitest";

import { snippets } from "./components/store-site/task-snippets";

it("keeps literal guide examples and colors their tokens in both themes", () => {
  for (const [key, html] of Object.entries(highlighted)) {
    const el = document.createElement("div");
    el.innerHTML = html;
    expect(el.querySelector("code")?.textContent).toBe(
      snippets[key as keyof typeof snippets].code,
    );
    // A request written in plain English has no syntax to color.
    if (snippets[key as keyof typeof snippets].lang === "text") continue;
    for (const theme of ["light", "dark"]) {
      const colors = Array.from(
        el.querySelectorAll<HTMLElement>(".line span"),
        (token) =>
          token.style.getPropertyValue("--shiki-" + theme).toLowerCase(),
      ).filter(Boolean);
      expect(new Set(colors).size).toBeGreaterThan(1);
    }
  }
});
