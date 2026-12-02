import {
  builderModelListVerified,
  currentBuilderSupportedModels,
  refreshBuilderModelCatalog,
} from "./builder-model-catalog.js";

export class BuilderModelNotSelectableError extends Error {
  readonly statusCode: 400 | 503;
  readonly models: readonly string[];
  constructor(statusCode: 400 | 503, models: readonly string[]) {
    super(
      statusCode === 503
        ? `Builder.io's model list can't be read right now, so ${models.join(", ")} can't be checked. Try again in a minute.`
        : `Builder.io doesn't offer ${models.join(", ")}. Choose one of: ${currentBuilderSupportedModels().join(", ")}.`,
    );
    this.name = "BuilderModelNotSelectableError";
    this.statusCode = statusCode;
    this.models = models;
  }
}

/** Throws for ids the current Builder list doesn't hold: 503 while the list is unverified, 400 once it is. */
export function assertBuilderModelsSelectable(models: readonly string[]): void {
  const supported = new Set(currentBuilderSupportedModels());
  const unknown = models.filter((model) => !supported.has(model));
  if (unknown.length === 0) return;
  throw new BuilderModelNotSelectableError(
    builderModelListVerified() ? 400 : 503,
    unknown,
  );
}

/** Reads the gateway's list first; for writes that persist a Builder model. */
export async function checkBuilderModelsSelectable(
  models: readonly string[],
): Promise<void> {
  await refreshBuilderModelCatalog();
  assertBuilderModelsSelectable(models);
}
