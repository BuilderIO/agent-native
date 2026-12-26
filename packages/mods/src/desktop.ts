import { lstatSync, readdirSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

import { check, command, json, oid, slug } from "./runtime.ts";

export interface DesktopApp {
  owner: "desktop";
  id: string;
  root: string;
  name: string;
  version?: string;
  base?: string;
  edition?: string;
  lastOpenedAt?: string;
  mods: { id: string }[];
  modCoverage: "partial" | "desktop";
}

const defaultHome = () => join(homedir(), ".agent-native-desktop");
const desktopHome = () =>
  resolve(process.env.T3CODE_HOME?.trim() || defaultHome());
const digest = (value: unknown) =>
  typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
function statIfPresent(path: string) {
  try {
    return lstatSync(path);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return undefined;
    throw error;
  }
}

function directories(path: string, warnings: string[], strict = false) {
  try {
    const stat = statIfPresent(path);
    if (!stat) return [];
    if (stat.isSymbolicLink() || !stat.isDirectory()) {
      warnings.push(path + ": Unexpected non-directory Desktop registry entry");
      return [];
    }
    const result: string[] = [];
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      if (entry.isSymbolicLink()) {
        warnings.push(
          join(path, entry.name) + ": Unexpected symlink in Desktop registry",
        );
        continue;
      }
      if (entry.isDirectory() && slug(entry.name) && entry.name.length <= 80) {
        result.push(entry.name);
      } else if (strict) {
        warnings.push(
          join(path, entry.name) +
            ": Unexpected non-directory or invalid Desktop registry entry",
        );
      }
    }
    return result;
  } catch (error) {
    warnings.push(path + ": " + String(error));
    return [];
  }
}

