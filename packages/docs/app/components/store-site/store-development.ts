import releases from "../../../scripts/store-evidence/activity/releases.json";
import projects from "../../../scripts/store-evidence/activity/repos.json";
import snapshot from "../../../scripts/store-evidence/activity/snapshot.json";
import { display, letterGrade } from "./store-grade";

export const { months } = snapshot;
export const developmentTitle = "Active development";
export const developmentRule =
  "We divide the months that had a public release by the full months since the product first came out, counting at most the last 12.";
export const developmentLimits =
  "Previews and nightly builds don’t count. We leave out months we couldn’t check, and give no grade when that’s more than one in five or when a product publishes neither numbered versions nor dated notes.";

type Releases = {
  source?: string;
  first?: string;
  counted: number;
  released: number;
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

export function releaseScore({ counted, released, unknown = 0 }: Releases) {
  return !counted || unknown / counted > 0.2
    ? null
    : (100 * released) / (counted - unknown);
}

const monthLabel = (month: string, style: "long" | "short" = "long") =>
  new Date(month + "-01T00:00:00Z").toLocaleDateString("en-US", {
    month: style,
    timeZone: "UTC",
  });
const [firstMonth = "", lastMonth = ""] = [months.at(0), months.at(-1)];
const periodFrom = (first: string) =>
  (first === lastMonth
    ? ""
    : monthLabel(first) +
      (first.slice(0, 4) === lastMonth.slice(0, 4)
        ? ""
        : " " + first.slice(0, 4)) +
      " to ") + `${monthLabel(lastMonth)} ${lastMonth.slice(0, 4)}`;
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
    score: record ? releaseScore(record) : null,
    releases: record,
    changes,
  };
}
export type ProductDevelopment = NonNullable<ReturnType<typeof development>>;

export function newSince({ releases }: ProductDevelopment) {
  if (!releases?.first || releases.counted >= 12) return;
  const month = releases.first.slice(0, 7);
  return `New: first released ${monthLabel(month)} ${month.slice(0, 4)}`;
}

/** How many of the months behind a grade had a release, such as "1 of 1 month". */
export function releaseMonths(project: ProductDevelopment | undefined) {
  if (!project?.releases || project.score === null) return;
  const { counted, released, unknown = 0 } = project.releases;
  const known = counted - unknown;
  return `${released} of ${known} ${known === 1 ? "month" : "months"}`;
}

const releaseNotes: Partial<Record<string, string>> = {
  Photoshop:
    "Adobe calls 27.11 its September release, but it came out on October 5.",
};

export function releaseSummary({ name, score, releases }: ProductDevelopment) {
  if (score === null || !releases)
    return releases?.unversioned
      ? "no numbered versions or dated notes, so not yet graded"
      : releases?.first && !releases.counted
        ? "no full month since its first release, so not yet graded"
        : "too few months we could check, so not yet graded";
  const { counted, released, unknown = 0, first } = releases;
  const known = counted - unknown;
  const every = released === known;
  if (unknown)
    return every
      ? `a public release in all ${known} months we could check, out of the last ${counted}`
      : `public releases in ${released} of the ${known} months we could check, out of the last ${counted}`;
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
  if (counted === 1)
    return `${released ? "a" : "no"} public release in ${period}, its only full month so far`;
  return every
    ? `a public release in ${counted === 2 ? "both" : `all ${counted}`} of its full months, ${period}`
    : `public releases in ${released} of its ${counted} full months, ${period}`;
}

export function changesText({ changes }: ProductDevelopment) {
  return changes?.commits
    .map((count, i) => `${changes.labels[i]} ${count.toLocaleString("en-US")}`)
    .join(", ");
}

export function developmentMarkdown(names: readonly string[]) {
  const items = names.map(development).filter((item) => item !== undefined);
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
        item.score === null
          ? undefined
          : `${letterGrade(item.score)} (${display(item.score)})`,
        releaseSummary(item),
        newSince(item),
      ]
        .filter(Boolean)
        .join(" · "),
    ),
    "",
    developmentRule + " " + developmentLimits,
    "",
    ...(charted.length
      ? [
          `Changes to public code per month, ${activityPeriod}:`,
          "",
          ...charted,
          "",
        ]
      : []),
  ];
}
