import fixes from "../../../scripts/store-evidence/activity/fixes.json";
import projects from "../../../scripts/store-evidence/activity/repos.json";
import snapshot from "../../../scripts/store-evidence/activity/snapshot.json";

export const { through, months } = snapshot;
const repositories = new Map(Object.entries(snapshot.repositories));
export const developmentTitle = "Active development";
export const developmentRule =
  "A means commits in at least 10 of the last 12 weeks, including one of the last two. B requires six active weeks, including one of the last four. C means some activity below those thresholds. D means no commits in 12 weeks or an archived project. A dash means we couldn’t assess a public source repository.";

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

export function development(name: string) {
  const project = projects.find((item) => item.name === name);
  if (!project) return;
  const stats = repositories.get(project.repo);
  if (!stats) throw new Error("Missing activity snapshot for " + project.repo);
  if (stats.mirror) return;
  return {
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
