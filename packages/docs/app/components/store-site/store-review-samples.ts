import {
  assembleFeatureRows,
  featureReport,
  type Status,
} from "./store-photo-report-data";

// i18n-raw-literal-disable-file: Only English pages link to the reviews.
type Bar = {
  label: string;
  value: number;
  tone: "good" | "fair" | "poor";
};

/** A small part of an app's review, shown on its Store page. */
export type ReviewSample = {
  /** The app first, then the one it stands in for. */
  apps: readonly [string, string];
  /** Rows of the review's feature table, by ID. A test compares them. */
  features: readonly {
    id: string;
    name: string;
    values: readonly [Status, Status];
    note?: string;
  }[];
  featuresNote: string;
  chart: {
    title: string;
    label: string;
    /** Parts of one whole, best result first. */
    bars: readonly Bar[];
    note: string;
  };
  releases: {
    since: string;
    checked: string;
    source: string;
    /** Every dated release, without previews and nightly builds. */
    dates: readonly string[];
    /** When Get installs an older version than the newest one. */
    installed?: string;
  };
};

/** Apps without an entry keep the plain button to their review. */
export const reviewSamples: Partial<Record<string, ReviewSample>> = {
  figcraft: {
    apps: ["FigCraft", "Figma"],
    features: [
      {
        id: "components",
        name: "Reusable components",
        values: ["verified", "verified"],
      },
      {
        id: "open-figma",
        name: "Open Figma files",
        values: ["partial", "verified"],
        note: "Parts of a design can change, so keep the original",
      },
      {
        id: "libraries",
        name: "Shared libraries",
        values: ["partial", "verified"],
        note: "Needs a server, and isn’t in the version you get here",
      },
    ],
    featuresNote:
      "Mostly based on each app’s documentation. Checked in December 2026.",
    chart: {
      title: "Working with Figma files",
      label: "How 21 Figma designs came through FigCraft",
      bars: [
        { label: "Matched apart from our edit", value: 5, tone: "good" },
        { label: "Looked different", value: 14, tone: "fair" },
        { label: "Crashed on import", value: 2, tone: "poor" },
      ],
      note: "We changed one heading in each of the 19 designs that opened. All 19 copies opened in Figma with the heading still editable. The match covers only the views we checked.",
    },
    releases: {
      since: "October 10, 2026",
      checked: "December 26",
      source: "https://github.com/storytold/figcraft/releases",
      dates: [
        "2026-10-10",
        "2026-10-11",
        "2026-10-12",
        "2026-10-12",
        "2026-10-12",
        "2026-10-14",
        "2026-10-18",
        "2026-10-20",
        "2026-10-21",
        "2026-10-22",
        "2026-10-25",
        "2026-10-28",
        "2026-10-31",
        "2026-11-01",
        "2026-11-03",
        "2026-11-05",
        "2026-11-06",
        "2026-11-09",
        "2026-11-11",
        "2026-11-12",
        "2026-11-30",
        "2026-12-06",
        "2026-12-16",
      ],
      installed:
        "Get installs version 0.20.0, the release before the newest one.",
    },
  },
  photocraft: {
    apps: ["PhotoCraft", "Photoshop"],
    features: [
      {
        id: "curves",
        name: "Curves adjustment layers",
        values: ["verified", "verified"],
      },
      {
        id: "psd-handoff",
        name: "Text and masks in saved PSDs",
        values: ["partial", "verified"],
        note: "Text stayed editable in Photoshop. We haven’t checked painted masks",
      },
      {
        id: "plugins",
        name: "Photoshop UXP panels",
        values: ["missing", "verified"],
        note: "PhotoCraft has its own plug-in format",
      },
    ],
    featuresNote:
      "Based on our Mac tests and both apps’ documentation, December 2026. Get installs the web edition.",
    chart: {
      title: "PSD compatibility",
      label: "How 22 small PSDs looked in PhotoCraft compared with Photoshop",
      bars: [
        { label: "Looked identical", value: 12, tone: "good" },
        { label: "Small differences", value: 5, tone: "fair" },
        { label: "Larger differences", value: 5, tone: "poor" },
      ],
      note: "The chart shows how the files looked in PhotoCraft for Mac. After we added an empty layer to each file and saved it, all 22 copies looked like the originals in Photoshop.",
    },
    releases: {
      since: "October 2, 2026",
      checked: "December 26",
      source: "https://github.com/storytold/photocraft/releases",
      dates: [
        "2026-10-02",
        "2026-10-03",
        "2026-10-05",
        "2026-10-07",
        "2026-10-08",
        "2026-10-10",
        "2026-10-11",
        "2026-10-12",
        "2026-10-14",
        "2026-10-18",
        "2026-10-20",
        "2026-10-21",
        "2026-10-22",
        "2026-10-23",
        "2026-10-23",
        "2026-10-25",
        "2026-10-28",
        "2026-10-31",
        "2026-11-01",
        "2026-11-03",
        "2026-11-05",
        "2026-11-06",
        "2026-11-09",
        "2026-11-11",
        "2026-11-12",
        "2026-12-06",
        "2026-12-06",
        "2026-12-07",
        "2026-12-09",
        "2026-12-10",
        "2026-12-10",
      ],
    },
  },
};

