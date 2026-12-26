import { expect, it } from "vitest";

import {
  buildAlternativesPages,
  guideScore,
} from "../../lib/alternatives-pages.server";
import { buildReviewPages } from "../../lib/store-review.server";
import { SITE_URL } from "../../seo";
import { reviews } from "./guides";
import { inlineMarkdown } from "./guides/markdown";

// Lists sentences that tell readers about our testing instead of the app. It
// only points them out. An editor decides, so what it finds never fails.
const aboutTests =
  /\b(?:[Ww]atch the |[Tt]his made-up |[Ii]n this [a-z]+ app|[Ww]e (?:played|made the|enlarged|clicked|dragged|typed|saw a|didn[’']t try) |on our [A-Z]|[Bb]eside the (?:yellow|green|red|blue) )/;
/** Fine once or twice. A page full of them reads like a test report. */
const aboutSources =
  /\b(?:(?:documentation|guide|makers?) says?|[Ww]e (?:haven|didn|couldn)[’']t)\b/;
const skipped = /^(?:How we grade|Credits|Test files and methodology)\b/;

/** A page’s own sentences: no quotes, no link addresses and no method. */
function sentences(markdown: string, method: string[] = []) {
  return method
    .reduce((text, part) => text.replace(part, ""), markdown)
    .split(/^## /m)
    .filter((section) => !skipped.test(section))
    .join("\n")
    .replace(/^>.*$/gm, "")
    .replace(/“[^”]*”/g, "")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replaceAll("**", "")
    .split(/(?<=[.?!])\s+|\n+/)
    .filter(Boolean);
}
const found = (text: string, pattern: RegExp) =>
  sentences(text).filter((sentence) => pattern.test(sentence));

it("lists sentences about our testing and leaves the rest alone", () => {
  for (const text of [
    "Watch the paint return.",
    "We clicked Undo twice.",
    "It stayed sharp when we enlarged it.",
    "The clip ran on our MacBook.",
  ])
    expect(found(text, aboutTests)).toHaveLength(1);
  for (const text of [
    "We couldn’t check whether plugins work.",
    "In 16 of 19 templates, the text stayed editable.",
    "> We clicked Undo twice.",
    "## How we grade\n\nWe typed the same sentence in both apps.",
    "Every copy changes on our own designs.",
  ])
    expect(found(text, aboutTests)).toEqual([]);
});

it("points out sentences about our testing on every guide", () => {
  const pages = [
    // Translated pages live under their own language.
    ...buildAlternativesPages(undefined).filter(({ path }) =>
      path.startsWith("/apps/"),
    ),
    ...buildReviewPages(guideScore, SITE_URL),
  ];
  const report = pages.flatMap(({ path, markdown }) => {
    const review = reviews.find((entry) => entry.path === path);
    const own = sentences(markdown ?? "", [
      ...(review?.method ?? []).map(inlineMarkdown),
    ]);
    const tests = own.filter((sentence) => aboutTests.test(sentence));
    const sources = own.filter((sentence) => aboutSources.test(sentence));
    return tests.length || sources.length > 5
      ? [
          `${path} · ${sources.length} about sources or gaps`,
          ...tests.map((sentence) => "  - " + sentence),
        ]
      : [];
  });
  expect(pages.length).toBeGreaterThan(reviews.length);
  if (report.length) console.info(report.join("\n"));
});
