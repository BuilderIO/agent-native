import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { assert, expect, it } from "vitest";

import { docsI18nCatalog } from "../../../i18n";
import { buildReviewPages } from "../../../lib/store-review.server";
import { guideScore } from "../store-file-results";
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

it("shows an untested item as Not tested on the page and in Markdown", () => {
  const review = reviews.find(({ id }) => id === "brave");
  assert.isDefined(review);
  const answer = switchingFor(review.original, [review]);
  assert.isDefined(answer);
  const html = renderToStaticMarkup(
    <AgentNativeI18nProvider initialLocale="en-US" catalog={docsI18nCatalog}>
      <MemoryRouter>
        <SwitchingAnswer switching={answer} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  expect(html.match(/Not tested/g)).toHaveLength(4);
  const markdown = buildReviewPages(
    guideScore,
    "https://www.agent-native.com",
  ).find(({ path }) => path === review.path)?.markdown;
  expect(markdown).toContain("## " + answer.heading);
  for (const item of ["Bookmarks", "History", "Logins", "Extensions"])
    expect(markdown).toMatch(new RegExp(item + ".*Not tested"));
  // The page’s own answer is in the notes, so nothing it said is lost.
  const [first] = review.compatibility.body.split("\n\n");
  assert.isDefined(first);
  expect(markdown).toContain(first);
});
