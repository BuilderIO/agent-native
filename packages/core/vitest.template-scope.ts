import { existsSync, lstatSync, readdirSync } from "node:fs";
import path from "node:path";

import { workspaceRoot } from "./vitest.workspace-root.js";

const SCOPE_ENV = "AGENT_NATIVE_TEST_APPS";

export function readTemplateScope(
  templatesRoot = path.join(workspaceRoot, "templates"),
) {
  const raw = process.env[SCOPE_ENV];
  const appIds =
    raw === undefined
      ? undefined
      : new Set(raw.split(",").map((id) => id.trim()));
  if (appIds?.has("")) {
    throw new Error(
      `${SCOPE_ENV} must be a non-empty comma-separated list of template names.`,
    );
  }
  const unknown = [...(appIds ?? [])].filter(
    (id) =>
      !/^[a-z\d][a-z\d_-]*$/.test(id) ||
      lstatSync(path.join(templatesRoot, id), {
        throwIfNoEntry: false,
      })?.isDirectory() !== true ||
      !existsSync(path.join(templatesRoot, id, "package.json")),
  );
  if (unknown.length > 0) {
    throw new Error(
      `${SCOPE_ENV} names unknown app templates: ${unknown.join(", ")}.`,
    );
  }

  const includes = (appId: string) => appIds?.has(appId) ?? true;
  return {
    isScoped: appIds !== undefined,
    includes,
    list(
      eligible: (appId: string) => boolean,
      { directoriesOnly = false } = {},
    ) {
      const candidates = appIds
        ? [...appIds].sort()
        : readdirSync(templatesRoot, { withFileTypes: true })
            .filter((entry) => !directoriesOnly || entry.isDirectory())
            .map((entry) => entry.name);
      return candidates.filter(eligible);
    },
    skipExcluded(appId: string, skip: (reason: string) => never) {
      if (!includes(appId)) skip(`${appId} is outside ${SCOPE_ENV}`);
    },
  };
}

export function catalogContractAppIdsFromEnv(): string[] | undefined {
  const ids = process.env.CATALOG_CONTRACT_APPS?.split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  return ids?.length ? ids : undefined;
}