export const reviewSampleCopy = {
  heading: (name: string) => `Inside our full ${name} review`,
  more: (name: string) => `Read the full ${name} review`,
  all: (count: number) => `See all ${count} features`,
  features: "Features",
  development: "Active development",
  notes: "Release notes",
  count: ({ dates, since, checked }: ReviewSample["releases"]) =>
    `${dates.length} releases since ${since}, as of ${checked}`,
};

/** How many releases came out in each month, oldest first. */
export function releasesByMonth({ dates }: ReviewSample["releases"]) {
  const months = new Map<string, number>();
  for (const date of dates) {
    const month = new Date(date + "T00:00:00Z").toLocaleDateString("en-US", {
      month: "short",
      timeZone: "UTC",
    });
    months.set(month, (months.get(month) ?? 0) + 1);
  }
  return [...months].map(([month, count]) => ({ month, count }));
}

/** How many rows the review's own table has once it's fully open. */
export function reviewFeatureCount({ apps }: ReviewSample, original: string) {
  const report = featureReport(original);
  const table =
    report && assembleFeatureRows(original, { ...report, apps: [...apps] });
  if (!table) throw new Error("Missing feature table: " + original);
  return table.rows.length;
}

/** Opens the review with every row of its table showing. */
export const allFeaturesPath = (review: string) => review + "#feature-table";

/** The same sample for the page's Markdown edition. */
export function reviewSampleMarkdown(
  { apps, features, featuresNote, chart, releases }: ReviewSample,
  labels: Record<Status, string>,
  all: { path: string; count: number },
) {
  const copy = reviewSampleCopy;
  return [
    "## " + copy.heading(apps[0]),
    "",
    `| ${[copy.features, ...apps].join(" | ")} |`,
    "| --- | --- | --- |",
    ...features.map(
      ({ name, values, note }) =>
        `| ${[name + (note ? `. ${note}` : ""), ...values.map((value) => labels[value])].join(" | ")} |`,
    ),
    "",
    `[${copy.all(all.count)}](${allFeaturesPath(all.path)})`,
    "",
    featuresNote,
    "",
    "### " + chart.title,
    "",
    `${chart.label}: ${chart.bars.map((bar) => `${bar.label} ${bar.value}`).join(", ")}`,
    "",
    chart.note,
    "",
    "### " + copy.development,
    "",
    `${copy.count(releases)}. [${copy.notes}](${releases.source})`,
    "",
    ...(releases.installed ? [releases.installed, ""] : []),
  ];
}
