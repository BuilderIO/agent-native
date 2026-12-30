import { nativeApps } from "../../../../mods/src/native-apps";
import commandMods from "./store-command-mods.json";
import {
  apps,
  isReleased,
  isWithheldFromDesktop,
  storeApps,
  type App,
  type AppGroupId,
} from "./store-content";

export type HostApp = Pick<App, "id" | "name" | "icon" | "aliases">;

// Native apps that people build themselves and that have no listing of their own.
const unlisted: Partial<Record<string, { icon: string; group: AppGroupId }>> = {
  vscode: { icon: "code-server.svg", group: "develop" },
};
export const unlistedHosts = nativeApps.flatMap(({ id, name, aliases }) => {
  const site = unlisted[id];
  return site ? [{ id, name, aliases, ...site }] : [];
});

export function hostApp(id: string): HostApp | undefined {
  return [...apps, ...unlistedHosts].find((app) => app.id === id);
}

const githubRepo =
  /^https:\/\/github\.com\/([A-Za-z0-9-]+\/[A-Za-z0-9_.-]+?)(?:\.git)?\/?$/;

/**
 * Official host ids whose source repository is `repo`, case-insensitive.
 * A community package's target repo, not its self-declared app id, decides
 * which official host it runs in.
 */
export function hostIdsForRepo(repo: string): string[] {
  const wanted = repo.toLowerCase();
  const ids = new Set<string>();
  for (const app of apps) {
    const match = githubRepo.exec(app.source)?.[1];
    if (match?.toLowerCase() === wanted) ids.add(app.id);
  }
  for (const native of nativeApps) {
    if (native.repo.toLowerCase() === wanted) ids.add(native.id);
  }
  return [...ids];
}

/** Leaves out retired apps, whose mods have no page. */
export function publicHost(id: string): HostApp | undefined {
  return [...storeApps, ...unlistedHosts].find((app) => app.id === id);
}

/** Desktop doesn't build the native apps, so their source mods need the terminal. */
export function needsTerminal(mod: { id: string; app: string }) {
  return (
    commandMods.includes(mod.id) &&
    nativeApps.some((native) => native.id === mod.app)
  );
}

/**
 * The terminal command for a mod that an-mod can build. A mod withheld from
 * Desktop keeps its command even though it has no Desktop Get button.
 */
export function installCommand(mod: { id: string; app: string }) {
  return commandMods.includes(mod.id) &&
    (isReleased(mod.id) || isWithheldFromDesktop(mod.id)) &&
    isReleased(mod.app)
    ? `npx an-mod@latest ${mod.app} ${mod.id}`
    : undefined;
}
