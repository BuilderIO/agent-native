import chrome from "../../../scripts/store-evidence/activity/chrome-releases.json";
import fixes from "../../../scripts/store-evidence/activity/fixes.json";
import projects from "../../../scripts/store-evidence/activity/repos.json";
import snapshot from "../../../scripts/store-evidence/activity/snapshot.json";

export const { through, months } = snapshot;
const repositories = new Map(Object.entries(snapshot.repositories));
export const developmentTitle = "Active development";
export const developmentRule =
  "We count weeks with commits unless a release measure is shown. A requires at least 10 of the last 12 weeks, including one of the last two. B requires six active weeks, including one of the last four. C means some activity below those thresholds. D means no activity in 12 weeks or an archived project. A dash means we lack public evidence.";

export function activityGrade(
  weeks: readonly (string | null)[],
  archived: boolean,
): "A" | "B" | "C" | "D" {
  const active = weeks.filter(Boolean).length;
  if (archived || !active) return "D";
  if (active >= 10 && weeks.slice(-2).some(Boolean)) return "A";
  if (active >= 6 && weeks.slice(-4).some(Boolean)) return "B";
  return "C";
}

function chromeActivity(name: string) {
  // A newer repository snapshot needs a matching release window.
  if (chrome.window.through_utc_date_inclusive !== through) return;
  const start = chrome.window.start_utc_date_inclusive;
  if (Date.parse(through) - Date.parse(start) !== 83 * 86400000) return;
  const weeks = Array.from({ length: 12 }, () => [] as string[]);
  const posts = [...chrome.primary_releases].sort((a, b) =>
    a.blog_date.localeCompare(b.blog_date),
  );
  const latest = posts.at(-1);
  if (!latest) return;
  for (const post of posts) {
    const index = Math.floor(
      (Date.parse(post.blog_date) - Date.parse(start)) / 604800000,
    );
    if (!Number.isInteger(index) || index < 0) return;
    const week = weeks.at(index);
    if (!week) return;
    week.push(post.blog_date);
  }
  const dates = weeks.map((week) => week.at(-1) ?? null);
  return {
    kind: "releases" as const,
    label: "Stable Mac releases", // i18n-ignore: English benchmark edition.
    name,
    weeks,
    active: dates.filter(Boolean).length,
    grade: activityGrade(dates, false),
    archived: undefined,
    start,
    latest,
    total: posts.length,
    url: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/activity/chrome-releases.json",
  };
}

export function development(name: string) {
  if (name === "Google Chrome") return chromeActivity(name);
  const project = projects.find((item) => item.name === name);
  if (!project) return;
  const stats = repositories.get(project.repo);
  if (!stats) throw new Error("Missing activity snapshot for " + project.repo);
  if (stats.mirror) return;
  return {
    kind: "repository" as const,
    ...stats,
    name,
    scope: project.scope,
    active: stats.weeks.filter(Boolean).length,
    grade: activityGrade(stats.weeks, stats.archived),
    url: "https://github.com/" + stats.repo,
    fixes: fixes
      .filter(
        (f) =>
          f.repo.toLowerCase() === stats.repo.toLowerCase() &&
          f.date <= through,
      )
      .sort((a, b) => b.date.localeCompare(a.date)),
  };
}

export function activitySummary(name: string) {
  const item = development(name);
  if (!item) return;
  if (item.kind === "releases")
    return `${item.name} · ${item.grade} · Stable Mac release announcements in ${item.active}/12 weeks · Latest announcement ${item.latest.blog_date}`;
  return (
    item.name +
    " · " +
    item.grade +
    " · " +
    item.active +
    "/12 weeks with commits · Last commit " +
    item.last +
    (item.archived ? " · Archived" : "") +
    (item.scope ? " · " + item.scope : "")
  );
}
