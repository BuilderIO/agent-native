import type { ActionEntry } from "../agent/production-agent.js";
import { loadActionsFromStaticRegistry } from "./action-discovery.js";
import {
  lazyActionModule,
  serializeLazyActionManifest,
} from "./lazy-actions.js";

/** `module`'s action as a deploy build serves it: from JSON, loaded on first use. */
export function deployedAction(
  name: string,
  module: unknown,
  load: () => Promise<unknown> = async () => module,
): ActionEntry {
  const eager = loadActionsFromStaticRegistry({ [name]: module })[name];
  const manifest = JSON.parse(
    JSON.stringify(serializeLazyActionManifest(eager as ActionEntry)),
  ) as unknown;
  return loadActionsFromStaticRegistry({
    [name]: lazyActionModule(name, manifest, load),
  })[name] as ActionEntry;
}
