// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://content.claudemcpcontent.com/"}
import { act } from "react";
import { expect, it } from "vitest";

import {
  CONTENT_ORIGIN,
  openPageViewInClaude,
  PAGE,
  PAGE_LINK,
} from "./page-view-claude-host";

it("reads the page with get-page-view when the host kept only the text", async () => {
  const view = await openPageViewInClaude(
    {
      content: [
        { type: "text", text: "Plan (page-1) is ready." },
        { type: "text", text: `\n\n[Open document →](${PAGE_LINK})` },
      ],
    },
    { content: [{ type: "text", text: JSON.stringify(PAGE) }] },
  );

  expect(view.toolCalls).toEqual([
    { name: "get-page-view", arguments: { id: "page-1" } },
  ]);
  expect(view.mount.querySelector("h1")?.textContent).toBe("Plan");
  expect(view.mount.textContent).toContain("Ship the first version.");
  expect(view.requests).toEqual([`${CONTENT_ORIGIN}/view/page`]);
  await act(async () => view.root.unmount());
});
