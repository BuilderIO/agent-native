import { captureError } from "../../server/capture-error.js";
import { getBuilderGatewayBaseUrl } from "../../server/credential-provider.js";
import {
  createBuilderModelCatalog,
  type BuilderModelCatalogState,
} from "./builder-model-list.js";

export const builderModelCatalog = createBuilderModelCatalog({
  fetch: (input, init) => fetch(input, init),
  now: () => Date.now(),
  baseUrl: () => getBuilderGatewayBaseUrl(),
  report: (error) => {
    console.warn(
      `[builder-models] Could not read the gateway's model list: ${error.message}`,
    );
    try {
      captureError(error, { tags: { area: "builder-model-catalog" } });
    } catch (captureFailure) {
      console.error(
        "[builder-models] Could not report the failure",
        captureFailure,
      );
    }
  },
});

export function getBuilderModelCatalog(): BuilderModelCatalogState {
  return builderModelCatalog.state;
}

export function currentBuilderSupportedModels(): readonly string[] {
  return builderModelCatalog.state.models;
}

/** False until the gateway has answered: the list is then only the bundled one. */
export function builderModelListVerified(): boolean {
  return builderModelCatalog.state.source === "gateway";
}

export function refreshBuilderModelCatalog(): Promise<BuilderModelCatalogState> {
  return builderModelCatalog.refresh();
}
