import { nativeApps } from "../../../../mods/src/native-apps";
import commandMods from "./store-command-mods.json";
import {
  apps,
  isReleased,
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

/** Leaves out retired apps, whose mods have no page. */
export function publicHost(id: string): HostApp | undefined {
  return [...storeApps, ...unlistedHosts].find((app) => app.id === id);
}

/** Whether a mod installs by command, also while its command isn't offered. */
export const isCommandMod = (mod: { id: string }) =>
  commandMods.includes(mod.id);

/** The terminal command for a mod that Desktop can't install. */
export function installCommand(mod: { id: string; app: string }) {
  return isCommandMod(mod) && isReleased(mod.id)
    ? `npx an-mod@latest ${mod.app} ${mod.id}`
    : undefined;
}
