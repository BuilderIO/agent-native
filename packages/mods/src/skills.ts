import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

import { check, Failure } from "./runtime.ts";

export const skillNames = [
  "an-install",
  "an-mod-add",
  "an-mod-search",
  "an-mod-publish",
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
    ...(global ? ["--global"] : []),
    ...(yes ? ["--yes"] : []),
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
    { stdio: ["inherit", json ? 2 : "inherit", "inherit"] },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Failure(1, "Skill installer failed");
  // The interactive installer prints its own outcome and exits zero even on cancellation.
  return yes ? { skills: skillNames } : {};
}
