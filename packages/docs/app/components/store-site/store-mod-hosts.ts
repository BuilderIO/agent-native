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

/** Desktop doesn't build the native apps, so their source mods need the terminal. */
export function needsTerminal(mod: { id: string; app: string }) {
  return (
    commandMods.includes(mod.id) &&
    nativeApps.some((native) => native.id === mod.app)
  );
}

/** The terminal command for a mod that an-mod can build. */
export function installCommand(mod: { id: string; app: string }) {
  return commandMods.includes(mod.id) &&
    isReleased(mod.id) &&
    isReleased(mod.app)
    ? `npx an-mod@latest ${mod.app} ${mod.id}`
    : undefined;
}
