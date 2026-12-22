import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { setTimeout as pause } from "node:timers/promises";

const projects = JSON.parse(
  readFileSync(new URL("./repos.json", import.meta.url)),
);
const end = new Date(process.argv[2]);
if (
  !Number.isFinite(+end) ||
  end.toISOString().slice(0, 10) !== process.argv[2]
)
  throw Error("Use the first excluded UTC date, e.g. 2026-12-20");
const day = 86400000;
const date = (ms) => new Date(ms).toISOString().slice(0, 10);
const month = (offset) =>
  Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + offset, 1);
const months = Array.from({ length: 6 }, (_, i) =>
  date(month(i - 6)).slice(0, 7),
);
const query = (repo) => {
  const [owner, name] = repo.split("/");
  const weeks = Array.from({ length: 12 }, (_, i) => {
    const start = +end - (12 - i) * 7 * day;
    return `w${i}:history(first:1,since:"${date(start)}T00:00:00Z",until:"${date(start + 6 * day)}T23:59:59Z"){nodes{committedDate}}`;
  });
  const totals = months.map(
    (m, i) =>
      `c${i}:history(first:1,since:"${m}-01T00:00:00Z",until:"${date(month(i - 5) - day)}T23:59:59Z"){totalCount}`,
  );
  const counts = months.flatMap((m, i) =>
    [
      "is:issue created",
      "is:issue is:closed closed",
      "is:pr created",
      "is:pr is:merged merged",
    ].map(
      (q, j) =>
        `m${i}n${j}:search(type:ISSUE,query:"repo:${repo} ${q}:${m}-01..${date(month(i - 5) - day)}"){issueCount}`,
    ),
  );
  return `query { repository(owner:"${owner}",name:"${name}"){nameWithOwner isArchived isMirror hasIssuesEnabled defaultBranchRef{name target{... on Commit{latest:history(first:1,until:"${date(+end - day)}T23:59:59Z"){nodes{committedDate oid}} ${weeks.join(" ")} ${totals.join(" ")}}}}} ${counts.join(" ")} }`;
};
const repositories = {};
for (const name of new Set(projects.map((x) => x.repo))) {
  try {
    const { data, errors } = JSON.parse(
      execFileSync("gh", ["api", "graphql", "-f", "query=" + query(name)], {
        encoding: "utf8",
        timeout: 60000,
        stdio: ["ignore", "pipe", "pipe"],
      }),
    );
    if (errors || !data.repository) throw Error("Incomplete response");
    const {
      defaultBranchRef: branch,
      isArchived: archived,
      isMirror: mirror,
      hasIssuesEnabled: issues,
      nameWithOwner: repo,
    } = data.repository;
    const { committedDate, oid } = branch.target.latest.nodes[0];
    const weeks = Array.from(
      { length: 12 },
      (_, i) =>
        branch.target["w" + i].nodes[0]?.committedDate.slice(0, 10) ?? null,
    );
    const counts = months.map((_, i) => [
      ...Array.from(
        { length: 4 },
        (_, j) => data["m" + i + "n" + j].issueCount,
      ),
      branch.target["c" + i].totalCount,
    ]);
    repositories[name] = {
      repo,
      branch: branch.name,
      archived,
      mirror,
      issues,
      last: committedDate.slice(0, 10),
      oid,
      weeks,
      counts,
    };
    console.log(
      name,
      repo,
      archived,
      mirror,
      issues,
      weeks.filter(Boolean).length,
      counts.at(-1),
    );
  } catch (e) {
    console.error("Failed", name, e.status ?? e.message.slice(0, 60));
    process.exitCode = 1;
  }
  await pause(450);
}
if (!process.exitCode)
  writeFileSync(
    new URL("./snapshot.json", import.meta.url),
    JSON.stringify(
      { through: date(+end - day), months, repositories },
      null,
      2,
    ) + "\n",
  );
