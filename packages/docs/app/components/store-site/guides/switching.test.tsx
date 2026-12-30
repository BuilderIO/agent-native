import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { assert, expect, it } from "vitest";

import { docsI18nCatalog } from "../../../i18n";
import { buildAlternativesPages } from "../../../lib/alternatives-pages.server";
import { SwitchingAnswer } from "../store-switching";
import { reviews } from "./index";
import { switchingFor } from "./switching";

it("answers only for the pairs we have results for", () => {
  const answers = reviews.flatMap((review) => {
    const answer = switchingFor(review.original, [review]);
    return answer ? [[review.id, answer.heading]] : [];
  });
  expect(Object.fromEntries(answers)).toEqual({
    opencode: "What can I bring with me from Claude Code to OpenCode?",
    "code-server": "What can I bring with me from VS Code to VS Code (OSS)?",
    brave: "What can I bring with me from Chrome to Brave?",
    photocraft: "What can I bring with me from Photoshop to PhotoCraft?",
  });
});

// oracle-change: Zen is tested now, so nothing on the Chrome page is untested.
it("shows Zen's results on the Chrome alternatives page and in Markdown", () => {
  const brave = reviews.find(({ id }) => id === "brave");
  assert.isDefined(brave);
  const answer = switchingFor(brave.original, [
    { ...brave, id: "zen", name: "Zen" },
  ]);
  assert.isDefined(answer);
  const html = renderToStaticMarkup(
    <AgentNativeI18nProvider initialLocale="en-US" catalog={docsI18nCatalog}>
      <MemoryRouter>
        <SwitchingAnswer switching={answer} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  expect(html).toContain("Our test password arrived");
  expect(html).not.toContain("Not tested");
  const markdown = buildAlternativesPages("true").find(({ path }) =>
    path.includes("/apps/alternatives/google-chrome"),
  )?.markdown;
  expect(markdown).toContain("## What can I bring with me from Chrome to");
  for (const item of ["Bookmarks", "History", "Logins", "Extensions"])
    expect(markdown).toMatch(new RegExp(item + ".*(arrived|click)"));
});
