import releases from "../../../scripts/store-evidence/activity/releases.json";
import projects from "../../../scripts/store-evidence/activity/repos.json";
import snapshot from "../../../scripts/store-evidence/activity/snapshot.json";
import { display, gradeStatusLabel, letterGrade } from "./store-grade";

export const { months } = snapshot;
export const developmentTitle = "Active development";
export const developmentRule =
  "Established commercial products still sold and supported get an A when we verify a dated release and continued support. For other apps, we count the share of full months with at least one dated release in the past year, starting when the app came out. An open source app with a stable release in the past year gets at least a B. If records are missing, we check the letter both with and without updates in every unknown month. We show the lower score only if both letters agree. Otherwise we show the minimum number of months with updates and leave the grade blank. An app with fewer than six full months also needs at least two public updates after its first release, two weeks or more apart. Every grade counts toward Overall. Short records are less certain.";
export const developmentLimits =
  "We use the maker’s dated release notes for the app, with or without version numbers, including Mac App Store histories for Mac apps. When we can’t read the maker’s notes, we also accept public version histories such as Homebrew’s and dated news reports of a release. For web apps, we also count a successful public deployment when we can show that it changed something people see in the app. For established products, updates to the mobile app, operating system or official plugin can show continued support. For monthly counts we exclude undated announcements, partial rollouts, previews, nightly builds, phone and tablet updates, community roundups, code changes alone and releases of a library or package alone.";

type Releases = {
  commercialRelease?: string;
  source?: string;
  secondSource?: string;
  discontinued?: boolean;
  historicalPeriod?: string;
  first?: string;
  /** Two public updates after the first release. Records under six full months need them. */
  updates?: string[];
  counted: number;
  released: number;
  /** An open source app’s newest stable release, with its dated page. */
  stable?: { date: string; url: string };
  unknown?: number;
  unversioned?: boolean;
};
const releasesByProduct = new Map<string, Releases>(Object.entries(releases));
const activityByRepo = new Map(Object.entries(snapshot.repositories));
const siteNames: Partial<Record<string, string>> = {
  "Adobe Photoshop": "Photoshop",
  "Visual Studio Code": "VS Code",
  "Brave Browser": "Brave",
  "Zen Browser": "Zen",
  // One download, so one release history.
  "ONLYOFFICE Document Editor": "ONLYOFFICE",
  "ONLYOFFICE Spreadsheet Editor": "ONLYOFFICE",
};

const twoWeeks = 14 * 24 * 60 * 60 * 1000;
/** Two updates after the first release, at least two weeks apart. */
function steady({ first, updates = [] }: Releases) {
  const [one, two] = updates;
  return Boolean(
    first &&
    one &&
    two &&
    first < one &&
    Date.parse(two) - Date.parse(one) >= twoWeeks,
  );
}

export function currentCommercialRelease(record?: Releases) {
  const date = record?.commercialRelease;
  return Boolean(
    date &&
    record.source &&
    !record.discontinued &&
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    date <= "2026-12-27",
  );
}

function releaseStatus(record: Releases | undefined) {
  if (currentCommercialRelease(record)) return undefined;
  if (record?.unversioned) return "No dated releases";
  if (record && (!record.counted || (record.counted < 6 && !steady(record))))
    return "New";
  if (!record) return "No public record";
  if (record.unknown) {
    const { released, unknown, counted } = record;
    if (
      released + unknown > counted ||
      letterGrade((100 * released) / counted) !==
        letterGrade((100 * (released + unknown)) / counted)
    )
      return "No public record";
  }
  return undefined;
}

export function releaseScore(record: Releases) {
  if (currentCommercialRelease(record)) return 100;
  if (releaseStatus(record)) return null;
  const share = (100 * record.released) / record.counted;
  // One stable release in the past year is enough for a B.
  const date = record.stable?.date;
  return date && date > "2025-12-27" && date <= "2026-12-27"
    ? Math.max(share, 75)
    : share;
}

const monthLabel = (month: string, style: "long" | "short" = "long") =>
  formatDevelopmentMonth(month, "en-US", style);

export function formatDevelopmentMonth(
  month: string,
  locale: string,
  style: "long" | "short" = "long",
) {
  return new Date(month + "-01T00:00:00Z").toLocaleDateString(locale, {
    month: style,
    timeZone: "UTC",
  });
}

export function formatDevelopmentDate(
  iso: string,
  locale: string,
  includeYear = true,
) {
  return new Date(iso + "T00:00:00Z").toLocaleDateString(
    locale,
    includeYear
      ? { dateStyle: "long", timeZone: "UTC" }
      : { month: "long", day: "numeric", timeZone: "UTC" },
  );
}