export function desktopApps(
  warnings: string[],
  only?: string,
  options?: { deduplicate?: boolean; strict?: boolean },
) {
  const deduplicate = options?.deduplicate !== false;
  const strict = options?.strict === true;
  const folder = join(desktopHome(), "userdata", "launcher-packages");
  const apps = new Map<string, DesktopApp>();
  const allApps: DesktopApp[] = [];
  let base: string;
  try {
    const folderStat = statIfPresent(folder);
    if (!folderStat) return [];
    if (folderStat.isSymbolicLink() || !folderStat.isDirectory()) {
      warnings.push(
        folder + ": Unexpected non-directory Desktop registry root",
      );
      return [];
    }
    base = realpathSync(folder);
  } catch (error) {
    warnings.push(folder + ": " + String(error));
    return [];
  }
  function register(id: string, root: string, info: Partial<DesktopApp>) {
    check(
      lstatSync(root).isDirectory() && realpathSync(root) === root,
      "Invalid Desktop app path",
    );
    const app: DesktopApp = {
      owner: "desktop",
      id,
      name: id,
      root,
      mods: [],
      modCoverage: "desktop",
      ...info,
    };
    const usage = join(base, "usage", id + ".json");
    if (statIfPresent(usage) && realpathSync(usage) === usage) {
      const { lastOpenedAt } = json(usage);
      if (
        typeof lastOpenedAt === "string" &&
        Number.isFinite(Date.parse(lastOpenedAt))
      )
        app.lastOpenedAt = lastOpenedAt;
    }
    allApps.push(app);
    apps.set(id, app);
  }
  function scan(parent: string, read: (id: string, dir: string) => void) {
    const dir = join(base, parent);
    for (const id of directories(dir, warnings, strict)) {
      if (only && only !== id) continue;
      try {
        read(id, join(dir, id));
      } catch (error) {
        if (only) throw error;
        warnings.push(id + ": " + String(error));
      }
    }
  }
  scan("", (id, dir) => {
    const file = join(dir, "installed.json");
    if (!statIfPresent(file)) return;
    const meta = json(file);
    check(
      typeof meta.version === "string" &&
        meta.version.trim() &&
        digest(meta.sha256) &&
        Number.isSafeInteger(meta.checkedAt),
      "Invalid Desktop package",
    );
    register(id, dir, { version: meta.version });
  });
  scan("native-apps", (id, dir) => {
    const file = join(dir, "state.json");
    if (!statIfPresent(file)) return;
    const state = json(file);
    check(
      state !== null && typeof state === "object" && !Array.isArray(state),
      "Invalid native app state",
    );
    if (state.installedAt === undefined || state.installedAt === null) return;
    check(
      Number.isSafeInteger(state.installedAt),
      "Invalid native app installedAt",
    );
    check(
      Array.isArray(state.enabledMods) && state.enabledMods.every(slug),
      "Invalid native mods",
    );
    register(id, dir, {
      mods: state.enabledMods.map((id: string) => ({ id })),
      ...(typeof state.version === "string" && { version: state.version }),
    });
  });
  const switches: Record<string, Record<string, string>> = {
    blender: { modEnabled: "agent-native-studio" },
    dbeaver: {
      assistantEnabled: "dbeaver-assistant",
      mermaidEnabled: "dbeaver-copy-mermaid",
      compareEnabled: "dbeaver-compare-results",
      studioEnabled: "dbeaver-query-studio",
    },
    appflowy: {
      assistantEnabled: "appflowy-assistant",
      markdownEnabled: "appflowy-export-markdown",
      mentionsEnabled: "appflowy-agent-mentions",
    },
    mailspring: {
      modEnabled: "keyboard-triage",
      smartFollowupsEnabled: "mailspring-smart-followups",
      splitInboxEnabled: "mailspring-split-inbox",
      checkRecipientsEnabled: "mailspring-check-recipients",
    },
  };
  scan("", (id, dir) => {
    const flags = Object.hasOwn(switches, id) && switches[id];
    if (!flags) return;
    const file = join(dir, "state.json");
    const hasState = !!statIfPresent(file);
    const state = hasState ? json(file) : {};
    if (hasState) {
      check(
        state !== null && typeof state === "object" && !Array.isArray(state),
        "Invalid native app state",
      );
      if (state.installedAt !== undefined && state.installedAt !== null) {
        check(
          Number.isSafeInteger(state.installedAt),
          "Invalid native app installedAt",
        );
      }
    }
    const pointer = join(dir, "source", "editions.json");
    const hasPointer =
      (id === "dbeaver" || id === "appflowy") && !!statIfPresent(pointer);
    const editionData = hasPointer ? json(pointer) : undefined;
    if (hasPointer) {
      check(
        editionData !== null &&
          typeof editionData === "object" &&
          !Array.isArray(editionData),
        "Invalid native editions manifest",
      );
      if (editionData.active !== undefined && editionData.active !== null) {
        check(
          typeof editionData.active === "string" &&
            /^[a-f0-9-]{36}$/.test(editionData.active),
          "Invalid native edition",
        );
      }
    }
    const edition = editionData?.active;
    if (!Number.isSafeInteger(state.installedAt) && !edition) return;
    const mods = Object.entries(flags)
      .filter(([flag]) => state[flag] === true)
      .map(([, id]) => ({ id }));
    let root = id === "mailspring" ? join(dir, "source") : dir;
    if (edition) {
      check(
        typeof edition === "string" && /^[a-f0-9-]{36}$/.test(edition),
        "Invalid native edition",
      );
      const src = join(dir, "source", "src", id === "dbeaver" ? "dbeaver" : "");
      root = statIfPresent(src)
        ? src
        : join(dir, "source", "editions", edition);
    }
    register(id, root, {
      mods,
      edition,
      modCoverage: "partial",
      ...(typeof state.version === "string" && { version: state.version }),
    });
  });
  scan("editor-stock", (id, dir) => {
    const file = join(dir, "active.json");
    if (!statIfPresent(file)) return;
    const { sha256 } = json(file);
    check(digest(sha256), "Invalid Desktop stock pointer");
    const root = join(dir, sha256);
    const { revision, version } = json(join(root, "stock.json"));
    check(
      oid(revision) && typeof version === "string",
      "Invalid Desktop stock manifest",
    );
    register(id, root, { base: revision, version });
  });
  scan("projects", (id, dir) => {
    if (!/^app-[a-f0-9]{24}$/.test(id)) {
      if (strict) {
        warnings.push(dir + ": Unexpected Desktop project directory name");
      }
      return;
    }
    const state = json(join(dir, "editions.json"));
    check(Number.isSafeInteger(state.updatedAt), "Invalid Desktop project");
    if (!state.saved) return;
    check(
      /^v[a-f0-9]{24}$/.test(state.saved.id) &&
        digest(state.saved.digest) &&
        lstatSync(join(dir, state.saved.id)).isDirectory(),
      "Invalid saved project",
    );
    const name = state.displayName ?? state.saved.name;
    register(id, join(dir, "workspace"), {
      name: typeof name === "string" ? name : id,
      edition: state.saved.id,
    });
  });
  function edition(id: string, dir: string) {
    const file = join(dir, "editions.json");
    if (!statIfPresent(file)) return;
    const { active, saved } = json(file);
    const workspace = active?.id ?? (id === "t3" ? "workspace" : undefined);
    check(
      /^workspace(?:-[a-zA-Z0-9]{6})?$/.test(workspace) &&
        (!active || oid(active.revision)),
      "Invalid Desktop workspace",
    );
    const mods: { id: string }[] = [];
    if (saved) {
      check(
        /^edition-[a-zA-Z0-9]{6}$/.test(saved.id) && digest(saved.digest),
        "Invalid saved edition",
      );
      const receipts = join(dir, saved.id, "adapted.json");
      if (statIfPresent(receipts)) {
        check(
          realpathSync(receipts) === receipts,
          "Invalid Desktop receipt path",
        );
        for (const mod of json(receipts)) {
          check(
            typeof mod.id === "string" &&
              (slug(mod.id) ||
                (mod.id.startsWith(id + ":") &&
                  digest(mod.id.slice(id.length + 1)))),
            "Invalid Desktop receipt",
          );
          mods.push({ id: mod.id });
        }
      }
    }
    register(id, join(dir, workspace), {
      base: active?.revision,
      edition: saved?.id,
      mods,
      modCoverage: "partial",
    });
  }
  scan("editor-source", edition);
  if (!only || only === "t3") {
    try {
      const t3Dir = join(base, "t3-source");
      const t3Stat = statIfPresent(t3Dir);
      if (t3Stat) {
        check(
          !t3Stat.isSymbolicLink() && t3Stat.isDirectory(),
          "Unexpected non-directory Desktop t3-source entry",
        );
        if (strict && !statIfPresent(join(t3Dir, "editions.json"))) {
          const unexpected = readdirSync(t3Dir);
          if (unexpected.length > 0) {
            warnings.push(
              t3Dir +
                ": Unexpected entries in Desktop t3-source without editions.json",
            );
          }
        }
        edition("t3", t3Dir);
      }
    } catch (error) {
      if (only) throw error;
      warnings.push("t3: " + String(error));
    }
  }
  return deduplicate ? [...apps.values()] : allApps;
}

export function openDesktop(app: DesktopApp) {
  check(
    process.platform === "darwin",
    "Open this app in Agent-Native Desktop on this platform.",
  );
  check(
    desktopHome() === defaultHome(),
    "Open this app in its custom Desktop profile.",
  );
  command(homedir(), "/usr/bin/open", [
    "-n",
    "-b",
    "com.agentnative.app",
    "--args",
    "--launcher-open-app=agentnative-app://open/" + app.id,
  ]);
  return { state: "requested", owner: app.owner, id: app.id, root: app.root };
}
