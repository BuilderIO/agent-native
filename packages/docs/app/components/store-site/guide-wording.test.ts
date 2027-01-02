import { expect, it } from "vitest";

import {
  buildAlternativesPages,
  guideScore,
} from "../../lib/alternatives-pages.server";
import {
  walkAlternativesGuide,
  walkAppGuide,
  walkGuideData,
  walkOriginalGuide,
} from "../../lib/guides-i18n-walk";
import { storeFieldwork } from "../../lib/store-fieldwork.server";
import { buildReviewPages } from "../../lib/store-review.server";
import { SITE_URL } from "../../seo";
import baseline from "./guide-wording-baseline.json";
import { reviews } from "./guides";
import { guideData } from "./guides/comparisons";
import { groups } from "./guides/groups";
import type { VersusGuide } from "./guides/versus/types";

// A finding can start with "we found" or "in our tests". Look for the
// procedure and lab details, not the author's point of view.
// A useful ending can still follow a redundant replay of the test.
const actionLog = [
  /\bwe opened [^,]{1,55}, (?:then )?(?:moved|edited|changed|added)\b.{0,65}\band (?:found|saved|exported)\b/i,
  /\bwe (?:changed|replaced) (?:one|a|the) (?:word|letter|character) (?:on|in) (?:a|the|our)\b/i,
  /\b(?:sat|shifted|moved|drifted) (?:by )?\d+(?:\.\d+)?\s*(?:px|pixels?) (?:farther |further )?(?:left|right|up|down)\b/i,
  /\bof (?:those|these), \d+ (?:looked right|worked|passed)\b/i,
  /\bwe (?:opened|created|added|copied|moved|edited|selected|changed|saved|imported)\b.{0,90}, (?:then )?(?:moved|added|edited|changed|copied|renamed|selected|saved|closed|deleted)\b.{0,60}\band (?:then )?(?:undid|deleted|moved|closed|reopened|saved|exported|renamed|removed) (?:it|them|(?:the|our|that) [\w-]+)(?: again)?[.!]?$/i,
  /\bwe (?:could )?(?:move|moved|change|changed|edit|edited)\b.{0,70}\band (?:then )?(?:undid|reversed) (?:the|that|our) (?:move|change|edit)[.!]?$/i,
  /\bwe could move (?:a|one|the) [\w-]+ in (?:an?|one|the) [\w -]+ opened in [\w -]+[.!]?$/i,
];
const labDetails = [
  ...actionLog,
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
    "We opened the file, moved the logo and found the text was still editable.",
    "We opened the file, moved the logo and saved it without losing the layers.",
    "We changed one word on a poster in PhotoCraft for Mac.",
    "The name sat 3.5 pixels farther left.",
    "Of those, 16 looked right.",
    "We clicked Undo twice.",
    "We opened one directly, moved a hut and undid the move.",
    "We opened the original .ai file, moved one hut and undid the move.",
    "We could move a hut in an Illustrator drawing opened in VectorCraft.",
    "We created a folder, renamed it and deleted it.",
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
    "We could move a group of shapes without moving the rest of the drawing.",
    "Your designer can still edit the headline after you send the file.",
    "We opened the file and all the layers were missing.",
    "Move the logo 4 pixels left to align it with the text.",
    "Undo restored the text but left the formatting broken.",
    "She said “We clicked twice. We timed it.”",
    "## Development\nUpdates in 7 of 12 months.",
    "## How we tested\nWe measured performance.",
    "| Photos | 16 of 19 |",
  ])
    expect(findings(text)).toEqual([]);
});