const [firstMonth = "", lastMonth = ""] = [months.at(0), months.at(-1)];

export function developmentStartMonth(counted: number) {
  const from = new Date(lastMonth + "-01T00:00:00Z");
  from.setUTCMonth(from.getUTCMonth() - counted + 1);
  return from.toISOString().slice(0, 7);
}

export function formatDevelopmentPeriod(
  first: string,
  locale: string,
  formatRange: (start: string, end: string) => string,
) {
  const endMonth = `${formatDevelopmentMonth(lastMonth, locale)} ${lastMonth.slice(0, 4)}`;
  if (!first || first === lastMonth) return endMonth;
  const startMonth =
    formatDevelopmentMonth(first, locale) +
    (first.slice(0, 4) === lastMonth.slice(0, 4)
      ? ""
      : " " + first.slice(0, 4));
  return formatRange(startMonth, endMonth);
}

const periodFrom = (first: string) =>
  formatDevelopmentPeriod(first, "en-US", (start, end) => `${start} to ${end}`);
export const activityPeriod = periodFrom(firstMonth);

function activity(name: string) {
  const project = projects.find((item) => item.name === name);
  if (!project) return;
  const stats = activityByRepo.get(project.repo);
  if (!stats) throw new Error("Missing activity snapshot for " + project.repo);
  if (stats.mirror) return;
  if (stats.commits.length !== months.length)
    throw new Error("Incomplete activity for " + project.repo);
  // Leave out the months before the code existed. A new project starts at its
  // first change, because its repository can be made before any code is in it.
  const start =
    stats.created.slice(0, 7) < firstMonth
      ? 0
      : stats.commits.findIndex(Boolean);
  if (start < 0) return;
  return {
    start,
    labels: months.slice(start).map((month) => monthLabel(month, "short")),
    period: periodFrom(months[start] ?? ""),
    commits: stats.commits.slice(start),
    archived: stats.archived,
    scope: project.scope,
    url: "https://github.com/" + stats.repo,
  };
}

export function development(product: string) {
  const name = siteNames[product] ?? product;
  const record = releasesByProduct.get(name);
  const changes = activity(name);
  if (!record && !changes) return;
  return {
    name,
    status: releaseStatus(record),
    score: record ? releaseScore(record) : null,
    releases: record,
    changes,
  } as const;
}
export type ProductDevelopment = NonNullable<ReturnType<typeof development>>;

const fullRecord = 6;
/** The release line of one app, ending in a period only when more follows. */
export function releaseLine(
  item: ProductDevelopment,
  reasons?: DevelopmentReasons,
) {
  const explained = item.score === null && reasons?.has(item.name);
  // A reason already says when a new app came out.
  const more = [explained ? undefined : newSince(item), item.changes?.scope]
    .filter(Boolean)
    .join(" ");
  const summary = releaseSummary(item, reasons);
  return more ? summary.replace(/\.$/, "") + ". " + more : summary;
}

/** When an app with a short record came out, and how short the record is. */
export function newSince({ releases, score }: ProductDevelopment) {
  if (currentCommercialRelease(releases)) return;
  if (!releases?.first || releases.counted >= fullRecord) return;
  const { first, counted, released } = releases;
  const day = new Date(first + "T00:00:00Z").toLocaleDateString("en-US", {
    dateStyle: "long",
    timeZone: "UTC",
  });
  const since = `First released on ${day}.`;
  if (!counted) return since + " It has no full month on record yet.";
  if (score === null) return since;
  const record =
    counted === 1 && released === 1
      ? "a public update in its only full month"
      : "public updates in " +
        (released < counted
          ? `${released} of its ${counted} full months`
          : counted === 2
            ? "both of its full months"
            : `all ${counted} of its full months`);
  return `${since} It had ${record} so far.`;
}

export function partialReleaseNote(record?: Releases) {
  if (currentCommercialRelease(record)) return;
  if (!record?.unknown || !record.released || record.unversioned) return;
  const { counted, released, unknown } = record;
  const missing =
    released + unknown === counted && unknown > 1 ? "the other " : "";
  return `At least ${released} of the last ${counted} months had a dated release. We couldn’t find release dates for ${missing}${unknown} ${unknown === 1 ? "month" : "months"}.`;
}

export function releaseMonths(project: ProductDevelopment | undefined) {
  if (currentCommercialRelease(project?.releases)) return;
  if (!project?.releases || project.score === null) return;
  const { counted, released, unknown } = project.releases;
  if (unknown) return `at least ${released} of ${counted} months`;
  return counted < 6
    ? `${released} of ${counted} full month${counted === 1 ? "" : "s"}`
    : `${released} of ${counted} months`;
}

