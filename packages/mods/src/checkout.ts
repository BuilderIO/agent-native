import { existsSync, realpathSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join, sep } from "node:path";
import { createInterface } from "node:readline";

import { launchCommands } from "./apps.ts";
import type { App } from "./catalog.ts";
import { checkoutSources } from "./packages.ts";
import { activeSource, installed } from "./registry.ts";
import {
  appHome,
  check,
  Failure,
  git,
  hash,
  json,
  rootOf,
  save,
  stateHome,
} from "./runtime.ts";

async function choose(name: string, defaultAction: string) {
  const rl = createInterface({ input: process.stdin, output: process.stderr });
  rl.on("SIGINT", () => rl.close());
  const lines = rl[Symbol.asyncIterator]();
  async function ask(prompt: string) {
    process.stderr.write(prompt);
    const line = await lines.next();
    check(!line.done, "Cancelled.");
    return line.value.trim();
  }
  try {
    const answer = await ask(
      `No saved ${name} source folder is available.\n  1. ${defaultAction} (recommended)\n  2. Enter the path to my existing clone or fork and remember it\nChoose [1/2], or press Ctrl+C to cancel (default 1): `,
    );
    if (!answer || answer === "1") return;
    check(answer === "2", "Cancelled.");
    const path = await ask("Path to the trusted clone: ");
    check(path && path !== "q", "Cancelled.");
    return path.startsWith("~/") ? join(homedir(), path.slice(2)) : path;
  } finally {
    rl.close();
  }
}

function localCheckout(target: App, path: string) {
  check(
    typeof path === "string" &&
      path.trim() &&
      !/[\p{Cc}\p{Bidi_Control}]/u.test(path),
    "Invalid checkout path.",
  );
  check(existsSync(join(path, ".git")), "Choose the root of a Git clone.");
  const checkout = rootOf(path);
  const { root } = checkout;
  check(
    root === realpathSync(path),
    "Choose the root of the cloned repository.",
  );
  check(
    checkoutSources(checkout).matches(target.repo),
    "Choose a clone of " +
      target.repo +
      " with a matching GitHub origin or upstream.",
  );
  return {
    id: target.id,
    name: target.name,
    root,
    base: git(root, ["rev-parse", "HEAD"]),
    recipe: [],
    ...launchCommands(root, target.repo),
  };
}

export async function launchTarget(
  target: App,
  dir: string | undefined,
  repo: string | undefined,
  interactive: boolean,
) {
  const parent = appHome(dir);
  const file = join(
    stateHome(),
    "checkouts",
    hash(parent + "\n" + target.id) + ".json",
  );
  const remembered = !dir && !repo && existsSync(file);
  if (remembered) {
    try {
      const path = json(file).root;
      check(
        typeof path === "string" &&
          isAbsolute(path) &&
          realpathSync(path) === path,
        "Location changed",
      );
      const current = localCheckout(target, path);
      return { current, custom: true, source: current.root };
    } catch (error) {
      const message = `Saved ${target.name} checkout is unavailable. Use --repo <path> or --dir <parent>. ${String(error)}`;
      if (!interactive) throw new Failure(3, message);
      console.error(message);
    }
  }
  const current = repo ? undefined : installed(target.id, parent, false);
  check(
    current?.owner !== "desktop",
    "Desktop manages this copy. Use --dir <new parent> for a separate copy.",
  );
  if (interactive && !repo && (!current || remembered)) {
    const path = current?.root ?? join(parent, target.id);
    const home = homedir();
    const display = path.startsWith(home + sep)
      ? "~" + path.slice(home.length)
      : path;
    repo = await choose(
      target.name,
      (current ? "Use the install at " : "Create a new local copy in ") +
        display,
    );
  }
  if (repo) {
    const app = localCheckout(target, repo);
    return {
      current: app,
      custom: true,
      // A person's own clone is their editable source and is never moved.
      source: app.root,
      remember: () => save(file, { root: app.root }),
    };
  }
  return {
    current,
    custom: false,
    // Managed installs get the one visible sibling source folder (created
    // lazily by openApp once mods are active); today it is the install root.
    source: current
      ? activeSource(current)
      : join(parent, target.id + "-source"),
    remember: () => {
      if (remembered) rmSync(file);
    },
  };
}