// Markdown omits parts of the page, including some openings and captions.
// Walk the same text as the localized pages, leaving quotes and methods alone.
it("keeps action logs out of reader-facing guide copy", () => {
  const logs: string[] = [];
  function check(key: string, text: string) {
    if (!/(?:[:.]method\b|\.q\[|\.dn\[|\.alt$)/.test(key)) {
      for (const sentence of text.replaceAll("**", "").split(/(?<=[.?!])\s+/)) {
        if (actionLog.some((pattern) => pattern.test(sentence)))
          logs.push(key + " " + sentence);
      }
    }
    return text;
  }
  for (const group of groups) {
    for (const page of group.alternatives) walkAlternativesGuide(page, check);
    for (const page of group.comparisons) walkGuideData(page, check);
    for (const page of group.reviews) walkAppGuide(page, check);
    for (const page of group.originals) walkOriginalGuide(page, check);
  }
  const comparisons = import.meta.glob<Record<string, VersusGuide>>(
    "./guides/versus/*-vs-*.ts",
    { eager: true },
  );
  expect(Object.keys(comparisons).length).toBeGreaterThan(0);
  for (const exports of Object.values(comparisons)) {
    for (const guide of Object.values(exports)) {
      const prose = [
        guide.description,
        guide.lead,
        guide.quickTake,
        guide.interfaceIntro,
        guide.gridIntro,
        ...guide.apps.flatMap(({ text }) => [
          text.intro,
          ...text.good,
          ...text.bad,
        ]),
        ...guide.stories.flatMap((study) => [
          study.heading,
          ...study.blocks.flatMap((block) =>
            "text" in block
              ? block.text
                  .map((part) => (typeof part === "string" ? part : part.text))
                  .join("")
              : [],
          ),
        ]),
      ];
      for (const line of prose) if (line) check(guide.slug, line);
      logs.push(
        ...findings(
          [guide.lead, guide.description, guide.quickTake].join("\n"),
        ).map((line) => guide.slug + " " + line),
      );
    }
  }
  expect(logs).toEqual([]);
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
      const slug = path.match(/^\/apps\/alternatives\/([^/]+)/)?.[1];
      // oracle-change: Photoshop's tests live in the server fieldwork, not in a
      // guide file, so their test notes are read from where the page reads them.
      const data =
        guideData(slug) ?? (slug ? storeFieldwork("en-US", slug) : undefined);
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

interface VersusEditorialSubject {
  slug: string;
  lead: string;
  quickTake: string;
  apps: ReadonlyArray<{
    name: string;
    text: {
      quotes?: ReadonlyArray<{
        text: string;
        emphasis?: string;
      }>;
    };
  }>;
}

function boldSpans(text: string): string[] {
  const spans: string[] = [];
  for (const match of text.matchAll(/\*\*([^*]+)\*\*/g)) {
    const phrase = match.at(1)?.trim();
    if (phrase) spans.push(phrase);
  }
  return spans;
}

it("keeps the highlight in an alternatives opening to a short phrase", () => {
  for (const group of groups) {
    for (const { lead = "" } of group.alternatives) {
      const highlighted = boldSpans(lead).join(" ");
      expect(highlighted.length).toBeLessThanOrEqual(
        lead.replaceAll("**", "").length / 3,
      );
    }
  }
});

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function versusEditorialIssues(guide: VersusEditorialSubject): string[] {
  const issues: string[] = [];
  const appNames = guide.apps.map(({ name }) => name);
  const appPattern = appNames.map(escapeRegExp).join("|");
  const plainLead = guide.lead.replaceAll("**", "");
  if (
    /^(?:choose|pick)\b/i.test(plainLead.trim()) ||
    new RegExp(`\\b(?:choose|pick)\\s+(?:${appPattern})\\b`, "i").test(
      plainLead,
    )
  ) {
    issues.push(`${guide.slug}: lead contains Pick/Choose boilerplate`);
  }

  const leadBolds = boldSpans(guide.lead);
  if (leadBolds.length !== 1) {
    issues.push(
      `${guide.slug}: lead must have exactly 1 bold phrase (found ${leadBolds.length})`,
    );
  } else {
    const phrase = leadBolds.at(0) ?? "";
    const words = phrase.split(/\s+/).filter(Boolean).length;
    if (words < 1 || words > 6) {
      issues.push(
        `${guide.slug}: lead bold phrase should stay short (1-6 words, found ${words}: "${phrase}")`,
      );
    }
  }

  const quickBolds = boldSpans(guide.quickTake);
  if (quickBolds.length < 2) {
    issues.push(`${guide.slug}: quickTake must bold each app name`);
  }
  for (const span of quickBolds) {
    if (!appNames.includes(span)) {
      issues.push(
        `${guide.slug}: quickTake should bold only app names (found "${span}")`,
      );
    }
  }
  for (const line of guide.quickTake.split("\n")) {
    const plainLine = line.replaceAll("**", "").trim();
    if (/^(?:choose|pick)\b/i.test(plainLine)) {
      issues.push(
        `${guide.slug}: quickTake line starts with Choose/Pick ("${plainLine}")`,
      );
    }
  }

  for (const app of guide.apps) {
    for (const quote of app.text.quotes ?? []) {
      if (!quote.emphasis || !quote.text.includes(quote.emphasis)) {
        issues.push(
          `${guide.slug}: quote in ${app.name} missing verbatim emphasis`,
        );
      }
    }
  }
  return issues;
}

it("catches choice boilerplate, overbold leads, non-app quickTake bolding and missing quote emphasis", () => {
  expect(
    versusEditorialIssues({
      slug: "bad-example",
      lead: "**Choose Alpha** for speed. **Pick Beta** for safety.",
      quickTake:
        "**Choose Alpha** for **a long list of features**.\n**Beta** for safety.",
      apps: [
        {
          name: "Alpha",
          text: {
            quotes: [{ text: "Alpha feels fast.", emphasis: "feels fast" }],
          },
        },
        { name: "Beta", text: { quotes: [{ text: "Beta never crashes." }] } },
      ],
    }),
  ).toEqual([
    "bad-example: lead contains Pick/Choose boilerplate",
    "bad-example: lead must have exactly 1 bold phrase (found 2)",
    'bad-example: quickTake should bold only app names (found "Choose Alpha")',
    'bad-example: quickTake should bold only app names (found "a long list of features")',
    'bad-example: quickTake line starts with Choose/Pick ("Choose Alpha for a long list of features.")',
    "bad-example: quote in Beta missing verbatim emphasis",
  ]);

  expect(
    versusEditorialIssues({
      slug: "overlong-bold",
      lead: "Two tools look alike until **you try to edit seven separate project folders at once**.",
      quickTake: "**Alpha** for speed.\n**Beta** for safety.",
      apps: [
        {
          name: "Alpha",
          text: {
            quotes: [{ text: "Alpha feels fast.", emphasis: "feels fast" }],
          },
        },
        {
          name: "Beta",
          text: {
            quotes: [
              { text: "Beta never crashes.", emphasis: "never crashes" },
            ],
          },
        },
      ],
    }),
  ).toEqual([
    'overlong-bold: lead bold phrase should stay short (1-6 words, found 10: "you try to edit seven separate project folders at once")',
  ]);
});

it("keeps versus leads sharp, quick takes app-only bold and quotes emphasized by default", () => {
  const comparisons = import.meta.glob<Record<string, VersusGuide>>(
    "./guides/versus/*-vs-*.ts",
    { eager: true },
  );
  const checkedSlugs: string[] = [];
  const issues: string[] = [];

  for (const exports of Object.values(comparisons)) {
    for (const guide of Object.values(exports)) {
      checkedSlugs.push(guide.slug);
      issues.push(...versusEditorialIssues(guide));
    }
  }

  expect(checkedSlugs.length).toBeGreaterThanOrEqual(7);
  expect(issues).toEqual([]);
});