export const releaseGradeNotes: Partial<Record<string, string>> = {
  Arc: "Arc had a release every month from December 2025 to November 2026. It shut down on December 22, 2026.",
  "SVG-Edit":
    "SVG-Edit’s release list shows nothing between December 2025 and November 2026. Version 7.5.0 followed on December 7, 2026.",
};

const releaseNotes: Partial<Record<string, string>> = {
  Photoshop:
    "Adobe calls 27.11 its September release, but it came out on October 5.",
};

/** Why apps have no grade, by the name `development` gives them. */
export type DevelopmentReasons = ReadonlyMap<string, string>;

/** What we found. Without a grade that’s the reason, when there is one. */
export function releaseSummary(
  { name, score, releases, status }: ProductDevelopment,
  reasons?: DevelopmentReasons,
) {
  if (currentCommercialRelease(releases)) {
    const summary = "Established commercial product, still updated regularly.";
    if (name === "Apple Notes" || name === "Finder")
      return (
        summary +
        " " +
        name +
        " is part of macOS, which Apple updated on December 21, 2026."
      );
    if (name === "TinyPNG")
      return (
        summary +
        " TinyPNG updated its WordPress plugin to 3.9.1 on December 10, 2026."
      );
    if (name === "AutoCAD")
      return (
        summary +
        " Autodesk released AutoCAD 2027 on March 25, 2026 and has since announced 2027.1."
      );
    if (name === "Skydive")
      return "Skydive is a mode of ChatGPT for Mac. The grade covers ChatGPT, whose new desktop app came out on July 9, 2026. OpenAI added Skydive on December 14.";
    return summary;
  }
  const historical = releases?.discontinued && releaseGradeNotes[name];
  if (historical && score !== null) return historical;
  const partial = partialReleaseNote(releases);
  if (partial) return partial;
  if (score === null || !releases)
    return reasons?.get(name) ?? gradeStatusLabel(status ?? "No public record");
  const { counted, released, first } = releases;
  const every = released === counted;
  if (counted >= 12 || !first) {
    const note = releaseNotes[name];
    return (
      (every
        ? `a public release in each of the last ${counted} months`
        : `public releases in ${released} of the last ${counted} months`) +
      (note ? ". " + note : "")
    );
  }
  // The first, partial month never counts, so name the months that do.
  const from = new Date(lastMonth + "-01T00:00:00Z");
  from.setUTCMonth(from.getUTCMonth() - counted + 1);
  const period = periodFrom(from.toISOString().slice(0, 7));
  if (counted < 6)
    return `public releases in ${released} of ${counted} full month${counted === 1 ? "" : "s"}, ${period}`;
  return every
    ? `a public release in all ${counted} of its full months, ${period}`
    : `public releases in ${released} of its ${counted} full months, ${period}`;
}

export function changesText({ changes }: ProductDevelopment) {
  return changes?.commits
    .map((count, i) => `${changes.labels[i]} ${count.toLocaleString("en-US")}`)
    .join(", ");
}

export function developmentMarkdown(
  names: readonly string[],
  reasons?: DevelopmentReasons,
) {
  const items = names.map(development).filter((item) => item !== undefined);
  const charts = items.flatMap(({ changes }) => (changes ? [changes] : []));
  // One project’s months start with the project. Several share the full period.
  const period =
    (charts.length === 1 ? charts.at(0)?.period : undefined) ?? activityPeriod;
  const charted = items.flatMap((item) => {
    const line = changesText(item);
    return line && item.changes
      ? [
          `- [${item.name}](${item.changes.url}): ${line}` +
            (item.changes.scope ? `. ${item.changes.scope}` : ""),
        ]
      : [];
  });
  return [
    ...items.map((item) =>
      [
        "- " +
          (item.releases?.source
            ? `[${item.name}](${item.releases.source})`
            : item.name),
        item.releases?.secondSource
          ? `[Second source](${item.releases.secondSource})`
          : undefined,
        item.releases?.discontinued
          ? gradeStatusLabel("No longer available")
          : item.score === null
            ? undefined
            : `${letterGrade(item.score)} (${display(item.score)})`,
        releaseSummary(item, reasons),
        item.score === null && reasons?.has(item.name)
          ? undefined
          : newSince(item),
      ]
        .filter(Boolean)
        .join(" · "),
    ),
    "",
    developmentRule + " " + developmentLimits,
    "",
    ...(charted.length
      ? [`Changes to public code per month, ${period}:`, "", ...charted, ""]
      : []),
  ];
}
