import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { setTimeout as pause } from "node:timers/promises";

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url)));
const projects = read("./repos.json");
const end = new Date(process.argv[2]);
if (
  !Number.isFinite(+end) ||
  end.toISOString().slice(0, 10) !== process.argv[2]
)
  throw Error("Use the first excluded UTC date, e.g. 2026-12-20");
const day = 86400000;
const date = (ms) => new Date(ms).toISOString().slice(0, 10);
const through = date(+end - day);
const month = (offset) =>
  Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + offset, 1);
const months = Array.from({ length: 6 }, (_, i) =>
  date(month(i - 6)).slice(0, 7),
);
const query = (repo) => {
  const [owner, name] = repo.split("/");
  const totals = months.map(
    (m, i) =>
      `c${i}:history(first:1,since:"${m}-01T00:00:00Z",until:"${date(month(i - 5) - day)}T23:59:59Z"){totalCount}`,
  );
  return `query { repository(owner:"${owner}",name:"${name}"){nameWithOwner createdAt isArchived isMirror defaultBranchRef{name target{... on Commit{latest:history(first:1,until:"${through}T23:59:59Z"){nodes{committedDate oid}} ${totals.join(" ")}}}}} }`;
};
const previous = read("./snapshot.json");
const known = previous.through === through ? previous.repositories : {};
const repositories = {};
for (const name of new Set(projects.map((x) => x.repo))) {
  if (known[name]) {
    repositories[name] = known[name];
    continue;
  }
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
      createdAt,
      defaultBranchRef: branch,
      isArchived: archived,
      isMirror: mirror,
      nameWithOwner: repo,
    } = data.repository;
    const { committedDate, oid } = branch.target.latest.nodes[0];
    repositories[name] = {
      repo,
      branch: branch.name,
      oid,
      created: createdAt.slice(0, 10),
      last: committedDate.slice(0, 10),
      archived,
      mirror,
      commits: months.map((_, i) => branch.target["c" + i].totalCount),
    };
    console.log(name, repo, archived, mirror, repositories[name].commits);
  } catch (e) {
    console.error("Failed", name, e.status ?? e.message.slice(0, 60));
    process.exitCode = 1;
  }
  await pause(450);
}
if (!process.exitCode)
  writeFileSync(
    new URL("./snapshot.json", import.meta.url),
    JSON.stringify({ through, months, repositories }, null, 2) + "\n",
  );
