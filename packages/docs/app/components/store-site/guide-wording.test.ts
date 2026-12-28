import { expect, it } from "vitest";

import {
  buildAlternativesPages,
  guideScore,
} from "../../lib/alternatives-pages.server";
import { buildReviewPages } from "../../lib/store-review.server";
import { SITE_URL } from "../../seo";
import baseline from "./guide-wording-baseline.json";
import { reviews } from "./guides";
import { guideData } from "./guides/comparisons";

// A finding can start with "we found" or "in our tests". Look for the
// procedure and lab details, not the author's point of view.
const labDetails = [
  /\b(?:we (?:also |only )?(?:timed|tested(?! ourselves)|measured|ran (?:the|a|an|our|each|both|three|[0-9]+)|clicked|dragged|typed|enlarged|graded|counted)|(?:tested|timed) (?:on|with|against|here|separately)|(?:a|the) separate (?:test|check))\b/i,
  /\b(?:\d+(?:\.\d+)?\s*(?:ms|milliseconds?)|\d+\.\d+ seconds?|(?:took|in|after) \d+ seconds?)\b/i,
  /\b\d+ (?:runs?|trials?|rounds?|samples?|repetitions?)\b/i,
  /\b(?:on (?:(?:our|a|an|the) )?(?:rented )?(?:M\d\w*|MacBook|Mac mini|Ubuntu)|on our Mac|(?:build|version) v?\d+\.\d+\.\d+|build [a-f0-9]{7,12})\b/i,
  /\b(?:test|run|trial|timing|result)s? .{0,55}\b(?:used for|fed|counts? (?:toward|in)|determines?) (?:the |our )?(?:\w+ )?grade\b|\b(?:grade|score) (?:uses|comes from|is based on) (?:the |our )?(?:\w+ ){0,3}(?:test|run|trial|timing)s?\b/i,
];
const sampleCount = /\b\d+ of (?:the |our )?\d+\b/i;
const skipped =
  /^(?:How we grade|How we tested|Show all timings|Credits|Test files and methodology|Methodology)\b/i;

function findings(markdown: string) {
  const matches: string[] = [];
  let skipLevel = 0;
  let grades = false;
  for (const line of markdown.split("\n")) {
    const heading = /^(#+) (.*)/.exec(line);
    const markers = heading?.at(1);
    const title = heading?.at(2);
    if (markers && title !== undefined) {
      const level = markers.length;
      if (skipLevel && level > skipLevel) continue;
      skipLevel = skipped.test(title) ? level : 0;
      if (level <= 2) grades = /^(Grades|Development)$/.test(title);
    }
    // The Markdown version expands the timing table into one bullet per task.
    if (skipLevel || /^>/.test(line) || /^- .* · .* · [\d,.]+ ms\b/.test(line))
      continue;
    const plain = line
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replaceAll("**", "")
      .replace(/^(?:#+|-)\s+/, "");
    for (const cell of plain.split("|")) {
      const shortCell =
        plain.includes("|") && cell.trim().split(/\s+/).length <= 8;
      for (const text of cell
        .replace(/“[^”]*”|"[^"]*"/g, "")
        .split(/(?<=[.?!])\s+/)) {
        if (
          (!grades &&
            !shortCell &&
            !/ · [ABCDF] \(\d+\) · /.test(text) &&
            sampleCount.test(text)) ||
          labDetails.some((pattern) => pattern.test(text))
        )
          matches.push(text.trim());
      }
    }
  }
  return matches;
}

it("keeps findings in the guide and lab detail in the method", () => {
  for (const text of [
    "We clicked Undo twice.",
    "It took 1.25 seconds.",
    "On a rented M4, the file opened.",
    "The median of 5 runs was lower.",
    "We ran three trials on a rented M4.",
    "It opened in 16 of 19 attempts.",
    "This was build a355fea7.",
    "The speed grade comes from our Linux test.",
  ])
    expect(findings(text)).toEqual([text]);
  for (const text of [
    "We found it exports PNGs in less than half of the time of the others.",
    "In our tests, the file opened without losing layers.",
    "We couldn’t check whether plugins work.",
    "> We clicked Undo twice.",
    "## How we grade\n### Files\nWe typed the same sentence.",
    "### Show all timings\nWe ran three trials.",
    "## Grades\n16 of 19 files opened.",
    "- Open file · Preview · 12.4 ms",
    "We ran into trouble with tables.",
    "She said “We clicked twice. We timed it.”",
    "## Development\nUpdates in 7 of 12 months.",
    "## How we tested\nWe measured performance.",
    "| Photos | 16 of 19 |",
  ])
    expect(findings(text)).toEqual([]);
});

it("rejects new test-log sentences in reviews and comparisons", () => {
  const pages = [
    ...buildAlternativesPages(undefined).filter(({ path }) =>
      path.startsWith("/apps/"),
    ),
    ...buildReviewPages(guideScore, SITE_URL),
  ];
  expect(pages.length).toBeGreaterThan(reviews.length);
  const current = pages
    .flatMap(({ path, markdown }) => {
      const data = guideData(path.match(/^\/apps\/alternatives\/([^/]+)/)?.[1]);
      let body = markdown ?? "";
      for (const trial of [data?.trial, ...(data?.additionalTrials ?? [])]) {
        if (!trial) continue;
        for (const note of [
          trial.method,
          ...Object.values(trial.detailNotes ?? {}).flat(),
        ]) {
          if (note) body = body.replaceAll(note, "");
        }
      }
      return findings(body).map((sentence) => path + " " + sentence);
    })
    .sort();
  // Consume each saved occurrence once so a repeat on the same page also fails.
  const remaining = [...baseline];
  const added = current.filter((entry) => {
    const index = remaining.indexOf(entry);
    if (index < 0) return true;
    remaining.splice(index, 1);
    return false;
  });
  expect(
    added,
    "Lead with what readers can do. Move setup, sample counts and raw timings to How we grade or Show all timings. Keep limitations. Do not add exceptions.",
  ).toEqual([]);
  expect(
    remaining,
    "Remove these obsolete lines from guide-wording-baseline.json so they cannot come back.",
  ).toEqual([]);
});
