import { describe, expect, it } from "vitest";

import { renderMarkdownToHtml } from "./MarkdownRenderer";

const wraps = (fence: string) =>
  renderMarkdownToHtml(fence, "en-US").includes('data-wrap="true"');

describe("code block wrapping", () => {
  it("wraps a prompt and keeps its text exact", () => {
    const prompt = "Use an-mod to save this change as a mod and publish it.";
    const html = renderMarkdownToHtml("```text\n" + prompt + "\n```", "en-US");
    expect(html).toContain('data-wrap="true"');
    expect(html).toContain(`>${prompt}</code>`);
  });

  it("leaves commands and diagrams unwrapped", () => {
    expect(wraps("```bash\nnpx an-mod skills install\n```")).toBe(false);
    expect(wraps("```text\napp/\n  routes/\n```")).toBe(false);
    expect(wraps("```text\nui --> agent\n```")).toBe(false);
    expect(wraps("```\nplain\n```")).toBe(false);
  });
});
