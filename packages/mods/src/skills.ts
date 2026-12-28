import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { stripVTControlCharacters } from "node:util";

import { check, Failure } from "./runtime.ts";

export const skillNames = [
  "an-mod",
  "an-install",
  "an-mod-add",
  "an-mod-search",
  "an-mod-publish",
  "an-mod-publish-app",
];

export function installSkills(
  agent: string | undefined,
  global: boolean,
  yes: boolean,
  json: boolean,
) {
  check(
    agent === undefined || /^[a-z0-9][a-z0-9-]*$/.test(agent),
    "Expected an agent name",
  );
  check(
    !json || yes,
    "Use --yes for noninteractive skills installation with --json",
  );
  // A lock entry pointing into npx's temporary package cache cannot be restored.
  const args = [
    "--yes",
    "skills@1.11.0",
    "add",
    resolve(import.meta.dirname, ".."),
    "--skill",
    ...skillNames,
    "--copy",
    "--no-lockfile",
    ...(agent ? ["--agent", agent] : []),
    // Without an explicit scope, the installer can inherit a user-wide default.
    ...(global ? ["--global"] : yes ? ["--project"] : []),
    ...(yes ? ["--yes", "--json"] : []),
  ];
  const npm = process.env.npm_execpath;
  const viaNpm =
    process.platform === "win32"
      ? npm?.endsWith("npm-cli.js")
        ? resolve(npm, "../npx-cli.js")
        : resolve(process.execPath, "../node_modules/npm/bin/npx-cli.js")
      : undefined;
  // guard:allow-bare-pnpm - Windows runs npx-cli.js through Node to avoid the command shell.
  const result = spawnSync(
    viaNpm ? process.execPath : "npx",
    viaNpm ? [viaNpm, ...args] : args,
    {
      encoding: "utf8",
      stdio: ["inherit", yes ? "pipe" : "inherit", yes ? "pipe" : "inherit"],
    },
  );
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.error) throw result.error;
  // The interactive installer prints its own outcome and exits zero even on cancellation.
  if (!yes) {
    check(result.status === 0, "Skill installer failed", 1);
    return {};
  }

  // Project exclusions also exit zero.
  check(result.stdout, "Skill installer failed", 1);
  let report: unknown;
  try {
    report = JSON.parse(result.stdout);
  } catch {
    throw new Failure(1, "Invalid skill installer report");
  }
  check(Array.isArray(report), "Invalid skill installer report", 1);
  // A category conflict can omit one agent from an otherwise installed skill.
  const installed = report.filter(
    (entry) =>
      skillNames.includes(entry?.name) &&
      entry.status === "installed" &&
      Array.isArray(entry.agents),
  );
  const agents = [...new Set(installed.flatMap((entry) => entry.agents))];
  // skills@1.11.0 lists a fully blocked agent only in its category warnings.
  const conflicts = stripVTControlCharacters(result.stderr)
    .split("\n")
    .filter((line) => line.includes("conflicts with category:"));
  const skills = skillNames.filter(
    (name) =>
      !conflicts.some((line) => line.includes("(" + name + "/ contains ")) &&
      installed.some(
        (entry) =>
          entry.name === name &&
          agents.length > 0 &&
          agents.every((agent) => entry.agents.includes(agent)),
      ),
  );
  const missing = skillNames.filter((name) => !skills.includes(name));
  if (result.status !== 0 || missing.length) {
    const reason = report.find(
      (entry) => typeof entry?.error === "string",
    )?.error;
    const message = missing.length
      ? (agents.length > 1 || conflicts.length > 0
          ? "Skills not installed for all agents: "
          : "Skills not installed: ") + missing.join(", ")
      : "Skill installer failed";
    throw new Failure(1, reason ? message + ". " + reason : message, {
      skills,
      missing,
    });
  }
  return { skills };
}
