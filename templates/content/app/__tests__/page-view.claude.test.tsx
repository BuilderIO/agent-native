// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://content.claudemcpcontent.com/"}
import { act } from "react";
import { expect, it, vi } from "vitest";

import { clickAsUser } from "../../../../packages/core/src/client/mcp-result-view.harness.js";
import { MCP_RESULT_VIEW_META_KEY } from "../../../../packages/core/src/shared/mcp-result-view.js";
import {
  CONTENT_ORIGIN,
  openPageViewInClaude,
  PAGE,
  PAGE_LINK,
} from "./page-view-claude-host";

it("draws a stored create-document answer in Claude with no call and one button", async () => {
  const view = await openPageViewInClaude({
    content: [
      { type: "text", text: "Plan (page-1) is ready." },
      { type: "text", text: `\n\n[Open document →](${PAGE_LINK})` },
    ],
    _meta: {
      [MCP_RESULT_VIEW_META_KEY]: { data: PAGE },
      "agent-native/openLink": { label: "Open document", webUrl: PAGE_LINK },
    },
  });

  expect(view.mount.querySelector("h1")?.textContent).toBe("Plan");
  expect(view.mount.textContent).toContain("Ship the first version.");
  expect(view.toolCalls).toEqual([]);
  expect(view.requests).toEqual([`${CONTENT_ORIGIN}/view/page`]);

  const buttons = [...document.querySelectorAll("button")];
  expect(buttons.map((button) => button.textContent)).toEqual([
    "Open in Content",
  ]);
  expect(view.opened).toEqual([]);
  await act(async () => {
    for (const button of buttons) clickAsUser(button);
  });
  await vi.waitFor(() => expect(view.opened).toEqual([PAGE_LINK]));
  await view.close();
});

it("opens a page block's web link through Claude, only on the user's own click", async () => {
  const notes = "https://elsewhere.test/notes";
  const view = await openPageViewInClaude({
    content: [{ type: "text", text: "Plan (page-1) is ready." }],
    _meta: {
      [MCP_RESULT_VIEW_META_KEY]: {
        data: { ...PAGE, content: `<page url="${notes}">Notes</page>` },
      },
    },
  });

  const link = view.mount.querySelector<HTMLAnchorElement>(
    "a.content-page-reference__button",
  );
  if (!link) throw new Error("The page block is not a link");
  expect(link.href).toBe(notes);
  await act(async () => link.click());
  expect(view.opened).toEqual([]);

  await act(async () => {
    clickAsUser(link);
  });
  await vi.waitFor(() => expect(view.opened).toEqual([notes]));
  await view.close();
});
