import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { stdin, stderr } from "node:process";
import { createInterface } from "node:readline/promises";

import { bundledCatalog, download } from "./catalog.ts";
import { inspectModPatch } from "./modSafety.ts";
import type { Mod } from "./packages.ts";
import {
  atomic,
  check,
  command,
  Failure,
  hash,
  oid,
  stateHome,
} from "./runtime.ts";

const revocations =
  "https://labs.agent-native.com/dispatch/_agent-native/community-mod-review/revocations";

type InstalledChange = {
  id: string;
  source: string;
  digest: string;
  commit: string;
  declaredHosts?: string[];
  adapted: boolean;
};

export function checkSource(patch: string, hosts: readonly string[] = []) {
  check(
    Array.isArray(hosts) &&
      hosts.every(
        (h) => typeof h === "string" && /^[a-z0-9.-]+(?::[0-9]+)?$/.test(h),
      ),
    "Expected exact network host names",
  );
  const result = inspectModPatch(patch, hosts);
  check(!result.blocked.length, "Mod blocked. " + result.blocked.join("\n"));
  return result;
}

// A source URL, author string or alias alone never grants a catalog exception.
export function bundledPatch(repo: string, id: string, digest: string) {
  const catalog = bundledCatalog();
  return catalog.mods.some(
    (row) =>
      row.source?.id === id &&
      row.source.patch === digest &&
      catalog.apps.some(
        (app) =>
          app.id === row.app && app.repo.toLowerCase() === repo.toLowerCase(),
      ),
  );
}

export function checkCandidate(mod: Mod, patch: string) {
  if (
    bundledPatch(mod.repo, mod.manifest.id, hash(mod.patch)) &&
    sameEdits(mod.patch, patch)
  )
    return;
  checkSource(patch, mod.manifest.metadata.networkHosts);
}

function sameEdits(a: string, b: string) {
  const edits = (p: string) =>
    p
      .split("\n")
      .filter((l) => /^(?:diff --git |[+-])/.test(l))
      .join("\n");
  return edits(a) === edits(b);
}

export async function checkRevocations(
  changes: { digest: string; source: string }[],
  required: boolean,
  kind: "apps" | "mods" = "mods",
) {
  if (!changes.length) return;
  let revoked: string[];
  try {
    const response = JSON.parse(
      await download(
        kind === "apps"
          ? revocations.replace("community-mod-review", "community-apps")
          : revocations,
      ),
    );
    check(
      Array.isArray(response?.revoked) &&
        response.revoked.every(
          (x: unknown) =>
            typeof x === "string" && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(x),
        ),
      "Invalid revocation list",
    );
    revoked = response.revoked;
  } catch {
    const reason =
      "Could not check for withdrawn " + kind + ". Reconnect and retry.";
    if (required) throw new Failure(1, reason);
    stderr.write(reason + "\n");
    return;
  }
  for (const m of changes) {
    const commit = m.source.split("@").at(-1);
    check(
      !revoked.includes(m.digest) && !(commit && revoked.includes(commit)),
      kind === "apps"
        ? "This app revision has been withdrawn."
        : "This mod was withdrawn. Remove it before opening the app.",
    );
  }
}

export async function authorizeLaunch(
  root: string,
  repo: string,
  changes: InstalledChange[],
  yes: boolean,
  app?: { communityRepo?: string; base: string },
) {
  const community = app?.communityRepo;
  if (!changes.length && !community) return;
  const notices: string[] = [];
  const fingerprints = [];
  if (community) {
    const pin = { digest: app.base, source: community + "@" + app.base };
    await checkRevocations([pin], true, "apps");
    notices.push(
      "Community app from github.com/" +
        community +
        " at " +
        app.base.slice(0, 10) +
        ".",
    );
    fingerprints.push(pin);
  }
  for (const change of changes) {
    check(oid(change.commit), "Missing mod commit");
    const patch = command(root, "git", [
      "diff",
      "--no-ext-diff",
      "--no-textconv",
      "--no-renames",
      "--full-index",
      change.commit + "^",
      change.commit,
    ]);
    fingerprints.push(change, { source: change.source, digest: hash(patch) });
    if (!change.adapted && bundledPatch(repo, change.id, change.digest)) {
      const path = import.meta.filename.endsWith(".ts")
        ? "../../../mods/" +
          bundledCatalog().mods.find(
            (row) => row.source?.patch === change.digest,
          )?.app +
          "/" +
          change.id +
          "/changes.patch"
        : "./objects/" + change.digest;
      const bundled = new URL(path, import.meta.url);
      const object = existsSync(bundled)
        ? bundled
        : join(stateHome(), "objects", change.digest);
      if (existsSync(object)) {
        const stock = readFileSync(object, "utf8");
        if (hash(stock) === change.digest && sameEdits(stock, patch)) continue;
      }
    }
    const report = checkSource(patch, change.declaredHosts);
    notices.push(
      [
        change.id +
          (change.source.startsWith("local:")
            ? " (local package)"
            : " from " + change.source) +
          " changes " +
          report.files.length +
          " file(s).",
        ...report.warnings,
      ].join("\n"),
    );
  }
  if (changes.length) await checkRevocations(fingerprints, notices.length > 0);
  if (!notices.length) return;
  // Consent belongs to this user and checkout, never to a mod-supplied file.
  // Include the ordered final diffs and original pins. Always recheck withdrawals first.
  const receipt = join(
    stateHome(),
    "launch-consent",
    hash(JSON.stringify([repo, root])),
  );
  const fingerprint = hash(JSON.stringify(fingerprints));
  if (existsSync(receipt) && readFileSync(receipt, "utf8") === fingerprint)
    return;
  const warning = [
    ...notices,
    "Only continue if you trust the author. This code hasn’t been independently reviewed. It could read your files, run commands or send data over the internet.",
  ].join("\n");
  stderr.write(warning + "\n");
  if (yes) return atomic(receipt, fingerprint);
  check(
    stdin.isTTY && stderr.isTTY,
    warning + "\nUse --yes to allow this code to run.",
  );
  const prompt = createInterface({ input: stdin, output: stderr });
  try {
    check(
      /^y(es)?$/i.test((await prompt.question("Run this code? [y/N] ")).trim()),
      "The app was not started.",
    );
    atomic(receipt, fingerprint);
  } finally {
    prompt.close();
  }
}
